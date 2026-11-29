import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Plan 8: libraries are served from our own origin, so the CSP does not need
// to trust jsDelivr or unpkg (both serve arbitrary npm packages).
const root = fileURLToPath(new URL("..", import.meta.url));
const CDN = /cdn\.jsdelivr\.net|jsdelivr\.net|unpkg\.com/i;
const SHIPPING_DIRS = ["app", "components", "lib", "src", "public"];
const SHIPPING_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|html|css|json)$/i;
const IS_TEST = /\.test\.(ts|tsx|js)$/i;

function walk(dir: string): string[] {
  return readdirSync(path.join(root, dir), { recursive: true })
    .map(String)
    .filter((f) => SHIPPING_EXT.test(f) && !IS_TEST.test(f))
    .map((f) => path.join(dir, f));
}

test("no shipping source or public file references jsDelivr or unpkg", () => {
  const files = [...SHIPPING_DIRS.flatMap(walk), "next.config.ts", "vercel.json"];
  assert.ok(files.length > 50, "scan found too few files");
  const offenders = files.filter((f) => CDN.test(readFileSync(path.join(root, f), "utf8")));
  assert.deepEqual(offenders, [], `CDN host referenced in: ${offenders.join(", ")}`);
});

test("the CSP script-src does not trust jsDelivr or unpkg", () => {
  const cfg = readFileSync(path.join(root, "next.config.ts"), "utf8");
  const scriptSrc = /"(script-src [^"]*)"/.exec(cfg)?.[1];
  assert.ok(scriptSrc, "script-src line not found");
  assert.ok(!CDN.test(scriptSrc), scriptSrc);
  assert.ok(scriptSrc.includes("'self'") && scriptSrc.includes("elevenlabs.io"), scriptSrc);
});

test("the machine page loads three.js from its own origin", () => {
  const html = readFileSync(path.join(root, "public/machine/goodai-machine.html"), "utf8");
  const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html)?.[1];
  assert.ok(map, "import map not found");
  const imports = JSON.parse(map).imports as Record<string, string>;
  for (const url of Object.values(imports)) {
    assert.ok(url.startsWith("/machine/vendor/three-0.170.0/"), url);
  }
  for (const rel of ["build/three.module.js", "examples/jsm/controls/OrbitControls.js"]) {
    assert.ok(
      readFileSync(path.join(root, "public/machine/vendor/three-0.170.0", rel), "utf8").length > 1000,
      rel,
    );
  }
});

// Review 336, comment 2: the page is rebuilt from the machine skill (kit/template.html, lab-kit.js,
// scripts/inline.mjs). If those still name a CDN, regenerating would put it back and the CSP would
// block three.js, so they are held to the same rule as the served page.
const MACHINE_SOURCES = [
  "public/machine/goodai-machine.html",
  ".claude/skills/machine/kit/template.html",
  ".claude/skills/machine/kit/lab-kit.js",
  ".claude/skills/machine/scripts/inline.mjs",
];

test("the machine page and the skill that regenerates it reference no CDN host", () => {
  for (const f of MACHINE_SOURCES) {
    assert.ok(!CDN.test(readFileSync(path.join(root, f), "utf8")), `${f} references jsDelivr or unpkg`);
  }
});

test("the machine skill template imports three.js from the vendored copy", () => {
  const html = readFileSync(path.join(root, ".claude/skills/machine/kit/template.html"), "utf8");
  const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html)?.[1];
  assert.ok(map, "import map not found");
  const imports = JSON.parse(map).imports as Record<string, string>;
  for (const url of Object.values(imports)) {
    assert.ok(url.startsWith("/machine/vendor/three-0.170.0/"), url);
  }
});
