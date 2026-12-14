import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getPublishedPostBySlug, getPublishedPosts } from "@/lib/instatic";
import { localBlogImage } from "@/lib/blog-images";
import { parseBlocks, type Block } from "@/lib/blog-markdown";
import { renderBlocks } from "@/lib/blog-render";
import { SURVEY_URL } from "@/lib/links";
import { Reveal } from "@/components/studio/Reveal";
import { PageShapes } from "@/components/studio/PageShapes";
import { ogDefaults, twitterDefaults } from "@/lib/seo";

export const revalidate = 60;

type Props = {
  params: Promise<{ slug: string }>;
};

type ArticleSegment =
  | { kind: "section"; blocks: Block[] }
  | { kind: "rule" };

const MAX_SECTION_BLOCKS = 4;

function groupArticleSegments(blocks: Block[]): ArticleSegment[] {
  const segments: ArticleSegment[] = [];
  let current: Block[] = [];

  const flush = () => {
    if (current.length > 0) {
      segments.push({ kind: "section", blocks: current });
      current = [];
    }
  };

  for (const block of blocks) {
    if (block.type === "rule") {
      flush();
      segments.push({ kind: "rule" });
      continue;
    }

    if (block.type === "h2" && current.length > 0) {
      flush();
    } else if (
      current.length >= MAX_SECTION_BLOCKS &&
      !["h2", "h3", "h4"].includes(current[current.length - 1].type)
    ) {
      flush();
    }

    current.push(block);
  }

  flush();
  return segments;
}

function ArticleWavyDivider() {
  return (
    // Reveal wipes the wavy lines left to right with GPU transforms only (globals.css).
    <Reveal className="blog-wavy-divider blog-hr" role="separator">
      <div className="blog-wavy-wipe" aria-hidden="true">
        <svg viewBox="0 0 600 28" fill="none" preserveAspectRatio="none">
          <path
            d="M0 8 C 75 2, 150 15, 225 8 C 300 1, 375 15, 450 8 C 525 1, 565 13, 600 7"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M0 16 C 80 22, 160 9, 240 16 C 320 23, 400 10, 480 16 C 540 21, 575 12, 600 15"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            className="wave-accent"
          />
          <path
            d="M40 23 C 130 18, 210 26, 300 22 C 390 18, 470 25, 560 21"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.45"
          />
        </svg>
      </div>
    </Reveal>
  );
}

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

  const segments = post.body ? groupArticleSegments(parseBlocks(post.body, post.title)) : [];

  return (
    <article className="detail-page shell blog-article" data-reading-progress="">
      <PageShapes set="blog" />
      {/* Above the fold: plays once the Preloader exits. */}
      <Reveal className="blog-article-intro">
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
              <span className="blog-sun-crop" aria-hidden="true" data-drift="0.28" />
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
      </Reveal>

      <ArticleWavyDivider />

      <div className="blog-body">
        {segments.map((segment, index) =>
          segment.kind === "rule" ? (
            <ArticleWavyDivider key={`rule-${index}`} />
          ) : (
            <Reveal key={`section-${index}`} className="blog-article-section">
              {renderBlocks(segment.blocks)}
            </Reveal>
          ),
        )}
      </div>

      <ArticleWavyDivider />

      {/* detail-aside: reuses the service-page aside entrance (lift + controls inert while entering). */}
      <Reveal as="aside" className="detail-aside blog-cta" data-reveal-controls="">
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
      </Reveal>
    </article>
  );
}
