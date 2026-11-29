import type { UIMessage } from "ai";

export const MAX_CHAT_MESSAGES = 40;
export const MAX_CHAT_MESSAGE_CHARS = 4000;
/** Whole message, serialized: stops reasoning, tool and other non-text parts from carrying a huge payload. */
export const MAX_CHAT_MESSAGE_JSON_CHARS = 8000;
/** Whole request body, in bytes, checked before any JSON parsing. */
export const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_ROLES = ["user", "assistant"];
/** Exact-match allowlists (no trimming, no case folding). Anything else, including `file` and other `tool-*`, is rejected. */
export const USER_PART_TYPES: readonly string[] = ["text"];
export const ASSISTANT_PART_TYPES: readonly string[] = ["text", "reasoning", "step-start"];
/** The only tool the chat has. useChat sends its finished call back as a `tool-captureLead` part on an assistant message. */
export const CAPTURE_LEAD_PART_TYPE = "tool-captureLead";
const FINISHED_TOOL_STATES: readonly string[] = ["output-available", "output-error"];

export type BoundedBody = { ok: true; text: string } | { ok: false; tooLarge: true };

/**
 * Reads a request body stream as UTF-8 text, stopping (and cancelling the stream) as soon as more than `maxBytes`
 * arrive, so an oversized body without a Content-Length is never buffered whole. A declared length over the cap
 * is refused before reading. A null or empty body gives "".
 */
export async function readBoundedText(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number = MAX_BODY_BYTES,
  declaredLength?: string | null,
): Promise<BoundedBody> {
  if (declaredLength != null && Number(declaredLength) > maxBytes) {
    await body?.cancel().catch(() => undefined);
    return { ok: false, tooLarge: true };
  }
  if (!body) return { ok: true, text: "" };
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, tooLarge: true };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { ok: true, text: text + decoder.decode() };
  } finally {
    reader.releaseLock();
  }
}

export type ChatParse =
  | { ok: true; messages: UIMessage[] }
  | { ok: false; status: number; error: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A completed tool call only: the model never sees a half-finished call, and the server never re-runs one. */
const isFinishedCaptureLeadPart = (p: Record<string, unknown>): boolean =>
  typeof p.toolCallId === "string" &&
  typeof p.state === "string" &&
  FINISHED_TOOL_STATES.includes(p.state) &&
  isObject(p.input) &&
  (p.state === "output-available" ? isObject(p.output) : typeof p.errorText === "string");

const isWellFormedMessage = (m: unknown): boolean => {
  if (!isObject(m) || typeof m.role !== "string" || !ALLOWED_ROLES.includes(m.role)) return false;
  if (!Array.isArray(m.parts) || m.parts.length === 0) return false;
  const allowed = m.role === "user" ? USER_PART_TYPES : ASSISTANT_PART_TYPES;
  return m.parts.every((p) => {
    if (!isObject(p) || typeof p.type !== "string") return false;
    if (m.role === "assistant" && p.type === CAPTURE_LEAD_PART_TYPE) return isFinishedCaptureLeadPart(p);
    return allowed.includes(p.type) && (p.type === "step-start" || typeof p.text === "string");
  });
};

/** Validates the client-sent chat body before it reaches the model. */
export function parseChatMessages(body: unknown): ChatParse {
  const messages = isObject(body) ? body.messages : undefined;
  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, status: 400, error: "No messages provided" };
  }
  if (messages.length > MAX_CHAT_MESSAGES) {
    return { ok: false, status: 413, error: "Too many messages" };
  }
  if (!messages.every(isWellFormedMessage)) {
    return { ok: false, status: 400, error: "Malformed messages" };
  }
  const tooLong = (messages as UIMessage[]).some(
    (m) => m.parts.reduce((n, p) => n + (p.type === "text" ? p.text.length : 0), 0) > MAX_CHAT_MESSAGE_CHARS,
  );
  if (tooLong || messages.some((m) => JSON.stringify(m).length > MAX_CHAT_MESSAGE_JSON_CHARS)) {
    return { ok: false, status: 413, error: "Message too long" };
  }
  return { ok: true, messages: messages as UIMessage[] };
}

/** Size-checks and parses the raw request text, then validates it. Pure, so the route stays thin and this is unit tested. */
export function parseChatBody(raw: string): ChatParse {
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: "Request too large" };
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: "Invalid request body" };
  }
  return parseChatMessages(body);
}
