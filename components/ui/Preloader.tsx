"use client";

import { useEffect, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PRELOADER_SEEN_KEY } from "@/lib/preloader";

gsap.registerPlugin(ScrollTrigger);

export function Preloader() {
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let disposed = false;
        const html = document.documentElement;
        // Once per browser session (Kev, 2026-12-14: the site felt janky because every hard load, every
        // service page, blog post and the contact form, sat behind this 2.2s splash). The inline script in
        // app/layout.tsx marks a repeat load before first paint, CSS hides the overlay, and here the page
        // is simply ready: Reveal and ScrollFx start straight away and the browser keeps its scroll position.
        // The overlay stays mounted but display:none (globals.css), so it is out of view and the a11y tree.
        if (html.dataset.preloaderSeen === "true") {
            html.dataset.preloaderReady = "true";
            return;
        }
        html.dataset.loading = "true";
        if (!window.location.hash) window.scrollTo(0, 0);

        const windowLoaded = document.readyState === "complete"
            ? Promise.resolve()
            : new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
        const fontsReady = document.fonts?.ready.catch(() => undefined) ?? Promise.resolve();
        // Match the progress-line duration so the loader never disappears in
        // the middle of its own animation.
        const minimumDisplay = new Promise<void>((resolve) => window.setTimeout(resolve, 2200));

        // The homepage sketchbook (PerthSketchbook) loads 14 page images in its frame. Wait until it says
        // they are decoded (dialog[data-book="ready"]) or it isn't on this page (never rendered, or the
        // client dropped it: already read / deep link). Then give its 1.2s fade-in time to cover us, so the
        // homepage never flashes between the loader and the book.
        const bookReady = new Promise<void>((resolve) => {
            const check = () => {
                if (disposed) { observer.disconnect(); resolve(); return; }
                const book = document.querySelector<HTMLElement>(".perth-sketchbook");
                if (book && book.dataset.book !== "ready") return;
                observer.disconnect();
                if (book) window.setTimeout(resolve, 1300); else resolve();
            };
            const observer = new MutationObserver(() => { check(); });
            observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-book"] });
            check();
        });

        // Kev: if the page needs longer, let it. Only give up after 20s; the CSS failsafe in globals.css
        // ([data-preloader], 22s) covers the case where JS never runs.
        const maxWait = new Promise<void>((resolve) => window.setTimeout(resolve, 20000));

        Promise.race([Promise.all([windowLoaded, fontsReady, minimumDisplay, bookReady]), maxWait]).then(() => {
            if (disposed) return;
            requestAnimationFrame(() => requestAnimationFrame(() => {
                if (disposed) return;
                ScrollTrigger.refresh();
                try { sessionStorage.setItem(PRELOADER_SEEN_KEY, "1"); } catch { /* storage blocked: the splash shows again next load */ }
                setIsLoading(false);
            }));
        });

        return () => {
            disposed = true;
            delete html.dataset.loading;
        };
    }, []);

    return (
        <AnimatePresence mode="wait" onExitComplete={() => {
            const { dataset } = document.documentElement;
            delete dataset.loading;
            dataset.preloaderReady = "true";
        }}>
            {isLoading && (
                <m.div
                    key="preloader"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className="fixed inset-0 z-[99999] flex items-center justify-center bg-brand-paper text-brand-ink"
                    data-preloader=""
                    role="status"
                    aria-label="Loading Good'Ai"
                >
                    <div className="flex flex-col items-center">
                        {/* Plain CSS animations (globals.css "Preloader"), not Framer: they start on the first
                            paint, before any JS, so a slow phone sees the logo instead of a blank screen. */}
                        <span className="wordmark wordmark-loading preloader-mark" aria-hidden="true">
                            Good<span className="brand-apostrophe">’</span>Ai<span className="brand-period">.</span>
                        </span>
                        <div className="preloader-line mt-8 h-px w-48 origin-left bg-brand-coral" />
                    </div>
                </m.div>
            )}
        </AnimatePresence>
    );
}
