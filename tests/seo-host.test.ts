import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { SITE_URL, buildRobots, buildSitemap } from "../lib/seo.ts";

const WWW = "https://www.goodai.au";

test("L5: SITE_URL is the www host with no trailing slash", () => {
  assert.equal(SITE_URL, WWW);
});

test("L3: sitemap returns only www URLs", () => {
  const entries = buildSitemap(
    [{ slug: "ai-voice-agents" }],
    [{ slug: "hello", publishDate: "2026-01-02T00:00:00Z" }],
    new Date("2026-11-15T00:00:00Z"),
  );
  assert.ok(entries.length >= 8);
  for (const e of entries) {
    assert.ok(e.url === WWW || e.url.startsWith(`${WWW}/`), `bad host: ${e.url}`);
  }
  assert.ok(entries.some((e) => e.url === `${WWW}/contact`));
  assert.ok(entries.some((e) => e.url === `${WWW}/services/ai-voice-agents`));
  assert.ok(entries.some((e) => e.url === `${WWW}/blog/hello`));
});

test("L3: robots Sitemap line uses www", () => {
  assert.equal(buildRobots().sitemap, `${WWW}/sitemap.xml`);
});

test("L4: home and contact declare a canonical", () => {
  const home = readFileSync("app/page.tsx", "utf8");
  assert.match(home, /export const metadata/);
  assert.match(home, /canonical:\s*"\/"/);
  const contact = readFileSync("app/contact/page.tsx", "utf8");
  assert.match(contact, /canonical:\s*"\/contact"/);
});

test("L5: layout metadataBase and og:url come from SITE_URL", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.match(layout, /metadataBase:\s*new URL\(SITE_URL\)/);
  assert.doesNotMatch(layout, /NEXT_PUBLIC_SITE_URL/);
});

test("L12: page titles do not repeat the brand (template adds it)", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.match(layout, /template:\s*"%s — Good'Ai"/);
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f === "page.tsx") files.push(p);
    }
  };
  walk("app");
  for (const p of files) {
    const src = readFileSync(p, "utf8");
    const m = src.match(/export const metadata[^=]*=\s*\{[\s\S]*?\n\s*title:\s*"([^"]*)"/);
    // admin-engine: brand is part of the product name ("The Good'Ai machine"); needs a copy decision, see site-2.md
    if (m && !p.includes("admin-engine")) assert.doesNotMatch(m[1], /Good.?Ai/i, `${p} title repeats brand: ${m[1]}`);
  }
  const contact = readFileSync("app/contact/page.tsx", "utf8");
  assert.match(contact, /^\s*title:\s*"Contact",/m);
});

test("L5: no shipping source hard-codes https://goodai.au outside lib/seo.ts", () => {
  const hits: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (f === "node_modules" || f === ".next") continue;
      if (statSync(p).isDirectory()) walk(p);
      else if ([".ts", ".tsx", ".js", ".mjs"].includes(extname(f)) && !/\.test\./.test(f)) {
        if (p.split("\\").join("/") === "lib/seo.ts") continue;
        const lines = readFileSync(p, "utf8").split("\n");
        lines.forEach((l, i) => {
          if (l.includes("https://goodai.au")) hits.push(`${p}:${i + 1}`);
        });
      }
    }
  };
  for (const d of ["app", "components", "lib", "src"]) walk(d);
  assert.deepEqual(hits, []);
});
