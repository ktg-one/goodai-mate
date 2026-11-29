"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConversationProvider,
  useConversationControls,
  useConversationMode,
  useConversationStatus,
} from "@elevenlabs/react";
import { MessageCircle, Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";
import { ELEVENLABS_AGENT_ID } from "@/lib/elevenlabs";
import { PHONE_DISPLAY, PHONE_HREF } from "@/lib/links";

export type VoiceState =
  | "idle"
  | "mic"
  | "connecting"
  | "listening"
  | "speaking"
  | "ended"
  | "blocked"
  | "unavailable";

const COPY: Record<
  VoiceState,
  { title: string; sub: string; label: string; icon: "mic" | "off" | "end" | "again" }
> = {
  idle: {
    title: "Have a yarn with Goodie",
    sub: "Tap the button and just talk, like you would on the phone.",
    label: "Talk to Goodie",
    icon: "mic",
  },
  mic: {
    title: "Pop-up time",
    sub: "Your browser will ask to use the microphone. Tap Allow so Goodie can hear you.",
    label: "Waiting for the mic",
    icon: "mic",
  },
  connecting: {
    title: "Ringing Goodie...",
    sub: "Hang on a tick, nearly there.",
    label: "Connecting",
    icon: "mic",
  },
  listening: {
    title: "Go for it, I'm listening",
    sub: "Say what you need. Tap End call whenever you're done.",
    label: "End call",
    icon: "end",
  },
  speaking: {
    title: "Goodie's talking",
    sub: "You can jump in any time, just start speaking.",
    label: "End call",
    icon: "end",
  },
  ended: {
    title: "That's the call done",
    sub: "Thanks for the chat. Want another go, or type it out instead?",
    label: "Talk again",
    icon: "again",
  },
  blocked: {
    title: "The mic's blocked",
    sub: "Tap the little lock or mic icon next to the web address, allow the microphone, then try again. Or just type to Goodie.",
    label: "Try the mic again",
    icon: "off",
  },
  unavailable: {
    title: "Voice is having a rest",
    sub: "Goodie can't take calls through the website right now. Chat is working fine, or give us a ring.",
    label: "Voice unavailable",
    icon: "off",
  },
};

const BUSY: VoiceState[] = ["mic", "connecting"];

/** The voice panel. Pure presentation: every state can be rendered without a live call. */
export function VoiceStage({
  state,
  onStart,
  onEnd,
  onSwitchToChat,
}: {
  state: VoiceState;
  onStart?: () => void;
  onEnd?: () => void;
  onSwitchToChat?: () => void;
}) {
  const c = COPY[state];
  const live = state === "listening" || state === "speaking";
  const dead = state === "unavailable";
  const Icon = c.icon === "end" ? PhoneOff : c.icon === "off" ? MicOff : c.icon === "again" ? RotateCcw : Mic;

  return (
    <section aria-label="Talk to Goodie" className="gd-voice" data-state={state}>
      <button
        type="button"
        className="gd-orb-btn"
        onClick={live ? onEnd : onStart}
        disabled={dead || BUSY.includes(state)}
      >
        <span className="gd-orb" aria-hidden="true">
          <Icon />
        </span>
        <span className="gd-orb-label">{c.label}</span>
      </button>

      <div aria-live="polite" className="flex flex-col items-center gap-3">
        <h3 className="gd-voice-title">{c.title}</h3>
        <p className="gd-voice-sub">{c.sub}</p>
      </div>

      {(state === "blocked" || state === "unavailable" || state === "ended") && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          <button type="button" className="gd-pill is-solid" onClick={onSwitchToChat}>
            <MessageCircle aria-hidden="true" />
            Type to Goodie
          </button>
          {state === "unavailable" && (
            <a className="gd-pill" href={PHONE_HREF}>
              Ring {PHONE_DISPLAY}
            </a>
          )}
        </div>
      )}

      <p className="gd-voice-note">
        Voice is optional. Your voice goes to our voice partner, ElevenLabs, only while the call is on.
      </p>
    </section>
  );
}

function GoodieVoiceLive({ onSwitchToChat }: { onSwitchToChat: () => void }) {
  const { startSession, endSession } = useConversationControls();
  const { status } = useConversationStatus();
  const { isSpeaking } = useConversationMode();
  const [phase, setPhase] = useState<"idle" | "mic" | "blocked" | "unavailable" | "ended">("idle");
  const [prevStatus, setPrevStatus] = useState(status);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Adjust state while rendering (React's recommended pattern) instead of in an effect.
  if (prevStatus !== status) {
    setPrevStatus(status);
    if (status === "disconnected" && prevStatus === "connected" && phase !== "unavailable") setPhase("ended");
    if (status === "error") setPhase("unavailable");
  }

  const start = useCallback(async () => {
    setPhase("mic");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setPhase("unavailable");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setPhase(name === "NotFoundError" ? "unavailable" : "blocked");
      return;
    }
    // The panel may have closed while the permission prompt was up: do not open a call nobody can end.
    if (!mounted.current) return;
    try {
      startSession({
        agentId: ELEVENLABS_AGENT_ID,
        connectionType: "webrtc",
        onError: () => setPhase("unavailable"),
      });
    } catch {
      setPhase("unavailable");
    }
  }, [startSession]);

  let state: VoiceState = phase;
  if (status === "connecting") state = "connecting";
  else if (status === "connected") state = isSpeaking ? "speaking" : "listening";

  return <VoiceStage state={state} onStart={start} onEnd={endSession} onSwitchToChat={onSwitchToChat} />;
}

/** Voice through ElevenLabs' own React SDK, with our UI. Nothing starts until the visitor taps. */
export function GoodieVoice({ onSwitchToChat }: { onSwitchToChat: () => void }) {
  return (
    <ConversationProvider>
      <GoodieVoiceLive onSwitchToChat={onSwitchToChat} />
    </ConversationProvider>
  );
}
