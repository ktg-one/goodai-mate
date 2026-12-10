## 2024-05-24 - Memoize Mapped Component Lists
**Learning:** Re-creating React elements in inline mappings (like `[...items].map(...)`) during every render forces redundant $O(N)$ operations and unneeded DOM reconciliation overhead, decreasing rendering performance.
**Action:** Wrap array mapping operations in a `useMemo` block that depends on the source data array to prevent redundant element re-creation when the parent component re-renders.
## 2024-05-24 - Memoize Mapped Component Lists and Preserve Referential Equality
**Learning:** Re-creating React elements in inline mappings (like `[...items].map(...)`) during every render forces redundant $O(N)$ operations. However, wrapping it in `useMemo` is useless if the dependency (e.g. `items = ["A"]` default prop) is re-created on every render, as it breaks referential equality.
**Action:** Move static default array props outside the component to preserve referential equality, and wrap array mapping operations in a `useMemo` block that depends on the source data array.
## 2024-05-18 - Extract static arrays to improve render performance
**Learning:** Hardcoded arrays and object literals inside functional components are recreated on every render, breaking memoization or causing unnecessary memory allocations.
**Action:** Extracted static structures (such as arrays containing paths, IDs, or static string statuses) that do not depend on component state or props to the module scope (outside the component) to maintain referential equality.
## 2024-05-24 - Memoize Inline Maps
**Learning:** Hardcoded arrays placed directly inside functional components are recreated on every render, causing React to unnecessarily recreate elements during list mappings.
**Action:** Extract inline constant arrays to module scope and wrap their list mappings with `useMemo` to prevent redundant O(N) operations and minimize DOM reconciliation overhead.

## 2026-09-21 - Optimize Global Event Listeners and Spring Config in CustomCursor
**Learning:** Including reactive state variables in `useEffect` dependency arrays when handling global window events (such as `mousemove`) causes event listeners to be unbound and re-bound on state updates, leading to listener churn. Additionally, declaring config objects inside render functions breaks referential equality on every render.
**Action:** Extract static config objects to module scope and use functional state updates inside event handlers to keep effect dependencies minimal and avoid unnecessary listener teardown.

## 2026-10-05 - Memoize VisualStory Step Mapping
**Learning:** Re-mapping static list structures (like `storySteps`) during every render in components with frequent state updates (such as GSAP ScrollTrigger updates toggling `activeChapter`) causes unnecessary React element recreation and DOM reconciliation overhead.
**Action:** Wrap static array mapping operations in `useMemo` with empty dependency arrays to preserve referential equality across component re-renders.

## 2026-10-17 - Optimize Sliding Window Timestamp Pruning and Client IP Parsing in Rate Limiter
**Learning:** Calling `.filter()` on monotonically sorted timestamp arrays in sliding-window rate limiters creates $O(N)$ array allocations on every request check and sweep cycle. Because timestamps are pushed chronologically, expired entries are guaranteed to be at the array head, making in-place queue pruning (`shift()`) $O(1)$ for active windows with zero array allocation overhead. Additionally, parsing multi-hop proxy headers with `.map()` and `.filter()` creates unnecessary heap allocations per request compared to single-pass reverse iteration.
**Action:** Replace `.filter()` array allocations with in-place queue `shift()` operations in rate limiting checks and sweep routines, and iterate backwards over `x-forwarded-for` header splits to extract client IP without intermediate array allocations.

## 2026-12-10 - Per-frame CSS vars on <html> re-style the whole page
**Learning:** `FloatingShapes` (site-wide rAF loop) wrote `--breeze-*` on `document.documentElement` every frame. Custom properties inherit, so each write invalidated every element's style, and the same frame's `getBoundingClientRect`/`getComputedStyle` reads forced that recalc synchronously. Only two divs used the vars.
**Action:** In animation loops, set CSS vars on the element(s) that consume them, skip unchanged values, and write after layout reads. Grep for `documentElement.style.setProperty` inside rAF/scroll handlers first.
