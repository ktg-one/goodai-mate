"use client";

import { useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { createSketchbookDocument } from "./sketchbookDocument.js";

export type SketchbookPage = { file: string; title: string; place: string };

/** Gate mode: the host turns the pages, and starts the intro riffle once the book is on screen. */
export type SketchbookHandle = { turn: (dir: "next" | "prev") => void; intro: () => void };

export type SketchbookProps = {
  assetBaseUrl?: string;
  className?: string;
  /** Replaces the canonical plates. Files resolve against assetBaseUrl. */
  pages?: SketchbookPage[];
  /** Page the intro flip settles on. */
  land?: number;
  title?: string;
  /** Gate mode (PerthSketchbook): the host turns the pages, so wheel input comes here instead of scrolling the page. */
  gate?: boolean;
  onPage?: (index: number, count: number) => void;
  onWheel?: (deltaY: number) => void;
  /** Every page image is decoded and the fonts are loaded: safe to show and turn. */
  onReady?: () => void;
  ref?: Ref<SketchbookHandle>;
};

export function Sketchbook({
  assetBaseUrl = "/images/book/",
  className = "",
  pages,
  land,
  title = "Interactive sketchbook",
  gate = false,
  onPage,
  onWheel,
  onReady,
  ref,
}: SketchbookProps) {
  const [ready, setReady] = useState(false);
  const documentSource = useMemo(
    () => createSketchbookDocument(assetBaseUrl, { pages, land, gate }),
    [assetBaseUrl, pages, land, gate],
  );

  const frame = useRef<HTMLIFrameElement>(null);
  // Ready = the frame says every page image is decoded (sketchbook:ready), not just that its HTML loaded:
  // showing it earlier flipped onto blank pages. The frame can finish before hydration, so we ping it on
  // mount; a long fallback shows it anyway if the frame never answers.
  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: "sketchbook:ping" }, "*");
    const timer = setTimeout(() => setReady(true), 20000);
    return () => clearTimeout(timer);
  }, []);

  // Wheel input forwarded from the frame: replay it on the host so Lenis (or
  // native scrolling when Lenis is off) handles it like any other wheel.
  // In gate mode it goes to the gate instead, along with each settled page.
  useImperativeHandle(ref, () => ({
    turn: (dir) => frame.current?.contentWindow?.postMessage({ type: "sketchbook:step", dir }, "*"),
    intro: () => frame.current?.contentWindow?.postMessage({ type: "sketchbook:intro" }, "*"),
  }), []);
  const emitReady = useEffectEvent(() => onReady?.());
  const emitPage = useEffectEvent((i: number, n: number) => onPage?.(i, n));
  const forwardWheel = useEffectEvent((deltaY: number) => {
    if (!onWheel) return false;
    onWheel(deltaY);
    return true;
  });
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "sketchbook:ready") {
        setReady(true);
        emitReady();
        return;
      }
      if (e.data?.type === "sketchbook:page") {
        emitPage(e.data.i as number, e.data.n as number);
        return;
      }
      if (e.data?.type !== "sketchbook:wheel") return;
      const { dx, dy, mode } = e.data as { dx: number; dy: number; mode: number };
      const unit = mode === 1 ? 16 : mode === 2 ? window.innerHeight : 1;
      if (forwardWheel(dy * unit)) return;
      if (document.documentElement.classList.contains("lenis")) {
        window.dispatchEvent(new WheelEvent("wheel", { deltaX: dx, deltaY: dy, deltaMode: mode, cancelable: true }));
      } else {
        window.scrollBy({ left: dx * unit, top: dy * unit });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className={`sketchbook${className ? ` ${className}` : ""}`} data-state={ready ? "ready" : "loading"}>
      <iframe
        ref={frame}
        className={`sketchbook__frame${ready ? " is-ready" : ""}`}
        title={title}
        srcDoc={documentSource}
        sandbox="allow-scripts"
        loading="eager"
        onLoad={() => frame.current?.contentWindow?.postMessage({ type: "sketchbook:ping" }, "*")}
      />
    </div>
  );
}
