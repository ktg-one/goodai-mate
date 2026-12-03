import imageMap from "./blog-image-map.json" with { type: "json" };

// Remote post images (Medium CDN) that were mirrored into public/images/blog.
// Anything not in the map (other hosts, bare asset IDs, new posts) passes
// through unchanged, so a post whose image is a remote URL still renders.
const map: Record<string, string> = imageMap;

function normalize(url: string): string {
  return url.replace(/&amp;/g, "&");
}

export function localBlogImage(url: string): string {
  if (!url) return url;
  const cleaned = normalize(url).trim();
  if (!cleaned) return url;
  return Object.hasOwn(map, cleaned) ? map[cleaned] : url;
}

const KTG_ONE_HOST_RE = /^(?:[^.]+\.)?ktg\.one$/i;
const FORBIDDEN_SITE_ASSET_RE = /^\/images\/(book|scroll)\//i;
const UNSAFE_SITE_PATH_RE = /[\\\u0000-\u0020\u007f]/;

/**
 * Normalizes a blog image URL: unwraps defunct `ktg.one` Next image proxies
 * directly to their target URL (e.g. `lawngreen-mallard-558077.hostingersite.com`),
 * rejects dead `ktg.one` pages and non-URL bare media IDs, and keeps valid http(s)
 * or safe site-relative image paths.
 */
export function resolveBlogImageUrl(raw: string): string | null {
  let value = normalize(raw).trim();
  if (!value) return null;

  if (/^https?:\/\//i.test(value)) {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      return null;
    }

    if (KTG_ONE_HOST_RE.test(parsed.hostname)) {
      if (parsed.pathname !== "/_next/image" && parsed.pathname !== "/next/image") {
        return null;
      }
      const inner = parsed.searchParams.get("url")?.trim() || "";
      if (!inner || !/^https?:\/\//i.test(inner)) return null;
      try {
        const innerUrl = new URL(inner);
        if (KTG_ONE_HOST_RE.test(innerUrl.hostname)) return null;
        if (FORBIDDEN_SITE_ASSET_RE.test(innerUrl.pathname)) return null;
      } catch {
        return null;
      }
      value = inner;
    }
  }

  if (FORBIDDEN_SITE_ASSET_RE.test(value)) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^\/(?!\/)/.test(value) && !UNSAFE_SITE_PATH_RE.test(value)) return value;
  return null;
}
