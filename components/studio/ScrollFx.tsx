"use client";

// Site-wide GSAP layer for every page outside the homepage story (Kev, 2026-12-14: "run GSAP through the
// rest of the site"). Mounted once in app/layout.tsx. Per route it builds its ScrollTriggers after the
// Preloader exits and reverts them all on navigation, so pages stay server components and opt in with
// data attributes:
//   [data-drift="0.2"]          decor that drifts against the scroll as it crosses the viewport (scrubbed)
//   [data-reading-progress]     a rust line under the top edge tracks reading through this element
//   [data-rule-draw]            the heading's short rust rule (--rule, CSS) draws in as it reaches the reading line
//                               (every policy-page h2 gets one too)
//   [data-gsap-intro]           its [data-intro] children rise in on one timeline (1.5s each, 120ms stagger)
// The footer wordmark on every page rises out of the footer, the apostrophe tips in and the period lands last.
//
// Motion rules (Kevin): every ScrollTrigger states start and end with a comment, timed motion is 1.5s or
// slower, scrubbed motion lasts as long as the scroll does. Reduced motion: gsap.matchMedia never builds any
// of it, and reverts it if the setting is switched on mid-visit. The server HTML is always the finished state.

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// Same wait as Reveal.tsx: past the Preloader's 22s CSS failsafe if it never reports ready.
const PRELOADER_FAILSAFE_MS = 22_500;

/** Runs once the Preloader hands over; timedOut is true when it never did and the CSS failsafes have shown the page. */
function afterPreloader(run: (timedOut: boolean) => void) {
  const html = document.documentElement;
  if (html.dataset.preloaderReady === "true") {
    run(false);
    return () => {};
  }
  const observer = new MutationObserver(() => {
    if (html.dataset.preloaderReady !== "true") return;
    stop();
    run(false);
  });
  const timeout = window.setTimeout(() => {
    stop();
    run(true);
  }, PRELOADER_FAILSAFE_MS);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timeout);
  }
  observer.observe(html, { attributes: true, attributeFilter: ["data-preloader-ready"] });
  return stop;
}

function footerWordmark() {
  const link = document.querySelector<HTMLElement>(".footer-wordmark");
  const word = link?.querySelector<HTMLElement>(".wordmark-large");
  if (!link || !word) return;
  const apostrophe = word.querySelector<HTMLElement>(".brand-apostrophe");
  const period = word.querySelector<HTMLElement>(".brand-period");

  // Clip only the bottom edge, so the word rises out of the footer line instead of floating over it.
  gsap.set(link, { clipPath: "inset(-40% -10% 0% -10%)" });
  gsap.set([apostrophe, period], { display: "inline-block" });

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: link,
      // start: the wordmark's top meets the bottom of the viewport.
      // end: its bottom sits just above the viewport bottom (4vh), so it settles before the page runs out.
      start: "top bottom",
      end: "bottom 96%",
      scrub: 1,
    },
  });
  tl.fromTo(word, { yPercent: 62 }, { yPercent: 0, duration: 1 }, 0);
  if (apostrophe) tl.fromTo(apostrophe, { rotate: -38, transformOrigin: "50% 90%" }, { rotate: 0, ease: "back.out(2.4)", duration: 0.55 }, 0.35);
  if (period) tl.fromTo(period, { yPercent: -160, opacity: 0 }, { yPercent: 0, opacity: 1, ease: "bounce.out", duration: 0.4 }, 0.6);
}

function drift() {
  gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el) => {
    const speed = Number.parseFloat(el.dataset.drift ?? "") || 0.15;
    const travel = () => window.innerHeight * speed * 0.5;
    gsap.fromTo(
      el,
      { y: () => travel() },
      {
        y: () => -travel(),
        ease: "none",
        scrollTrigger: {
          trigger: el,
          // start: the element's top enters at the bottom of the viewport.
          // end: its bottom leaves at the top. Scrubbed across that whole pass (one viewport plus its height).
          start: "top bottom",
          end: "bottom top",
          scrub: true,
          invalidateOnRefresh: true,
        },
      },
    );
  });
}

function readingProgress() {
  const article = document.querySelector<HTMLElement>("[data-reading-progress]");
  if (!article) return;
  const bar = document.createElement("div");
  bar.className = "reading-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  gsap.fromTo(
    bar,
    { scaleX: 0 },
    {
      scaleX: 1,
      ease: "none",
      scrollTrigger: {
        trigger: article,
        // start: the article's top reaches the reading line under the sticky header (15% down).
        // end: its bottom reaches the bottom of the viewport, the last line read.
        start: "top 15%",
        end: "bottom bottom",
        scrub: 0.4,
      },
    },
  );
  return () => bar.remove();
}

function ruleDraw() {
  gsap.utils.toArray<HTMLElement>("[data-rule-draw], .policy h2").forEach((heading) => {
    gsap.fromTo(
      heading,
      { "--rule": 0 },
      {
        "--rule": 1,
        ease: "none",
        scrollTrigger: {
          trigger: heading,
          // start: the heading reaches 92% of the viewport height. end: it reaches 42%, half a viewport later,
          // so the rule draws slowly across the whole time the heading is being read.
          start: "top 92%",
          end: "top 42%",
          scrub: 0.6,
        },
      },
    );
  });
}

// CSS keeps [data-intro] parts unseen until their scope gets data-intro-state (globals.css), on every route,
// so a client navigation never paints them before GSAP takes over. Parts that hold a control only rise and never
// fade, so a keyboard user always sees what has focus.
function intro(animate: boolean) {
  gsap.utils.toArray<HTMLElement>("[data-gsap-intro]").forEach((scope) => {
    if (scope.dataset.introState) return;
    const parts = gsap.utils.toArray<HTMLElement>(scope.querySelectorAll("[data-intro]"));
    // the 6s CSS failsafe has started showing them (stalled hydration): never hide shown copy to replay it
    const alreadyShown = parts.length > 0 && Number.parseFloat(getComputedStyle(parts[0]).opacity) > 0;
    if (!animate || !parts.length || alreadyShown) {
      scope.dataset.introState = "done";
      return;
    }
    const fades = parts.filter((part) => !part.querySelector("a, button, input, select, textarea"));
    scope.dataset.introState = "playing";
    const tl = gsap.timeline({ onComplete: () => { scope.dataset.introState = "done"; } });
    tl.from(parts, { y: 48, duration: 1.5, stagger: 0.12, ease: "power3.out", clearProps: "transform" }, 0);
    tl.from(fades, { opacity: 0, duration: 1.5, stagger: 0.12, ease: "power3.out", clearProps: "opacity" }, 0);
  });
}

function showIntros() {
  document.querySelectorAll<HTMLElement>("[data-gsap-intro]").forEach((scope) => {
    scope.dataset.introState = "done";
  });
}

export function ScrollFx() {
  const pathname = usePathname();

  useEffect(() => {
    let mm: gsap.MatchMedia | undefined;
    let frame = 0;
    const stopWaiting = afterPreloader((timedOut) => {
      // one frame so a client navigation's new page has laid out before anything is measured
      frame = requestAnimationFrame(() => {
        mm = gsap.matchMedia();
        mm.add("(prefers-reduced-motion: no-preference)", () => {
          intro(!timedOut);
          footerWordmark();
          drift();
          ruleDraw();
          return readingProgress();
        });
        // reduced motion builds nothing above: mark the intros shown so no CSS waits on them
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) showIntros();
        ScrollTrigger.refresh();
      });
    });
    return () => {
      stopWaiting();
      cancelAnimationFrame(frame);
      mm?.revert();
    };
  }, [pathname]);

  return null;
}
