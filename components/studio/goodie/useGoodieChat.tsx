"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ConversationProvider,
  useConversationControls,
  useConversationStatus,
  type MessagePayload,
} from "@elevenlabs/react";
import { ELEVENLABS_AGENT_ID } from "@/lib/elevenlabs";

export type GoodieLine = { id: string; role: "user" | "assistant"; text: string };
/** Same vocabulary as the AI SDK chat status, so the AI Elements composer can read it. */
export type GoodieChatStatus = "ready" | "submitted" | "streaming" | "error";

type Store = {
  lines: GoodieLine[];
  addUserLine: (text: string) => void;
  failed: boolean;
  setFailed: (v: boolean) => void;
};

const GoodieChatContext = createContext<Store | null>(null);

/**
 * Text chat with the ElevenLabs Goodie agent: the same agent the Talk tab calls, in text-only mode.
 * Nothing connects until the visitor sends a first message.
 */
export function GoodieChatProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<GoodieLine[]>([]);
  const [failed, setFailed] = useState(false);

  const onMessage = useCallback((m: MessagePayload) => {
    const text = m.message?.trim();
    if (!text) return;
    const role = m.source === "user" ? "user" : "assistant";
    const id = m.response_id ?? `e${m.event_id}-${role}`;
    setLines((prev) => {
      // Typed lines are shown straight away; skip the server's echo of them.
      if (role === "user" && prev.slice(-3).some((l) => l.role === "user" && l.text === text)) return prev;
      const i = prev.findIndex((l) => l.id === id);
      const line: GoodieLine = { id, role, text };
      if (i === -1) return [...prev, line];
      const next = prev.slice();
      next[i] = line;
      return next;
    });
  }, []);

  const addUserLine = useCallback((text: string) => {
    setLines((prev) => [...prev, { id: `u${prev.length}-${Date.now()}`, role: "user", text }]);
  }, []);

  const store = useMemo(() => ({ lines, addUserLine, failed, setFailed }), [lines, addUserLine, failed]);

  return (
    <GoodieChatContext.Provider value={store}>
      <ConversationProvider onMessage={onMessage} onError={() => setFailed(true)}>
        {children}
      </ConversationProvider>
    </GoodieChatContext.Provider>
  );
}

export function useGoodieChat() {
  const store = useContext(GoodieChatContext);
  if (!store) throw new Error("useGoodieChat must be used inside GoodieChatProvider");
  const { lines, addUserLine, failed, setFailed } = store;
  const { startSession, endSession, sendUserMessage } = useConversationControls();
  const { status: link } = useConversationStatus();
  const pending = useRef<string | null>(null);
  const [stopped, setStopped] = useState(false);
  const [dropped, setDropped] = useState(false);
  const [prevLink, setPrevLink] = useState(link);
  const waiting = lines.at(-1)?.role === "user" && !stopped;

  // The link fell over while a reply was awaited: show the retry state instead of waiting forever.
  // Idle hang-ups (nothing awaited) and our own stop are not failures. Adjusted while rendering, as GoodieVoice does.
  if (prevLink !== link) {
    setPrevLink(link);
    if (link === "disconnected" && (prevLink === "connected" || prevLink === "connecting") && waiting) setDropped(true);
  }

  // Send a message typed before the session finished connecting.
  useEffect(() => {
    if (link === "connected" && pending.current) {
      sendUserMessage(pending.current);
      pending.current = null;
    }
  }, [link, sendUserMessage]);

  // Hang up when the chat closes.
  const endRef = useRef(endSession);
  useEffect(() => {
    endRef.current = endSession;
  }, [endSession]);
  useEffect(() => () => void endRef.current(), []);

  const send = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setFailed(false);
      setStopped(false);
      setDropped(false);
      addUserLine(clean);
      if (link === "connected") {
        sendUserMessage(clean);
        return;
      }
      pending.current = clean;
      if (link === "connecting") return;
      // Retry after an errored session: end it first, or startSession is ignored while the old one is still held.
      if (link === "error") endSession();
      try {
        startSession({ agentId: ELEVENLABS_AGENT_ID, connectionType: "websocket", textOnly: true });
      } catch {
        pending.current = null;
        setFailed(true);
      }
    },
    [addUserLine, endSession, link, sendUserMessage, setFailed, startSession],
  );

  const stop = useCallback(() => {
    pending.current = null;
    setStopped(true);
  }, []);

  const errored = failed || dropped;
  const status = (errored ? "error" : waiting ? "submitted" : "ready") as GoodieChatStatus;

  return { lines, send, stop, status, failed: errored };
}
