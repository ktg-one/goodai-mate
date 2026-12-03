"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  ConversationProvider,
  useConversationControls,
  useConversationMode,
  useConversationStatus,
} from "@elevenlabs/react";
import { MessageCircle, Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";
import { VoiceRing } from "voice-ring";
import { ELEVENLABS_AGENT_ID } from "@/lib/elevenlabs";
import { SURVEY_URL } from "@/lib/links";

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
    sub: "Goodie can't take calls through the website right now. You can try text chat or leave an enquiry.",
    label: "Voice unavailable",
    icon: "off",
  },
};

const BUSY: VoiceState[] = ["mic", "connecting"];

// Voice ring (libraries.dev, MIT, pinned 0.2.0): the call button's orb. It drifts while idle, spins while
// connecting, and moves with the visitor's mic (listening) or Goodie's voice (speaking). Kev's pick:
// the "mono" type, two loops of ink tube that a voice opens into a turning globe, coloured terracotta
// (--rust #a44328) through the "calm" emotion. Plain 2D canvas, no WebGL.
const RING_TINT = { calm: { r: 164, g: 67, b: 40 } };
const RING_STATE: Record<VoiceState, "idle" | "listening" | "speaking" | "processing"> = {
  idle: "idle",
  mic: "processing",
  connecting: "processing",
  listening: "listening",
  speaking: "speaking",
  ended: "idle",
  blocked: "idle",
  unavailable: "idle",
};

/** Goodie's face (same eyes and smile as GoodieArt), drawn as thin ink line art to sit inside the ring. */
function GoodieFace() {
  return (
    <svg className="gd-ring-face" viewBox="16 31 32 24" aria-hidden="true">
      <circle cx="23.5" cy="40" r="2.4" fill="currentColor" />
      <circle cx="40.5" cy="40" r="2.4" fill="currentColor" />
      <path d="M26 49c3.5 3.5 8.5 3.5 12 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** The voice panel. Pure presentation: every state can be rendered without a live call. */
export function VoiceStage({
  state,
  onStart,
  onEnd,
  onSwitchToChat,
  level,
}: {
  state: VoiceState;
  onStart?: () => void;
  onEnd?: () => void;
  onSwitchToChat?: () => void;
  /** 0..1, read every frame: the visitor's mic while listening, Goodie's voice while speaking. */
  level?: () => number;
}) {
  const c = COPY[state];
  const live = state === "listening" || state === "speaking";
  const dead = state === "unavailable";
  const ring = !dead && state !== "blocked";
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
          {ring && (
            <VoiceRing
              className="gd-ring"
              type="mono"
              color="#333b32"
              size={200}
              state={RING_STATE[state]}
              level={live ? level : undefined}
              emotion="calm"
              emotionColors={RING_TINT}
              theme="light"
              speed={0.8}
            />
          )}
          {ring ? <GoodieFace /> : <Icon />}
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
            <Link className="gd-pill" href={SURVEY_URL}>
              Leave an enquiry
            </Link>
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
  const { startSession, endSession, getInputVolume, getOutputVolume } = useConversationControls();
  const { status } = useConversationStatus();
  const { isSpeaking } = useConversationMode();
  const [phase, setPhase] = useState<"idle" | "mic" | "blocked" | "unavailable" | "ended">("idle");
  const [prevStatus, setPrevStatus] = useState(status);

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

  // The ring reads this every frame; the SDK's volumes are 0..1 already.
  const level = useCallback(() => {
    try {
      return isSpeaking ? getOutputVolume() : getInputVolume();
    } catch {
      return 0;
    }
  }, [isSpeaking, getInputVolume, getOutputVolume]);

  return <VoiceStage state={state} onStart={start} onEnd={endSession} onSwitchToChat={onSwitchToChat} level={level} />;
}

/** Voice through ElevenLabs' own React SDK, with our UI. Nothing starts until the visitor taps. */
export function GoodieVoice({ onSwitchToChat }: { onSwitchToChat: () => void }) {
  return (
    <ConversationProvider>
      <GoodieVoiceLive onSwitchToChat={onSwitchToChat} />
    </ConversationProvider>
  );
}
