import { NextResponse } from "next/server";
import { limitRequest } from "@/lib/rate-limit";
import { formatLeadPayload } from "@/lib/contact";
import { deliverLead } from "@/lib/lead-delivery";

export const dynamic = "force-dynamic";
// Client timeout (35s) > maxDuration > sum of server steps: Resend 6s x2, SMTP 8s, webhook 3s.
export const maxDuration = 30;

/**
 * Lead alert: emails the enquiry via Resend and/or direct Google Workspace Gmail SMTP,
 * plus signed webhook to Proxmox NAS gai-n8n. Never reports success unless at least one mail transport accepted it.
 * The delivery itself lives in lib/lead-delivery.ts, shared with the chat's captureLead tool.
 */
export async function POST(request: Request) {
  const limited = limitRequest(request, "contact", { limit: 5, globalLimit: 40, windowMs: 60_000 });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many enquiries just now. Wait a minute, or call us." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // The contact form never sets a name or a source: those belong to the chat tool, so they are dropped here.
  const lead = formatLeadPayload({ contact: body.contact, note: body.note, headaches: body.headaches, website: body.website });

  // Honeypot: bots fill the hidden field. Pretend nothing happened, send nothing.
  if (lead.isSpam) {
    return NextResponse.json({ ok: true });
  }

  if (!lead.contact) {
    return NextResponse.json({ error: "Add a mobile number or email so we can reply." }, { status: 400 });
  }

  const result = await deliverLead(lead);
  if (!result.ok) {
    return NextResponse.json({ error: "We couldn't send that just now. Please call us instead." }, { status: result.status });
  }

  return NextResponse.json({ ok: true });
}
