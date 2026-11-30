# Animation log

One component per run. The ledger is `.animation-progress.json` (root). `live: false` means the component is parked and no route imports it, so its "completed" status doesn't change what visitors see.

Rules (Kevin): any movement meant to be seen takes at least 1s. Scroll triggers are measured in vh, not px. Everything honours `prefers-reduced-motion`.

## 2026-12-01: service detail pages (`app/services/[slug]/page.tsx`)

- **Why this one:** 5 live routes, linked from every homepage service row, and they had no motion at all.
- **Technique:** a new `components/studio/Reveal.tsx` client wrapper. It uses an IntersectionObserver with a `-15%` bottom root margin, so the trigger line sits at 85% of the viewport height. It waits until the Preloader clears `html[data-loading]`, then sets `data-reveal="armed"`, and later `"in"`. The motion itself is CSS transitions in `globals.css`, in the "Reveal" block:
  - the headline rises out of a mask (1.3s)
  - the lead, body and aside fade up in a stagger (1.2 to 1.4s)
  - the inclusion dividers draw left to right with `scaleX` (1.4s), then each check stroke draws (1s)
  - the price-detail top rule draws across (1.8s)
  - hovering the back-link arrow nudges it left (1s)
- **Safety:** the hidden start state only applies under `@media (scripting: enabled)`, so with no JS every word stays visible. If the page never hydrates, a CSS failsafe shows everything after 6s. With reduced motion nothing hides or moves. Only `transform`, `opacity` and `stroke-dashoffset` are animated.
- `HomeMotion.tsx` now uses the shared `useReveal`, so the homepage entrances also wait for the Preloader instead of playing behind it.
- **Verified:** `bun run check` passed (0 errors, 53 warnings, the same as `main`). `bun run build` passed. Playwright frames were taken at 1440 and 390 widths: mid-reveal, settled and no-JS.

## Next (pending, live)

blog index, blog post, contact page header, 404.
