/** Shared Open Graph / Twitter defaults so per-route metadata does not drop root images. */

export const SITE_NAME = "Good'Ai";
export const OG_LOCALE = "en_AU";
export const OG_IMAGE = {
  url: "/images/coastal-phone.webp",
  width: 1536,
  height: 1024,
  alt: "Good'Ai — Good work. More life.",
} as const;

export const ogDefaults = {
  siteName: SITE_NAME,
  locale: OG_LOCALE,
  type: "website" as const,
  images: [OG_IMAGE],
};

export const twitterDefaults = {
  card: "summary_large_image" as const,
  images: [OG_IMAGE.url],
};

/** The one place the site's public base URL lives. www is the host that returns 200 (apex 308-redirects to it). */
export const SITE_URL = "https://www.goodai.au";
/** Bare brand domain for visible copy (the text people read stays "goodai.au"). */
export const SITE_DOMAIN = "goodai.au";

export function buildRobots() {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

type SitemapEntry = {
  url: string;
  lastModified: Date;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
};

/** lastmod: blog posts use their publish date; everything else uses `now` (no per-page date exists in code). */
export function buildSitemap(
  services: readonly { slug: string }[],
  posts: readonly { slug: string; publishDate?: string | null }[],
  now: Date,
): SitemapEntry[] {
  const core: SitemapEntry[] = [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/admin-engine`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
  const svc = services.map((s) => ({
    url: `${SITE_URL}/services/${s.slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));
  const blog = posts.map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}`,
    lastModified: p.publishDate ? new Date(p.publishDate) : now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [...core, ...svc, ...blog];
}
