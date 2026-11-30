"use client";

// Scroll reveal for server-rendered pages. The server HTML is the finished state.
// CSS ("Reveal" in globals.css) hides [data-reveal-on] from first paint only when scripting is on and
// motion is allowed, so nothing flashes visible-then-hidden. On mount we set data-reveal="armed", then
// "in" once the block's top crosses 85% of the viewport; the CSS transitions do the motion (all >= 1s).
// If hydration never happens, a CSS failsafe shows the content after 6s. Reduced motion: nothing hides.

import { useEffect, useRef, type ReactNode } from "react";

export function useReveal<T extends HTMLElement>(threshold = 0.15, rootMargin = "0px") {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.reveal = "in";
      return;
    }
    el.dataset.reveal = "armed";
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.reveal = "in";
        io.disconnect();
      },
      { threshold, rootMargin },
    );
    // Wait out the Preloader (it sets html[data-loading] on a full page load) so the entrance plays
    // where it can be seen, not behind the loader. One frame first, so its effect has run.
    const html = document.documentElement;
    const mo = new MutationObserver(() => {
      if (html.dataset.loading) return;
      mo.disconnect();
      io.observe(el);
    });
    const raf = requestAnimationFrame(() => {
      if (html.dataset.loading) mo.observe(html, { attributes: true, attributeFilter: ["data-loading"] });
      else io.observe(el);
    });
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      io.disconnect();
      delete el.dataset.reveal;
    };
  }, [threshold, rootMargin]);
  return ref;
}

export function Reveal({ className, children }: { className?: string; children: ReactNode }) {
  // Bottom margin in % of the viewport (vh), not px: the trigger line sits at 85% of any screen height.
  const ref = useReveal<HTMLDivElement>(0, "0px 0px -15% 0px");
  return (
    <div ref={ref} className={className} data-reveal-on="">
      {children}
    </div>
  );
}
