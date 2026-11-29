import {
  buildLeadWebhookPayload,
  FROM,
  FROM_FALLBACK,
  LEAD_SUBJECT,
  resolveLeadRecipients,
  sendViaGmailSmtp,
  type formatLeadPayload,
} from "./contact.ts";
import { sendLeadWebhook } from "./lead-webhook.ts";

export const DEFAULT_LEAD_WEBHOOK_URL = "https://ktg-nas.blowfish-snares.ts.net/webhook/goodai-lead";

type FormattedLead = ReturnType<typeof formatLeadPayload>;

export type LeadDeliveryResult =
  | { ok: true }
  /** 503: no mail transport is configured. 502: every configured transport rejected the lead. */
  | { ok: false; status: 502 | 503 };

export interface LeadDeliveryDeps {
  env?: Record<string, string | undefined>;
  fetch?: typeof fetch;
  sendSmtp?: typeof sendViaGmailSmtp;
  sendWebhook?: typeof sendLeadWebhook;
  now?: () => Date;
}

/**
 * The one lead delivery path: email through Resend and/or Workspace Gmail SMTP to the owner, then the best-effort
 * HMAC-signed webhook. Shared by POST /api/contact and the chat's captureLead tool.
 * Reports ok only when at least one mail transport accepted the lead.
 */
export async function deliverLead(lead: FormattedLead, deps: LeadDeliveryDeps = {}): Promise<LeadDeliveryResult> {
  const env = deps.env ?? process.env;
  const doFetch = deps.fetch ?? fetch;
  const sendSmtp = deps.sendSmtp ?? sendViaGmailSmtp;
  const sendWebhook = deps.sendWebhook ?? sendLeadWebhook;
  const { contact, note, headaches, replyTo, html, text } = lead;

  const apiKey = env.RESEND_API_KEY?.trim();
  const gmailUser = env.GMAIL_USER?.trim();
  const gmailPass = env.GMAIL_APP_PASSWORD?.trim();
  const hasGmailSmtp = Boolean(gmailUser && gmailPass);

  if (!apiKey && !hasGmailSmtp) {
    console.error("[Contact API] Neither RESEND_API_KEY nor GMAIL_USER/GMAIL_APP_PASSWORD is set; lead not sent.");
    return { ok: false, status: 503 };
  }

  const recipients = resolveLeadRecipients(env);
  let resendOk = false;
  let resendError = "";

  if (apiKey) {
    const send = (from: string, subject: string) =>
      doFetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: recipients, reply_to: replyTo, subject, html }),
        signal: AbortSignal.timeout(6000),
      }).catch(() => null);

    let res = await send(FROM, LEAD_SUBJECT);

    // If custom domain is unverified (403), fallback to Resend's default onboarding domain
    if (res && res.status === 403) {
      console.warn("[Contact API] Custom domain rejected (403). Retrying with onboarding@resend.dev fallback.");
      res = await send(FROM_FALLBACK, `${LEAD_SUBJECT} (Fallback)`);
    }

    if (res && res.ok) {
      resendOk = true;
    } else {
      resendError = res ? await res.text().catch(() => String(res.status)) : "network error";
    }
  }

  let gmailOk = false;
  let gmailError = "";
  if (hasGmailSmtp && gmailUser && gmailPass) {
    const smtpRes = await sendSmtp({
      user: gmailUser,
      appPassword: gmailPass,
      to: recipients,
      replyTo,
      subject: LEAD_SUBJECT,
      html,
      text,
    });
    gmailOk = smtpRes.ok;
    if (!smtpRes.ok) {
      gmailError = smtpRes.error ?? "Gmail SMTP error";
    }
  }

  if (!resendOk && !gmailOk) {
    if (lead.source === "chat") {
      console.error("[Chat lead] All configured email transports rejected the lead.");
      return { ok: false, status: 502 };
    }
    console.error("[Contact API] CRITICAL_LEAD_LOSS_PREVENTION - All mail transports rejected the lead:", {
      resendError: resendError || "not configured",
      gmailError: gmailError || "not configured",
      lead: { contact, headaches, note, timestamp: (deps.now?.() ?? new Date()).toISOString() },
    });
    return { ok: false, status: 502 };
  }

  await sendWebhook(
    buildLeadWebhookPayload(
      { contact, note, headaches, name: lead.name, source: lead.source },
      (deps.now?.() ?? new Date()).toISOString(),
    ),
    { url: env.LEAD_WEBHOOK_URL?.trim() || DEFAULT_LEAD_WEBHOOK_URL },
  );

  return { ok: true };
}
