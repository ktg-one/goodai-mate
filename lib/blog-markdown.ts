// Pure markdown-to-blocks parser for blog bodies. No React, so node:test can load it.
// Output is data only: text fields are raw strings that the page renders as React text
// (React escapes them), and links are limited to http(s) and site-relative paths.

import { resolveBlogImageUrl } from "./blog-images.ts";

export type Block =
  | { type: "p"; text: string }
  | { type: "h2" | "h3" | "h4"; text: string }
  | { type: "quote"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "code"; text: string }
  | { type: "rule" }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "image"; alt: string; src: string };

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong" | "em" | "code"; text: string }
  | { type: "link"; text: string; href: string; external: boolean };

const IMAGE_RE = /^!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)$/;
const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const UL_RE = /^[-*]\s+/;
// CommonMark: a marker is 1 to 9 digits, a dot and a space. Only "1." may interrupt a paragraph.
const OL_RE = /^(\d{1,9})\.\s+/;
const OL_INTERRUPT_RE = /^1\.\s+/;
const YEAR_RE = /^\d{4}\.\s+/;

// A line opening a block with "2024. " is prose, not a list, unless the next line is "2025. ".
function isListStart(lines: string[], i: number): boolean {
  const t = lines[i].trim();
  const n = OL_RE.exec(t);
  if (!n) return false;
  if (!YEAR_RE.test(t)) return true;
  const next = i + 1 < lines.length ? OL_RE.exec(lines[i + 1].trim()) : null;
  return next !== null && Number(next[1]) === Number(n[1]) + 1;
}

const SITE_ORIGIN = "https://www.goodai.au";

// A site-relative target is safe only if it resolves to our own origin. Browsers treat "\" as "/"
// in special URLs, so "/\evil.example" would leave the site; reject backslashes, whitespace and
// control characters outright, then check the resolved origin as the backstop.
function isSafeSitePath(target: string): boolean {
  if (!target.startsWith("/") || /[\\\u0000-\u0020\u007f]/.test(target)) return false;
  try {
    return new URL(target, SITE_ORIGIN).origin === SITE_ORIGIN;
  } catch {
    return false;
  }
}

export function parseInline(text: string): Inline[] {
  const cleaned = text.replace(/\\\*/g, "*");
  const nodes: Inline[] = [];
  const tokenRe = /(\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(cleaned)) !== null) {
    if (match.index > lastIndex) nodes.push({ type: "text", text: cleaned.slice(lastIndex, match.index) });
    if (match[2] !== undefined) {
      nodes.push({ type: "strong", text: match[2].trim() });
    } else if (match[3] !== undefined) {
      nodes.push({ type: "em", text: match[3].trim() });
    } else if (match[4] !== undefined) {
      nodes.push({ type: "code", text: match[4] });
    } else if (match[5] !== undefined && match[6] !== undefined) {
      const href = match[6];
      if (!/^https?:\/\//.test(href) && !isSafeSitePath(href)) {
        // protocol-relative, backslash or off-origin target: keep it as plain text
        nodes.push({ type: "text", text: match[0] });
      } else {
        nodes.push({ type: "link", text: match[5], href, external: /^https?:\/\//.test(href) });
      }
    }
    lastIndex = tokenRe.lastIndex;
  }
  if (lastIndex < cleaned.length) nodes.push({ type: "text", text: cleaned.slice(lastIndex) });
  return nodes;
}

function normalizeRawMarkdown(raw: string, postTitle: string): string {
  let text = raw.replace(/\r\n/g, "\n");
  text = text.replace(/\n*={3,}\s*Curated by[\s\S]*$/i, "");
  text = text.replace(/([-=*]{3,})(#{1,4}\s+)/g, "$1\n\n$2");
  const lines = text.split("\n");
  if (lines.length > 0 && lines[0].trim().replace(/^#+\s*/, "").toLowerCase() === postTitle.trim().toLowerCase()) {
    lines.shift();
  }
  return lines.join("\n").trim();
}

function isRuleLine(trimmed: string): boolean {
  return /^(?:[-*_]\s*){3,}$/.test(trimmed) || /^={3,}$/.test(trimmed);
}

function isTableLine(trimmed: string): boolean {
  return trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.split("|").length >= 3;
}

function isTableSep(trimmed: string): boolean {
  return /^\|[\s:|-]+\|$/.test(trimmed);
}

export function parseBlocks(markdown: string, postTitle: string): Block[] {
  const lines = normalizeRawMarkdown(markdown, postTitle).split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", text: codeLines.join("\n") });
      continue;
    }

    if (isRuleLine(trimmed)) {
      blocks.push({ type: "rule" });
      i++;
      continue;
    }

    if (isTableLine(trimmed)) {
      const tableRows: string[][] = [];
      while (i < lines.length && isTableLine(lines[i].trim())) {
        const rowLine = lines[i].trim();
        if (!isTableSep(rowLine)) {
          tableRows.push(rowLine.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
        }
        i++;
      }
      if (tableRows.length > 0) {
        const [head, ...rows] = tableRows;
        blocks.push({ type: "table", head, rows });
      }
      continue;
    }

    const imgMatch = IMAGE_RE.exec(trimmed);
    // an unsafe site-relative image target is not an image: it falls through to paragraph text
    if (imgMatch && (!imgMatch[2].startsWith("/") || isSafeSitePath(imgMatch[2]))) {
      const resolvedSrc = resolveBlogImageUrl(imgMatch[2]);
      if (resolvedSrc) {
        blocks.push({ type: "image", alt: imgMatch[1], src: resolvedSrc });
      }
      i++;
      continue;
    }

    const heading = HEADING_RE.exec(trimmed);
    if (heading) {
      const level = heading[1].length;
      blocks.push({ type: level <= 2 ? "h2" : level === 3 ? "h3" : "h4", text: heading[2] });
      i++;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", text: quoteLines.join(" ") });
      continue;
    }

    if (UL_RE.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && UL_RE.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(UL_RE, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (isListStart(lines, i)) {
      const items: string[] = [];
      while (i < lines.length && OL_RE.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(OL_RE, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph: the first line is always consumed, so no line is ever dropped.
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        t === "" ||
        HEADING_RE.test(t) ||
        t.startsWith("```") ||
        t.startsWith(">") ||
        isTableLine(t) ||
        isRuleLine(t) ||
        IMAGE_RE.test(t) ||
        UL_RE.test(t) ||
        OL_INTERRUPT_RE.test(t)
      ) {
        break;
      }
      paraLines.push(t);
      i++;
    }
    blocks.push({ type: "p", text: paraLines.join(" ") });
  }

  return blocks;
}
