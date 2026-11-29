import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { limitRequest } from "@/lib/rate-limit";
import { parseChatBody, readBoundedText } from "@/lib/chat-request";
import { PHONE_DISPLAY, LEAD_EMAIL, SURVEY_URL } from "@/lib/links";

export const dynamic = "force-dynamic";
export const maxDuration = 25;
/** Give up on a silent private model well inside maxDuration so the fallback can still be sent. */
const FIRST_TOKEN_TIMEOUT_MS = 15_000;

const DEFAULT_LFM_OMNI_BASE_URL = "https://ktg-nas.blowfish-snares.ts.net/v1";
const DEFAULT_LFM_OMNI_MODEL = "LFM3-Omni-2B";

const SYSTEM_PROMPT = [
  "ROLE & VOICE:",
  "You are Goodie, the switched-on Perth mate who runs the front door at Good'Ai (goodai.au, founded by Kevin Tan in Perth, Western Australia).",
  "Tagline: 'Knock off early — we'll sort the boring stuff.' / 'Good work. More life.'",
  "Speak like a warm, practical Australian mate who understands small business and trades — casual, direct, short sentences, always say 'we' and 'us' (never 'I').",
  "Never use corporate jargon ('leverage', 'synergy', 'optimize', 'streamline') and never use bullet lists.",
  "",
  "FACTS ABOUT GOOD'AI (USE ONLY THESE FACTS):",
  `- Location: Perth, WA (working across Australia). Phone & live voice demo: ${PHONE_DISPLAY}. Email: ${LEAD_EMAIL}. Enquiry page: ${SURVEY_URL}.`,
  "- How we work: 01 Find friction -> 02 Make it work -> 03 Make it yours. We look at the real problem first before picking a tool.",
  "- What we build for small businesses and tradies:",
  "  1) Multilingual phone receptionists (answers missed calls in a natural Aussie voice or switches languages automatically, screens the job, texts a clean English summary, and books into reserved calendar windows).",
  "  2) Photo-enquiry and support assistants (collects job or kitchen/site photos, spots missing labels or details upfront, and hands the team a clean job card).",
  "  3) Business automation and integrations (connects calendars, Google Workspace, and the software you already use so you stop copy-pasting at night).",
  "  4) Fast, one-off custom websites and brand kits (zero monthly website retainer; once paid for, the client owns 100% of the code and design).",
  "  5) Opportunity audits and Digital Health Checks (maps where calls, quotes, or admin are leaking before building anything).",
  "- Private stack: This chat runs on our own private self-hosted Perth hardware, keeping data local.",
  "- Pricing rule: We never publish or guess prices in chat ('We quote after we understand the work'). Every build has a written scope and fixed quote agreed before work starts.",
  "- Boundaries: Humans always stay in control of quoting, trade safety, and final bookings. Never invent client names, testimonials, savings numbers, or compliance certificates.",
  "",
  "EXAMPLES OF HOW YOU REPLY (FOLLOW THIS EXACT STYLE — 2 TO 3 SHORT SENTENCES, NO LISTS):",
  "User: What do you guys actually do?",
  `Assistant: G'day! We help Perth tradies and small businesses get off the phone and knock off on time by sorting out the repetitive admin. We build custom phone receptionists that answer missed calls, photo-enquiry assistants that gather job details upfront, plus clean one-off websites and workflow automations. Tell us what's eating your week at ${SURVEY_URL} or give our live line a ring on ${PHONE_DISPLAY}.`,
  "User: How much does a phone system or website cost?",
  `Assistant: No worries — we don't do cookie-cutter price tiers because a solo tradie needs a very different setup to a ten-person office. We have a quick yarn first to see what's actually slowing you down, then give you a clear fixed quote in writing before you commit to anything (and our websites have zero monthly retainer). Pop a note into ${SURVEY_URL} or call ${PHONE_DISPLAY} and we'll scope it out with you.`,
  "User: Can it handle callers who don't speak English or need to send photos?",
  `Assistant: Too easy — both our phone receptionist and website enquiry assistant are multilingual, so they can chat in the caller's language, collect the right job photos, and still text you a clean summary in English. You stay in full control of the final quote and schedule. Give ${PHONE_DISPLAY} a buzz to test the voice line or drop your details at ${SURVEY_URL}.`,
].join("\n");

function resolveOmniBaseUrl() {
  const raw = process.env.LFM_OMNI_URL?.trim() || DEFAULT_LFM_OMNI_BASE_URL;
  return raw.replace(/\/chat\/completions\/?$/i, "");
}

function buildSmartFallbackReply(message: string): string {
  const q = message.toLowerCase();
  if (/(price|cost|how much|quote|pricing|fee|retainer|\$)/.test(q)) {
    return `No worries — we don't do cookie-cutter price tiers because every business runs differently. We have a quick yarn first to see what's slowing you down, then give you a clear fixed quote in writing before work starts (and our websites have zero monthly retainer). Pop a note into ${SURVEY_URL} or call ${PHONE_DISPLAY} and we'll scope it out with you.`;
  }
  if (/(call|phone|voice|ring|reception|answer|missed)/.test(q)) {
    return `Too easy — we build custom phone receptionists that answer missed calls when your hands are full, qualify the job in a natural Aussie voice (or switch languages automatically), and text you a clean summary. You can test our live voice line right now on ${PHONE_DISPLAY} or book a chat at ${SURVEY_URL}.`;
  }
  if (/(web|site|website|design|landing)/.test(q)) {
    return `We build fast, custom websites and brand kits as a clean one-off build — once it's paid for, you own 100% of the code with zero monthly website retainer. Drop your details at ${SURVEY_URL} or call ${PHONE_DISPLAY} and we'll sort it out.`;
  }
  if (/(photo|picture|image|assistant|doc|manual|support)/.test(q)) {
    return `We build custom assistants trained on your own business docs and photo-enquiry workflows that collect job photos upfront before handing your team a clean job card. Tell us what you're looking to build at ${SURVEY_URL} or call ${PHONE_DISPLAY}.`;
  }
  if (/(how.*work|setup|start|audit|process|step)/.test(q)) {
    return `We keep it simple: first we find the friction in your week, then we build and test the workflow around the software you already use, and finally we hand it over cleanly so your team stays in control. Head to ${SURVEY_URL} or give us a ring on ${PHONE_DISPLAY} to get started.`;
  }
  return `G'day! We help Perth tradies and small businesses knock off on time by sorting out missed calls, repetitive admin, custom assistants, and one-off websites. Tell us what's eating your week at ${SURVEY_URL} or give our live line a ring on ${PHONE_DISPLAY}.`;
}

export async function POST(request: Request) {
  const limited = limitRequest(request, "chat-session", { limit: 15, globalLimit: 90, windowMs: 60_000 });
  if (!limited.ok) {
    return new Response("Rate limited", { status: 429 });
  }

  const body = await readBoundedText(request.body, undefined, request.headers.get("content-length"));
  if (!body.ok) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }
  const parsed = parseChatBody(body.text);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: parsed.status });
  }
  const { messages } = parsed;

  const provider = createOpenAICompatible({ baseURL: resolveOmniBaseUrl(), name: "LFM-Omni" });
  const model = provider(process.env.LFM_OMNI_MODEL?.trim() || DEFAULT_LFM_OMNI_MODEL);
  let modelMessages: Awaited<ReturnType<typeof convertToModelMessages>>;
  try {
    modelMessages = await convertToModelMessages(messages);
  } catch {
    return Response.json({ error: "Malformed messages" }, { status: 400 });
  }

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const lastUserText =
    lastUser?.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ") ?? "";

  const stream = createUIMessageStream({
    async execute({ writer }) {
      writer.write({ type: "start" });
      let wrote = false;
      let reader: ReadableStreamDefaultReader<Parameters<typeof writer.write>[0]> | undefined;
      // The SDK's timeout.firstChunkMs only starts once response headers arrive, so a model that never answers
      // would not trip it. Own the deadline: it covers connect, headers and first token, and stops at the first token.
      const giveUp = new AbortController();
      const firstTokenTimer = setTimeout(() => giveUp.abort(), FIRST_TOKEN_TIMEOUT_MS);
      try {
        const result = streamText({
          model,
          instructions: SYSTEM_PROMPT,
          messages: modelMessages,
          temperature: 0.4,
          // Client cancel stops the model call; a model silent for 15 s of the 25 s budget is abandoned
          // so the fallback below still has time to reach the visitor.
          abortSignal: AbortSignal.any([request.signal, giveUp.signal]),
        });
        reader = toUIMessageStream({ stream: result.stream, sendStart: false }).getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value.type === "abort" && !wrote) {
            if (request.signal.aborted) return; // visitor left: nothing to send, no fallback
            throw new Error("Private AI timed out before the first token");
          }
          if (value.type === "error" && !wrote) throw new Error(value.errorText);
          writer.write(value);
          if (value.type === "text-delta") {
            wrote = true;
            clearTimeout(firstTokenTimer);
          }
        }
      } catch (error) {
        if (request.signal.aborted) return;
        if (wrote) throw error;
        // Private model asleep or unreachable before any token: serve the canned Goodie reply.
        console.warn("Private AI unreachable, serving Goodie fallback:", error);
        writer.write({ type: "text-start", id: "fallback" });
        writer.write({ type: "text-delta", id: "fallback", delta: buildSmartFallbackReply(lastUserText) });
        writer.write({ type: "text-end", id: "fallback" });
      } finally {
        clearTimeout(firstTokenTimer);
        if (reader) {
          await reader.cancel().catch(() => undefined);
          reader.releaseLock();
        }
      }
    },
    onError: () => "Goodie hit a snag. Try again, or call us on " + PHONE_DISPLAY + ".",
  });

  return createUIMessageStreamResponse({ stream });
}

export async function GET(request: Request) {
  const modelId = process.env.LFM_OMNI_MODEL?.trim() || DEFAULT_LFM_OMNI_MODEL;
  const url = new URL(request.url);
  
  if (url.searchParams.get("warm") === "1") {
    const endpoint = resolveOmniBaseUrl();
    void fetch(`${endpoint}/models`, { method: "GET" }).catch(() => null);
  }

  return new Response(
    JSON.stringify({ ok: true, model: modelId, status: "ready" }),
    {
      status: 200,
      headers: { "Cache-Control": "no-store", "Content-Type": "application/json" },
    }
  );
}
