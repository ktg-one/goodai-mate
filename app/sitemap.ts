import type { MetadataRoute } from "next";
import { services } from "@/lib/services";
import { getPublishedPosts } from "@/lib/instatic";
import { buildSitemap } from "@/lib/seo";

export const revalidate = 60; // Re-run like /blog so posts published after a deploy reach the sitemap.

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPublishedPosts();
  return buildSitemap(services, posts, new Date());
}
