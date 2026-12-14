// Floating brand shapes for the pages outside the homepage (see FloatingShapes.tsx and ShapeAnchors.tsx).
// A few empty anchors framing the page's copy from its edges; ScrollFx.tsx drifts each one with GSAP
// ([data-drift]) and the shape follows its anchor. Desktop only: CSS hides them up to 760px, and
// FloatingShapes only loads three.js when an anchor is actually displayed, so phones download nothing.
// Render inside a positioned page container (the anchors sit against its top in vh/vw).

const SETS = {
  service: [["ring", 0.32], ["blob", 0.2], ["arches", 0.26]],
  blog: [["disc", 0.3], ["domes", 0.18], ["ring", 0.24]],
  contact: [["arches", 0.24], ["blob", 0.3]],
  policy: [["ring", 0.28], ["disc", 0.2]],
  lost: [["blob", 0.34], ["arches", 0.22], ["ring", 0.3]],
} as const;

export function PageShapes({ set }: { set: keyof typeof SETS }) {
  return (
    <span className={`page-shapes page-shapes-${set}`} aria-hidden="true">
      {SETS[set].map(([kind, speed], i) => (
        // keyed by set and kind: moving between two pages remounts the anchors, so the canvas rebuilds their shapes
        <span key={`${set}-${i}-${kind}`} data-float-shape={kind} data-drift={speed} className={`page-shape page-shape-${i + 1}`} />
      ))}
    </span>
  );
}
