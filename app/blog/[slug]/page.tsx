import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getPublishedPostBySlug, getPublishedPosts } from "@/lib/instatic";
import { localBlogImage } from "@/lib/blog-images";
import { parseBlocks, parseInline, type Block } from "@/lib/blog-markdown";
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

function WavyRule() {
  return (
    <div className="blog-wavy-divider blog-hr" role="separator">
      <svg viewBox="0 0 600 28" fill="none" preserveAspectRatio="none" aria-hidden="true">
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
  );
}

function renderInline(text: string): ReactNode[] {
  return parseInline(text).map((node, key) => {
    switch (node.type) {
      case "text":
        return node.text;
      case "strong":
        return <strong key={key}>{node.text}</strong>;
      case "em":
        return <em key={key}>{node.text}</em>;
      case "code":
        return <code key={key}>{node.text}</code>;
      case "link":
        return node.external ? (
          <a key={key} href={node.href} target="_blank" rel="noopener noreferrer">
            {node.text}
          </a>
        ) : (
          <Link key={key} href={node.href || "/contact"}>
            {node.text}
          </Link>
        );
    }
  });
}

function renderBlocks(blocks: Block[]): ReactNode[] {
  return blocks.map((block, i) => {
    switch (block.type) {
      case "p":
        return <p key={i}>{renderInline(block.text)}</p>;
      case "h2":
        return <h2 key={i}>{renderInline(block.text)}</h2>;
      case "h3":
        return <h3 key={i}>{renderInline(block.text)}</h3>;
      case "h4":
        return <h4 key={i}>{renderInline(block.text)}</h4>;
      case "quote":
        return <blockquote key={i}>{renderInline(block.text)}</blockquote>;
      case "code":
        return (
          <pre key={i}>
            <code>{block.text}</code>
          </pre>
        );
      case "rule":
        return <WavyRule key={i} />;
      case "ul":
        return (
          <ul key={i}>
            {block.items.map((item, j) => (
              <li key={`${i}-${j}`}>{renderInline(item)}</li>
            ))}
          </ul>
        );
      case "ol":
        return (
          <ol key={i}>
            {block.items.map((item, j) => (
              <li key={`${i}-${j}`}>{renderInline(item)}</li>
            ))}
          </ol>
        );
      case "table":
        return (
          <div key={i} className="blog-table-wrap">
            <table className="blog-table">
              {block.head && (
                <thead>
                  <tr>
                    {block.head.map((cell, j) => (
                      <th key={`${i}-${j}`}>{renderInline(cell)}</th>
                    ))}
                  </tr>
                </thead>
              )}
              {block.rows.length > 0 && (
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={`${i}-${r}`}>
                      {row.map((cell, j) => (
                        <td key={`${i}-${r}-${j}`}>{renderInline(cell)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
        );
      case "image":
        return (
          <figure key={i} className="blog-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={localBlogImage(block.src)} alt={block.alt || "Blog illustration"} loading="lazy" />
            {block.alt && <figcaption>{block.alt}</figcaption>}
          </figure>
        );
    }
  });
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
