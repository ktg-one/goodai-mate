import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  SITE_INVARIANTS,
  isValidBlogCoverImage,
  validateBlogPostContract,
} from "../schemas/site-contracts.ts";
import { normalizePost } from "../lib/instatic.ts";
import { LAYER_COPY, MACHINE_LABELS } from "../lib/stack.ts";

test("Blog schema: rejects homepage scroll/book sketches, dead ktg.one URLs, and bare media IDs while allowing direct WordPress images", () => {
  assert.equal(isValidBlogCoverImage(null), true);
  assert.equal(isValidBlogCoverImage("https://ktg-nas.blowfish-snares.ts.net/uploads/cover.webp"), true);
  assert.equal(
    isValidBlogCoverImage("https://lawngreen-mallard-558077.hostingersite.com/wp-content/uploads/2026/01/img.png"),
    true,
  );
  assert.equal(isValidBlogCoverImage("/images/book/1-sketch.webp"), false);
  assert.equal(isValidBlogCoverImage("/images/scroll/3-sketch.webp"), false);
  assert.equal(
    isValidBlogCoverImage(
      "https://www.ktg.one/_next/image?url=https%3A%2F%2Flawngreen-mallard-558077.hostingersite.com%2Fimg.png",
    ),
    false,
  );
  assert.equal(isValidBlogCoverImage("https://www.ktg.one/img.png"), false);
  assert.equal(isValidBlogCoverImage("8NGFPbc6mstjoQ5tGdbj8"), false);
  assert.equal(isValidBlogCoverImage("EbFXF9-kxXTSz0-E-Zt-s"), false);
  assert.equal(isValidBlogCoverImage("//example.com/img.png"), false);
});

test("Blog schema: normalizePost leaves coverImage null when CMS has no image instead of injecting homepage art", () => {
  const postWithoutMedia = normalizePost(
    {
      id: "post-1",
      tableSlug: "posts",
      slug: "test-post",
      status: "published",
      cells: {
        title: "Test Post",
        body: "Plain markdown body with no image.",
      },
    },
    "https://ktg-nas.blowfish-snares.ts.net",
  );
  assert.equal(postWithoutMedia.coverImage, null);
  assert.equal(postWithoutMedia.category, "Blog");
  const validation = validateBlogPostContract(postWithoutMedia);
  assert.equal(validation.ok, true, validation.errors.join(", "));
});

test("Navigation contract: Shell.tsx uses 'Blog' and never 'Field notes' or 'Notes'", () => {
  const shellSource = readFileSync(new URL("../components/studio/Shell.tsx", import.meta.url), "utf8");
  assert.match(shellSource, /<Link href="\/blog">Blog<\/Link>/);
  for (const forbidden of SITE_INVARIANTS.forbiddenNavLabels) {
    assert.ok(
      !shellSource.includes(`>${forbidden}`),
      `Shell.tsx must not label /blog as "${forbidden}"`,
    );
  }
});

test("Admin Engine contract: no Arm 01..04, GCP Sydney, APIs & webhooks, Your existing tools, or Opportunity audit", () => {
  const stackSerialized = JSON.stringify({ LAYER_COPY, MACHINE_LABELS });
  const machineHtml = readFileSync(new URL("../public/machine/goodai-machine.html", import.meta.url), "utf8");

  for (const forbidden of SITE_INVARIANTS.forbiddenMachineStrings) {
    assert.ok(
      !stackSerialized.includes(forbidden),
      `lib/stack.ts must not contain "${forbidden}"`,
    );
    assert.ok(
      !machineHtml.includes(forbidden),
      `public/machine/goodai-machine.html must not contain "${forbidden}"`,
    );
  }

  for (const stackItem of MACHINE_LABELS.stack) {
    assert.equal(
      stackItem.detail,
      "",
      `Stack item "${stackItem.title}" should use brand logos only, not a text description`,
    );
    assert.ok(
      Array.isArray(stackItem.logos) && stackItem.logos.length > 0,
      `Stack item "${stackItem.title}" must declare at least one brand logo`,
    );
  }
});

test("Goodie uses one ElevenLabs agent for text and voice and directs written enquiries to intake", () => {
  for (const route of ["chat", "chat/session", "chat/session-v2"]) {
    assert.equal(existsSync(new URL(`../app/api/${route}/route.ts`, import.meta.url)), false);
  }
  const launcher = readFileSync(new URL("../components/studio/MascotWidget.tsx", import.meta.url), "utf8");
  const voice = readFileSync(new URL("../components/studio/goodie/GoodieVoice.tsx", import.meta.url), "utf8");
  assert.match(launcher, /href=\{SURVEY_URL\}/);
  assert.match(voice, /href=\{SURVEY_URL\}/);
  assert.match(voice, /@elevenlabs\/react/);
  assert.match(launcher, /Type to Goodie/);
  const chat = readFileSync(new URL("../components/studio/goodie/useGoodieChat.tsx", import.meta.url), "utf8");
  assert.match(chat, /startSession\(\{ agentId: ELEVENLABS_AGENT_ID, connectionType: "websocket", textOnly: true \}\)/);
  assert.match(voice, /agentId: ELEVENLABS_AGENT_ID/);
});

test("Preloader fails open: JS wait is capped and CSS hides the loader if JS never removes it", () => {
  const preloader = readFileSync(new URL("../components/ui/Preloader.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(preloader, /Promise\.race/, "Preloader must race its wait against a hard cap");
  assert.match(preloader, /data-preloader/, "Preloader overlay must carry the data-preloader attribute");
  assert.match(css, /\[data-preloader\]\s*\{[^}]*animation:\s*preloader-failsafe/, "CSS must self-hide [data-preloader]");
  assert.match(css, /@keyframes preloader-failsafe\s*\{[^}]*visibility:\s*hidden/, "failsafe keyframes must hide the overlay");
});

test("Preloader plays once per session: the pre-paint script, the CSS and the component share one key", async () => {
  const { PRELOADER_SEEN_KEY, PRELOADER_SEEN_SCRIPT } = await import("../lib/preloader.ts");
  const preloader = readFileSync(new URL("../components/ui/Preloader.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.ok(PRELOADER_SEEN_SCRIPT.includes(JSON.stringify(PRELOADER_SEEN_KEY)), "the inline script must read the same key");
  assert.match(preloader, /sessionStorage\.setItem\(PRELOADER_SEEN_KEY/, "the splash must mark the session when it finishes");
  assert.match(preloader, /preloaderSeen === "true"[\s\S]{0,400}preloaderReady = "true"/, "a repeat load must hand over to Reveal/ScrollFx at once");
  assert.match(layout, /__html: PRELOADER_SEEN_SCRIPT/, "layout must run the pre-paint script");
  assert.match(css, /html\[data-preloader-seen="true"\] \[data-preloader\]\s*\{\s*display:\s*none/, "CSS must hide the overlay on a repeat load");
});

test("Site-wide GSAP layer: mounted once, reduced-motion gated, every ScrollTrigger states start and end", () => {
  const fx = readFileSync(new URL("../components/studio/ScrollFx.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /<ScrollFx \/>/, "layout must mount ScrollFx");
  assert.match(fx, /matchMedia\(\)[\s\S]*"\(prefers-reduced-motion: no-preference\)"/, "effects must only build without reduced motion");
  assert.match(fx, /mm\?\.revert\(\)/, "effects must be reverted on navigation");
  const triggers = fx.split("scrollTrigger: {").slice(1);
  assert.ok(triggers.length >= 4, "expected the footer, drift, reading and rule triggers");
  for (const block of triggers) {
    const head = block.slice(0, 600);
    assert.match(head, /\/\/ start:/, "each ScrollTrigger needs a start comment (Kev's scroll rules)");
    assert.match(head, /start: "/, "each ScrollTrigger needs an explicit start");
    assert.match(head, /end: "/, "each ScrollTrigger needs an explicit end");
  }
});

test("Inner-page shapes are desktop-only and three.js only loads for a displayed anchor", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const shapes = readFileSync(new URL("../components/studio/FloatingShapes.tsx", import.meta.url), "utf8");
  assert.match(css, /@media \(max-width: 760px\) \{ \.page-shapes \{ display: none; \} \}/);
  assert.match(shapes, /getClientRects\(\)\.length > 0/, "hasAnchors must ignore hidden anchors");
});

test("Internal links: SURVEY_URL (/contact) is a <Link>, never a full-reload <a>", () => {
  const files = [
    "../components/studio/Shell.tsx",
    "../components/studio/MachineDemo.tsx",
    "../app/blog/page.tsx",
    "../app/blog/[slug]/page.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /<a\s[^>]*href=\{SURVEY_URL\}/, `${file} links to SURVEY_URL with a plain <a>`);
    assert.doesNotMatch(source, /href=\{SURVEY_URL\}\s+isAnchor/, `${file} forces the anchor branch for SURVEY_URL`);
  }
});

test("Contact path: Resend calls and the form submit all have timeouts, route sets maxDuration", () => {
  const route = readFileSync(new URL("../app/api/contact/route.ts", import.meta.url), "utf8");
  const card = readFileSync(new URL("../components/studio/SussTheFussCard.tsx", import.meta.url), "utf8");
  assert.match(route, /export const maxDuration\s*=\s*30/, "contact route must set maxDuration = 30");
  // Delivery moved to lib/lead-delivery.ts: one Resend send() helper, used for the sender and for the 403 fallback.
  const delivery = readFileSync(new URL("../lib/lead-delivery.ts", import.meta.url), "utf8");
  assert.match(route, /deliverLead/, "contact route must use the shared delivery path");
  assert.match(delivery, /AbortSignal\.timeout\(6000\)/, "the Resend fetch needs AbortSignal.timeout(6000)");
  assert.equal((delivery.match(/await send\(/g) ?? []).length, 2, "the Resend send helper runs for the first try and the fallback");
  assert.match(card, /AbortSignal\.timeout\(35000\)/, "form submit must time out after 35s (longer than the 30s server cap)");
});

function srgbLin(channel: number) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string) {
  const h = hex.replace("#", "");
  const r = Number.parseInt(h.slice(0, 2), 16);
  const g = Number.parseInt(h.slice(2, 4), 16);
  const b = Number.parseInt(h.slice(4, 6), 16);
  return 0.2126 * srgbLin(r) + 0.7152 * srgbLin(g) + 0.0722 * srgbLin(b);
}

function contrastRatio(foreground: string, background: string) {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

test("S2 footer contrast: footer-bottom uses muted-foreground with no opacity wash", () => {
  const shellSource = readFileSync(new URL("../components/studio/Shell.tsx", import.meta.url), "utf8");
  const globalsSource = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const footerMatch = shellSource.match(/className="footer-bottom[^"]*"/);
  assert.ok(footerMatch, "StudioFooter must keep a footer-bottom className");
  assert.match(footerMatch[0], /text-muted-foreground/);
  assert.ok(!footerMatch[0].includes("opacity-"), "footer-bottom must not fade muted text under 4.5:1");
  assert.ok(!shellSource.includes("text-xs opacity-80"), "email row must not stack a second opacity wash");
  assert.match(globalsSource, /--muted:\s*#5c665e;/);
  assert.match(globalsSource, /--paper:\s*#eceee4;/);
  const mutedOnPaper = contrastRatio("#5c665e", "#eceee4");
  assert.ok(
    mutedOnPaper >= 4.5,
    `--muted on --paper is ${mutedOnPaper.toFixed(2)}:1; need >= 4.5:1 at 11–12px`,
  );
});

test("S3 nested main: contact and lab pages do not wrap in a second <main>", () => {
  const contactSource = readFileSync(new URL("../app/contact/page.tsx", import.meta.url), "utf8");
  const labSource = readFileSync(new URL("../app/lab/page.tsx", import.meta.url), "utf8");
  assert.ok(!/<main\b/.test(contactSource), "app/contact/page.tsx must not nest <main> inside layout.tsx");
  assert.ok(!/<main\b/.test(labSource), "app/lab/page.tsx must not nest <main> inside layout.tsx");
});

test("S4 label-in-name: home contact-link accessible name is the visible 'Open the form.' text", () => {
  const homeSource = readFileSync(new URL("../components/studio/HomeMotion.tsx", import.meta.url), "utf8");
  const contactLink = homeSource.match(/<Link[^>]*className="contact-link"[^>]*>/)?.[0];
  assert.ok(contactLink, "contact-link element must be present");
  assert.ok(
    !/\baria-(?:label|labelledby)\s*=/.test(contactLink),
    "contact-link must not override its visible text with an accessible-name attribute",
  );
  assert.match(homeSource, /<span>Open the form\.<\/span>/);
});

test("S5 /demo title: page metadata matches not-found, and the route still calls notFound()", () => {
  const demoSource = readFileSync(new URL("../app/demo/page.tsx", import.meta.url), "utf8");
  const notFoundSource = readFileSync(new URL("../app/not-found.tsx", import.meta.url), "utf8");
  assert.ok(!demoSource.includes("Voice + automation demo"));
  assert.match(demoSource, /notFound\(\)/);
  assert.match(demoSource, /title:\s*"Page not found"/);
  assert.match(notFoundSource, /title:\s*"Page not found"/);
});

test("Motion audit B1-B4: one tab stop per service row, no sideways scroll, sketchbook focus order", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  const services = read("../components/sections/ServicesList.tsx");
  assert.match(services, /m\.create\(Link\)/, "B4: motion props live on the link, not a wrapper div");
  assert.ok(!/<m\.div\b[^>]*key=\{service\.slug\}/.test(services), "B4: no animated wrapper around each service row");
  assert.match(read("../app/globals.css"), /html,\s*body\s*\{\s*overflow-x:\s*clip;/, "B3: html/body clip horizontal overflow");
  assert.match(read("../components/studio/PerthSketchbook.tsx"), /perth-sketchbook-skip"\)\?\.focus\(\)/, "B1: Skip button takes first focus");
  assert.doesNotMatch(read("../src/shaders/sketchbook/Sketchbook.tsx"), /tabIndex=\{[^}]*-1[^}]*\}/, "B1: sketchbook controls remain reachable by keyboard after Skip in both modes");
  assert.match(read("../src/shaders/sketchbook/sketchbookDocument.js"), /\.sb-captions,#sketchbook \.sb-tools,#sketchbook \.sb-hint\{position:relative!important;z-index:90!important\}/, "B2X: caption rows ride above the book");
});

test("Hero: one scroll-driven timeline, relative positions only, pin length from the timeline, no timers", () => {
  const hero = readFileSync(new URL("../components/sections/Hero.tsx", import.meta.url), "utf8");
  const create = hero.match(/ScrollTrigger\.create\(\{([\s\S]*?)\n\s*\}\);/);
  assert.ok(create, "the timeline is driven by one ScrollTrigger.create");
  const config = create[1].replace(/\/\/.*$/gm, "");
  assert.match(config, /animation: master\b/);
  assert.match(config, /^\s*pin: true,/m, "the hero is pinned (option, not a comment)");
  assert.match(config, /^\s*scrub: true,/m);
  assert.match(config, /end: \(\) => `\+=\$\{Math\.round\(master\.duration\(\) \* VIEWPORTS_PER_BEAT/, "pin length comes from the timeline's own duration");
  assert.doesNotMatch(hero, /setTimeout|delay:/, "nothing in the hero waits on a clock");

  // Every timeline call places its step with a string ("label", "<", ">", "<0.3"), never a counted number or a variable.
  const calls = [...hero.matchAll(/master\.(to|from|fromTo|set|add|addLabel|call)\(/g)];
  assert.ok(calls.length > 5, "timeline calls found");
  for (const call of calls) {
    let depth = 1;
    let i = (call.index ?? 0) + call[0].length;
    const start = i;
    while (depth && i < hero.length) {
      const ch = hero[i++];
      if (ch === "(" || ch === "{" || ch === "[") depth++;
      else if (ch === ")" || ch === "}" || ch === "]") depth--;
    }
    const args: string[] = [];
    let level = 0;
    let cur = "";
    for (const ch of hero.slice(start, i - 1)) {
      if ("({[".includes(ch)) level++;
      if (")}]".includes(ch)) level--;
      if (ch === "," && level === 0) { args.push(cur.trim()); cur = ""; } else cur += ch;
    }
    if (cur.trim()) args.push(cur.trim());
    if (call[1] === "addLabel" && args.length === 1) continue; // a bare label sits at the end of the timeline
    const minArgs = call[1] === "fromTo" ? 4 : call[1] === "addLabel" ? 2 : 3;
    assert.ok(args.length >= minArgs, `master.${call[1]} has a position: ${args.join(", ")}`);
    assert.match(args[minArgs - 1], /^"[^"]*"$/, `master.${call[1]} position is a label or relative string, got ${args[minArgs - 1]}`);
  }
  assert.match(hero, /prefers-reduced-motion: no-preference/);
});
