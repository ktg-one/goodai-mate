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

## Next (pending, live)

blog index, blog post, contact page header, 404.
