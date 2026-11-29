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
