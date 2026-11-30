import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { PromiseStrip, FaqList, ContactSection } from "@/components/studio/HomeMotion";
import { Hero } from "@/components/sections/Hero";
import { ServicesList } from "@/components/sections/ServicesList";
import { ApproachSteps } from "@/components/sections/ApproachSteps";
import { HomeShapeAnchors } from "@/components/studio/ShapeAnchors";

// Dynamic imports for GSAP-heavy components
// Note: These are client-only components, so they'll only load on the client
const ScrollStory = dynamic(() => import("@/components/studio/ScrollStory").then((m) => m.ScrollStory));
const PerthSketchbook = dynamic(() => import("@/components/studio/PerthSketchbook").then((m) => m.PerthSketchbook));

// Kill switch for the sketchbook overlay. On: it shows Goodie's own sketch pages; the template author's content was removed from sketchbookDocument.js.
const SHOW_PERTH_SKETCHBOOK = true;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return <div className="home-page">
    {SHOW_PERTH_SKETCHBOOK && <PerthSketchbook />}
    <HomeShapeAnchors />
    <Hero />
    <PromiseStrip />
    <ScrollStory />
    <ServicesList />
    <ApproachSteps />
    <section className="faq shell" id="faq"><h2>A few<br /><em>fair questions.</em></h2><FaqList items={[{q:"Do we need to replace our current tools?",a:"Usually, no. We start with what already works and connect or replace only what is causing the problem. The right solution may be a simple workflow change rather than more software."},{q:"What happens when the AI gets it wrong?",a:"We define when a person needs to review, approve or take over. We test the likely failure cases and make those boundaries part of the system, rather than treating AI as infallible."},{q:"Where should we start?",a:"Tell us about one task that gets copied, chased or done twice. If it needs a closer look, we start with a consult: one session, a written plan, the first thing worth fixing."},{q:"Can you help after the build?",a:"Yes. We can stay on after the build to keep the system running and fix what breaks. Talk to us about what that looks like."}]} /></section>
    <ContactSection />
  </div>;
}
