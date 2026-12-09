import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  fetchPublishedPosts,
  getInstaticBaseUrl,
  getPublishedPosts,
  normalizePost,
  type InstaticEntry,
  type InstaticPostCells,
} from "./instatic.ts";

describe("lib/instatic.ts", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.INSTATIC_URL;
    delete process.env.NEXT_PUBLIC_INSTATIC_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("getInstaticBaseUrl returns default URL when env is unset and trims trailing slashes", () => {
    assert.equal(
      getInstaticBaseUrl(),
      "https://ktg-nas.blowfish-snares.ts.net"
    );

    process.env.INSTATIC_URL = "https://example.com/cms///";
    assert.equal(getInstaticBaseUrl(), "https://example.com/cms");

    delete process.env.INSTATIC_URL;
    process.env.NEXT_PUBLIC_INSTATIC_URL = "https://public.example.com/";
    assert.equal(getInstaticBaseUrl(), "https://public.example.com");
  });

  it("normalizePost maps full entry cells correctly", () => {
    const entry: InstaticEntry<InstaticPostCells> = {
      id: "post-1",
      tableSlug: "posts",
      slug: "launching-goodai",
      status: "published",
      publishedAt: "2026-10-15T08:00:00Z",
      cells: {
        title: "Launching Good'Ai",
        slug: "launching-goodai",
        body: "Here is a quick overview of how Good'Ai automates admin.",
        excerpt: "A quick summary of Good'Ai.",
        seoTitle: "SEO Title",
        seoDescription: "SEO Description",
        author: "Kevin",
        category: "Announcements",
        publishDate: "2026-10-15",
        featuredMedia: "https://cdn.example.com/cover.webp",
      },
    };

    const post = normalizePost(entry, "https://ktg-nas.blowfish-snares.ts.net");
    assert.equal(post.id, "post-1");
    assert.equal(post.slug, "launching-goodai");
    assert.equal(post.title, "Launching Good'Ai");
    assert.equal(post.excerpt, "A quick summary of Good'Ai.");
    assert.equal(post.seoTitle, "SEO Title");
    assert.equal(post.seoDescription, "SEO Description");
    assert.equal(post.author, "Kevin");
    assert.equal(post.category, "Announcements");
    assert.equal(post.publishDate, "2026-10-15");
    assert.equal(post.coverImage, "https://cdn.example.com/cover.webp");
    assert.equal(post.readMinutes, 2);
  });

  it("normalizePost handles fallbacks for missing fields and strips markdown in excerpt", () => {
    const entry: InstaticEntry<InstaticPostCells> = {
      id: "fallback-id",
      tableSlug: "posts",
      slug: "fallback-slug",
      status: "published",
      publishedAt: "2026-11-01T12:00:00Z",
      cells: {
        body: "# Big Heading\n\n[Link text](https://example.com) and **bold** and *italic* details.",
      },
    };

    const post = normalizePost(entry, "https://ktg-nas.blowfish-snares.ts.net");
    assert.equal(post.id, "fallback-id");
    assert.equal(post.slug, "fallback-slug");
    assert.equal(post.title, "fallback-slug");
    assert.equal(post.excerpt, "Link text and bold and italic details.");
    assert.equal(post.author, "Good'Ai");
    assert.equal(post.category, "Blog");
    assert.equal(post.publishDate, "2026-11-01");
    assert.equal(post.coverImage, null);
  });

  function summarize(cells: InstaticPostCells) {
    return normalizePost(
      { id: "post-1", tableSlug: "posts", slug: "test-post", status: "published", cells },
      "https://example.com",
    );
  }

  it("removes backtick and tilde fences without closing on shorter or different markers", () => {
    const prose = "This paragraph survives after the full closing fence.";
    for (const [fence, other] of [["`", "~"], ["~", "`"]]) {
      const text = [
        fence.repeat(4) + "js", "code", fence.repeat(3), "still code",
        other.repeat(5), "also code", fence.repeat(5), prose,
      ].join("\r\n");

      assert.equal(summarize({ excerpt: text }).excerpt, prose);
      assert.equal(summarize({ body: text }).excerpt, prose);
    }
    const flattened = "Intro ````js code ``` still code ````` " + prose;
    assert.equal(summarize({ excerpt: flattened }).excerpt, "Intro " + prose);
  });

  it("preserves language names in prose and removes them after an imported code marker", () => {
    const summary = "Go teams use Python and SQL every day.";
    assert.equal(summarize({ excerpt: summary }).excerpt, summary);
    assert.equal(summarize({ excerpt: "Intro --- python3 Details follow." }).excerpt, "Intro Details follow.");
  });

  it("keeps prose and Markdown link labels when cleaning an excerpt without a body", () => {
    const excerpt = "Read the [Guide](https://example.com/guide) or see the overview(https://example.com/overview) Sitemap(https://example.com/map) https://example.com";
    const post = summarize({ excerpt });
    assert.equal(post.excerpt, "Read the Guide or see the overview");
    assert.equal(post.seoDescription, post.excerpt);
  });

  it("filters chrome lines and selects the first substantial body paragraph", () => {
    const paragraph = "This paragraph explains how the workflow saves time.";
    const body = "Sitemap\nShort intro\n\n" + paragraph + "\n\nA later paragraph.";
    assert.equal(summarize({ body }).excerpt, paragraph);
    assert.equal(summarize({ body, excerpt: "!(https://example.com/image.webp)" }).excerpt, paragraph);
  });

  it("rebuilds excerpts ending in an attached ellipsis and keeps a spaced ellipsis", () => {
    // The body holds the whole word, so "incomplet" is a cut; "pause" is whole.
    const body = "An incomplete summary is worse than none, so this paragraph replaces it.";
    for (const suffix of ["...", "…"]) {
      assert.equal(summarize({ body, excerpt: "An incomplet" + suffix }).excerpt, body);
      assert.equal(summarize({ body, excerpt: "A pause " + suffix }).excerpt, "A pause " + suffix);
    }
  });

  it("normalizePost truncates long excerpts to <= 170 chars with ellipsis", () => {
    const longText = "A".repeat(200);
    const entry: InstaticEntry<InstaticPostCells> = {
      id: "long-id",
      tableSlug: "posts",
      slug: "long-post",
      status: "published",
      cells: {
        body: "This body is different from the editorial excerpt.",
        excerpt: longText,
      },
    };

    const post = normalizePost(entry, "https://ktg-nas.blowfish-snares.ts.net");
    assert.ok(post.excerpt.length <= 170);
    assert.ok(post.excerpt.endsWith("…"));
    assert.equal(post.excerpt.length, 170);
    assert.equal(post.seoDescription, `${"A".repeat(154)}…`);
  });

  it("normalizePost preserves HTML word boundaries during cleanup and SEO rebuild", () => {
    const entry: InstaticEntry<InstaticPostCells> = {
      id: "html-id",
      tableSlug: "posts",
      slug: "html-post",
      status: "published",
      cells: {
        excerpt: "<p>Work<strong>flow</strong></p><div>tips<br/>today</div>",
        seoDescription: "```js\nconsole.log('internal notes');\n```",
        body: "<p>Auto<em>mate</em> the routine tasks.</p><p>Keep time<br>for the work that matters.</p>",
      },
    };
    const baseUrl = "https://example.com";

    assert.equal(normalizePost({ ...entry, cells: { excerpt: entry.cells.excerpt } }, baseUrl).excerpt, "Workflow tips today");
    assert.equal(normalizePost(entry, baseUrl).seoDescription, "Automate the routine tasks. Keep time for the work that matters.");
  });

  it("normalizePost resolves relative CMS images, keeps WordPress host, and unwraps ktg.one proxies", () => {
    const baseUrl = "https://ktg-nas.blowfish-snares.ts.net";

    const relativeEntry: InstaticEntry<InstaticPostCells> = {
      id: "rel-1",
      tableSlug: "posts",
      slug: "relative-img",
      status: "published",
      cells: {
        coverImage: "/uploads/my-photo.jpg",
      },
    };
    const relPost = normalizePost(relativeEntry, baseUrl);
    assert.equal(relPost.coverImage, `${baseUrl}/uploads/my-photo.jpg`);

    const objectEntry: InstaticEntry<InstaticPostCells> = {
      id: "obj-1",
      tableSlug: "posts",
      slug: "obj-img",
      status: "published",
      cells: {
        featuredMedia: { url: "/admin/assets/header.webp" },
      },
    };
    const objPost = normalizePost(objectEntry, baseUrl);
    assert.equal(objPost.coverImage, `${baseUrl}/admin/assets/header.webp`);

    const directWp = "https://lawngreen-mallard-558077.hostingersite.com/wp-content/uploads/2026/01/photo.png";
    const wpEntry: InstaticEntry<InstaticPostCells> = {
      id: "wp-1",
      tableSlug: "posts",
      slug: "wp-img",
      status: "published",
      cells: {
        featuredMedia: directWp,
      },
    };
    assert.equal(normalizePost(wpEntry, baseUrl).coverImage, directWp);

    const ktgProxy =
      "https://www.ktg.one/_next/image?url=https%3A%2F%2Flawngreen-mallard-558077.hostingersite.com%2Fwp-content%2Fuploads%2F2026%2F01%2Fphoto.png&w=1080&q=75";
    const ktgProxyMediaPost = normalizePost(
      {
        id: "ktg-proxy-1",
        tableSlug: "posts",
        slug: "ktg-proxy-media",
        status: "published",
        cells: { featuredMedia: ktgProxy },
      },
      baseUrl,
    );
    assert.equal(ktgProxyMediaPost.coverImage, directWp);

    const ktgNextProxyWithAmp =
      "https://www.ktg.one/next/image?url=https%3A%2F%2Flawngreen-mallard-558077.hostingersite.com%2Fwp-content%2Fuploads%2F2026%2F01%2Fphoto.png&amp;w=1080&amp;q=75";
    const ktgProxyBodyPost = normalizePost(
      {
        id: "ktg-proxy-2",
        tableSlug: "posts",
        slug: "ktg-proxy-body",
        status: "published",
        cells: {
          body: `Intro\n\n![chart](${ktgNextProxyWithAmp})`,
        },
      },
      baseUrl,
    );
    assert.equal(ktgProxyBodyPost.coverImage, directWp);

    const deadKtgOnePost = normalizePost(
      {
        id: "ktg-dead-1",
        tableSlug: "posts",
        slug: "ktg-dead",
        status: "published",
        cells: {
          featuredMedia: "https://www.ktg.one/old.jpg",
          body: "![image](https://ktg.one/other.jpg)",
        },
      },
      baseUrl,
    );
    assert.equal(deadKtgOnePost.coverImage, null);

    const markdownBodyEntry: InstaticEntry<InstaticPostCells> = {
      id: "body-img-1",
      tableSlug: "posts",
      slug: "body-img",
      status: "published",
      cells: {
        body: "Some text and ![photo](/uploads/body-art.png) inline.",
      },
    };
    const bodyImgPost = normalizePost(markdownBodyEntry, baseUrl);
    assert.equal(bodyImgPost.coverImage, `${baseUrl}/uploads/body-art.png`);
  });

  it("normalizePost ignores bare unresolved CMS media IDs and falls back to body image or null", () => {
    const baseUrl = "https://ktg-nas.blowfish-snares.ts.net";

    const bareIdNoBodyImg: InstaticEntry<InstaticPostCells> = {
      id: "bare-1",
      tableSlug: "posts",
      slug: "simplify-everything",
      status: "published",
      cells: {
        featuredMedia: "8NGFPbc6mstjoQ5tGdbj8",
        body: "Plain body without any embedded markdown images.",
      },
    };
    assert.equal(normalizePost(bareIdNoBodyImg, baseUrl).coverImage, null);

    const mediumImg = "https://cdn-images-1.medium.com/max/1024/1*01k3rcbycZkgEkMQwNaiGQ.png";
    const bareIdWithBodyImg: InstaticEntry<InstaticPostCells> = {
      id: "bare-2",
      tableSlug: "posts",
      slug: "r7-cliff",
      status: "published",
      cells: {
        featuredMedia: "EbFXF9-kxXTSz0-E-Zt-s",
        body: `Intro\n\n![chart](${mediumImg})`,
      },
    };
    assert.equal(normalizePost(bareIdWithBodyImg, baseUrl).coverImage, mediumImg);

    const protocolRelative: InstaticEntry<InstaticPostCells> = {
      id: "proto-1",
      tableSlug: "posts",
      slug: "proto-rel",
      status: "published",
      cells: {
        coverImage: "//example.com/protocol-relative.png",
        body: "Plain body.",
      },
    };
    assert.equal(normalizePost(protocolRelative, baseUrl).coverImage, null);

    const relativeNoSlash: InstaticEntry<InstaticPostCells> = {
      id: "rel-noslash-1",
      tableSlug: "posts",
      slug: "rel-noslash",
      status: "published",
      cells: {
        coverImage: "relative-no-slash.jpg",
        body: "Plain body.",
      },
    };
    assert.equal(normalizePost(relativeNoSlash, baseUrl).coverImage, null);
  });
});

describe("CMS fetch: timeout and no cached empty list", () => {
  const goodEntry = {
    id: "p1",
    tableSlug: "posts",
    slug: "hello",
    status: "published",
    cells: { title: "Hello", slug: "hello", body: "Body text." },
  };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const originalFetch = globalThis.fetch;
  const originalPhase = process.env.NEXT_PHASE;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalPhase === undefined) delete process.env.NEXT_PHASE;
    else process.env.NEXT_PHASE = originalPhase;
  });

  it("fetchPublishedPosts returns normalized posts on a healthy response", async () => {
    const posts = await fetchPublishedPosts((async () => json(200, { entries: [goodEntry] })) as typeof fetch);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].slug, "hello");
  });

  it("fetchPublishedPosts rejects on a non-OK status", async () => {
    await assert.rejects(
      fetchPublishedPosts((async () => json(500, {})) as typeof fetch),
      /CMS HTTP 500/,
    );
  });

  it("fetchPublishedPosts rejects when entries is not an array", async () => {
    await assert.rejects(fetchPublishedPosts((async () => json(200, { entries: "nope" })) as typeof fetch));
  });

  it("fetchPublishedPosts passes an AbortSignal so a stalled CMS cannot hang", async () => {
    let seen: RequestInit | undefined;
    await fetchPublishedPosts((async (_url: unknown, init?: RequestInit) => {
      seen = init;
      return json(200, { entries: [] });
    }) as typeof fetch);
    assert.ok(seen?.signal instanceof AbortSignal);
  });

  it("getPublishedPosts returns [] during next build so a down CMS never fails the build", async () => {
    process.env.NEXT_PHASE = "phase-production-build";
    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    assert.deepEqual(await getPublishedPosts(), []);
  });

  it("getPublishedPosts throws at runtime so ISR keeps the last good page instead of caching an empty blog", async () => {
    delete process.env.NEXT_PHASE;
    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    await assert.rejects(getPublishedPosts(), /network down/);
  });

  describe("excerpt cleanup", () => {
    const baseUrl = "https://example.com";
    const make = (cells: InstaticPostCells): InstaticEntry<InstaticPostCells> => ({
      id: "x",
      tableSlug: "posts",
      slug: "x-post",
      status: "published",
      cells: { title: "Unrelated Heading", ...cells },
    });

    it("keeps language words that are ordinary prose", () => {
      const excerpt = "Go further with the env you already have and ship sql reports in python each week.";
      assert.equal(normalizePost(make({ excerpt }), baseUrl).excerpt, excerpt);
    });

    it("drops a language token only where a stripped rule or fence exposed it", () => {
      const excerpt = "Set up the booking flow for your clinic today. === python print('hi') then go live this week.";
      assert.equal(
        normalizePost(make({ excerpt }), baseUrl).excerpt,
        "Set up the booking flow for your clinic today. print('hi') then go live this week.",
      );
    });

    it("leaves no stray punctuation from a Markdown link", () => {
      const excerpt = "Read the [full checklist](https://example.com/list) before you start the rollout with your team.";
      assert.equal(
        normalizePost(make({ excerpt }), baseUrl).excerpt,
        "Read the full checklist before you start the rollout with your team.",
      );
    });

    it("keeps an authored teaser that ends in an ellipsis after a whole word", () => {
      const excerpt = "Five admin jobs a voice agent can take off your plate, and the one it should never touch…";
      const body = "Five admin jobs a voice agent can take off your plate, and the one it should never touch. Here is the list.";
      const post = normalizePost(make({ excerpt, seoDescription: excerpt, body }), baseUrl);
      assert.equal(post.excerpt, excerpt);
      assert.equal(post.seoDescription, excerpt);
    });

    it("rebuilds an excerpt the CMS cut inside a word", () => {
      const excerpt = "Most small clinics lose hours every week to phone tag and manual booking autom…";
      const body = "Most small clinics lose hours every week to phone tag and manual booking automation gaps that nobody owns.";
      assert.equal(normalizePost(make({ excerpt, body }), baseUrl).excerpt, body);
    });

    it("drops byline and Medium chrome lines without losing the prose under them", () => {
      const body = [
        "Sign in",
        "by Kevin",
        "Voice agents answer the phone while your team does the actual work on site.",
        "Share",
      ].join("\n");
      const post = normalizePost(make({ excerpt: "!", body }), baseUrl);
      assert.equal(post.excerpt, "Voice agents answer the phone while your team does the actual work on site.");
    });
  });
});
