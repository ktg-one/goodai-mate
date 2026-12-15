# Animation log

One component per run. The ledger is `.animation-progress.json` (root). `live: false` means the component is parked and no route imports it, so its "completed" status doesn't change what visitors see.

Rules (Kevin): any movement meant to be seen takes at least 1s. Scroll triggers are measured in vh, not px. Everything honours `prefers-reduced-motion`.

## 2026-12-01: service detail pages (`app/services/[slug]/page.tsx`)

- **Why this one:** 5 live routes, linked from every homepage service row, and they had no motion at all.
- **Technique:** `components/studio/Reveal.tsx` starts observing after the Preloader signals that its exit has finished. It computes the observer margin from viewport height and updates it on resize to keep the trigger line at 85% of the viewport height. In the `globals.css` reveal block:
  - the headline rises out of a mask (1.5s)
  - the lead and body fade up in a stagger (1.5s each)
  - the aside fades up when it reaches its own trigger line (1.5s)
  - the inclusion dividers draw left to right with `scaleX`, then each check stroke draws (1.5s each)
  - the price-detail top rule draws across (1.8s)
  - hovering the back-link arrow nudges it left (1s)
- **Safety:** the hidden start state only applies when scripting and motion are enabled, so every word stays visible without JavaScript or with reduced motion. The back link and aside controls become interactive once their entrances finish. The CSS failsafe starts after 6s, and late hydration keeps already revealed content visible. Observer errors show content immediately.
- `HomeMotion.tsx` now uses the shared `useReveal`, so the homepage entrances also wait for the Preloader instead of playing behind it.
- **Verified:** `bun run check` passed (0 errors, 53 warnings, the same as `main`). `bun run build` passed. Playwright frames were taken at 1440 and 390 widths: mid-reveal, settled and no-JS.

## 2026-12-14: GSAP through the rest of the site (`components/studio/ScrollFx.tsx`)

- **Why:** Kev: the site still felt janky and only the homepage ran GSAP.
- **Splash:** the Preloader now plays once per browser session. A pre-paint script (`lib/preloader.ts`) marks repeat loads, CSS hides the overlay and Reveal/ScrollFx start at hydration. Before this, every hard load of a service page, blog post or `/contact` sat behind a 2.2s splash.
- **One GSAP layer for every page:** mounted in `app/layout.tsx`, rebuilt per route after the Preloader hands over, reverted on navigation, and only built without reduced motion (`gsap.matchMedia`). Server pages opt in with data attributes:
  - footer wordmark (every page): rises out of the footer line as it scrolls in, the apostrophe tips into place and the period lands last (scrubbed)
  - `[data-drift]`: decor parallax. Blog hero blobs, sun and branch move at five different paces; the article sun drifts; the new inner-page shapes drift
  - `[data-reading-progress]`: a rust line along the top edge on blog posts, privacy and terms
  - policy `h2` (and any `[data-rule-draw]`): a short rust rule draws under the heading as it reaches the reading line
  - `[data-gsap-intro]`: the 404 lines rise in, 1.5s each, 120ms apart (ledger: `not-found` done)
- **Shapes off the homepage:** `PageShapes.tsx` puts 2-3 brand-shape anchors on service, blog, contact, policy and 404 pages. Desktop only; `FloatingShapes` now loads three.js only for an anchor that is displayed, so phones download nothing new.
- **Polish:** `/contact` card, back link and phone line share one centred column; the service page "Scoped to your business" card stays in view (sticky) from 1024px.
- **Verified:** `bun run check` (0 errors, warnings at baseline, 152 tests incl. 3 new contracts) and `bun run build` passed. Browser checks on the Vercel preview: see the PR.

## Next (pending, live)

None in the ledger. Candidates: `/admin-engine` header, `/demo`.

## 2026-12-14: homepage hero, fully ScrollTrigger (`components/sections/Hero.tsx`)

- **Why:** Kev: "the main hero is meant to be entirely scrolltriggered", and he has a way to avoid counting each object's timings. That way wasn't written down anywhere in the repo, so this run uses relative positions instead; swap it in when Kev shares it.
- **Desktop (761px+):** one paused timeline driven by one pinned, scrubbed ScrollTrigger. Acts are labels (`in`, `hold`, `out`). Every step is one beat (`duration: 1`) placed relative to the step before (`">"`, `"<"`, `"<0.3"`), so no position is a counted number. The pin length is the timeline's own duration × `VIEWPORTS_PER_BEAT` (0.5) × viewport height, so adding a step re-times the hero by itself (2.8 viewports today).
  - in: plant unfurls, spiral draws while the study turns, then the arrow note writes itself
  - hold: one empty beat, the finished hero reads
  - out: arrow note, spiral, study and plant leave, last in first out, while the words lift 48px in a stagger (bottom line first, headline last). The words never fade: fading them left an empty paper panel scrolling past after the pin let go.
- **Words:** readable the whole way, so a visitor who never scrolls still sees the whole hero and keyboard focus is never on something invisible.
- **Mobile (760px and under):** no pin and no timer; the spiral draws over the first third of the hero's height of scroll, so it finishes while it is still on screen (the study sits behind the words on phones).
- **Removed:** the timer that drew the mobile spiral after the intro (`whenIntroDone`).
