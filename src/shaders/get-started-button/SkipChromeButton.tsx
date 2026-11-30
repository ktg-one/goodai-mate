"use client";

// The Perth sketchbook's Skip button, wearing ThreeUI's GetStartedButton (liquid chrome, spectral ring,
// crystal knob with a scribbling pen). The chrome runs in a sandboxed frame (as in ThreeUI's own
// GetStartedButton.tsx); a real <button> stays the accessible control: it is the first Tab stop, Enter and
// Space work, screen readers read it. Until the chrome frame has loaded, that real button shows as the
// plain pill, so there is always a visible way out of the book.

import { useEffect, useRef, useState } from "react";
import { createSkipButtonDocument } from "./skipButtonDocument.js";

export function SkipChromeButton({ label, ariaLabel, onClick }: { label: string; ariaLabel: string; onClick: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  // built once; later label changes go in by message, so the chrome never reloads mid-animation
  const [doc] = useState(() => createSkipButtonDocument(label));

  // the chrome page pauses itself when the tab is hidden (its own visibilitychange handler)
  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: "skip-button:label", text: label, aria: ariaLabel }, "*");
  }, [label, ariaLabel]);

  const click = useRef(onClick);
  useEffect(() => { click.current = onClick; }, [onClick]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && e.data?.type === "skip-button:click") click.current();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className={`perth-sketchbook-skip${ready ? " is-chrome" : ""}`}>
      <iframe
        ref={frame}
        className="perth-sketchbook-skip-frame"
        title="Skip button decoration"
        aria-hidden="true"
        tabIndex={-1}
        srcDoc={doc}
        sandbox="allow-scripts"
        loading="eager"
        onLoad={() => {
          setReady(true);
          frame.current?.contentWindow?.postMessage({ type: "skip-button:label", text: label, aria: ariaLabel }, "*");
        }}
      />
      <button
        type="button"
        className="perth-sketchbook-skip-btn"
        aria-label={ariaLabel}
        onClick={onClick}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && frame.current?.contentWindow?.postMessage({ type: "skip-button:focus", on: true }, "*")}
        onBlur={() => frame.current?.contentWindow?.postMessage({ type: "skip-button:focus", on: false }, "*")}
      >
        {ariaLabel}
      </button>
    </div>
  );
}
