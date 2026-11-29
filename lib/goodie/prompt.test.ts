import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSystemPrompt, loadKnowledge } from "./prompt.ts";
import { PHONE_DISPLAY } from "../links.ts";

const prompt = buildSystemPrompt();

test("the prompt carries all six standard price tiers from the knowledge file", () => {
  const tiers = [
    "Digital Health Check, our opportunity audit. 149 dollars.",
    "Website chat assistant. 299 dollars to set up, then 49 dollars a month.",
    "Company knowledge assistant, trained on your own business information. From 799 dollars to set up, then 149 to 299 dollars a month depending on size and use.",
    "Business automation. From 299 dollars to set up, then from 49 dollars a month.",
    "Phone answering voice agent. 1,000 dollars to set up, then 149 dollars a month.",
    "Consulting. 760 dollars a day.",
  ];
  for (const tier of tiers) assert.ok(prompt.includes(tier), tier);
  assert.match(prompt, /all six/);
});

test("the prompt names the business line from lib/links.ts and points to Hannah and the contact form", () => {
  assert.ok(prompt.includes(PHONE_DISPLAY));
  assert.match(prompt, /Hannah, our voice agent/);
  assert.match(prompt, /goodai\.au\/contact/);
});

test("the prompt has no template placeholders, no transfer wording and no private hostname", () => {
  assert.ok(!prompt.includes("{{"), "template placeholder left in");
  assert.ok(!/transfer/i.test(prompt), "mentions transfer");
  assert.ok(!/ts\.net|blowfish|ktg-nas/i.test(prompt), "mentions the private NAS host");
});

test("the prompt keeps the voice-only material out", () => {
  assert.ok(!/inbound call/i.test(prompt));
  assert.ok(!/PHONE AGENT OPENING LINE/.test(prompt));
  assert.ok(!/oh eight, seven seven/i.test(prompt));
  assert.ok(!/Character Consistency/.test(prompt));
});

test("the knowledge file's maintenance comment is not sent to the model", () => {
  assert.ok(!loadKnowledge().includes("<!--"));
  assert.ok(readFileSync("lib/goodie/knowledge.md", "utf8").includes("ElevenLabs voice agent in step"));
});

test("both source-of-truth files say the voice agent must be kept in step", () => {
  assert.match(readFileSync("lib/goodie/prompt.ts", "utf8").slice(0, 900), /ElevenLabs voice agent in step/);
});
