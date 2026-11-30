// Starter anchors for the floating brand shapes on the homepage (see FloatingShapes.tsx).
// Plain empty spans: positioned against the top of the document in vw/vh (globals.css "Shape anchors"),
// alternating edges and bleeding off them so the shapes frame the copy. Move, add or delete them freely,
// or tie any of them into scroll with ScrollTrigger (animate the span; the shape follows).
const ANCHORS = [
  "ring", "blob", "arches", "disc", "domes", "blob", "arches", "ring", "disc", "domes", "arches", "blob",
] as const;

export function HomeShapeAnchors() {
  return (
    <>
      {ANCHORS.map((kind, i) => (
        <span key={i} data-float-shape={kind} className={`shape-anchor shape-anchor-${i + 1}${i % 2 ? " shape-anchor-alt" : ""}`} aria-hidden="true" />
      ))}
    </>
  );
}
