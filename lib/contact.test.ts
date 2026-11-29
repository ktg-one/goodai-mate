import test from "node:test";
import assert from "node:assert/strict";
import {
  formatLeadPayload,
  buildLeadWebhookPayload,
  escapeHtml,
  EMAIL_RE,
  LEAD_SUBJECT,
  LEAD_SUBJECT_TAG,
  resolveLeadRecipients,
  sendViaGmailSmtp,
} from "./contact.ts";

test("formatLeadPayload identifies spam when website honeypot is populated", () => {
  const result = formatLeadPayload({
    contact: "spammer@example.com",
    website: "http://bot.com",
  });
  assert.equal(result.isSpam, true);
});

test("formatLeadPayload handles empty inputs cleanly", () => {
  const result = formatLeadPayload({});
  assert.equal(result.contact, "");
  assert.equal(result.note, "");
  assert.deepEqual(result.headaches, []);
  assert.equal(result.isSpam, false);
  assert.equal(result.replyTo, undefined);
  assert.ok(result.html.includes("none selected"));
});

test("formatLeadPayload escapes HTML special characters in note and headaches", () => {
  const result = formatLeadPayload({
    contact: "test@example.com",
    headaches: ["<script>alert('xss')</script>", "Normal Headache"],
    note: "Line 1\nLine 2 & <tag>",
  });

  assert.equal(result.replyTo, "test@example.com");
  assert.ok(result.html.includes("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;"));
  assert.ok(result.html.includes("Line 1<br>Line 2 &amp; &lt;tag&gt;"));
});

test("formatLeadPayload sets replyTo for email contacts and omits for mobile phones", () => {
  const emailRes = formatLeadPayload({ contact: "mate@goodai.au" });
  assert.equal(emailRes.replyTo, "mate@goodai.au");

  const phoneRes = formatLeadPayload({ contact: "(08) 7741 4191" });
  assert.equal(phoneRes.replyTo, undefined);
});

test("formatLeadPayload truncates excessively long strings and arrays", () => {
  const longNote = "a".repeat(5000);
  const longContact = "b".repeat(300);
  const manyHeadaches = Array.from({ length: 20 }, (_, i) => `h_${i}`);

  const result = formatLeadPayload({
    contact: longContact,
    note: longNote,
    headaches: manyHeadaches,
  });

  assert.equal(result.contact.length, 200);
  assert.equal(result.note.length, 4000);
  assert.equal(result.headaches.length, 12);
});

test("escapeHtml safely escapes all HTML trigger characters", () => {
  assert.equal(escapeHtml(`& < > " '`), "&amp; &lt; &gt; &quot; &#39;");
});

test("EMAIL_RE validates email formats accurately", () => {
  assert.equal(EMAIL_RE.test("hello@goodai.au"), true);
  assert.equal(EMAIL_RE.test("0412 345 678"), false);
  assert.equal(EMAIL_RE.test("invalid-email"), false);
});

test("LEAD_SUBJECT includes the [Good'Ai lead] Gmail-watcher tag", () => {
  assert.ok(LEAD_SUBJECT.startsWith(LEAD_SUBJECT_TAG));
});

test("resolveLeadRecipients merges and deduplicates CONTACT_TO_EMAIL, GMAIL_TO_EMAIL, and GMAIL_USER", () => {
  assert.deepEqual(resolveLeadRecipients({}), ["hello@goodai.au"]);
  assert.deepEqual(
    resolveLeadRecipients({
      CONTACT_TO_EMAIL: "hello@goodai.au, kevin@goodai.au",
      GMAIL_TO_EMAIL: "kevin@goodai.au",
      GMAIL_USER: "workspace@goodai.au",
    }),
    ["hello@goodai.au", "kevin@goodai.au", "workspace@goodai.au"],
  );
});

test("sendViaGmailSmtp rejects invalid credentials before opening a socket", async () => {
  const res = await sendViaGmailSmtp({
    user: "not-an-email",
    appPassword: "",
    to: ["hello@goodai.au"],
    subject: LEAD_SUBJECT,
    html: "<p>Test</p>",
  });
  assert.equal(res.ok, false);
});

test("formatLeadPayload keeps contact, note and headaches unmodified for email and webhook (C1)", () => {
  const result = formatLeadPayload({
    contact: "+61412345678",
    headaches: ["+CMD|' /C calc'!A1", "@SUM(1,2)"],
    note: "-1+1\n\tTAB_FORMULA",
  });

  assert.equal(result.contact, "+61412345678");
  assert.deepEqual(result.headaches, ["+CMD|' /C calc'!A1", "@SUM(1,2)"]);
  assert.equal(result.note, "-1+1\n\tTAB_FORMULA");
  assert.ok(result.text.startsWith("Contact: +61412345678"));
  assert.ok(result.html.includes("<strong>Contact:</strong> +61412345678"));
});

test("buildLeadWebhookPayload escapes formulas in free text (C1)", () => {
  const lead = formatLeadPayload({
    contact: "a@b.co",
    headaches: ["+CMD|' /C calc'!A1", "@SUM(1,2)"],
    note: '=HYPERLINK("http://x","y")',
  });
  const payload = buildLeadWebhookPayload(lead, "2026-01-01T00:00:00.000Z");
  assert.equal(payload.message, `Headaches: '+CMD|' /C calc'!A1, '@SUM(1,2)\n'=HYPERLINK("http://x","y")`);
  assert.equal(payload.email, "a@b.co");
  assert.equal(payload.phone, "");
  assert.equal(payload.source, "contact");
  assert.equal(payload.submittedAt, "2026-01-01T00:00:00.000Z");
});

test("formula escaping ignores leading whitespace and invisible characters (C1)", () => {
  const cases = [" =1+1", "  \t=1", "\u00a0=1", "\u200b=1", "\u200c=1", "\u200d=1", "\ufeff=1", " \u200b +1"];
  for (const v of cases) {
    const p = buildLeadWebhookPayload({ contact: "a@b.co", note: v, headaches: [] }, "t");
    assert.equal(p.message, "'" + v, JSON.stringify(v));
    const h = buildLeadWebhookPayload({ contact: "a@b.co", note: "", headaches: [v] }, "t");
    assert.equal(h.message, "Headaches: '" + v, JSON.stringify(v));
  }
  const multi = buildLeadWebhookPayload({ contact: "a@b.co", note: "ok\n\n  =2", headaches: [] }, "t");
  assert.equal(multi.message, "ok\n\n'  =2");
});

test("ordinary text is not changed by formula escaping (C1)", () => {
  for (const v of [" hello", "3 - 2", "a = b", "hello\n world"]) {
    const p = buildLeadWebhookPayload({ contact: "a@b.co", note: v, headaches: [] }, "t");
    assert.equal(p.message, v);
  }
});

test("a plain phone number is raw in the webhook and the email (C1)", () => {
  const lead = formatLeadPayload({ contact: "+61400000000" });
  const payload = buildLeadWebhookPayload(lead, "t");
  assert.equal(payload.phone, "+61400000000");
  assert.equal(payload.email, "");
  assert.ok(lead.text.startsWith("Contact: +61400000000"));
  assert.equal(buildLeadWebhookPayload(formatLeadPayload({ contact: "(08) 9000-1234" }), "t").phone, "(08) 9000-1234");
});

test("contact values that are not a plain email or phone are escaped in the webhook (C1)", () => {
  for (const [contact, field] of [["=1+1", "phone"], ["+1+1", "phone"], ["-123456", "phone"], ["=1+1@example.com", "email"], ["+12345\n-9999", "phone"]] as const) {
    const payload = buildLeadWebhookPayload(formatLeadPayload({ contact }), "t");
    assert.ok(payload[field].startsWith("'") || payload[field].includes("\n'"), `${contact} -> ${payload[field]}`);
  }
});

test("formatLeadPayload html is a branded layout that keeps escaping and labels", () => {
  const result = formatLeadPayload({ contact: "a@b.co", headaches: ["Missed Calls"], note: "<b>hi</b>" });
  assert.ok(result.html.includes("#a44328"));
  assert.ok(result.html.includes("<strong>Contact:</strong> a@b.co"));
  assert.ok(result.html.includes("&lt;b&gt;hi&lt;/b&gt;"));
  assert.ok(!result.html.includes("<b>hi</b>"));
  assert.ok(result.text.startsWith("Contact: a@b.co"));
});

test("formatLeadPayload: the contact form's output is unchanged (no name row, source contact)", () => {
  const r = formatLeadPayload({ contact: "a@b.co", note: "hi" });
  assert.equal(r.source, "contact");
  assert.equal(r.name, "");
  assert.ok(!r.html.includes("Name:") && !r.html.includes("website chat"));
  assert.ok(!r.text.includes("Name:") && !r.text.includes("Source:"));
});

test("formatLeadPayload: a chat lead carries an escaped one-line name and the chat source", () => {
  const r = formatLeadPayload({ contact: "a@b.co", note: "hi", name: " Sam\n<b>x</b> ", source: "chat" });
  assert.equal(r.source, "chat");
  assert.equal(r.name, "Sam <b>x</b>");
  assert.ok(r.html.includes("Name:</strong> Sam &lt;b&gt;x&lt;/b&gt;"));
  assert.ok(r.html.includes("website chat"));
  assert.ok(r.text.includes("Source: website chat"));
  assert.equal(formatLeadPayload({ contact: "a@b.co", source: "anything-else" }).source, "contact");
});

test("buildLeadWebhookPayload: chat leads carry name and source, with the name formula-escaped", () => {
  const p = buildLeadWebhookPayload({ contact: "a@b.co", note: "n", headaches: [], name: "=SUM(1)", source: "chat" }, "t");
  assert.equal(p.source, "chat");
  assert.equal(p.name, "'=SUM(1)");
});
