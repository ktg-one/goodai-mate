import type { SVGProps } from "react";

/** Hand-drawn Goodie: a friendly blob with a sprout on its head. Decorative. */
export function GoodieFace({
  tone = "rust",
  className,
  ...props
}: { tone?: "rust" | "sage" } & SVGProps<SVGSVGElement>) {
  const body = tone === "rust" ? "var(--rust)" : "var(--sage)";
  const feature = tone === "rust" ? "var(--paper)" : "var(--ink)";
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...props}
    >
      <path
        d="M31 22c-1-6 1-11 5-14"
        fill="none"
        stroke="var(--sage-deep)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M36 9c4-5 11-5 14-2-2 6-8 8-14 2z" fill="var(--sage-deep)" />
      <path d="M33 13c-3-4-9-4-12-1 1 5 7 7 12 1z" fill="var(--sage-deep)" opacity="0.8" />
      <path
        d="M32 17c15-1 26 10 25 25-1 13-11 20-25 20S7 55 7 41c0-13 9-23 25-24z"
        fill={body}
      />
      <circle cx="23.5" cy="40" r="3" fill={feature} />
      <circle cx="40.5" cy="40" r="3" fill={feature} />
      <path
        d="M26 49c3.5 3.5 8.5 3.5 12 0"
        fill="none"
        stroke={feature}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Leaf({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0C14-26 52-26 72 0 52 26 14 26 0 0Z" />
      <path d="M4 0H68" stroke="var(--paper)" strokeWidth="2" opacity="0.5" fill="none" />
    </g>
  );
}

/** A still shadow of a leafy branch. Static on purpose: calm, and fine for reduced motion. */
export function LeafShadow({
  className,
  opacity = 0.09,
  ...props
}: { opacity?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 220"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...props}
    >
      <g fill="var(--ink)" opacity={opacity}>
        <path
          d="M330 -10C270 30 200 70 120 110S20 180-10 215"
          stroke="var(--ink)"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <Leaf x={262} y={30} r={-28} s={1.15} />
        <Leaf x={236} y={46} r={52} s={1.05} />
        <Leaf x={196} y={72} r={-32} s={1.1} />
        <Leaf x={168} y={88} r={58} s={0.95} />
        <Leaf x={128} y={108} r={-30} s={1} />
        <Leaf x={96} y={128} r={60} s={0.85} />
        <Leaf x={58} y={150} r={-26} s={0.8} />
        <Leaf x={30} y={178} r={62} s={0.75} />
      </g>
    </svg>
  );
}
