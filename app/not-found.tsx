import Link from "next/link";
import type { Metadata } from "next";
import { PageShapes } from "@/components/studio/PageShapes";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

// Motion: GSAP intro (components/studio/ScrollFx.tsx, [data-gsap-intro]). Each line rises in over 1.5s,
// 120ms apart, once the Preloader hands over; brand shapes drift in from the edges on desktop.
export default function NotFound() {
  return (
    <section className="shell not-found" data-gsap-intro="">
      <PageShapes set="lost" />
      <h1>
        <span className="block" data-intro="">This one’s</span>
        <em className="block" data-intro="">gone walkabout.</em>
      </h1>
      <p data-intro="">We couldn’t find that page. Let’s get you back to the useful stuff.</p>
      <span className="inline-block" data-intro="">
        <Link href="/" className="button">
          Back to Good’Ai
        </Link>
      </span>
    </section>
  );
}
