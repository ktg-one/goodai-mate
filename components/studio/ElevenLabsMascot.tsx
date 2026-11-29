"use client";

import { useEffect, useRef, useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { GoodieFace, LeafShadow } from "@/components/studio/goodie/GoodieArt";
import { GoodieVoice } from "@/components/studio/goodie/GoodieVoice";
import "@/app/goodie-widget.css";

const EASE = [0.16, 1, 0.3, 1] as const;

export function ElevenLabsMascot({ onClose }: { onClose?: () => void }) {
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);

  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  // Below the sm breakpoint the panel is a full-height sheet: treat it as a modal.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setSheet(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!sheet) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [sheet]);

  const trapTab = (e: React.KeyboardEvent) => {
    if (!sheet || e.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const items = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <aside
      aria-label="Good'Ai Assistant"
      className="goodie-root fixed inset-x-0 bottom-0 z-50 flex flex-col items-end sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96"
      style={{ paddingRight: "env(safe-area-inset-right)" }}
    >
      <m.div
        ref={panelRef}
        tabIndex={-1}
        className="gd-panel"
        role={sheet ? "dialog" : undefined}
        aria-modal={sheet ? true : undefined}
        aria-label={sheet ? "Goodie" : undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose?.();
          else trapTab(e);
        }}
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        <LeafShadow className="gd-body-art" opacity={0.1} />

        <header className="gd-head">
          <LeafShadow className="gd-head-art" opacity={0.1} preserveAspectRatio="xMaxYMin slice" />
          <div className="flex items-center gap-3">
            <GoodieFace className="size-14 shrink-0" />
            <div>
              <h2 className="gd-title">Goodie</h2>
              <p className="gd-status">
                <span aria-hidden="true" className="gd-dot" />
                Here for a yarn
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="gd-round" aria-label="Close Goodie">
            <X />
          </button>
        </header>

        <GoodieVoice onEnquiry={onClose} />
      </m.div>
    </aside>
  );
}
