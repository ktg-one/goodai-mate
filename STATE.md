---
updated: 2026-12-21
by: Palette
surface: goodai-studio
---
# STATE: goodai-studio

## Contact interview question hints

The focused question heading exposes its progress and any selection hint. Verified keyboard navigation in Chrome at 390px and 1440px. Build and lint passed. The Windows test run passed 154 of 155 tests. The blog-image mirror test failed on an absolute preload path.

## Homepage hero, fully ScrollTrigger (merged as PR #363)

The whole hero now runs on one pinned, scrubbed ScrollTrigger timeline (Kev, 2026-12-14): plant, spiral and arrow come in, one held beat, then the art leaves last in first out while the words lift and stay readable. Steps are placed with labels and relative positions, one beat each, and the pin length is computed from the timeline (`VIEWPORTS_PER_BEAT`), so nothing is counted by hand. Kev has his own way to avoid counting timings that isn't written down in the repo yet; swap it in when he shares it. Mobile draws the spiral on scroll with no pin and no timer.

## Site-wide GSAP and polish (merged to `main` 2026-12-14, PR #362)

GSAP now runs on every page, not just the homepage story: `components/studio/ScrollFx.tsx` (mounted in the layout) lifts the footer wordmark on every page, drifts decor (`data-drift`), draws a reading-progress line on blog posts and policy pages, draws policy heading rules and plays the 404 intro. Desktop brand shapes (`PageShapes.tsx`) now float on service, blog, contact, policy and 404 pages; phones load no three.js for them. The splash plays once per browser session instead of 2.2s on every hard load. `/contact` is centred; the service-page CTA card is sticky from 1024px.

Checks: `bun run check` (0 errors, 152 tests) and `bun run build` pass. Details in `docs/ANIMATION-LOG.md`.

## Blog post motion

On `/blog/[slug]`, the article intro plays once the preloader exits: back link, header card lift from 0.985 anchored at the top, pills/headline/lead rise in a 50ms stagger, and arched cover art scales in from 0.95 while its cover photo settles from 1.08 over 1.8s. Top, in-body, and bottom wavy dividers wipe left to right over 1.6s using GPU transforms only (counter-sliding wipe box and SVG, preserving `role="separator"` via `Reveal`). Article body blocks stay on the shared `lib/blog-render.ts` renderer and group cleanly at `h2`/rule boundaries (and at most 4 consecutive non-heading blocks) into `Reveal` sections triggered at 85vh, staggering children by 50ms (capped at 300ms) with subtle blockquote pull-in and figure/table settle. The newsletter CTA aside reuses the service-page `detail-aside` reveal with `data-reveal-controls` locking controls until settled. Entrances use individual `translate`/`scale` properties so 150ms hover micro-interactions and the 1s cover zoom stay independent. Reduced motion and disabled JavaScript show the finished article immediately, with a 6s CSS failsafe for stalled hydration.

Checks: `bun run lint` (0 errors, 46 pre-existing warnings, 0 added), `bun run lint:motion` passed, `tests/*.test.ts` (57/57 passed), `lib/*.test.ts` + `lib/goodie/*.test.ts` (91/92 passed — 1 pre-existing Windows failure in `lib/blog-images.test.ts`), and `bun run build` passed (35/35 pages including 16 `/blog/[slug]` SSG pages). Verified in live Chromium at 1440px and 390px with screenshots, scroll trigger/transition checks, and keyboard focus check. Every entry in `.animation-progress.json` is now completed, `not-found` included.

## Contact interview accessibility

Keyboard navigation exposes the current question number with the focused question heading. Verified forward and back in Chrome at 390px and 1440px. All 143 tests and the production build passed. Lint reported zero errors.

## Blog index motion

On `/blog`, the hero plays once the preloader exits: back link, card lift, pills, headline and lead rise with a 50ms stagger, and the art scales in last. The wavy dividers draw left to right using only transforms (a clipping box slides in while the svg counter-slides). The featured post rises while its cover settles from 1.08. Grid cards stagger in at 50ms, capped at 300ms. The newsletter aside reuses the service-page entrance. Entrances animate the individual `translate`/`scale` properties, so the 150ms hover lift and arrow nudge stay fast. Reduced motion and disabled JavaScript show the finished page, and a 6s CSS failsafe covers stalled hydration.

Checks: build, motion lint and 143 tests passed. ESLint reported 0 errors; the changed files add no warnings. Chromium screenshots at 1440px were taken against a local stub CMS, plus computed-style checks under reduced motion and with JavaScript off. Ledger entries are completed (contact header landed in PR #356).

## Contact header motion

On `/contact`, the badge, headline and intro rise and fade in over 1.2 seconds with a 40ms stagger. The shared reveal waits for the preloader and uses the 85vh trigger. The form stays keyboard-accessible during the entrance. Reduced motion and disabled JavaScript show the header immediately, and the CSS failsafe restores it if hydration stalls.

The production build, motion lint and 143 tests passed. ESLint reported 0 errors and 53 existing warnings. Chromium checks passed at 320, 390 and 1440 pixels, including keyboard navigation, reduced motion, disabled JavaScript and stalled hydration. The animation ledger marks the contact header, blog index, blog post and 404 entries completed.

## Now

`origin/main` (5c56698, PR #365) contains PR #342, which uses the existing ElevenLabs agent for Goodie text and voice. Written enquiries use the existing `/contact` intake form. Live voice and enquiry delivery have not been exercised by these checks.

## UX review

The workflow demo scenario buttons now expose their selected state to screen readers and show an explicit keyboard focus outline. Merged to `main` from `palette/scenario-choice-accessibility`.

Verification: 140 tests pass, lint has 0 errors and 53 existing warnings, and the production build passes. Live voice and enquiry delivery were not exercised.
The follow-up passed 140 tests and the production build and is merged to `main`. Live voice and enquiry delivery were not exercised.

## Five-question contact form

Branch `fix/goodie-panel-motion` (merged to `main`) keeps Goodie’s face as the button and gives the launcher and quick actions panel a slow spring on opening and closing. Reduced motion makes the disclosure instant. Closed actions are inert, and keyboard dismissal returns focus to Goodie.

## Service reveal review

Branch `fix/service-reveal-review` (merged to `main`) addresses the review of PR #344. Reveals wait for the preloader exit and trigger at 85% of viewport height on initial load and after resize. The service aside observes its own position. Service controls stay inert during entrances, missing observers fail open, and late hydration preserves visible content. Service scroll transitions take at least 1.5s. The carousel ledger includes the `/lab` route.

The build, motion lint and 140 tests pass, and ESLint reports zero errors. Production Chrome checks covered desktop and mobile, reduced motion, disabled JavaScript, late hydration and observer failure.
Branch `fix/contact-form-other` (merged to `main`) gives question headings space above their buttons and adds a typed Other answer to each question. Drafts survive going back, changing the first answer clears dependent answers, and the review and enquiry note include typed responses. The cost step accepts typed and preset answers together.

The contact card no longer includes the promotional footer strip.
The Other field is required when a question has no preset options.

The build and 142 tests pass, and lint reports zero errors. Chrome checks passed at 320, 390, and 1440 pixels, including keyboard navigation, draft retention, and an intercepted enquiry request.
