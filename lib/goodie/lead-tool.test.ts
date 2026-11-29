import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { captureLeadInput, createCaptureLeadTool, isLeadDryRun, LEADS_PER_WINDOW } from "./lead-tool.ts";
import { deliverLead, DEFAULT_LEAD_WEBHOOK_URL } from "../lead-delivery.ts";
import { sendLeadWebhook } from "../lead-webhook.ts";
import { _resetRateLimitForTests } from "../rate-limit.ts";

beforeEach(() => _resetRateLimitForTests());

const good = { name: "Sam", contact: "sam@example.invalid", need: "My phones answered after hours", preferredTime: "Thursday" };
const options = { toolCallId: "call_1", messages: [] };
// tool().execute is optional on the Tool type; the chat tool always has one.
const run = (t: ReturnType<typeof createCaptureLeadTool>, input: unknown) =>
  (t.execute as (i: unknown, o: unknown) => Promise<unknown>)(input, options);

test("captureLead validates its input", () => {
  assert.equal(captureLeadInput.safeParse(good).success, true);
  assert.equal(captureLeadInput.safeParse({ ...good, preferredTime: undefined }).success, true);
  assert.equal(captureLeadInput.safeParse({ ...good, contact: "0412 345 678" }).success, true);
  for (const bad of [
    { ...good, name: "" },
    { ...good, contact: "not a contact" },
    { ...good, contact: "" },
    { ...good, need: "" },
    { ...good, need: "x".repeat(1001) },
    { ...good, name: "n".repeat(101) },
    { name: "Sam" },
  ]) {
    assert.equal(captureLeadInput.safeParse(bad).success, false, JSON.stringify(bad));
  }
});

test("success: the lead goes down the shared delivery path with source chat", async () => {
  const seen: unknown[] = [];
  const t = createCaptureLeadTool({ rateKey: "k1", deliver: async (lead) => (seen.push(lead), { ok: true }) });
  assert.deepEqual(await run(t, good), { status: "success" });
  const lead = seen[0] as { name: string; source: string; contact: string; note: string };
  assert.equal(lead.source, "chat");
  assert.equal(lead.name, "Sam");
  assert.equal(lead.contact, "sam@example.invalid");
  assert.match(lead.note, /Needs: My phones answered after hours/);
  assert.match(lead.note, /Preferred time: Thursday/);
});

test("email failure is reported as a failure, never as success", async () => {
  const t = createCaptureLeadTool({ rateKey: "k2", deliver: async () => ({ ok: false, status: 502 }) });
  assert.deepEqual(await run(t, good), { status: "failed", reason: "delivery_failed" });
});

test("a delivery that throws is reported as a failure", async () => {
  const t = createCaptureLeadTool({
    rateKey: "k3",
    deliver: async () => {
      throw new Error("boom");
    },
  });
  assert.deepEqual(await run(t, good), { status: "failed", reason: "delivery_failed" });
});

test("rate limit: more than the per-IP cap is refused and nothing more is sent", async () => {
  let sent = 0;
  const send = () => run(createCaptureLeadTool({ rateKey: "same-ip", deliver: async () => (sent++, { ok: true }) }), good);
  for (let i = 0; i < LEADS_PER_WINDOW; i++) assert.deepEqual(await send(), { status: "success" });
  assert.deepEqual(await send(), { status: "failed", reason: "rate_limited" });
  assert.equal(sent, LEADS_PER_WINDOW);
  // A different visitor is not affected.
  const other = createCaptureLeadTool({ rateKey: "other-ip", deliver: async () => (sent++, { ok: true }) });
  assert.deepEqual(await run(other, good), { status: "success" });
});

test("dry run: reports a simulation, logs, and sends nothing", async () => {
  const logs: string[] = [];
  let sent = 0;
  const t = createCaptureLeadTool({ rateKey: "k4", dryRun: true, log: (m) => logs.push(m), deliver: async () => (sent++, { ok: true }) });
  assert.deepEqual(await run(t, good), { status: "dry_run" });
  assert.equal(sent, 0);
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].includes("sam@example.invalid"), "dry-run log must not print visitor details");
});

test("CHAT_LEAD_DRY_RUN is off by default and on only for 1", () => {
  assert.equal(isLeadDryRun({}), false);
  assert.equal(isLeadDryRun({ CHAT_LEAD_DRY_RUN: "0" }), false);
  assert.equal(isLeadDryRun({ CHAT_LEAD_DRY_RUN: "true" }), false);
  assert.equal(isLeadDryRun({ CHAT_LEAD_DRY_RUN: "1" }), true);
});

// --- Through the real delivery path, with only the network stubbed ---

type Sent = {
  resend: { body: Record<string, string> }[];
  smtp: { html: string; text?: string; subject: string }[];
  hooks: Record<string, string>[];
};

function stubbedDelivery(opts: { resendOk?: boolean; env?: Record<string, string> } = {}) {
  const sent: Sent = { resend: [], smtp: [], hooks: [] };
  const deliver: typeof deliverLead = (lead) =>
    deliverLead(lead, {
      env: opts.env ?? { RESEND_API_KEY: "test-key", CONTACT_TO_EMAIL: "owner@example.invalid" },
      fetch: (async (_url: string, init: { body: string }) => {
        sent.resend.push({ body: JSON.parse(init.body) });
        return new Response("{}", { status: opts.resendOk === false ? 500 : 200 });
      }) as unknown as typeof fetch,
      sendSmtp: async (o) => (sent.smtp.push(o), { ok: true }),
      sendWebhook: async (payload) => void sent.hooks.push(payload as unknown as Record<string, string>),
      now: () => new Date("2026-11-29T00:00:00.000Z"),
    });
  return { sent, deliver };
}

test("end to end: email to the owner and a webhook payload with source chat", async () => {
  const { sent, deliver } = stubbedDelivery();
  const t = createCaptureLeadTool({ rateKey: "e2e", deliver });
  assert.deepEqual(await run(t, good), { status: "success" });
  assert.equal(sent.resend.length, 1);
  assert.deepEqual(sent.resend[0].body.to, ["owner@example.invalid"]);
  assert.match(sent.resend[0].body.subject, /\[Good'Ai lead\]/);
  assert.match(sent.resend[0].body.html, /Name:<\/strong> Sam/);
  assert.match(sent.resend[0].body.html, /website chat/);
  assert.equal(sent.hooks.length, 1);
  assert.equal(sent.hooks[0].source, "chat");
  assert.equal(sent.hooks[0].name, "Sam");
  assert.equal(sent.hooks[0].email, "sam@example.invalid");
  assert.equal(sent.hooks[0].submittedAt, "2026-11-29T00:00:00.000Z");
});

test("end to end: email failure means failure and no webhook", async () => {
  const { sent, deliver } = stubbedDelivery({ resendOk: false });
  const t = createCaptureLeadTool({ rateKey: "e2e-fail", deliver });
  assert.deepEqual(await run(t, good), { status: "failed", reason: "delivery_failed" });
  assert.equal(sent.hooks.length, 0);
});

test("end to end: no mail transport configured is a failure", async () => {
  const { deliver } = stubbedDelivery({ env: {} });
  const t = createCaptureLeadTool({ rateKey: "e2e-noconf", deliver });
  assert.deepEqual(await run(t, good), { status: "failed", reason: "delivery_failed" });
});

test("end to end: a failing webhook does not turn an emailed lead into a failure", async () => {
  const logged: string[] = [];
  const t = createCaptureLeadTool({
    rateKey: "e2e-hook",
    deliver: (lead) =>
      deliverLead(lead, {
        env: { RESEND_API_KEY: "k" },
        fetch: (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch,
        // The real sendLeadWebhook never rejects; point it at an endpoint that answers 500.
        sendWebhook: (payload, o) =>
          sendLeadWebhook(payload, {
            ...o,
            fetch: (async () => new Response("no", { status: 500 })) as unknown as typeof fetch,
            log: (m) => logged.push(m),
          }),
      }),
  });
  assert.deepEqual(await run(t, good), { status: "success" });
  assert.equal(logged.length, 1);
});

test("end to end: the webhook goes to the configured URL, else the default", async () => {
  const urls: (string | undefined)[] = [];
  const lead = { contact: "a@b.co", note: "n", headaches: [], replyTo: "a@b.co", html: "h", text: "t", name: "", source: "chat" as const, isSpam: false };
  const mk = (env: Record<string, string>) =>
    deliverLead(lead, {
      env: { RESEND_API_KEY: "k", ...env },
      fetch: (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch,
      sendWebhook: async (_p, o) => void urls.push(o?.url),
    });
  await mk({});
  await mk({ LEAD_WEBHOOK_URL: " https://hooks.example.invalid/x " });
  assert.deepEqual(urls, [DEFAULT_LEAD_WEBHOOK_URL, "https://hooks.example.invalid/x"]);
});

test("hostile input: HTML is escaped in the email and formulas are neutralised in the webhook", async () => {
  const { sent, deliver } = stubbedDelivery();
  const t = createCaptureLeadTool({ rateKey: "hostile", deliver });
  const result = await run(t, {
    name: '=HYPERLINK("http://evil.invalid","x")',
    contact: "sam@example.invalid",
    need: "<img src=x onerror=alert(1)>\n=cmd|/c calc!A1\n@SUM(1+1)",
    preferredTime: "+1-800-EVIL",
  });
  assert.deepEqual(result, { status: "success" });

  const html = sent.resend[0].body.html;
  assert.ok(!html.includes("<img"), "raw <img> reached the email html");
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(!html.includes('HYPERLINK("http'), "unescaped quote in the name row");

  const hook = sent.hooks[0];
  assert.ok(hook.name.startsWith("'="), `name not neutralised: ${hook.name}`);
  for (const line of hook.message.split("\n")) {
    assert.ok(!/^\s*[=+\-@]/.test(line), `formula-like line left in webhook message: ${line}`);
  }
  assert.ok(hook.message.includes("'=cmd"), "formula line should be prefixed with an apostrophe");
});

test("hostile input: a name with newlines cannot add fake lines to the plain-text email", async () => {
  const { sent, deliver } = stubbedDelivery({ env: { GMAIL_USER: "from@example.invalid", GMAIL_APP_PASSWORD: "pw" } });
  const t = createCaptureLeadTool({ rateKey: "newline", deliver });
  await run(t, { ...good, name: "Sam\n\nContact: attacker@evil.invalid" });
  assert.ok(sent.smtp[0].text?.includes("Name: Sam Contact: attacker@evil.invalid"));
  assert.equal((sent.smtp[0].text?.match(/^Contact:/gm) ?? []).length, 1);
});
