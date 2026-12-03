import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

test("sketchbookDocument.js holds no template-author content or missing images (L2)", () => {
  const src = read("src/shaders/sketchbook/sketchbookDocument.js");
  for (const banned of [
    "designcode.io",
    "Meng To",
    "mengto",
    "aura.build",
    "dreamcut.ai",
    "bloom.png",
    "botany-left.png",
    "botany-right.png",
    "divider.png",
  ]) {
    assert.ok(!src.includes(banned), `sketchbookDocument.js still contains ${banned}`);
  }
});

test("the home page gates the sketchbook behind one named flag (L1)", () => {
  const page = read("app/page.tsx");
  assert.match(page, /const SHOW_PERTH_SKETCHBOOK = (true|false);/);
  assert.match(page, /\{SHOW_PERTH_SKETCHBOOK && <PerthSketchbook \/>\}/);
});
