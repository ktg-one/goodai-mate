"use client";

// Scroll reveal for server-rendered pages. The server HTML is the finished state.
// CSS ("Reveal" in globals.css) hides [data-reveal-on] from first paint only when scripting is on and
// motion is allowed. Once the Preloader exits, the observer starts at 85% of the viewport height.
// The CSS failsafe can show content before hydration. Leave that content visible when JS catches up.

import { useEffect, useRef, type ReactNode } from "react";

// Wait past the Preloader's CSS failsafe if the dynamic component never reports ready.
const PRELOADER_FAILSAFE_MS = 22_500;

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    if (el.dataset.reveal === "in" || el.dataset.reveal === "shown") return;

    const html = document.documentElement;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const failsafeStarted = () => getComputedStyle(el).getPropertyValue("--reveal-failsafe-started").trim() === "1";
    if (motion.matches || failsafeStarted()) {
      el.dataset.reveal = "shown";
      return;
    }

    let observer: IntersectionObserver | undefined;
    let readyObserver: MutationObserver | undefined;
    let readyTimeout: number | undefined;
    let lockedControls: HTMLElement[] = [];

    function stopWaiting() {
      readyObserver?.disconnect();
      window.clearTimeout(readyTimeout);
    }

    function stopObserving() {
      observer?.disconnect();
      observer = undefined;
      window.removeEventListener("resize", observeViewport);
    }

    function unlockControls() {
      for (const control of lockedControls) control.inert = false;
      lockedControls = [];
    }

    function showWithoutMotion() {
      stopWaiting();
      stopObserving();
      el.dataset.reveal = "shown";
      unlockControls();
    }

    function reveal() {
      stopObserving();
      el.dataset.reveal = "in";
      const transitions = lockedControls.flatMap((control) =>
        control.getAnimations?.().filter((animation) => "transitionProperty" in animation) ?? [],
      );
      void Promise.allSettled(transitions.map((transition) => transition.finished)).then(unlockControls);
    }

    function observeViewport() {
      observer?.disconnect();
      try {
        const current = new IntersectionObserver(
          ([entry]) => {
            if (observer === current && entry?.isIntersecting) reveal();
          },
          { rootMargin: `0px 0px -${window.innerHeight * 0.15}px 0px` },
        );
        observer = current;
        current.observe(el);
      } catch {
        showWithoutMotion();
      }
    }

    function start() {
      stopWaiting();
      if (motion.matches || failsafeStarted()) {
        showWithoutMotion();
        return;
      }

      const controls = el.matches("[data-reveal-controls]")
        ? [el]
        : Array.from(el.querySelectorAll<HTMLElement>(":scope > [data-reveal-controls]"));
      lockedControls = controls.filter((control) => !control.inert);
      for (const control of lockedControls) control.inert = true;

      el.dataset.reveal = "armed";
      window.addEventListener("resize", observeViewport);
      observeViewport();
    }

    function onMotionChange() {
      if (motion.matches) showWithoutMotion();
    }

    motion.addEventListener("change", onMotionChange);
    if (html.dataset.preloaderReady === "true") {
      start();
    } else {
      try {
        readyObserver = new MutationObserver(() => {
          if (html.dataset.preloaderReady === "true") start();
        });
        readyObserver.observe(html, { attributes: true, attributeFilter: ["data-preloader-ready"] });
        readyTimeout = window.setTimeout(showWithoutMotion, PRELOADER_FAILSAFE_MS);
      } catch {
        showWithoutMotion();
      }
    }

    return () => {
      stopWaiting();
      stopObserving();
      unlockControls();
      motion.removeEventListener("change", onMotionChange);
      if (el.dataset.reveal === "armed") delete el.dataset.reveal;
    };
  }, []);
  return ref;
}

export function Reveal({ as: Element = "div", className, children, "aria-label": ariaLabel, role, "data-reveal-controls": controls }: {
  as?: "div" | "aside" | "section";
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  role?: string;
  "data-reveal-controls"?: "";
}) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <Element ref={ref} className={className} aria-label={ariaLabel} role={role} data-reveal-on="" data-reveal-controls={controls}>
      {children}
    </Element>
  );
}
