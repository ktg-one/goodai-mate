export interface InstaticPostCells {
  title?: string;
  slug?: string;
  body?: string;
  excerpt?: string;
  seoTitle?: string;
  seoDescription?: string;
  author?: string;
  category?: string;
  publishDate?: string;
  featuredMedia?: string | { url?: string; src?: string } | null;
  coverImage?: string | { url?: string; src?: string } | null;
}

export interface InstaticEntry<TCells = Record<string, unknown>> {
  id: string;
  tableSlug: string;
  slug: string;
  status: string;
  cells: TCells;
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string | null;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  body: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  author: string;
  category: string;
  publishDate: string;
  coverImage: string | null;
  readMinutes: number;
}

const DEFAULT_INSTATIC_URL = "https://ktg-nas.blowfish-snares.ts.net";

export function getInstaticBaseUrl(): string {
  const raw =
    process.env.INSTATIC_URL ||
    process.env.NEXT_PUBLIC_INSTATIC_URL ||
    DEFAULT_INSTATIC_URL;
  return raw.replace(/\/+$/, "");
}

function cleanExcerptText(raw: string): string {
  return raw
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#+\s+.*$/gm, "")
    .replace(/^\|.*\|$/gm, "")
    .replace(/={3,}|-{3,}|\*{3,}/g, " ")
    .replace(/[*_`>#\[\]|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isUsableImageUrl(value: string): boolean {
  if (!value || value.includes("hostingersite.com")) return false;
  if (/^\/images\/(book|scroll)\//i.test(value)) return false;
  return /^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value);
}

function resolveCmsImageUrl(
  media: string | { url?: string; src?: string } | null | undefined,
  body: string,
  baseUrl: string,
): string | null {
  let rawMedia = "";
  if (typeof media === "string" && media.trim()) {
    rawMedia = media.trim();
  } else if (media && typeof media === "object") {
    rawMedia = String(media.url || media.src || "").trim();
  }

  let candidate = isUsableImageUrl(rawMedia) ? rawMedia : "";
  if (!candidate) {
    const pattern = /!\[[^\]]*\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g;
    for (const match of body.matchAll(pattern)) {
      if (match[1] && isUsableImageUrl(match[1])) {
        candidate = match[1];
        break;
      }
    }
  }
  if (!candidate) return null;
  if (candidate.startsWith("/admin/") || candidate.startsWith("/uploads/")) {
    return `${baseUrl}${candidate}`;
  }
  return candidate;
}

export function normalizePost(entry: InstaticEntry<InstaticPostCells>, baseUrl: string): BlogPost {
  const cells = entry.cells ?? {};
  const title = String(cells.title || entry.slug || "Untitled");
  const body = String(cells.body || "");
  const rawExcerpt = String(cells.excerpt || cells.seoDescription || body);
  const cleaned = cleanExcerptText(rawExcerpt);
  const excerpt = cleaned.length > 170 ? `${cleaned.slice(0, 167).trimEnd()}…` : cleaned;
  const wordCount = body.trim().split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(2, Math.round(wordCount / 220));
  const coverImage = resolveCmsImageUrl(cells.featuredMedia ?? cells.coverImage, body, baseUrl);

  return {
    id: entry.id,
    slug: String(entry.slug || cells.slug || ""),
    title,
    body,
    excerpt,
    seoTitle: String(cells.seoTitle || title),
    seoDescription: String(cells.seoDescription || excerpt),
    author: String(cells.author || "Good’Ai"),
    category: String(cells.category || "Blog"),
    publishDate: String(
      cells.publishDate ||
        (entry.publishedAt ? entry.publishedAt.slice(0, 10) : "")
    ),
    coverImage,
    readMinutes,
  };
}

const FETCH_TIMEOUT_MS = 5000;

/** Strict fetch: throws on timeout, network error, non-OK status or a bad body. */
export async function fetchPublishedPosts(
  fetchImpl: typeof fetch = fetch
): Promise<BlogPost[]> {
  const baseUrl = getInstaticBaseUrl();
  const endpoint = `${baseUrl}/admin/api/cms/plugins/goodai.content-api/runtime/posts`;
  const res = await fetchImpl(endpoint, {
    method: "GET",
    headers: { Accept: "application/json" },
    next: { revalidate: 60, tags: ["instatic-posts"] },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`CMS HTTP ${res.status}`);
  const data = (await res.json()) as {
    entries?: Array<InstaticEntry<InstaticPostCells>>;
  };
  if (!Array.isArray(data.entries)) throw new Error("CMS response has no entries array");
  return data.entries
    .filter((entry) => Boolean(entry.slug || entry.cells?.slug))
    .map((entry) => normalizePost(entry, baseUrl));
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  try {
    return await fetchPublishedPosts();
  } catch (error) {
    // A down CMS must not fail `next build`. At runtime, rethrow so ISR keeps
    // the last good page instead of caching an empty blog or a 404.
    if (process.env.NEXT_PHASE === "phase-production-build") return [];
    throw error;
  }
}

export async function getPublishedPostBySlug(
  slug: string
): Promise<BlogPost | undefined> {
  const posts = await getPublishedPosts();
  return posts.find((post) => post.slug === slug);
}
