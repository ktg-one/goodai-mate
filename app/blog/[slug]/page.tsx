import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getPublishedPostBySlug, getPublishedPosts } from "@/lib/instatic";
import { localBlogImage } from "@/lib/blog-images";
import { parseBlocks } from "@/lib/blog-markdown";
import { WavyRule, renderBlocks } from "@/lib/blog-render";
import { SURVEY_URL } from "@/lib/links";
import { ogDefaults, twitterDefaults } from "@/lib/seo";

export const revalidate = 60;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) return {};

  const description = post.seoDescription || post.excerpt || `${post.title} — Good'Ai blog from Perth.`;
  return {
    title: post.seoTitle || post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      ...ogDefaults,
      title: `${post.seoTitle || post.title} — Good'Ai`,
      description,
      url: `/blog/${post.slug}`,
      type: "article",
    },
    twitter: {
      ...twitterDefaults,
      title: `${post.seoTitle || post.title} — Good'Ai`,
      description,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();

  const bodyBlocks = post.body ? renderBlocks(parseBlocks(post.body, post.title)) : [];

  return (
    <article className="detail-page shell blog-article">
      <Link href="/blog" className="back-link">
        <ArrowLeft size={17} />
        All blog posts
      </Link>

      <header className={`blog-article-header${post.coverImage ? "" : " blog-article-header-no-art"}`}>
        <div>
          <div className="blog-pill-row">
            <span className="blog-pill blog-pill-coral">{post.category.toLowerCase()}</span>
            {post.publishDate && (
              <time className="blog-pill" dateTime={post.publishDate}>
                {post.publishDate}
              </time>
            )}
            <span className="blog-pill blog-pill-sage">{post.readMinutes} min read</span>
          </div>
          <h1>{post.title}</h1>
          {post.excerpt && <p className="detail-lead blog-lead">{post.excerpt}</p>}
        </div>

        {post.coverImage && (
          <div className="blog-article-art">
            <span className="blog-sun-crop" aria-hidden="true" />
            <div className="blog-article-arch">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={localBlogImage(post.coverImage)}
                alt={post.title}
                className="blog-arch-sketch"
              />
            </div>
          </div>
        )}
      </header>

      <WavyRule />

      <div className="blog-body">{bodyBlocks}</div>

      <WavyRule />

      <aside className="detail-aside blog-cta">
        <div className="blog-pill-row">
          <span className="blog-pill blog-pill-coral">Blog</span>
          <span className="blog-pill blog-pill-sage">No waffle</span>
        </div>
        <h2>More posts from the workbench?</h2>
        <p>
          Whenever we find a simpler way to sort the boring stuff and knock off early, we write it up. Straight to your inbox, never any spam.
        </p>
        <Link className="button" href={SURVEY_URL}>
          Subscribe to newsletter
          <ArrowUpRight size={17} />
        </Link>
      </aside>
    </article>
  );
}
