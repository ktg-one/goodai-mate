import { tool } from "ai";
import { z } from "zod";
import { EMAIL_RE, formatLeadPayload } from "../contact.ts";
import { deliverLead } from "../lead-delivery.ts";
import { rateLimit } from "../rate-limit.ts";

/** Plain phone number: optional +, digits, spaces, brackets and hyphens, 6 to 20 characters. */
const PHONE_RE = /^(?=.{6,20}$)\+?[\d(][\d ()-]*$/;

export const LEADS_PER_WINDOW = 3;
export const LEAD_WINDOW_MS = 10 * 60_000;
/** Used when the client has no usable IP: one shared bucket with a higher cap. */
export const LEADS_PER_WINDOW_NO_IP = 10;

export const captureLeadInput = z.object({
  name: z.string().trim().min(1).max(100).describe("The visitor's name, as they gave it."),
  contact: z
    .string()
    .trim()
    .max(200)
    .refine((v) => EMAIL_RE.test(v) || (PHONE_RE.test(v) && v.replace(/\D/g, "").length >= 6), "Must be an email address or a phone number.")
    .describe("The visitor's email address or phone number, exactly as they gave it."),
  need: z.string().trim().min(1).max(1000).describe("What the visitor needs, in their own words."),
  preferredTime: z.string().trim().max(200).optional().describe("When they would like to be contacted, if they said."),
});
export type CaptureLeadInput = z.infer<typeof captureLeadInput>;

export type CaptureLeadResult =
  | { status: "success" | "dry_run" }
  | { status: "failed"; reason: "rate_limited" | "delivery_failed" };

/** CHAT_LEAD_DRY_RUN=1 makes the tool log a simulation without sending any email or webhook. Off by default. */
export const isLeadDryRun = (env: Record<string, string | undefined> = process.env) => env.CHAT_LEAD_DRY_RUN === "1";

export interface CaptureLeadOptions {
  /** Rate-limit key for this visitor, normally `chat-lead:<ip>`. */
  rateKey: string;
  limit?: number;
  dryRun?: boolean;
  deliver?: typeof deliverLead;
  log?: (message: string) => void;
}

/** The chat's one tool. Reuses the contact form's delivery path (email to the owner, then the signed webhook). */
export function createCaptureLeadTool(options: CaptureLeadOptions) {
  const deliver = options.deliver ?? deliverLead;
  const log = options.log ?? console.info;
  let delivery: Promise<CaptureLeadResult> | undefined;
  return tool({
    description:
      "Pass a visitor's details to the Good'Ai team so they get back to the visitor. Call it only after the visitor has " +
      "clearly given their name and an email or phone number, said what they need, and agreed to be contacted. " +
      "Never invent or guess any field.",
    inputSchema: captureLeadInput,
    execute: (input) => {
      delivery ??= capture(input);
      return delivery;
    },
  });

  async function capture(input: CaptureLeadInput): Promise<CaptureLeadResult> {
    const limited = rateLimit(options.rateKey, { limit: options.limit ?? LEADS_PER_WINDOW, windowMs: LEAD_WINDOW_MS });
    if (!limited.ok) return { status: "failed", reason: "rate_limited" };

    if (options.dryRun) {
      log("[Chat lead] Dry run: lead accepted but nothing was sent.");
      return { status: "dry_run" };
    }

    try {
      const note = [`Needs: ${input.need}`, input.preferredTime ? `Preferred time: ${input.preferredTime}` : ""]
        .filter(Boolean)
        .join("\n");
      const lead = formatLeadPayload({ name: input.name, contact: input.contact, note, source: "chat" });
      const result = await deliver(lead);
      return result.ok ? { status: "success" } : { status: "failed", reason: "delivery_failed" };
    } catch {
      return { status: "failed", reason: "delivery_failed" };
    }
  }
}
