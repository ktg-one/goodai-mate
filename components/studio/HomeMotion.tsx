"use client";

// Calm entrance motion for the home page's quiet spots: promise strip, FAQ, contact.
// Pattern: the server HTML is the finished state (all copy readable with no JS). Once mounted we mark
// the wrapper data-reveal="armed" (hidden start), then "in" when it scrolls into view; the CSS in
// globals.css ("Home motion") does the slow transitions. Reduced motion never arms anything.

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, Asterisk } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PHONE_DISPLAY, PHONE_HREF, SURVEY_URL } from "@/lib/links";
import { Magnetic } from "@/components/ui/MagneticButton";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useReveal<T extends HTMLElement>(threshold = 0.15) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    el.dataset.reveal = "armed";
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.reveal = "in";
        io.disconnect();
      },
      { threshold },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      delete el.dataset.reveal;
    };
  }, [threshold]);
  return ref;
}

/* 1. Promise strip. Handbook: 02-entrance-and-exit/word-by-word-reveal. Sparks turn slowly (CSS). */
const PHRASES = ["Less chasing.", "Less copying.", "More getting on with it."];

export function PromiseStrip() {
  const ref = useReveal<HTMLDivElement>(0.5);
  let i = 0;
  return (
    <div className="promise-strip" ref={ref}>
      <div className="shell">
        {PHRASES.map((phrase, p) => (
          <span key={phrase} style={{ display: "contents" }}>
            {p > 0 && <Asterisk className="small-spark spark-turn" aria-hidden="true" />}
            <span>
              {phrase.split(" ").map((word, w, all) => (
                <span key={w}>
                  <span className="word" style={{ "--i": i++ } as React.CSSProperties}>{word}</span>
                  {w < all.length - 1 ? " " : ""}
                </span>
              ))}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* 2. FAQ. Handbook: 04-micro-interactions/accordion + 01-scroll-based/stagger-reveal, built on the shadcn
   Accordion (Radix: keyboard, aria, animated height). Radix unmounts closed answers, so each content uses
   forceMount: every answer stays in the server HTML for SEO, and CSS keeps it collapsed (see .faq in globals.css). */
export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  const ref = useReveal<HTMLDivElement>(0.1);
  // Closed answers are collapsed by CSS only once this is set, so with no JS (or a failed hydration) every answer stays readable.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.faq = "armed";
    return () => {
      delete el.dataset.faq;
    };
  }, [ref]);
  return (
    <div ref={ref} className="faq-list">
      <Accordion type="single" collapsible>
        {items.map((item, i) => (
          <AccordionItem key={item.q} value={`faq-${i}`} style={{ "--i": i } as React.CSSProperties}>
            <AccordionTrigger>{item.q}</AccordionTrigger>
            <AccordionContent forceMount>
              {item.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

/* 3. Contact. Handbook: 01-scroll-based/svg-line-draw (the branch, drawn as a mask stroke because the
   art is a filled shape), 02-entrance-and-exit/slide-up-reveal (headline), 04-micro-interactions/
   magnetic-button (round CTA, existing Magnetic). */
export function ContactSection() {
  const ref = useReveal<HTMLElement>(0.2);
  return (
    <section className="contact-section" id="contact" ref={ref}>
      <svg className="contact-branch" viewBox="0 0 355.5 1077" width={300} height={909} aria-hidden="true">
        <defs>
          <mask id="contact-branch-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="355.5" height="1077">
            <path className="branch-draw" d="M177 1077V0" pathLength={1} strokeWidth={700} fill="none" />
          </mask>
        </defs>
        <image href="/images/drawings/branch.svg" width="355.5" height="1077" mask="url(#contact-branch-mask)" />
      </svg>
      <div className="shell contact-inner">
        <div>
          <h2>
            <span className="rise-mask"><span className="rise">Admin doing your head in?</span></span>
            <span className="rise-mask"><em className="rise" style={{ "--i": 1 } as React.CSSProperties}>Handball it.</em></span>
          </h2>
          <p>Tell us what gets copied, chased, or done twice, and where to send the fix.</p>
          <a href={PHONE_HREF} className="text-link"><span>Prefer to call? </span><strong>{PHONE_DISPLAY}</strong></a>
        </div>
        <Magnetic strength={0.3}>
          <Link href={SURVEY_URL} className="contact-link" aria-label="Open the intake form"><ArrowUpRight /><span>Open the form.</span></Link>
        </Magnetic>
      </div>
    </section>
  );
}
