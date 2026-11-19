import test from "node:test";
import assert from "node:assert/strict";
import {
  COSTS,
  EMPTY_ANSWERS,
  FREQUENCIES,
  HEADACHES,
  OWNERS,
  QUESTION_KEYS,
  buildBottleneck,
  formatLeadNote,
  isComplete,
  joinList,
  questionFor,
  type Answers,
} from "./suss-interview.ts";

const full: Answers = {
  headache: "calls",
  stall: "on-tools",
  frequency: "daily",
  costs: ["lost-jobs", "late-nights"],
  owner: "me",
};

test("every headache has its own follow-up options with unique ids", () => {
  const headacheIds = new Set(HEADACHES.map((headache) => headache.id));
  assert.equal(headacheIds.size, HEADACHES.length);
  for (const headache of HEADACHES) {
    assert.ok(headache.stalls.length >= 3, `${headache.id} needs at least three follow-ups`);
    assert.equal(new Set(headache.stalls.map((stall) => stall.id)).size, headache.stalls.length);
  }
});

test("the follow-up question changes with the headache picked", () => {
  const calls = questionFor("stall", { ...EMPTY_ANSWERS, headache: "calls" });
  const inbox = questionFor("stall", { ...EMPTY_ANSWERS, headache: "inbox" });
  assert.notDeepEqual(calls.options, inbox.options);
  assert.equal(questionFor("stall", EMPTY_ANSWERS).options.length, 0);
});

test("only the cost question takes several answers", () => {
  for (const key of QUESTION_KEYS) {
    assert.equal(questionFor(key, full).multiple, key === "costs");
  }
});

test("no bottleneck until every question is answered", () => {
  assert.equal(buildBottleneck(EMPTY_ANSWERS), null);
  assert.equal(isComplete(EMPTY_ANSWERS), false);
  for (const key of QUESTION_KEYS) {
    const partial: Answers = { ...full, costs: [...full.costs] };
    if (key === "costs") partial.costs = [];
    else delete partial[key];
    assert.equal(buildBottleneck(partial), null, `missing ${key} must not produce a summary`);
  }
  assert.equal(isComplete(full), true);
});

test("a follow-up that belongs to a different headache is rejected", () => {
  assert.equal(buildBottleneck({ ...full, headache: "inbox" }), null);
});

test("the bottleneck is built only from the picked options", () => {
  const bottleneck = buildBottleneck(full);
  assert.ok(bottleneck);
  assert.deepEqual(bottleneck.lines, [
    "Missed calls and voicemails: calls ring out while you’re on the tools.",
    "It happens every day.",
    "It’s costing you jobs you never hear about again and late nights and weekends.",
    "Right now you deal with it yourself.",
  ]);
});

test("no option or summary promises a number, a price or a result", () => {
  const everything = [
    ...HEADACHES.flatMap((headache) => [headache, ...headache.stalls]),
    ...FREQUENCIES,
    ...COSTS,
    ...OWNERS,
  ].flatMap((option) => [option.label, option.says]);
  for (const text of everything) {
    assert.doesNotMatch(text, /\$|%|\bguarantee|\bsave you\b|\bROI\b/i, text);
    // "9 pm" in the invoices label is the only digit allowed.
    assert.doesNotMatch(text.replace("9 pm", ""), /\d/, text);
  }
});

test("joinList reads naturally", () => {
  assert.equal(joinList([]), "");
  assert.equal(joinList(["a"]), "a");
  assert.equal(joinList(["a", "b"]), "a and b");
  assert.equal(joinList(["a", "b", "c"]), "a, b and c");
});

test("the lead note carries the bottleneck, then the visitor's own words", () => {
  const note = formatLeadNote(full, "  Phone never stops on Mondays.  ");
  assert.ok(note.startsWith("Missed calls and voicemails:"));
  assert.ok(note.endsWith("In their words: Phone never stops on Mondays."));
  assert.equal(formatLeadNote(full, "   ").includes("In their words"), false);
  assert.equal(formatLeadNote(EMPTY_ANSWERS, "just this"), "just this");
});
