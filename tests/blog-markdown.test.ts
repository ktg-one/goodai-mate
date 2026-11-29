import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseBlocks, parseInline } from "../lib/blog-markdown.ts";

const parse = (md: string, title = "Some Title") => parseBlocks(md, title);

test("unordered list directly under a paragraph is its own block", () => {
  assert.deepEqual(parse("Intro line:\n- one\n- two"), [
    { type: "p", text: "Intro line:" },
    { type: "ul", items: ["one", "two"] },
  ]);
});

test("ordered list directly under a paragraph is its own block", () => {
  assert.deepEqual(parse("Intro line:\n1. a\n2. b"), [
    { type: "p", text: "Intro line:" },
    { type: "ol", items: ["a", "b"] },
  ]);
});

test("star bullets and plain lists still parse", () => {
  assert.deepEqual(parse("* x\n* y\n\n1. a"), [
    { type: "ul", items: ["x", "y"] },
    { type: "ol", items: ["a"] },
  ]);
});

test("h5 and h6 render as h4, not dropped", () => {
  assert.deepEqual(parse("##### Deep"), [{ type: "h4", text: "Deep" }]);
  assert.deepEqual(parse("###### Deeper"), [{ type: "h4", text: "Deeper" }]);
});

test("h1 to h4 keep their mapping", () => {
  assert.deepEqual(
    parse("# A\n\n## B\n\n### C\n\n#### D").map((b) => b.type),
    ["h2", "h2", "h3", "h4"],
  );
});

test("a #hashtag line is paragraph text, not dropped", () => {
  assert.deepEqual(parse("#AI is big"), [{ type: "p", text: "#AI is big" }]);
  assert.deepEqual(parse("Words\n#AI is big"), [{ type: "p", text: "Words #AI is big" }]);
});

test("paragraph stops at a heading line", () => {
  assert.deepEqual(parse("Words\n##### Deep\nMore"), [
    { type: "p", text: "Words" },
    { type: "h4", text: "Deep" },
    { type: "p", text: "More" },
  ]);
});

test("identical list items are all kept", () => {
  assert.deepEqual(parse("- a\n- a"), [{ type: "ul", items: ["a", "a"] }]);
});

test("table keeps repeated cell values", () => {
  assert.deepEqual(parse("| h | h |\n|---|---|\n| x | x |\n| x | x |"), [
    { type: "table", head: ["h", "h"], rows: [["x", "x"], ["x", "x"]] },
  ]);
});

test("title line is removed at any heading level", () => {
  assert.deepEqual(parse("## Some Title\n\nBody", "Some Title"), [{ type: "p", text: "Body" }]);
  assert.deepEqual(parse("Some Title\n\nBody", "some title"), [{ type: "p", text: "Body" }]);
});

test("text after a Curated by trailer is removed", () => {
  assert.deepEqual(parse("Body\n\n===== Curated by Someone\nsecret"), [{ type: "p", text: "Body" }]);
});

test("hostingersite images are skipped, normal images kept", () => {
  assert.deepEqual(parse("![a](https://x.hostingersite.com/a.png)"), []);
  assert.deepEqual(parse("![alt](https://example.com/a.png)"), [
    { type: "image", alt: "alt", src: "https://example.com/a.png" },
  ]);
});

test("fenced code keeps inner lines verbatim", () => {
  assert.deepEqual(parse("```\n- not a list\n  # not a heading\n```"), [
    { type: "code", text: "- not a list\n  # not a heading" },
  ]);
});

test("no non-empty line is ever dropped", () => {
  const lines = ["#x", "#######seven", "-nospace", "1.nospace", "~weird", "|half"];
  const text = parse(lines.join("\n\n"))
    .map((b) => (b.type === "p" ? b.text : ""))
    .join("|");
  for (const l of lines) assert.ok(text.includes(l), `lost ${l}`);
});

// Safety: the parser returns raw text; React escapes it. Render the way the page does.
function html(md: string): string {
  const out = parseBlocks(md, "T").map((b, i) => {
    if (b.type !== "p" && b.type !== "h2" && b.type !== "quote") return null;
    const kids = parseInline(b.text).map((n, j) =>
      n.type === "link"
        ? createElement("a", { key: j, href: n.href }, n.text)
        : createElement(n.type === "text" ? "span" : n.type, { key: j }, n.text),
    );
    return createElement(b.type === "quote" ? "blockquote" : b.type, { key: i }, ...kids);
  });
  return renderToStaticMarkup(createElement("div", null, ...out));
}

test("script tags in post content are escaped, not live", () => {
  const out = html("<script>alert(1)</script>");
  assert.ok(!out.includes("<script"), out);
  assert.ok(out.includes("&lt;script&gt;"), out);
});

test("img onerror in post content is escaped, not live", () => {
  const out = html("<img src=x onerror=alert(1)>\n\n## <img src=x onerror=alert(1)>\n\n> <img src=x onerror=alert(1)>");
  assert.ok(!out.includes("<img"), out);
  assert.ok(out.includes("&lt;img"), out);
});

test("javascript: links never become hrefs", () => {
  for (const md of [
    "[x](javascript:alert(1))",
    "[x](JaVaScRiPt:alert(1))",
    "[x](data:text/html,hi)",
    "[x](//evil.example/path)",
    "[x](vbscript:msgbox)",
  ]) {
    const out = html(md);
    assert.ok(!/href="(javascript|data|vbscript|\/\/)/i.test(out), `${md} -> ${out}`);
    assert.ok(!/<a /.test(out), `${md} -> ${out}`);
  }
});

test("http, https and site-relative links still link", () => {
  const links = parseInline("[a](https://example.com) [b](/contact)").filter((n) => n.type === "link");
  assert.deepEqual(
    links.map((l) => l.type === "link" && [l.href, l.external]),
    [
      ["https://example.com", true],
      ["/contact", false],
    ],
  );
});


// Review 336, comment 1: browsers turn "backslash" into "/" in special URLs, so "/<backslash>evil.example"
// is a link to another host. Site-relative targets must resolve to our own origin.
const BS = String.fromCharCode(92);
const TAB = String.fromCharCode(9);

test("backslash and other host-escaping targets never become links", () => {
  for (const md of [
    `[x](/${BS}evil.example)`,
    `[x](/${BS}/evil.example)`,
    `[x](${BS}/${BS}/evil.example)`,
    `[x](/${TAB}evil)`,
  ]) {
    const nodes = parseInline(md);
    assert.ok(!nodes.some((n) => n.type === "link"), `${JSON.stringify(md)} -> ${JSON.stringify(nodes)}`);
    assert.equal(nodes.map((n) => (n.type === "text" ? n.text : "")).join(""), md);
  }
});

test("a backslash image target stays plain text, not an image", () => {
  const md = `![x](/${BS}evil.example/a.png)`;
  assert.deepEqual(parse(md), [{ type: "p", text: md }]);
});

test("site-relative links that stay on our origin still link", () => {
  const hrefs = (md: string) => parseInline(md).flatMap((n) => (n.type === "link" ? [[n.href, n.external]] : []));
  assert.deepEqual(hrefs("[a](/blog/x)"), [["/blog/x", false]]);
  assert.deepEqual(hrefs("[a](/#services)"), [["/#services", false]]);
  assert.deepEqual(hrefs("[a](/%5Cevil.example)"), [["/%5Cevil.example", false]]);
  assert.deepEqual(hrefs("[a](https://example.com/x)"), [["https://example.com/x", true]]);
  assert.deepEqual(parse("![ok](/images/a.png)"), [{ type: "image", alt: "ok", src: "/images/a.png" }]);
});
