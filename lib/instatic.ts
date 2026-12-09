import { resolveBlogImageUrl } from "./blog-images.ts";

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

/** The CMS posts endpoint, shared with scripts/mirror-blog-images.mjs. */
export function getInstaticPostsEndpoint(baseUrl: string = getInstaticBaseUrl()): string {
  return `${baseUrl}/admin/api/cms/plugins/goodai.content-api/runtime/posts`;
}

const LANGUAGE_TOKENS = [
  "python3",
  "python",
  "bash",
  "sh",
  "zsh",
  "fish",
  "json",
  "yaml",
  "yml",
  "toml",
  "xml",
  "html",
  "css",
  "js",
  "ts",
  "jsx",
  "tsx",
  "go",
  "rs",
  "rb",
  "py",
  "java",
  "kt",
  "swift",
  "php",
  "sql",
  "dockerfile",
  "makefile",
  "nginx",
  "apache",
  "conf",
  "ini",
  "env",
  "txt",
  "md",
  "markdown",
];

// Stripped fences and rule runs leave this marker behind, so a language token
// is removed only where markup exposed it ("=== python", "```bash"), never
// when the same word is ordinary prose ("Go further", "the env file").
const STRIPPED = "\u0000";
const EXPOSED_LANGUAGE_TOKEN = new RegExp(`${STRIPPED}\\s*(?:${LANGUAGE_TOKENS.join("|")})\\b`, "gi");

function stripHtmlTags(text: string): string {
  return text
    .replace(/<\/?(?:address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|hr|li|main|nav|ol|p|pre|section|table|tbody|td|tfoot|th|thead|tr|ul)(?=[\s/>])[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "");
}

function cleanExcerptText(raw: string): string {
  let text = raw;

  // Remove fenced code blocks (```...``` or ~~~...~~~) - whole blocks
  text = text.replace(/```[\s\S]*?```/g, STRIPPED);
  text = text.replace(/~~~[\s\S]*?~~~/g, STRIPPED);

  // Unclosed fences and rule character runs (3+ of `, =, -, *, _, ~) anywhere
  text = text.replace(/`{3,}|={3,}|-{3,}|\*{3,}|_{3,}|~{3,}/g, STRIPPED);

  // Remove inline code (`...`)
  text = text.replace(/`[^`]*`/g, "");

  // Remove triple quotes
  text = text.replace(/"""|'''/g, "");

  // Remove a bare language token only where a stripped fence or rule exposed it
  text = text.replace(EXPOSED_LANGUAGE_TOKEN, " ");
  text = text.split(STRIPPED).join(" ");

  text = stripHtmlTags(text);

  // Remove Markdown image syntax whole (including broken forms: ![alt](url), !(url))
  text = text.replace(/!\[[^\]]*\]\([^)]+\)/g, "");
  text = text.replace(/!\([^)]+\)/g, "");

  // Link markdown (keep link text) before any URL removal, so the bare-URL pass
  // cannot eat the link's closing parenthesis and leave punctuation behind
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Remove Name(url) link leftovers (e.g., Sitemap(...), Open in app(...))
  text = text.replace(/[A-Za-z][A-Za-z0-9\s]*\(https?:\/\/[^)]+\)/g, "");

  // Remove bare URLs
  text = text.replace(/https?:\/\/[^\s]+/g, "");

  // Remove headings
  text = text.replace(/^#+\s+.*$/gm, "");

  // Remove tables
  text = text.replace(/^\|.*\|$/gm, "");

  // Remove remaining markdown chars
  text = text.replace(/[*_`>#\[\]|]/g, "");

  // Drop a leading ! (from broken image syntax)
  text = text.replace(/^\s*!\s*/, "");

  // Drop a leading byline token •.ktg or .ktg
  text = text.replace(/^\s*•?\.ktg\s*/i, "");

  // Collapse whitespace
  text = text.replace(/\s+/g, " ").trim();

  return text;
}

function buildExcerptFromBody(body: string, title?: string): string {
  let text = body;

  // Strip fenced code blocks whole
  text = text.replace(/```[\s\S]*?```/g, "");
  text = text.replace(/~~~[\s\S]*?~~~/g, "");

  // Strip headings
  text = text.replace(/^#+\s+.*$/gm, "");

  // Strip rule lines (standalone lines of =, -, *, _, ~)
  text = text.replace(/^[ \t]*(?:={3,}|-{3,}|\*{3,}|_{3,}|~{3,})[ \t]*$/gm, "");

  // Remove triple quotes
  text = text.replace(/"""|'''/g, "");

  // Remove inline code
  text = text.replace(/`[^`]*`/g, "");

  text = stripHtmlTags(text);

  // Remove image markdown
  text = text.replace(/!\[[^\]]*\]\([^)]+\)/g, "");
  text = text.replace(/!\([^)]+\)/g, "");

  // Remove link markdown (keep link text)
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Remove tables
  text = text.replace(/^\|.*\|$/gm, "");

  // Remove remaining markdown chars
  text = text.replace(/[*_`>#\[\]|]/g, "");

  const mediumChromePatterns = [
    /^Sitemap/i,
    /^Open in app/i,
    /^Sign up/i,
    /^Sign in/i,
    /^Write$/i,
    /^Listen$/i,
    /^Share$/i,
  ];
  const normalizedTitle = title ? title.toLowerCase().replace(/[^\w\s]/g, "") : "";

  const isImageLine = (line: string) => /^!?\[.*\]\(/.test(line) || /^https?:\/\/.*\.(png|jpg|jpeg|gif|webp|svg)/i.test(line);
  const isBylineLine = (line: string) => /^•?\.ktg\b/i.test(line) || /^by\s+/i.test(line);
  const isTitleLine = (line: string) => normalizedTitle !== "" && line.toLowerCase().replace(/[^\w\s]/g, "") === normalizedTitle;
  const isMediumChrome = (line: string) => mediumChromePatterns.some((p) => p.test(line));
  const keep = (line: string) =>
    !isImageLine(line) && !isBylineLine(line) && !isTitleLine(line) && !isMediumChrome(line);

  // Line breaks survive until the line filters run, so a byline or Medium
  // chrome line is dropped on its own instead of taking the prose with it.
  // Paragraphs are split on blank lines; whitespace collapses only afterwards.
  const paragraphs = text
    .split(/\n[ \t]*\n/)
    .map((para) =>
      para
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter((line) => line !== "" && keep(line))
        .join(" ")
        .trim(),
    )
    .filter(Boolean);

  // First paragraph with at least 8 words
  for (const para of paragraphs) {
    if (para.split(/\s+/).filter(Boolean).length >= 8) return para;
  }

  // Fallback: first non-empty paragraph
  return paragraphs[0] || "";
}

/**
 * True when an excerpt ending in an ellipsis was cut inside a word. The text
 * alone cannot tell "automat…" (cut) from "and more…" (an authored teaser);
 * the body can: it is a cut when the body continues the stem with a letter.
 */
function endsMidWord(cleaned: string, bodyText: string): boolean {
  const match = /(?:\.\.\.|…)$/.exec(cleaned);
  if (!match || !bodyText) return false;
  const stem = cleaned.slice(0, match.index);
  if (!/[\p{L}\p{N}]$/u.test(stem)) return false;
  // Compare the tail of the stem so a different lead-in still lines up
  const tail = stem.slice(-40).toLowerCase();
  const haystack = bodyText.toLowerCase();
  for (let at = haystack.indexOf(tail); at !== -1; at = haystack.indexOf(tail, at + 1)) {
    if (/[\p{L}\p{N}]/u.test(haystack.charAt(at + tail.length))) return true;
  }
  return false;
}

function shouldRebuildFromBody(original: string, cleaned: string, title: string | undefined, bodyText: string): boolean {
  if (original.length === 0) return false;
  const lossRatio = (original.length - cleaned.length) / original.length;
  if (lossRatio > 0.2) return true;
  if (endsMidWord(cleaned, bodyText)) return true;
  // Rebuild if cleaned excerpt is shorter than 60 characters AND something was actually cleaned
  // (avoids rebuilding valid but short CMS excerpts)
  if (lossRatio > 0 && cleaned.length < 60) return true;
  // Rebuild if cleaned excerpt repeats the post title (case-insensitive, ignoring punctuation)
  if (title) {
    const normalizedTitle = title.toLowerCase().replace(/[^\w\s]/g, "");
    const normalizedCleaned = cleaned.toLowerCase().replace(/[^\w\s]/g, "");
    if (normalizedCleaned.includes(normalizedTitle) && normalizedTitle.length > 3) return true;
  }
  // Rebuild if cleaned excerpt starts with a URL, !, or •
  if (/^https?:\/\//.test(cleaned)) return true;
  if (/^!/.test(cleaned)) return true;
  if (/^•/.test(cleaned)) return true;
  return false;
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

  let candidate = rawMedia ? resolveBlogImageUrl(rawMedia) : null;
  if (!candidate) {
    const pattern = /!\[[^\]]*\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g;
    for (const match of body.matchAll(pattern)) {
      if (match[1]) {
        const resolved = resolveBlogImageUrl(match[1]);
        if (resolved) {
          candidate = resolved;
          break;
        }
      }
    }
  }
  if (!candidate) return null;
  if (candidate.startsWith("/admin/") || candidate.startsWith("/uploads/")) {
    return `${baseUrl}${candidate}`;
  }
  return candidate;
}

function capAtWords(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const truncated = text.slice(0, maxLen - 1).trimEnd();
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > 0) {
    return `${truncated.slice(0, lastSpace)}…`;
  }
  return `${truncated}…`;
}

export function normalizePost(entry: InstaticEntry<InstaticPostCells>, baseUrl: string): BlogPost {
  const cells = entry.cells ?? {};
  const title = String(cells.title || entry.slug || "Untitled");
  const body = String(cells.body || "");
  const rawExcerpt = String(cells.excerpt || cells.seoDescription || body);
  let cleaned = cleanExcerptText(rawExcerpt);
  const bodyText = body ? cleanExcerptText(body) : "";

  // Rebuild from body if cleaning lost too much or ends mid-word
  if (shouldRebuildFromBody(rawExcerpt, cleaned, title, bodyText) && body) {
    const bodyExcerpt = buildExcerptFromBody(body, title);
    cleaned = cleanExcerptText(bodyExcerpt);
  }

  const excerpt = capAtWords(cleaned, 170);
  const wordCount = body.trim().split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(2, Math.round(wordCount / 220));
  const coverImage = resolveCmsImageUrl(cells.featuredMedia ?? cells.coverImage, body, baseUrl);

  const seoSource = cells.seoDescription ? String(cells.seoDescription) : cleaned;
  let seoCleaned = cleanExcerptText(seoSource);

  // Rebuild seoDescription from body if needed
  if (shouldRebuildFromBody(seoSource, seoCleaned, title, bodyText) && body) {
    const bodyExcerpt = buildExcerptFromBody(body, title);
    seoCleaned = cleanExcerptText(bodyExcerpt);
  }

  const seoDescription = capAtWords(seoCleaned, 155);

  return {
    id: entry.id,
    slug: String(entry.slug || cells.slug || ""),
    title,
    body,
    excerpt,
    seoTitle: String(cells.seoTitle || title),
    seoDescription,
    author: String(cells.author || "Good'Ai"),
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
  const endpoint = getInstaticPostsEndpoint(baseUrl);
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
