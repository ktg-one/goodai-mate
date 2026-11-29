// The one place blog blocks become React elements. The blog page and the safety tests both use it,
// so the tests exercise the production path. Written with createElement (no JSX) so node:test can
// load it as plain .ts. Text is always passed as React children, which escapes it; never use
// raw-HTML injection here (tests/blog-markdown.test.ts fails if the renderer source does).
import { createElement, type ReactNode } from "react";
import Link from "next/link.js";
import { localBlogImage } from "./blog-images.ts";
import { parseInline, type Block } from "./blog-markdown.ts";

export function WavyRule({ k }: { k?: number }): ReactNode {
  return createElement(
    "div",
    { key: k, className: "blog-wavy-divider blog-hr", role: "separator" },
    createElement(
      "svg",
      { viewBox: "0 0 600 28", fill: "none", preserveAspectRatio: "none", "aria-hidden": "true" },
      createElement("path", {
        d: "M0 8 C 75 2, 150 15, 225 8 C 300 1, 375 15, 450 8 C 525 1, 565 13, 600 7",
        stroke: "currentColor",
        strokeWidth: "1.75",
        strokeLinecap: "round",
      }),
      createElement("path", {
        d: "M0 16 C 80 22, 160 9, 240 16 C 320 23, 400 10, 480 16 C 540 21, 575 12, 600 15",
        stroke: "currentColor",
        strokeWidth: "1.2",
        strokeLinecap: "round",
        className: "wave-accent",
      }),
      createElement("path", {
        d: "M40 23 C 130 18, 210 26, 300 22 C 390 18, 470 25, 560 21",
        stroke: "currentColor",
        strokeWidth: "0.9",
        strokeLinecap: "round",
        opacity: "0.45",
      }),
    ),
  );
}

export function renderInline(text: string): ReactNode[] {
  return parseInline(text).map((node, key) => {
    switch (node.type) {
      case "text":
        return node.text;
      case "strong":
        return createElement("strong", { key }, node.text);
      case "em":
        return createElement("em", { key }, node.text);
      case "code":
        return createElement("code", { key }, node.text);
      case "link":
        return node.external
          ? createElement("a", { key, href: node.href, target: "_blank", rel: "noopener noreferrer" }, node.text)
          : createElement(Link, { key, href: node.href || "/contact" }, node.text);
    }
  });
}

export function renderBlocks(blocks: Block[]): ReactNode[] {
  return blocks.map((block, i) => {
    switch (block.type) {
      case "p":
        return createElement("p", { key: i }, renderInline(block.text));
      case "h2":
        return createElement("h2", { key: i }, renderInline(block.text));
      case "h3":
        return createElement("h3", { key: i }, renderInline(block.text));
      case "h4":
        return createElement("h4", { key: i }, renderInline(block.text));
      case "quote":
        return createElement("blockquote", { key: i }, renderInline(block.text));
      case "code":
        return createElement("pre", { key: i }, createElement("code", null, block.text));
      case "rule":
        return WavyRule({ k: i });
      case "ul":
      case "ol":
        return createElement(
          block.type,
          { key: i },
          block.items.map((item, j) => createElement("li", { key: `${i}-${j}` }, renderInline(item))),
        );
      case "table":
        return createElement(
          "div",
          { key: i, className: "blog-table-wrap" },
          createElement(
            "table",
            { className: "blog-table" },
            block.head &&
              createElement(
                "thead",
                null,
                createElement(
                  "tr",
                  null,
                  block.head.map((cell, j) => createElement("th", { key: `${i}-${j}` }, renderInline(cell))),
                ),
              ),
            block.rows.length > 0 &&
              createElement(
                "tbody",
                null,
                block.rows.map((row, r) =>
                  createElement(
                    "tr",
                    { key: `${i}-${r}` },
                    row.map((cell, j) => createElement("td", { key: `${i}-${r}-${j}` }, renderInline(cell))),
                  ),
                ),
              ),
          ),
        );
      case "image":
        return createElement(
          "figure",
          { key: i, className: "blog-figure" },
          createElement("img", { src: localBlogImage(block.src), alt: block.alt || "Blog illustration", loading: "lazy" }),
          block.alt && createElement("figcaption", null, block.alt),
        );
    }
  });
}
