"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MoveDown } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SURVEY_URL } from "@/lib/links";
import { HeroStudy } from "@/components/studio/HeroStudy";
import { Magnetic } from "@/components/ui/MagneticButton";

// three.js is heavy and browser-only, so the brand shapes load after the hero copy.

gsap.registerPlugin(ScrollTrigger);

// Scroll room per timeline beat, in viewport heights. Kevin's rule: ~3 viewport heights per
// animation, a held readable middle, nothing faster than ~1.5 s.
const VIEWPORTS_PER_BEAT = 0.5;

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = heroRef.current;
    if (!scope) return;

    const media = gsap.matchMedia();
    const ctx = gsap.context(() => {
      // Mobile (<= 760px): no pin. The spiral draws as the hero scrolls up, tied to the scroll like the desktop.
      // Handbook: 01-scroll-based/svg-line-draw. Reduced motion: no match, finished spiral.
      media.add("(max-width: 760px) and (prefers-reduced-motion: no-preference)", () => {
        const line = scope.querySelector<SVGPathElement>(".hero-study-line");
        if (!line) return;
        const len = line.getTotalLength();
        const tween = gsap.fromTo(
          line,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            ease: "none",
            scrollTrigger: {
              trigger: scope,
              // start: the page's first pixel of scroll. end: 60% of a viewport later, so a short thumb
              // flick draws it and the full spiral is on screen before the hero leaves.
              start: "top top",
              end: () => `+=${Math.round(window.innerHeight * 0.6)}`,
              scrub: 1,
              invalidateOnRefresh: true,
            },
          }
        );
        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(line, { clearProps: "strokeDasharray,strokeDashoffset" });
        };
      });

      media.add("(min-width: 761px) and (prefers-reduced-motion: no-preference)", () => {
        const q = <T extends Element>(sel: string) => scope.querySelector<T>(sel);
        const handnote = q<HTMLElement>(".hero-handnote");
        const study = q<HTMLElement>(".hero-study");
        const spiralLine = q<SVGPathElement>(".hero-study-line");
        const handnotePath = q<SVGPathElement>(".hero-handnote svg path");
        const branch = branchRef.current;
        // Exit order for the words: last in, first out.
        const words = gsap.utils.toArray<HTMLElement>(
          [".hero-bottom", ".hero-button", ".hero-description", ".hero-line"].flatMap((sel) =>
            Array.from(scope.querySelectorAll<HTMLElement>(sel)).reverse()
          )
        );

        const spiralLen = spiralLine ? spiralLine.getTotalLength() : 0;
        const handnoteLen = handnotePath ? handnotePath.getTotalLength() : 0;

        // 1. gsap.timeline - paused: true, ease: "power1.out"
        // No position is a counted number. Every step is one beat (duration 1) and is placed relative
        // to the step before it: ">" = after it, "<" = with it, "<0.3" = 0.3 beats into it.
        // Labels name the acts. The scroll length is worked out from the finished timeline below,
        // so adding or removing a step re-times the whole hero on its own.
        const master = gsap.timeline({ paused: true, defaults: { ease: "power1.out", duration: 1 } });

        // Act 1, in: plant unfurls, then the spiral draws while the study turns, then the arrow note.
        master.addLabel("in");
        if (branch) {
          master.fromTo(branch,
            { clipPath: "inset(100% 0% 0% 0%)", scale: 0.94, opacity: 0 },
            { clipPath: "inset(0% 0% 0% 0%)", scale: 1, opacity: 0.22 }, "in");
        }
        if (spiralLine) {
          master.fromTo(spiralLine, { strokeDasharray: spiralLen, strokeDashoffset: spiralLen },
            { strokeDashoffset: 0 }, "<0.3");
        }
        if (study) {
          master.fromTo(study, { rotation: 0, scale: 0.96 }, { rotation: 12, scale: 1.05 }, "<");
        }
        if (handnote) {
          master.fromTo(handnote, { opacity: 0, y: 15 }, { opacity: 1, y: 0 }, ">");
        }
        if (handnotePath) {
          master.fromTo(handnotePath, { strokeDasharray: handnoteLen, strokeDashoffset: handnoteLen },
            { strokeDashoffset: 0 }, "<0.3");
        }

        // Act 2, hold: one empty beat, so the finished hero reads before anything leaves.
        master.addLabel("hold", ">").to({}, {}, "hold");

        // Act 3, out: everything leaves in reverse order of arrival, scrubbed with the pin, so the
        // hero's bottom edge never slices a shape off as it unpins.
        master.addLabel("out", ">");
        if (handnote) master.to(handnote, { opacity: 0, y: -12, ease: "power1.in" }, "out");
        if (spiralLine) {
          // The spiral carries on along its own path and leaves from the tail, rather than rewinding.
          master.to(spiralLine, { strokeDashoffset: -spiralLen, ease: "power1.inOut" }, "<0.2");
        }
        if (study) master.to(study, { rotation: 20, scale: 1.1, opacity: 0, ease: "power1.in" }, "<");
        if (branch) master.to(branch, { opacity: 0, y: -40, scale: 1.03, ease: "power1.in" }, "<");
        if (words.length) {
          master.to(words, { opacity: 0, y: -36, ease: "power1.in", stagger: { amount: 0.6 } }, "<0.2");
        }

        // 2. ScrollTrigger box, start and end
        const trigger = ScrollTrigger.create({
          animation: master,
          trigger: scope,
          // start: the hero's top meets the viewport top (the top of the page).
          // end: VIEWPORTS_PER_BEAT viewport heights for every beat on the timeline (about 2.8 viewports
          // for the 5.6 beats today), so each act gets its scroll room and none plays faster than ~1.5 s.
          start: "top top",
          end: () => `+=${Math.round(master.duration() * VIEWPORTS_PER_BEAT * window.innerHeight)}`,
          // 3. toggleClass active while the pin holds
          toggleClass: "active",
          // 4. scrub = true
          scrub: true,
          // 5. pin = true (just before starting your animations)
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        });

        // A keyboard user tabbing into the hero after it has started to leave gets the readable middle back.
        const onFocus = () => {
          if (master.progress() > master.labels.out / master.duration()) {
            window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * (master.labels.hold / master.duration()) });
          }
        };
        scope.addEventListener("focusin", onFocus);

        return () => {
          scope.removeEventListener("focusin", onFocus);
          trigger.kill();
          master.kill();
          gsap.set([branch, spiralLine, study, handnote, handnotePath, ...words].filter(Boolean), { clearProps: "all" });
        };
      });
    }, scope);

    // media was created outside ctx, so ctx.revert() alone leaves its media-query registrations (and later matches) alive.
    return () => {
      media.revert();
      ctx.revert();
    };
  }, []);

  return (
    <section className="hero shell" ref={heroRef}>
      <div className="hero-copy">
        <h1>
          <span className="hero-line">Good work.</span>
          <br />
          <em className="hero-line">More life.</em>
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
