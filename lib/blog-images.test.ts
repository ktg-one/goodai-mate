import test from "node:test";
import assert from "node:assert/strict";
import { localBlogImage } from "./blog-images.ts";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const map = JSON.parse(readFileSync(new URL("./blog-image-map.json", import.meta.url), "utf8"));
const firstUrl = Object.keys(map)[0];
const firstLocal = map[firstUrl];

test("mapped URL returns its local path", () => {
  assert.equal(localBlogImage(firstUrl), firstLocal);
});

test("unmapped URL returns the input unchanged", () => {
  const unknown = "https://cdn-images-1.medium.com/max/1024/1*nope.png";
  assert.equal(localBlogImage(unknown), unknown);
});

test("the mirror saves a normalized proxy target even after another image fails conversion", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "blog-image-mirror-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const raw = "https://miro.medium.com/photo.png?w=100&amp;amp;h=100&amp;amp;q=75";
  const canonical = "https://miro.medium.com/photo.png?w=100&h=100&q=75";
  const proxy = "https://www.ktg.one/_next/image?url=" + encodeURIComponent(raw);
  const corrupt = "https://miro.medium.com/corrupt.png";
  const endpoint = "https://cms.example.test/posts";
  const image = new URL(`../public${firstLocal}`, import.meta.url);
  const preload = join(root, "mock-fetch.mjs");
  writeFileSync(preload, `
    import { readFileSync } from "node:fs";
    globalThis.fetch = async (url) => {
      if (url === ${JSON.stringify(endpoint)}) {
        return Response.json({ entries: [
          { cells: { featuredMedia: ${JSON.stringify(corrupt)} } },
          { cells: { featuredMedia: ${JSON.stringify(proxy)} } },
        ] });
      }
      if (url === ${JSON.stringify(corrupt)}) {
        return new Response(new Uint8Array(2048), { headers: { "content-type": "image/png" } });
      }
      if (url !== ${JSON.stringify(canonical)}) throw new Error("Unexpected URL: " + url);
      return new Response(readFileSync(new URL(${JSON.stringify(image.href)})), {
        headers: { "content-type": "image/webp" },
      });
    };
  `);
  const script = new URL("../scripts/mirror-blog-images.mjs", import.meta.url);
  const result = spawnSync(process.execPath, ["--import", pathToFileURL(preload).href, fileURLToPath(script)], {
    cwd: root,
    env: { ...process.env, INSTATIC_BLOG_IMAGES_URL: endpoint },
    encoding: "utf8",
  });
  assert.equal(result.status, 1, result.stderr + result.stdout);
  assert.match(result.stdout, /1 mirrored, 0 reused, 1 failed/);
  assert.ok(result.stdout.includes(`FAILED: ${corrupt}`));

  for (const file of ["blog-images.ts", "blog-image-url.ts"]) {
    copyFileSync(new URL(file, import.meta.url), join(root, "lib", file));
  }
  const generated = JSON.parse(readFileSync(join(root, "lib", "blog-image-map.json"), "utf8"));
  const localPath = generated[canonical];
  assert.match(localPath, /^\/images\/blog\//);
  assert.ok(existsSync(join(root, "public", localPath)));
  const { localBlogImage: lookup } = await import(pathToFileURL(join(root, "lib", "blog-images.ts")).href);
  assert.equal(lookup(raw), localPath);
});

test("empty input is returned as-is", () => {
  assert.equal(localBlogImage(""), "");
});

test("every mapped image is a local /images/blog path that exists in public/", () => {
  for (const [remote, local] of Object.entries(map as Record<string, string>)) {
    assert.match(remote, /^https:\/\//, `map key must be a remote URL: ${remote}`);
    assert.match(local, /^\/images\/blog\/[0-9a-f]+\.webp$/, `bad local path ${local}`);
    const file = new URL(`../public${local}`, import.meta.url);
    assert.ok(existsSync(file), `missing file for ${local}`);
  }
});

test("posts whose image is another remote URL, a site path or a bare asset id pass through unchanged", () => {
  for (const value of ["https://example.com/pic.png", "/uploads/a.png", "asset-123"]) {
    assert.equal(localBlogImage(value), value);
  }
});

test("Object prototype keys are not treated as mapped images", () => {
  assert.equal(localBlogImage("constructor"), "constructor");
  assert.equal(localBlogImage("__proto__"), "__proto__");
});
