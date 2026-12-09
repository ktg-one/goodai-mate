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

const RULE_WITH_OPTIONAL_LANGUAGE = new RegExp(
  `(?:={3,}|-{3,}|\\*{3,}|_{3,}|~{3,})(?:[ \t]*(?:${LANGUAGE_TOKENS.join("|")})(?=\\s|$))?`,
  "gi",
);

function stripFencedCode(text: string): string {
  let fence: string | undefined;
  return text.split(/\r?\n/).map((line) => {
    if (fence) {
      const closing = /^[ \t]*(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1];
      if (closing && closing[0] === fence[0] && closing.length >= fence.length) {
        fence = undefined;
      }
      return "";
    }

    // CMS excerpts can flatten a complete fence onto a single line.
    const withoutInlineFences = line.replace(
      /(?<!`)(`{3,})(?!`).*?(?<!`)\1`*|(?<!~)(~{3,})(?!~).*?(?<!~)\2~*/g,
      " ",
    );
    fence = /^[ \t]*(`{3,}|~{3,})/.exec(withoutInlineFences)?.[1];
    return fence ? "" : withoutInlineFences;
  }).join("\n");
}

function stripHtmlTags(text: string): string {
  return text
    .replace(/<\/?(?:address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|hr|li|main|nav|ol|p|pre|section|table|tbody|td|tfoot|th|thead|tr|ul)(?=[\s/>])[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "");
}

function cleanExcerptText(raw: string): string {
  let text = stripFencedCode(raw);

  // Remove inline code without crossing line boundaries
  text = text.replace(/`[^`\n]*`/g, "");

  // Remove triple quotes
  text = text.replace(/"""|'''/g, "");

  // Remove a language token only while its preceding rule is still present
  text = text.replace(RULE_WITH_OPTIONAL_LANGUAGE, " ");

  text = stripHtmlTags(text);

  // Remove Markdown image syntax whole (including broken forms: ![alt](url), !(url))
  text = text.replace(/!\[[^\]]*\]\([^)]+\)/g, "");
  text = text.replace(/!\([^)]+\)/g, "");

  // Remove recognized link chrome and keep ordinary parenthesized-link labels
  text = text.replace(/\b(?:Sitemap|Open in app|Sign up|Sign in|Write|Listen|Share)[ \t]*\(https?:\/\/[^)]+\)/gi, "");
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  text = text.replace(/\(https?:\/\/[^)\s]+\)/g, "");
  text = text.replace(/https?:\/\/[^\s]+/g, "");

  // Remove headings
  text = text.replace(/^#+[ \t]+.*$/gm, "");

  // Remove tables
  text = text.replace(/^\|.*\|$/gm, "");

  // Remove remaining markdown chars
  text = text.replace(/[*_`>#\[\]|]/g, "");

  // Drop a leading ! (from broken image syntax)
  text = text.replace(/^!\s*/, "");

  // Drop a leading byline token •.ktg or .ktg
  text = text.replace(/^•?\.ktg\s*/i, "");

  // Collapse whitespace
  text = text.replace(/\s+/g, " ").trim();

  return text;
}

function buildExcerptFromBody(body: string, title?: string): string {
  let text = stripFencedCode(body);

  // Strip headings without consuming the surrounding paragraph breaks
  text = text.replace(/^#+[ \t]+.*$/gm, "");

  text = text.replace(RULE_WITH_OPTIONAL_LANGUAGE, " ");

  // Remove triple quotes
  text = text.replace(/"""|'''/g, "");

  // Remove inline code
  text = text.replace(/`[^`\n]*`/g, "");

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

  const isImageLine = (line: string) => /^!?\[.*\]\(/.test(line) || /^https?:\/\/.*\.(png|jpg|jpeg|gif|webp|svg)/i.test(line);
  const isBylineLine = (line: string) => /^•?\.ktg\b/i.test(line) || /^by\s+/i.test(line);
  const isTitleLine = (line: string) => title && line.toLowerCase().replace(/[^\w\s]/g, "") === title.toLowerCase().replace(/[^\w\s]/g, "");
  const isMediumChrome = (line: string) => mediumChromePatterns.some((p) => p.test(line));

  const paragraphs = text.split(/\n[ \t]*\n/).map((paragraph) =>
    paragraph.split("\n").map((line) => line.trim()).filter(
      (line) => line && !isImageLine(line) && !isBylineLine(line) && !isTitleLine(line) && !isMediumChrome(line)
    ).join("\n")
  ).filter(Boolean);

  // Select a paragraph before collapsing whitespace in cleanExcerptText.
  return paragraphs.find((paragraph) => paragraph.split(/\s+/).length >= 8) || paragraphs[0] || "";
}

/**
 * True when an excerpt ending in an attached ellipsis was cut inside a word.
 * The text alone cannot tell "automat…" (cut) from "never touch…" (an
 * authored teaser), so ask the body: the last word is a cut when the body has
 * it only as the start of a longer word, and whole when the body has it whole.
 * A word the body lacks entirely is treated as authored and kept.
 */
function endsMidWord(cleaned: string, bodyText: string): boolean {
  const ellipsis = /(?:\.\.\.|…)$/.exec(cleaned);
  if (!ellipsis) return false;
  const word = /([\p{L}\p{N}]+)$/u.exec(cleaned.slice(0, ellipsis.index))?.[1];
  if (!word || !bodyText) return false;
  // word holds only letters and digits, so it is safe inside a RegExp as is
  if (new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`, "iu").test(bodyText)) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${word}[\\p{L}\\p{N}]`, "iu").test(bodyText);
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
  const rawExcerpt = String(cells.excerpt || cells.seoDescription || "");
  let cleaned = cleanExcerptText(rawExcerpt);
  const bodyText = body ? cleanExcerptText(body) : "";

  // Rebuild from body if no summary was supplied or the supplied text is damaged
  if (body && (!rawExcerpt || shouldRebuildFromBody(rawExcerpt, cleaned, title, bodyText))) {
    const bodyExcerpt = buildExcerptFromBody(body, title);
    cleaned = cleanExcerptText(bodyExcerpt);
  }

  const excerpt = capAtWords(cleaned, 170);
  const wordCount = body.trim().split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(2, Math.round(wordCount / 220));
  const coverImage = resolveCmsImageUrl(cells.featuredMedia ?? cells.coverImage, body, baseUrl);

  const seoSource = cells.seoDescription ? String(cells.seoDescription) : "";
  let seoCleaned = seoSource ? cleanExcerptText(seoSource) : cleaned;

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
