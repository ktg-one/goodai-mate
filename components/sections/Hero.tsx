"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { ArrowUpRight, MoveDown } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SURVEY_URL } from "@/lib/links";
import { HeroStudy } from "@/components/studio/HeroStudy";
import { Magnetic } from "@/components/ui/MagneticButton";
import type { ShapesProgress } from "@/components/studio/BrandShapes";

// three.js is heavy and browser-only, so the brand shapes load after the hero copy.
const BrandShapes = dynamic(() => import("@/components/studio/BrandShapes").then((m) => m.BrandShapes), { ssr: false });

gsap.registerPlugin(ScrollTrigger);

// Wait for the preloader (html[data-loading]) and the sketchbook <dialog> to be gone, then run once.
function whenIntroDone(run: () => void): () => void {
  const root = document.documentElement;
  let cancelled = false;
  let timer = 0;
  const observer = new MutationObserver(() => check());
  const ready = () => root.dataset.loading !== "true" && !document.querySelector("dialog[open]");
  const stop = () => {
    observer.disconnect();
    document.removeEventListener("close", check, true);
  };
  function check() {
    if (cancelled || timer || !ready()) return;
    stop();
    timer = window.setTimeout(() => { if (!cancelled) run(); }, 200);
  }
  observer.observe(root, { attributes: true, attributeFilter: ["data-loading"] });
  document.addEventListener("close", check, true); // dialog "close" does not bubble
  check();
  return () => { cancelled = true; window.clearTimeout(timer); stop(); };
}

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);
  const shapesProgress = useRef<ShapesProgress>({ value: 0 });

  useEffect(() => {
    const scope = heroRef.current;
    if (!scope) return;

    const media = gsap.matchMedia();
    const ctx = gsap.context(() => {
      // Mobile (<= 760px): the desktop pin does not run, so draw the spiral once, after the intro.
      // Handbook: 01-scroll-based/svg-line-draw. Hero words stay static. Reduced motion: no match, finished spiral.
      media.add("(max-width: 760px) and (prefers-reduced-motion: no-preference)", () => {
        const line = scope.querySelector<SVGPathElement>(".hero-study-line");
        if (!line) return;
        const len = line.getTotalLength();
        let tween: gsap.core.Tween | undefined;
        gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
        const cancel = whenIntroDone(() => {
          tween = gsap.to(line, { strokeDashoffset: 0, duration: 3, ease: "power3.out" });
        });
        return () => {
          cancel();
          tween?.kill();
          gsap.set(line, { clearProps: "strokeDasharray,strokeDashoffset" });
        };
      });
      media.add("(min-width: 761px) and (prefers-reduced-motion: no-preference)", () => {
        const handnote = scope.querySelector<HTMLElement>(".hero-handnote");
        const study = scope.querySelector<HTMLElement>(".hero-study");
        const spiralLine = scope.querySelector<SVGPathElement>(".hero-study-line");
        const handnotePath = scope.querySelector<SVGPathElement>(".hero-handnote svg path");
        const branch = branchRef.current;

        const spiralLen = spiralLine ? spiralLine.getTotalLength() : 0;
        const handnoteLen = handnotePath ? handnotePath.getTotalLength() : 0;

        if (spiralLine) {
          gsap.set(spiralLine, { strokeDasharray: spiralLen, strokeDashoffset: spiralLen });
        }
        if (handnotePath) {
          gsap.set(handnotePath, { strokeDasharray: handnoteLen, strokeDashoffset: handnoteLen });
        }

        // 1. gsap.timeline - paused: true, ease: "power1.out"
        const master = gsap.timeline({
          paused: true,
          defaults: {
            ease: "power1.out",
          },
          scrollTrigger: {
            // 2. Scrolltrigger box, start and end
            trigger: scope,
            start: "top top",
            end: "+=250%",

            // 3. toggleactions play pause resume reset, toggle class active
            toggleActions: "play pause resume reset",
            toggleClass: "active",

            // 4. scrub = true
            scrub: true,

            // 5. pin = true (just before starting your animations)
            pin: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        // 6. animations movement duration
        // The 3D brand shapes turn and pull apart across the whole pinned scroll.
        master.fromTo(shapesProgress.current, { value: 0 }, { value: 1, duration: 5.5, ease: "none" }, 0);

        // Act 1: Plant unfurls on the right
        if (branch) {
          master.fromTo(
            branch,
            { clipPath: "inset(100% 0% 0% 0%)", scale: 0.94, opacity: 0 },
            { clipPath: "inset(0% 0% 0% 0%)", scale: 1, opacity: 0.22, duration: 3 },
            0
          );
        }

        // Act 2: Golden spiral draws + study rotates early alongside the plant
        if (spiralLine) {
          master.fromTo(
            spiralLine,
            { strokeDashoffset: spiralLen },
            { strokeDashoffset: 0, duration: 3 },
            0.5
          );
        }
        if (study) {
          master.fromTo(
            study,
            { rotation: 0, scale: 0.96 },
            { rotation: 12, scale: 1.05, duration: 3 },
            0.5
          );
        }

        // Act 3: the words are already in place. The hero is the top of the page now (the sketchbook
        // opens on its own before it), so they must not wait for a scroll.

        // Act 4: Hand-drawn arrow sketches under "Leave it with us."
        if (handnote) {
          master.fromTo(handnote, { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: 2 }, 3.0);
        }
        if (handnotePath) {
          master.fromTo(
            handnotePath,
            { strokeDashoffset: handnoteLen },
            { strokeDashoffset: 0, duration: 2 },
            3.5
          );
        }
      });
    }, scope);

    return () => ctx.revert();
  }, []);

  return (
    <section className="hero shell" ref={heroRef}>
      <div className="hero-copy">
        <h1>
          Good work.
          <br />
          <em>More life.</em>
        </h1>
        <p className="hero-description">
          G&apos;day. Tell us what you need sorted: phone answering, quoting, follow-ups.
          <br className="desktop-break" /> We take the admin. Go see the kids.
        </p>
        <Magnetic strength={0.35}>
          <Link href={SURVEY_URL} className="button hero-button">
            Sign me up <ArrowUpRight size={20} />
          </Link>
        </Magnetic>

        <p className="handwritten hero-handnote">
          Leave it with us.
          <svg viewBox="0 0 140 45" fill="none" aria-hidden="true">
            <path d="M4 16c31 21 83 19 123-5m-16-4 20 2-9 17" />
          </svg>
        </p>
        <div className="hero-bottom">
          <span className="location-dot" /> Perth, Australia. Working everywhere.
          <Magnetic strength={0.4}>
            <a href="#services" aria-label="Explore our services">
              <MoveDown size={19} />
            </a>
          </Magnetic>
        </div>
      </div>
      <HeroStudy />
      <BrandShapes progress={shapesProgress} />
      <div ref={branchRef} className="hero-growing-branch" aria-hidden="true">
        <Image
          src="/images/drawings/branch.svg"
          alt=""
          width={260}
          height={800}
          className="h-auto w-auto"
          unoptimized
        />
      </div>
    </section>
  );
}
