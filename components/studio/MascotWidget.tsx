"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Mascot } from "page-mascot";
import { Phone, MessageSquare, Mic, Send, X } from "lucide-react";
import { GoodieFace, LeafShadow } from "@/components/studio/goodie/GoodieArt";
import "@/app/goodie-widget.css";
import { PHONE_DISPLAY, PHONE_HREF, SURVEY_URL } from "@/lib/links";

const ElevenLabsMascot = dynamic(
  () => import("./ElevenLabsMascot").then((mod) => mod.ElevenLabsMascot),
  {
    ssr: false,
    loading: () => null,
  }
);

export function MascotWidget() {
  const [open, setOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [assistantMode, setAssistantMode] = useState<"voice" | "private">("voice");
  const panelRef = useRef<HTMLDivElement>(null);
  const mascotRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    const handleOpenVoice = () => {
      setAssistantMode("voice");
      setVoiceOpen(true);
      setOpen(false);
    };
    window.addEventListener("openVoiceWidget", handleOpenVoice);
    return () => window.removeEventListener("openVoiceWidget", handleOpenVoice);
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        mascotRef.current?.querySelector("button")?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  // page-mascot owns the button and takes no ARIA props, so set the disclosure state on it.
  // Runs after every render: page-mascot can re-create its button and drop the attributes.
  useEffect(() => {
    const button = mascotRef.current?.querySelector("button");
    button?.setAttribute("aria-expanded", String(open));
    button?.setAttribute("aria-controls", "goodie-panel");
  });

  // When the chat/voice panel closes, the launcher mounts again: hand focus back to it.
  useEffect(() => {
    if (voiceOpen || !restoreFocus.current) return;
    restoreFocus.current = false;
    mascotRef.current?.querySelector("button")?.focus();
  }, [voiceOpen]);

  useEffect(() => {
    const button = mascotRef.current?.querySelector("button");
    if (!button) return;
    const toggle = () => setOpen((prev) => !prev);
    button.addEventListener("click", toggle);
    return () => button.removeEventListener("click", toggle);
  }, [voiceOpen]);

  return (
    <>
      {/* Voice Assistant Panel - rendered seamlessly without a colliding duplicate button */}
      {voiceOpen && (
        <ElevenLabsMascot
          initialMode={assistantMode}
          onClose={() => {
            restoreFocus.current = true;
            setVoiceOpen(false);
            setAssistantMode("voice");
          }}
        />
      )}

      {/* Mascot Companion */}
      {!voiceOpen && (
        <aside
          aria-label="Good'Ai Companion"
          className="goodie-root fixed right-4 z-50 flex flex-col items-end gap-2 select-none sm:right-6"
          style={{
            bottom: "max(1.5rem, env(safe-area-inset-bottom))",
            paddingRight: "env(safe-area-inset-right)",
          }}
        >
          {/* Quick actions card, opened from the mascot */}
          {open && (
            <div
              ref={panelRef}
              id="goodie-panel"
              tabIndex={-1}
              role="region"
              aria-label="Goodie quick actions"
              className="gd-card"
            >
              <LeafShadow className="absolute -right-10 -top-6 -z-10 w-56" opacity={0.1} />
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <GoodieFace className="size-12 shrink-0" />
                  <div>
                    <h2 className="gd-title">Goodie</h2>
                    <p className="gd-status">G&apos;day! How can I help?</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    mascotRef.current?.querySelector("button")?.focus();
                  }}
                  className="gd-round"
                  aria-label="Close Goodie"
                >
                  <X />
                </button>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setAssistantMode("voice");
                    setVoiceOpen(true);
                  }}
                  className="gd-action"
                >
                  <span className="gd-action-ico" aria-hidden="true"><Mic /></span>
                  <span>
                    Talk to Goodie
                    <small>Have a yarn out loud</small>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setAssistantMode("private");
                    setVoiceOpen(true);
                  }}
                  className="gd-action is-ink"
                >
                  <span className="gd-action-ico" aria-hidden="true"><MessageSquare /></span>
                  <span>
                    Type to Goodie
                    <small>Ask a question in writing</small>
                  </span>
                </button>
                <a href={PHONE_HREF} className="gd-action is-sage">
                  <span className="gd-action-ico" aria-hidden="true"><Phone /></span>
                  <span>
                    Ring {PHONE_DISPLAY}
                    <small>Talk to the team</small>
                  </span>
                </a>
                <Link href={SURVEY_URL} className="gd-action is-sage" onClick={() => setOpen(false)}>
                  <span className="gd-action-ico" aria-hidden="true"><Send /></span>
                  <span>
                    Leave your details
                    <small>We&apos;ll get back to you</small>
                  </span>
                </Link>
              </div>
              <p className="gd-voice-note mt-3">
                When you talk, your voice goes through ElevenLabs and isn&apos;t kept to identify you.
              </p>
            </div>
          )}

          {/* Mascot character. <Mascot> renders its own <button>, so the toggle is
              attached to that button in an effect instead of nesting a second button around it. */}
          <div
            ref={mascotRef}
            className="cursor-pointer transition-transform hover:scale-105 active:scale-95 drop-shadow-md"
            title="Say g'day to Goodie!"
          >
            <Mascot
              directions="/mascots/goodie/directions.webp"
              reactions="/mascots/goodie/reactions.webp"
              size={110}
              label="Goodie — quick actions"
            />
          </div>
        </aside>
      )}
    </>
  );
}
