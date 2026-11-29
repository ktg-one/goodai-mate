import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type UIMessageChunk,
} from "ai";
import { parseChatBody, readBoundedText } from "../chat-request.ts";
import { PHONE_DISPLAY } from "../links.ts";
import { clientIp, limitRequest } from "../rate-limit.ts";
import { isLeadDryRun, createCaptureLeadTool, LEADS_PER_WINDOW, LEADS_PER_WINDOW_NO_IP } from "./lead-tool.ts";
import { buildSystemPrompt } from "./prompt.ts";

/** A "provider/model" string routed through Vercel AI Gateway. Override with the CHAT_MODEL env var. */
export const DEFAULT_CHAT_MODEL = "anthropic/claude-haiku-5.5";

/** Shown in the chat when the model fails before it says anything. Never a made-up answer. */
export const CHAT_FAILURE_TEXT = `Sorry, I dropped the ball there. Give it another go, or ring us on ${PHONE_DISPLAY}.`;

/** Give up on a model that stays silent well inside the route's maxDuration so the visitor still gets the message. */
export const FIRST_TOKEN_TIMEOUT_MS = 15_000;
export const TOTAL_TIMEOUT_MS = 25_000;
const MAX_STEPS = 3;
const MAX_OUTPUT_TOKENS = 700;

export const resolveChatModel = (env: Record<string, string | undefined> = process.env): string =>
  env.CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL;

export interface ChatHandlerDeps {
  /** Tests pass a mock model. In production this is the Gateway model string from CHAT_MODEL. */
  model?: LanguageModel;
  env?: Record<string, string | undefined>;
  systemPrompt?: string;
  firstTokenTimeoutMs?: number;
  totalTimeoutMs?: number;
  deliver?: Parameters<typeof createCaptureLeadTool>[0]["deliver"];
}

/**
 * POST /api/chat. The standard AI SDK shape: parse the UI messages, streamText with the system prompt and tools,
 * return the UI message stream response. Around it: rate limit, bounded body, first-token deadline, abort on
 * client disconnect, and an honest failure message instead of a made-up answer.
 */
export async function handleChatRequest(request: Request, deps: ChatHandlerDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env;

  const limited = limitRequest(request, "chat", { limit: 15, globalLimit: 90, windowMs: 60_000 });
  if (!limited.ok) {
    return Response.json(
      { error: "Too many messages just now. Wait a minute, or call us." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  const body = await readBoundedText(request.body, undefined, request.headers.get("content-length"));
  if (!body.ok) return Response.json({ error: "Request too large" }, { status: 413 });
  const parsed = parseChatBody(body.text);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });

  const ip = clientIp(request);
  const tools = {
    captureLead: createCaptureLeadTool({
      rateKey: `chat-lead:${ip ?? "global"}`,
      limit: ip ? LEADS_PER_WINDOW : LEADS_PER_WINDOW_NO_IP,
      dryRun: isLeadDryRun(env),
      deliver: deps.deliver,
    }),
  };

  let modelMessages: Awaited<ReturnType<typeof convertToModelMessages>>;
  try {
    // Tool results in earlier turns come from the browser. Only this request's
    // server-executed tools may confirm an action to the model.
    const history = parsed.messages
      .map((message) => ({ ...message, parts: message.parts.filter((part) => part.type === "text") }))
      .filter((message) => message.parts.length > 0);
    modelMessages = await convertToModelMessages(history);
  } catch {
    return Response.json({ error: "Malformed messages" }, { status: 400 });
  }

  // The SDK's firstChunkMs only starts once response headers arrive, so own the deadline: it covers connect,
  // headers and the first token, and stops as soon as the model produces anything.
  const giveUp = new AbortController();
  const firstTokenTimer = setTimeout(() => giveUp.abort(), deps.firstTokenTimeoutMs ?? FIRST_TOKEN_TIMEOUT_MS);

  const result = streamText({
    model: deps.model ?? resolveChatModel(env),
    instructions: deps.systemPrompt ?? buildSystemPrompt(),
    messages: modelMessages,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    temperature: 0.4,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries: 1,
    timeout: { totalMs: deps.totalTimeoutMs ?? TOTAL_TIMEOUT_MS },
    // A visitor who closes the panel or presses Stop aborts the request, which stops the model call.
    abortSignal: AbortSignal.any([request.signal, giveUp.signal]),
  });

  const stream = toUIMessageStream({ stream: result.stream, onError: () => CHAT_FAILURE_TEXT }).pipeThrough(
    new TransformStream<UIMessageChunk, UIMessageChunk>({
      transform(chunk, controller) {
        if (chunk.type === "text-delta" || chunk.type === "tool-input-start") clearTimeout(firstTokenTimer);
        // Our own deadline or the total timeout fired (not the visitor leaving): tell the visitor, do not go quiet.
        if (chunk.type === "abort" && !request.signal.aborted) {
          clearTimeout(firstTokenTimer);
          controller.enqueue({ type: "error", errorText: CHAT_FAILURE_TEXT });
          return;
        }
        controller.enqueue(chunk);
      },
      flush() {
        clearTimeout(firstTokenTimer);
      },
    }),
  );

  return createUIMessageStreamResponse({ stream });
}
