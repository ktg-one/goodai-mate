"use client";

import { useEffect, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function Preloader() {
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let disposed = false;
        document.documentElement.dataset.loading = "true";
        if (!window.location.hash) window.scrollTo(0, 0);

        const windowLoaded = document.readyState === "complete"
            ? Promise.resolve()
            : new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
        const fontsReady = document.fonts?.ready.catch(() => undefined) ?? Promise.resolve();
        // Match the progress-line duration so the loader never disappears in
        // the middle of its own animation.
        const minimumDisplay = new Promise<void>((resolve) => window.setTimeout(resolve, 2200));

        // Never wait longer than this for load/fonts; the CSS failsafe in
        // globals.css ([data-preloader], 10s) covers the case where JS never runs.
        const maxWait = new Promise<void>((resolve) => window.setTimeout(resolve, 8000));

        Promise.race([Promise.all([windowLoaded, fontsReady, minimumDisplay]), maxWait]).then(() => {
            if (disposed) return;
            requestAnimationFrame(() => requestAnimationFrame(() => {
                if (disposed) return;
                ScrollTrigger.refresh();
                setIsLoading(false);
                window.setTimeout(() => {
                    delete document.documentElement.dataset.loading;
                }, 450);
            }));
        });

        return () => {
            disposed = true;
            delete document.documentElement.dataset.loading;
        };
    }, []);

    return (
        <AnimatePresence mode="wait">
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
                        <m.span
                            initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                            className="wordmark wordmark-loading"
                            aria-hidden="true"
                        >Good<span className="brand-apostrophe">’</span>Ai<span className="brand-period">.</span></m.span>
                        <m.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: [0, 0.72, 1] }}
                            transition={{ duration: 2.2, times: [0, 0.75, 1], ease: [0.76, 0, 0.24, 1] }}
                            transformTemplate={({ scaleX }) => `scaleX(${scaleX})`}
                            className="mt-8 h-px w-48 origin-left bg-brand-coral"
                        />
                    </div>
                </m.div>
            )}
        </AnimatePresence>
    );
}
