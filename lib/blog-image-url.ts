export function normalizeBlogImageUrl(url: string): string {
  return url.replace(/&(?:amp;)+/g, "&").trim();
}
