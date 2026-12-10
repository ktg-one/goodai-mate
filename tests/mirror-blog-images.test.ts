import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { isMedium, download, saveMap } from "../scripts/mirror-blog-images.mjs";
import { resolveBlogImageUrl } from "../lib/blog-images.ts";

const realFetch = globalThis.fetch;

describe("scripts/mirror-blog-images.mjs", () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("accepts only https Medium image hosts", () => {
    assert.equal(isMedium("https://miro.medium.com/v2/resize:fit:1600/1*a.png"), true);
    assert.equal(isMedium("https://cdn-images-1.medium.com/max/800/1*a.png"), true);
    assert.equal(isMedium("http://miro.medium.com/a.png"), false);
    assert.equal(isMedium("https://medium.com.evil.example/a.png"), false);
    assert.equal(isMedium("https://169.254.169.254/latest"), false);
    assert.equal(isMedium("https://user@miro.medium.com/a.png"), false);
    assert.equal(isMedium("https://miro.medium.com:8443/a.png"), false);
  });

  it("stores map keys with the same &amp; normalization localBlogImage looks up", () => {
    // The script keys the map by resolveBlogImageUrl(candidate); localBlogImage
    // normalizes &amp; the same way before its lookup.
    assert.equal(
      resolveBlogImageUrl("https://miro.medium.com/a.png?w=1&amp;q=2"),
      "https://miro.medium.com/a.png?w=1&q=2",
    );
  });

  it("refuses a Medium URL that redirects to an internal host, without fetching it", async () => {
    const seen: string[] = [];
    globalThis.fetch = (async (input: string | URL) => {
      seen.push(String(input));
      return new Response(null, { status: 302, headers: { location: "http://10.0.0.5/private.png" } });
    }) as typeof fetch;
    await assert.rejects(download("https://miro.medium.com/a.png"), /refused host/);
    assert.deepEqual(seen, ["https://miro.medium.com/a.png"]);
  });

  it("follows redirects that stay on Medium", async () => {
    const image = Buffer.alloc(2048, 1);
    globalThis.fetch = (async (input: string | URL) =>
      String(input).startsWith("https://miro.medium.com/")
        ? new Response(null, { status: 301, headers: { location: "https://cdn-images-1.medium.com/a.png" } })
        : new Response(image, { status: 200, headers: { "content-type": "image/png" } })) as typeof fetch;
    const buf = await download("https://miro.medium.com/a.png");
    assert.equal(buf.length, 2048);
  });

  it("merges concurrent map saves and leaves no temp or lock files", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "mirror-map-"));
    const mapPath = path.join(dir, "blog-image-map.json");
    await writeFile(mapPath, JSON.stringify({ old: "/images/blog/old.webp" }));
    await Promise.all([
      saveMap({ a: "/images/blog/a.webp" }, mapPath),
      saveMap({ b: "/images/blog/b.webp" }, mapPath),
    ]);
    assert.deepEqual(JSON.parse(await readFile(mapPath, "utf8")), {
      old: "/images/blog/old.webp",
      a: "/images/blog/a.webp",
      b: "/images/blog/b.webp",
    });
    assert.deepEqual(await readdir(dir), ["blog-image-map.json"]);
  });
});
