#!/usr/bin/env node
// Mirrors every remote Medium blog image into public/images/blog as WebP and
// writes lib/blog-image-map.json. Safe to re-run: existing files are reused.
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, stat, rename, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { normalizeBlogImageUrl } from "../lib/blog-image-url.ts";
import { resolveBlogImageUrl } from "../lib/blog-images.ts";
import { getInstaticPostsEndpoint } from "../lib/instatic.ts";

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public", "images", "blog");
const MAP_PATH = path.join(ROOT, "lib", "blog-image-map.json");
// Same CMS as the site (INSTATIC_URL); INSTATIC_BLOG_IMAGES_URL still overrides
// with a full posts URL.
const ENDPOINT = process.env.INSTATIC_BLOG_IMAGES_URL || getInstaticPostsEndpoint();
const MAX_REDIRECTS = 5;
const LOCK_WAIT_MS = 30_000;
const LOCK_STALE_MS = 120_000;
const MAX_WIDTH = 1600;
const MIN_BYTES = 1024;

async function fetchPosts() {
  const res = await fetch(ENDPOINT, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`posts fetch failed: HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.entries) ? data.entries : [];
}

function collectUrls(entry) {
  const urls = new Set();
  const cells = entry.cells ?? {};
  const add = (v) => {
    if (typeof v === "string" && v.trim()) urls.add(v.trim());
    if (v && typeof v === "object") {
      add(v.url);
      add(v.src);
    }
  };
  add(cells.featuredMedia);
  add(cells.coverImage);
  if (typeof cells.body === "string") {
    for (const m of cells.body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) urls.add(m[1]);
    for (const m of cells.body.matchAll(/<img[^>]+\s+src=["']([^"']+)["']/gi)) urls.add(m[1]);
  }
  return urls;
}

// Every URL the script fetches, the first and each redirect hop, must be an
// https URL on a public Medium image host. Anything else (an internal host, an
// IP, plain http) is refused, so a redirect cannot pull a private image into
// public/.
export function isMedium(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      (parsed.port === "" || parsed.port === "443") &&
      (host === "medium.com" || host.endsWith(".medium.com"))
    );
  } catch {
    return false;
  }
}

function lastSegment(url) {
  const seg = url.split("/").pop() || "";
  return seg;
}

function sha1Hex16(url) {
  return createHash("sha1").update(url).digest("hex").slice(0, 16);
}

export async function download(url) {
  let current = url;
  let res;
  for (let hop = 0; ; hop++) {
    if (!isMedium(current)) throw new Error(`refused host: ${current}`);
    res = await fetch(current, { redirect: "manual" });
    if (res.status < 300 || res.status >= 400) break;
    const location = res.headers.get("location");
    if (!location) throw new Error(`HTTP ${res.status} without Location`);
    if (hop >= MAX_REDIRECTS) throw new Error("too many redirects");
    current = new URL(location, current).href;
  }
  if (res.url && res.url !== current && !isMedium(res.url)) {
    throw new Error(`refused final URL: ${res.url}`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < MIN_BYTES) throw new Error(`too small (${buf.length} bytes)`);
  if (!ct.startsWith("image/")) throw new Error(`not an image (${ct || "none"})`);
  return buf;
}

async function loadMap(mapPath = MAP_PATH) {
  try {
    const raw = await readFile(mapPath, "utf8");
    const json = JSON.parse(raw);
    return json && typeof json === "object" ? json : {};
  } catch {
    return {};
  }
}

async function acquireLock(lockPath) {
  const started = Date.now();
  for (;;) {
    try {
      await mkdir(lockPath); // atomic: fails if another run holds it
      return;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      const age = Date.now() - (await stat(lockPath).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs;
      if (age > LOCK_STALE_MS) {
        await rm(lockPath, { recursive: true, force: true });
        continue;
      }
      if (Date.now() - started > LOCK_WAIT_MS) {
        throw new Error(`map is locked by another run (${lockPath})`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}

// Under a lock, re-read the latest map, apply only this run's updates, and
// write to a temp file renamed over the map. Concurrent runs keep each
// other's entries, and an interrupted write never leaves half a JSON file.
export async function saveMap(updates, mapPath = MAP_PATH) {
  const lockPath = `${mapPath}.lock`;
  await mkdir(path.dirname(mapPath), { recursive: true });
  await acquireLock(lockPath);
  try {
    const merged = { ...(await loadMap(mapPath)), ...updates };
    const tmp = `${mapPath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, JSON.stringify(merged, null, 2) + "\n", "utf8");
    await rename(tmp, mapPath);
  } finally {
    await rm(lockPath, { recursive: true, force: true });
  }
}

async function main() {
  const entries = await fetchPosts();
  const map = await loadMap();
  const updates = {};
  let mirrored = 0;
  let reused = 0;
  const failed = [];

  const targets = new Set();
  for (const entry of entries) {
    for (const candidate of collectUrls(entry)) {
      const resolved = resolveBlogImageUrl(candidate);
      if (!resolved) continue;
      const url = normalizeBlogImageUrl(resolved);
      if (isMedium(url)) targets.add(url);
    }
  }

  for (const url of targets) {
    const key = sha1Hex16(url);
    const file = `${key}.webp`;
    const rel = `/images/blog/${file}`;
    const dest = path.join(PUBLIC_DIR, file);

    if (map[url] === rel && existsSync(dest)) {
      try {
        if ((await stat(dest)).size > MIN_BYTES) {
          reused++;
          continue;
        }
      } catch {
        // fall through and re-mirror
      }
    }

    let buf;
    try {
      buf = await download(url);
    } catch {
      const seg = lastSegment(url);
      if (seg) {
        const fallback = `https://miro.medium.com/v2/resize:fit:1600/${seg}`;
        try {
          buf = await download(fallback);
        } catch {
          failed.push(url);
          continue;
        }
      } else {
        failed.push(url);
        continue;
      }
    }

    let webp;
    try {
      webp = await sharp(buf)
        .resize({ width: MAX_WIDTH, withoutAnimation: true })
        .webp()
        .toBuffer();
    } catch {
      failed.push(url);
      continue;
    }
    await mkdir(PUBLIC_DIR, { recursive: true });
    await writeFile(dest, webp);
    updates[url] = rel;
    mirrored++;
  }

  if (Object.keys(updates).length > 0) await saveMap(updates);
  console.log(
    `mirror-blog-images: ${mirrored} mirrored, ${reused} reused, ${failed.length} failed (of ${targets.size} targets)`,
  );
  for (const url of failed) console.log(`  FAILED: ${url}`);
  if (failed.length > 0) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error("mirror-blog-images error:", err);
    process.exit(1);
  });
}
