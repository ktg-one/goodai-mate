"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { m, useReducedMotion } from "framer-motion";
import { MessageCircle, Mic, MicOff, Square, Volume2, VolumeX, X, ArrowUp } from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputButton,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Suggestion } from "@/components/ai-elements/suggestion";
import { GoodieFace, LeafShadow } from "@/components/studio/goodie/GoodieArt";
import { GoodieVoice } from "@/components/studio/goodie/GoodieVoice";
import { PHONE_DISPLAY, PHONE_HREF } from "@/lib/links";
import "@/app/goodie-widget.css";

interface ElevenLabsMascotProps {
  onClose?: () => void;
  initialMode?: "voice" | "private";
}

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const QUICK_QUESTIONS = [
  "What do you build?",
  "How does setup work?",
  "Can you automate my calls?",
] as const;

const EASE = [0.16, 1, 0.3, 1] as const;

function speakAussieReply(text: string, enabled: boolean) {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-AU";
    utter.pitch = 0.95;
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  } catch {
    /* speech synthesis unavailable */
  }
}

function createSpeechRecognizer(
  onTranscript: (text: string) => void,
  onEnd: () => void,
): SpeechRecognitionLike | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as Record<string, unknown>;
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  if (typeof Ctor !== "function") return null;
  try {
    const rec = new (Ctor as new () => SpeechRecognitionLike)();
    rec.lang = "en-AU";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript?.trim() || "";
      if (text) onTranscript(text);
    };
    rec.onerror = onEnd;
    rec.onend = onEnd;
    rec.start();
    return rec;
  } catch {
    return null;
  }
}

/** The visible words of a message: its text parts joined. Tool and step parts carry no words. */
const messageText = (msg: UIMessage) =>
  msg.parts.map((p) => (p.type === "text" ? p.text : "")).join("");

function Who({ goodie }: { goodie: boolean }) {
  return goodie ? (
    <p className="gd-who">
      <GoodieFace className="size-7" />
      <span className="gd-who-name">Goodie</span>
    </p>
  ) : (
    <p className="gd-who">You</p>
  );
}

function PrivateAiChatSection({ voiceReplyOn }: { voiceReplyOn: boolean }) {
  const reduce = useReducedMotion();
  // Text chat is a standard AI SDK chat: useChat posts to /api/chat (the default transport) and streams the reply.
  const { messages, sendMessage, status, stop } = useChat();
  const error = status === "error";
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const prevStatus = useRef(status);
  const stopped = useRef(false);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    const wasBusy = prevStatus.current === "submitted" || prevStatus.current === "streaming";
    prevStatus.current = status;
    if (wasBusy && status === "ready" && !stopped.current) {
      // Only a reply that finished on its own: a Stop must not read out the half reply.
      const last = messages.at(-1);
      if (last?.role === "assistant") speakAussieReply(messageText(last), voiceReplyOn);
    }
  }, [status, messages, voiceReplyOn]);

  // Closing the chat tab ends any reply still streaming.
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);
  useEffect(() => () => void stopRef.current(), []);

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setVoiceError(null);
    stopped.current = false;
    void sendMessage({ text: clean });
  };

  const stopReply = () => {
    stopped.current = true;
    void stop();
  };

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = createSpeechRecognizer(send, () => setListening(false));
    if (!rec) {
      setVoiceError("Your browser can't do voice typing. Pop your question in the box instead.");
      return;
    }
    recognitionRef.current = rec;
    setListening(true);
  };

  // No words on screen yet: waiting for the model, or it is calling the lead tool before it speaks.
  const last = messages.at(-1);
  const awaitingFirstToken =
    status === "submitted" || (status === "streaming" && (last?.role === "user" || (last ? !messageText(last) : false)));

  // The welcome sits outside the stick-to-bottom log, so an empty chat opens at the top.
  const empty = messages.length === 0 && !awaitingFirstToken && !error && !voiceError;

  const enter = reduce
    ? {}
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.6, ease: EASE },
      };

  return (
    <section aria-label="Chat with Goodie" className="flex min-h-0 flex-1 flex-col">
      {empty ? (
        <div className="gd-convo overflow-y-auto">
          <div className="gd-convo-inner flex flex-col">
            <div className="gd-welcome">
              <GoodieFace className="size-24" />
              <h3>G&apos;day, I&apos;m Goodie.</h3>
              <p>Ask me about phone answering, photo enquiries, websites or getting your evenings back.</p>
              <p className="gd-chips-label">Not sure where to start? Tap one to ask it.</p>
              <div className="gd-chips">
                {QUICK_QUESTIONS.map((q) => (
                  <Suggestion key={q} suggestion={q} onClick={send} className="gd-chip" />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
      <Conversation className="gd-convo" aria-live="polite" aria-relevant="additions text">
        <ConversationContent className="gd-convo-inner">
          {messages.map((msg) => {
            const goodie = msg.role !== "user";
            const text = messageText(msg);
            if (!text) return null;
            return (
              <m.div key={msg.id} {...enter}>
                <Message from={msg.role} className={`gd-msg ${goodie ? "" : "is-user"}`}>
                  <Who goodie={goodie} />
                  <MessageContent className={`gd-bubble ${goodie ? "is-goodie" : "is-user"}`}>
                    {goodie ? (
                      <MessageResponse isAnimating={busy && msg.id === last?.id}>{text}</MessageResponse>
                    ) : (
                      text
                    )}
                  </MessageContent>
                </Message>
              </m.div>
            );
          })}

          {awaitingFirstToken && (
            <Message from="assistant" className="gd-msg" role="status">
              <Who goodie />
              <MessageContent className="gd-bubble is-goodie gd-typing">
                <span className="sr-only">Goodie is typing</span>
                <i aria-hidden="true" />
                <i aria-hidden="true" />
                <i aria-hidden="true" />
              </MessageContent>
            </Message>
          )}

          {(error || voiceError) && (
            <Message from="assistant" className="gd-msg" role="alert">
              <Who goodie />
              <MessageContent className="gd-bubble is-error">
                <p>
                  {voiceError ?? (
                    <>
                      Sorry, I dropped the ball there. Give it another go, or ring us on{" "}
                      <a href={PHONE_HREF}>{PHONE_DISPLAY}</a>.
                    </>
                  )}
                </p>
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton className="gd-round" aria-label="Jump to the latest message" />
      </Conversation>
      )}

      <div className="gd-dock">
        <PromptInput
          className="gd-composer"
          onSubmit={({ text }) => send(text)}
        >
          <PromptInputButton
            onClick={toggleListening}
            disabled={busy}
            aria-label={listening ? "Stop listening" : "Speak your question"}
            aria-pressed={listening}
            className={`gd-round ${listening ? "is-on" : ""}`}
          >
            {listening ? <MicOff /> : <Mic />}
          </PromptInputButton>
          <PromptInputTextarea
            className="gd-input"
            placeholder="Type your question..."
            aria-label="Message Goodie"
            enterKeyHint="send"
            onKeyDown={(e) => {
              // While a reply is pending the submit button is the Stop button, so the kit would still submit on Enter,
              // clear the form and have send() drop the text. Keep the draft instead.
              if (busy && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) e.preventDefault();
            }}
          />
          <PromptInputSubmit
            status={status}
            onStop={stopReply}
            variant="ghost"
            size="icon-sm"
            aria-label={busy ? "Stop the reply" : "Send message"}
            className={`gd-send ${busy ? "is-stop" : ""}`}
          >
            {busy ? <Square fill="currentColor" /> : <ArrowUp />}
          </PromptInputSubmit>
        </PromptInput>
        <p className="gd-fineprint">AI providers process chat messages. Keep passwords and card numbers out of it. <Link href="/privacy" className="underline">Privacy policy</Link></p>
      </div>
    </section>
  );
}

export function ElevenLabsMascot({ onClose, initialMode = "voice" }: ElevenLabsMascotProps) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<"voice" | "private">(initialMode);
  const [voiceReplyOn, setVoiceReplyOn] = useState(true);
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

  const switchToPrivate = () => setMode("private");

  const tabs = [
    { id: "voice", label: "Talk", Icon: Mic },
    { id: "private", label: "Chat", Icon: MessageCircle },
  ] as const;

  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    if (mode === "voice") switchToPrivate();
    else setMode("voice");
    requestAnimationFrame(() =>
      panelRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus(),
    );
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
                {mode === "voice" ? "Here for a yarn" : "Perth mate, online"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {mode === "private" && (
              <button
                type="button"
                onClick={() => setVoiceReplyOn((v) => !v)}
                className="gd-round"
                aria-pressed={voiceReplyOn}
                aria-label={voiceReplyOn ? "Mute spoken replies" : "Unmute spoken replies"}
              >
                {voiceReplyOn ? <Volume2 /> : <VolumeX />}
              </button>
            )}
            <button type="button" onClick={onClose} className="gd-round" aria-label="Close Goodie">
              <X />
            </button>
          </div>
        </header>

        <div role="tablist" aria-label="How do you want to talk to Goodie?" className="gd-tabs" onKeyDown={onTabKey}>
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`goodie-tab-${id}`}
              aria-selected={mode === id}
              aria-controls="goodie-tabpanel"
              tabIndex={mode === id ? 0 : -1}
              onClick={() => (id === "voice" ? setMode("voice") : switchToPrivate())}
              className="gd-tab"
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id="goodie-tabpanel"
          aria-labelledby={`goodie-tab-${mode}`}
          className="flex min-h-0 flex-1 flex-col"
        >
          {mode === "voice" ? (
            <GoodieVoice onSwitchToChat={switchToPrivate} />
          ) : (
            <PrivateAiChatSection voiceReplyOn={voiceReplyOn} />
          )}
        </div>
      </m.div>
    </aside>
  );
}
