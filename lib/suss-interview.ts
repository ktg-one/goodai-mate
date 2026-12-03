// "Suss the Fuss" interview: a fixed set of questions that narrows a business
// headache down to one bottleneck.
//
// Nothing here calls a model. Every question, option and summary sentence is
// written below. The summary uses the visitor's picks and any answers they type.

export type Option = {
  id: string;
  /** Text on the button. */
  label: string;
  /** How the choice reads inside a summary sentence. */
  says: string;
};

export type Headache = Option & {
  /** Follow-up: where exactly does it go wrong? */
  stalls: Option[];
};

export const HEADACHES: Headache[] = [
  {
    id: "calls",
    label: "Missed calls and voicemails",
    says: "Missed calls and voicemails",
    stalls: [
      { id: "on-tools", label: "We’re on the tools and can’t pick up", says: "calls ring out while you’re on the tools" },
      { id: "after-hours", label: "They ring after hours", says: "people ring after hours and get nobody" },
      { id: "no-callback", label: "We pick up, then forget to ring back", says: "calls get answered but the ring-back gets forgotten" },
      { id: "tyre-kickers", label: "Tyre-kickers eat the day", says: "tyre-kickers take up time that paying jobs need" },
    ],
  },
  {
    id: "invoices",
    label: "Invoices and receipts at 9 pm",
    says: "Invoices and receipts",
    stalls: [
      { id: "receipts-pile", label: "Receipts pile up in the ute or the inbox", says: "receipts pile up until someone sits down to enter them" },
      { id: "late-invoices", label: "Invoices go out late", says: "invoices go out late" },
      { id: "chasing-payment", label: "Chasing who hasn’t paid", says: "time goes on chasing who hasn’t paid" },
      { id: "double-entry", label: "Typing the same numbers into two places", says: "the same numbers get typed into two places" },
    ],
  },
  {
    id: "quotes",
    label: "Chasing quotes and follow-ups",
    says: "Quotes and follow-ups",
    stalls: [
      { id: "slow-quotes", label: "Quotes take days to get out", says: "quotes take days to get out" },
      { id: "no-follow-up", label: "We send the quote and never follow up", says: "quotes get sent and never followed up" },
      { id: "lost-track", label: "Can’t tell which quotes are still live", says: "nobody can tell which quotes are still live" },
      { id: "from-scratch", label: "Every quote is written from scratch", says: "every quote gets written from scratch" },
    ],
  },
  {
    id: "copypaste",
    label: "Copy-pasting between systems",
    says: "Copying between systems",
    stalls: [
      { id: "retyping", label: "Same details typed into two or three places", says: "the same details get typed into two or three places" },
      { id: "mistakes", label: "Things get missed or mistyped on the way", says: "things get missed or mistyped on the way across" },
      { id: "one-person", label: "Only one person knows how it fits together", says: "only one person knows how it all fits together" },
      { id: "spreadsheet", label: "It lives in a spreadsheet nobody trusts", says: "it lives in a spreadsheet nobody trusts" },
    ],
  },
  {
    id: "approvals",
    label: "Waiting days on sign-offs",
    says: "Sign-offs",
    stalls: [
      { id: "sits-in-inbox", label: "It sits in someone’s inbox", says: "they sit in someone’s inbox" },
      { id: "whose-turn", label: "Nobody knows whose turn it is", says: "nobody knows whose turn it is" },
      { id: "phone-chasing", label: "We chase by phone and text", says: "they only move when someone chases by phone or text" },
      { id: "paper", label: "Paper forms need signing by hand", says: "paper forms have to be signed by hand" },
    ],
  },
  {
    id: "inbox",
    label: "Drowning in the inbox",
    says: "The inbox",
    stalls: [
      { id: "same-questions", label: "The same questions, again and again", says: "the same questions get answered again and again" },
      { id: "buried", label: "Important emails get buried", says: "important emails get buried" },
      { id: "booking-ping-pong", label: "Bookings go back and forth for days", says: "bookings go back and forth for days" },
      { id: "slow-replies", label: "Enquiries wait days for a reply", says: "enquiries wait days for a reply" },
    ],
  },
];

export const FREQUENCIES: Option[] = [
  { id: "monthly", label: "A few times a month", says: "a few times a month" },
  { id: "weekly", label: "Most weeks", says: "most weeks" },
  { id: "daily", label: "Every day", says: "every day" },
  { id: "constant", label: "All day, every day", says: "all day, every day" },
];

export const COSTS: Option[] = [
  { id: "lost-jobs", label: "Jobs we never hear about again", says: "jobs you never hear about again" },
  { id: "late-nights", label: "Late nights and weekends", says: "late nights and weekends" },
  { id: "cranky-customers", label: "Customers getting cranky", says: "cranky customers" },
  { id: "rework", label: "Mistakes we fix later", says: "mistakes that need fixing later" },
  { id: "sanity", label: "Mostly just my sanity", says: "your sanity" },
];

export const OWNERS: Option[] = [
  { id: "me", label: "Me", says: "you deal with it yourself" },
  { id: "office", label: "Someone in the office", says: "someone in the office deals with it" },
  { id: "whoever", label: "Whoever notices first", says: "whoever notices first deals with it" },
  { id: "nobody", label: "Nobody. It just piles up", says: "nobody owns it, so it piles up" },
];

export type Answers = {
  headache?: string;
  stall?: string;
  frequency?: string;
  costs: string[];
  owner?: string;
  other?: Partial<Record<QuestionKey, string>>;
};

export const EMPTY_ANSWERS: Answers = { costs: [] };

/** The five questions, in order. `costs` is the only one that takes several picks. */
export const QUESTION_KEYS = ["headache", "stall", "frequency", "costs", "owner"] as const;
export type QuestionKey = (typeof QUESTION_KEYS)[number];

export type Question = {
  key: QuestionKey;
  title: string;
  hint?: string;
  options: Option[];
  multiple: boolean;
};

export function findHeadache(id: string | undefined) {
  return HEADACHES.find((headache) => headache.id === id);
}

export function questionFor(key: QuestionKey, answers: Answers): Question {
  switch (key) {
    case "headache":
      return { key, title: "What’s eating your week?", hint: "Pick the worst one. You can handball another after.", options: HEADACHES, multiple: false };
    case "stall":
      return {
        key,
        title: "Where does it go wrong?",
        options: answers.other?.headache?.trim() ? [] : findHeadache(answers.headache)?.stalls ?? [],
        multiple: false,
      };
    case "frequency":
      return { key, title: "How often does it bite?", options: FREQUENCIES, multiple: false };
    case "costs":
      return { key, title: "What is it costing you?", hint: "Tap every one that’s true.", options: COSTS, multiple: true };
    case "owner":
      return { key, title: "Who deals with it right now?", options: OWNERS, multiple: false };
  }
}

export function isAnswered(key: QuestionKey, answers: Answers) {
  if (answers.other?.[key]?.trim()) return true;
  return key === "costs" ? answers.costs.length > 0 : Boolean(answers[key]);
}

export function isComplete(answers: Answers) {
  return Boolean(buildBottleneck(answers));
}

/** "a", "a and b", "a, b and c". */
export function joinList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export type Bottleneck = {
  /** The headache label or answer, for the lead email. */
  headache: string;
  /** Lines built from the visitor's picks and written answers. */
  lines: string[];
};

/** The bottleneck in the visitor's own words, or null until every question is answered. */
export function buildBottleneck(answers: Answers): Bottleneck | null {
  const otherHeadache = answers.other?.headache?.trim();
  const otherStall = answers.other?.stall?.trim();
  const otherFrequency = answers.other?.frequency?.trim();
  const otherCost = answers.other?.costs?.trim();
  const otherOwner = answers.other?.owner?.trim();
  const headacheOption = otherHeadache ? undefined : findHeadache(answers.headache);
  const headache = otherHeadache || headacheOption?.label;
  const stall = otherStall || headacheOption?.stalls.find((item) => item.id === answers.stall)?.says;
  const frequency = otherFrequency || FREQUENCIES.find((item) => item.id === answers.frequency)?.says;
  const owner = otherOwner || OWNERS.find((item) => item.id === answers.owner)?.says;
  const costs = COSTS.filter((item) => answers.costs.includes(item.id)).map((cost) => cost.says);
  if (!headache || !stall || !frequency || !owner || (!costs.length && !otherCost)) return null;

  return {
    headache,
    lines: [
      ...(otherStall
        ? [`Headache: ${headache}`, `Where it goes wrong: ${stall}`]
        : [`${headacheOption?.says}: ${stall}.`]),
      otherFrequency ? `Frequency: ${frequency}` : `It happens ${frequency}.`,
      ...(costs.length ? [`It’s costing you ${joinList(costs)}.`] : []),
      ...(otherCost ? [`Cost: ${otherCost}`] : []),
      otherOwner ? `Who deals with it: ${owner}` : `Right now ${owner}.`,
    ],
  };
}

/** The note sent with the lead: the bottleneck lines, then anything the visitor typed. */
export function formatLeadNote(answers: Answers, extra: string) {
  const bottleneck = buildBottleneck(answers);
  const typed = extra.trim();
  if (!bottleneck) return typed;
  return [...bottleneck.lines, ...(typed ? ["", `In their words: ${typed}`] : [])].join("\n");
}
