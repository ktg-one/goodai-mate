"use client";

// "Suss the Fuss": one question at a time until the visitor's headache is
// narrowed to a single bottleneck, then it plays that bottleneck back in their
// own words and asks where to send the fix. The questions are fixed (see
// lib/suss-interview.ts); no model writes any of this.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { m, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Loader2, Sparkles } from "lucide-react";
import { useReveal } from "@/components/studio/Reveal";
import { PHONE_DISPLAY, PHONE_HREF, LEAD_EMAIL, LEAD_EMAIL_HREF } from "@/lib/links";
import {
  EMPTY_ANSWERS,
  QUESTION_KEYS,
  buildBottleneck,
  formatLeadNote,
  isAnswered,
  questionFor,
  type Answers,
  type QuestionKey,
} from "@/lib/suss-interview";

const SEND_ERROR = "We couldn’t send that just now.";
const EASE = [0.16, 1, 0.3, 1] as const;

export function SussTheFussCard() {
  const headerRef = useReveal<HTMLElement>();
  const reduceMotion = useReducedMotion();
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS);
  const [step, setStep] = useState(0);
  const [otherDrafts, setOtherDrafts] = useState<Partial<Record<QuestionKey, string>>>({});
  const [extra, setExtra] = useState("");
  const [contact, setContact] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const moved = useRef(false);
  const setHeading = useCallback((node: HTMLElement | null) => {
    if (node && moved.current) {
      moved.current = false;
      node.focus();
    }
  }, []);
  // The submit button is disabled while sending, which drops keyboard focus to <body>.
  // Put it back: on the confirmation when the enquiry went, on the button when it can be retried.
  const submitRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (submitting || (active && active !== document.body && active !== submitRef.current)) return;
    if (submitted) noteRef.current?.focus();
    else if (error) submitRef.current?.focus();
  }, [submitted, submitting, error]);

  const total = QUESTION_KEYS.length;
  const atSummary = step >= total;
  const question = atSummary ? null : questionFor(QUESTION_KEYS[step], answers);
  const bottleneck = buildBottleneck(answers);
  const otherDraft = question ? otherDrafts[question.key] ?? "" : "";
  const canContinue = question && isAnswered(question.key, { ...answers, other: { [question.key]: otherDraft } });

  const goTo = (next: number, nextAnswers = answers) => {
    moved.current = true;
    setAnswers(nextAnswers);
    setError("");
    setStep(next);
  };

  const advance = (key: QuestionKey, id: string | undefined, other: string) => {
    // A new headache has different follow-ups, so the previous answers no longer apply.
    const changedHeadache = key === "headache" &&
      (id !== answers.headache || other !== (answers.other?.headache ?? ""));
    const previous = changedHeadache ? EMPTY_ANSWERS : answers;
    setOtherDrafts((drafts) => ({ ...(changedHeadache ? {} : drafts), [key]: other }));
    goTo(step + 1, {
      ...previous,
      ...(key !== "costs" ? { [key]: id } : {}),
      other: { ...previous.other, [key]: other },
    });
  };

  const pick = (key: QuestionKey, id: string) => {
    if (key === "costs") {
      setAnswers((prev) => ({
        ...prev,
        costs: prev.costs.includes(id) ? prev.costs.filter((cost) => cost !== id) : [...prev.costs, id],
      }));
      return;
    }
    advance(key, id, "");
  };

  const continueAnswer = (key: QuestionKey) => {
    const other = otherDraft.trim();
    const id = key !== "costs" && !other ? answers[key] : undefined;
    advance(key, id, other);
  };

  const restart = () => {
    setOtherDrafts({});
    setExtra("");
    setContact("");
    setSubmitted(false);
    goTo(0, EMPTY_ANSWERS);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!atSummary || !bottleneck || !contact.trim() || submitting || submitted) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headaches: [bottleneck.headache],
          note: formatLeadNote(answers, extra),
          contact,
          website: new FormData(event.currentTarget).get("website") ?? "",
        }),
        // Longer than the route's 30s maxDuration so we never give up first and invite a duplicate lead.
        signal: AbortSignal.timeout(35000),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || SEND_ERROR);
      }
      setSubmitted(true);
    } catch (err) {
      // A timeout surfaces as a DOMException whose message is browser jargon; show the existing generic copy instead.
      const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
      setError(!timedOut && err instanceof Error ? err.message : SEND_ERROR);
    } finally {
      setSubmitting(false);
    }
  };

  const slide = reduceMotion
    ? { initial: false as const, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -10 }, transition: { duration: 0.45, ease: EASE } };

  return (
    <div className="suss-card" id="suss-the-fuss">
      <header className="suss-header" ref={headerRef} data-reveal-on="">
        <div className="suss-badge">
          <Sparkles size={14} className="text-brand-coral" />
          <span>Palm off your work</span>
        </div>
        <h1>
          Admin? <em>Handball the work.</em>
          <br />
          Go see the kids.
        </h1>
        <p className="suss-intro">
          Five quick questions and we’ll have the knot worked out. No tech jargon required.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="suss-body">
        <div className="suss-progress">
          <span id="suss-progress-label">{atSummary ? "All done. Here’s the knot." : `Question ${step + 1} of ${total}`}</span>
          <progress max={total} value={Math.min(step, total)} aria-labelledby="suss-progress-label" />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {question ? (
            <m.div key={question.key} role="group" aria-labelledby="suss-question-title" className="suss-step suss-question" {...slide}>
              <h2
                id="suss-question-title"
                aria-describedby={question.hint ? "suss-progress-label suss-question-hint" : "suss-progress-label"}
                ref={setHeading}
                tabIndex={-1}
                className="suss-question-title"
              >
                {question.title}
              </h2>
              {question.hint && <p id="suss-question-hint" className="step-optional">{question.hint}</p>}
              {question.options.length > 0 && (
                <div className="suss-chips pr-32 md:pr-0">
                  {question.options.map((option) => {
                    const selected = question.multiple ? answers.costs.includes(option.id) : !otherDraft.trim() && answers[question.key] === option.id;
                    return (
                      <button
                        type="button"
                        key={option.id}
                        onClick={() => pick(question.key, option.id)}
                        className={`suss-chip ${selected ? "is-selected" : ""}`}
                        aria-pressed={selected}
                      >
                        <span>{option.label}</span>
                        {selected && <Check size={13} className="chip-check" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="suss-other">
                <label htmlFor="suss-other-answer" className="step-label">Other</label>
                <input
                  id="suss-other-answer"
                  type="text"
                  className="suss-input"
                  placeholder="Type your own answer"
                  required={question.options.length === 0}
                  maxLength={300}
                  value={otherDraft}
                  onChange={(event) => {
                    const value = event.target.value;
                    setOtherDrafts((drafts) => ({ ...drafts, [question.key]: value }));
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      if (canContinue) continueAnswer(question.key);
                    }
                  }}
                />
              </div>
              <div className="suss-nav">
                {step > 0 && (
                  <button type="button" className="text-link suss-back" onClick={() => goTo(step - 1)}>
                    <ArrowLeft size={15} aria-hidden="true" /> Back
                  </button>
                )}
                <button
                  type="button"
                  className="button suss-next"
                  disabled={!canContinue}
                  onClick={() => continueAnswer(question.key)}
                >
                  Next <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </m.div>
          ) : (
            <m.div key="summary" className="suss-step" {...slide}>
              <h2 ref={setHeading} tabIndex={-1} className="suss-question-title">
                Here’s the knot, in your words.
              </h2>
              {bottleneck && (
                <ul className="suss-knot">
                  {bottleneck.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              <p className="step-optional">That’s the first thing we’d look at. We’ll come back with a plain plan, not a sales pitch.</p>

              <label htmlFor="fuss-note" className="step-label">
                Anything we should know? <span className="step-optional">(optional)</span>
              </label>
              <textarea
                id="fuss-note"
                rows={2}
                disabled={submitting || submitted}
                value={extra}
                onChange={(event) => setExtra(event.target.value)}
                placeholder="e.g. ‘Mondays are the worst. The phone doesn’t stop until lunch.’"
                className="suss-textarea"
              />

              <label htmlFor="fuss-contact" className="step-label">
                Where can we send the fix?
              </label>
              <div className="suss-contact-row">
                <input
                  id="fuss-contact"
                  type="text"
                  required
                  autoComplete="email"
                  disabled={submitting || submitted}
                  value={contact}
                  onChange={(event) => setContact(event.target.value)}
                  placeholder="Mobile number or email"
                  className="suss-input"
                />
                <button ref={submitRef} type="submit" disabled={submitting || submitted} className={`button suss-submit ${submitted ? "is-sorted" : ""}`}>
                  {submitted ? (
                    <>
                      <span>Sorted</span>
                      <Check size={17} aria-hidden="true" />
                    </>
                  ) : submitting ? (
                    <>
                      <span>Sorting...</span>
                      <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Handball your work</span>
                      <ArrowUpRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-brand-ink/70 leading-tight">
                By submitting an enquiry, you agree to our{" "}
                <Link href="/terms" className="underline hover:text-brand-coral">
                  Terms of Use
                </Link>{" "}
                and acknowledge our{" "}
                <Link href="/privacy" className="underline hover:text-brand-coral">
                  Privacy Policy
                </Link>
                .
              </p>
              {!submitted && (
                <div className="suss-nav">
                  <button type="button" className="text-link suss-back" disabled={submitting} onClick={() => goTo(total - 1)}>
                    <ArrowLeft size={15} aria-hidden="true" /> Change an answer
                  </button>
                </div>
              )}
            </m.div>
          )}
        </AnimatePresence>

        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
        {error && (
          <div role="alert" className="text-sm text-brand-coral space-y-2">
            <p>{error}</p>
            <p className="text-brand-ink/80">
              Prefer a human?{" "}
              <a href={PHONE_HREF} className="underline underline-offset-2">
                Call {PHONE_DISPLAY}
              </a>{" "}
              or{" "}
              <a href={LEAD_EMAIL_HREF} className="underline underline-offset-2">
                {LEAD_EMAIL}
              </a>
              .
            </p>
          </div>
        )}

        {submitted && (
          <div ref={noteRef} tabIndex={-1} className="suss-success-note" role="status" aria-live="polite">
            <p>
              <strong>Too easy, mate. We’ve got it.</strong> Knock off early. We’ll take a proper look at what’s eating your week and get back to you today.
            </p>
            <button type="button" className="text-link suss-reset" onClick={restart}>
              Handball another task ←
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
