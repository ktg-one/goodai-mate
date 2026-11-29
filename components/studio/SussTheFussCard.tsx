"use client";

import { useState } from "react";
import Link from "next/link";
import { m, AnimatePresence, useReducedMotion } from "framer-motion";
import { PHONE_DISPLAY, PHONE_HREF, LEAD_EMAIL, LEAD_EMAIL_HREF } from "@/lib/links";
import { ArrowUpRight, Check, Sparkles, PhoneCall, Receipt, MessageSquareReply, CopySlash, Clock, Mail, Loader2 } from "lucide-react";

const HEADACHES = [
  { id: "calls", label: "Missed Calls & Voicemails", icon: PhoneCall },
  { id: "invoices", label: "9 PM Invoices & Receipts", icon: Receipt },
  { id: "quotes", label: "Chasing Quotes & Follow-ups", icon: MessageSquareReply },
  { id: "copypaste", label: "Copy-Pasting Between Systems", icon: CopySlash },
  { id: "approvals", label: "Waiting Days on Sign-offs", icon: Clock },
  { id: "inbox", label: "Drowning in the Inbox", icon: Mail },
];

export function SussTheFussCard() {
  const shouldReduceMotion = useReducedMotion();
  const [selected, setSelected] = useState<string[]>([]);
  const [fussNote, setFussNote] = useState("");
  const [contact, setContact] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleChip = (id: string) => {
    if (submitted) return;
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!contact.trim() || submitting || submitted) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headaches: selected.map((id) => HEADACHES.find((h) => h.id === id)?.label ?? id),
          note: fussNote,
          contact,
          website: new FormData(e.currentTarget).get("website") ?? "",
        }),
        // Longer than the route's 30s maxDuration so we never give up first and invite a duplicate lead.
        signal: AbortSignal.timeout(35000),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "We couldn’t send that just now.");
      }
      setSubmitted(true);
    } catch (err) {
      // A timeout surfaces as a DOMException whose message is browser jargon; show the existing generic copy instead.
      const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
      setError(!timedOut && err instanceof Error ? err.message : "We couldn’t send that just now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="suss-card" id="suss-the-fuss">
      <div className="suss-header">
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
          Knock off early. We’ll sort it. Tap whatever’s doing your head in or
          write a quick note—no tech jargon required.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="suss-body">
        {/* Step 1: Headache Chips */}
        <div className="suss-step">
          <span className="step-label">
            <strong>1.</strong> What’s taking up your afternoons?
          </span>
          <div className="suss-chips pr-32 md:pr-0" role="group" aria-label="Common business headaches">
            {HEADACHES.map((h) => {
              const isSelected = selected.includes(h.id);
              const Icon = h.icon;
              return (
                <m.button
                  type="button"
                  key={h.id}
                  disabled={submitted}
                  onClick={() => toggleChip(h.id)}
                  whileHover={shouldReduceMotion ? undefined : { scale: 1.03, y: -2 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97, y: 0 }}
                  transition={{
                    duration: 1.0,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`suss-chip ${isSelected ? "is-selected" : ""}`}
                  aria-pressed={isSelected}
                >
                  <Icon size={15} />
                  <span>{h.label}</span>
                  <AnimatePresence>
                    {isSelected && (
                      <m.span
                        initial={shouldReduceMotion ? undefined : { scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={shouldReduceMotion ? undefined : { scale: 0, opacity: 0 }}
                        transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
                        className="inline-flex items-center"
                      >
                        <Check size={13} className="chip-check" />
                      </m.span>
                    )}
                  </AnimatePresence>
                </m.button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Plain-English Scratchpad */}
        <div className="suss-step">
          <label htmlFor="fuss-note" className="step-label">
            <strong>2.</strong> Tell us what you want to handball{" "}
            <span className="step-optional">(optional)</span>
          </label>
          <textarea
            id="fuss-note"
            rows={2}
            disabled={submitted}
            value={fussNote}
            onChange={(e) => setFussNote(e.target.value)}
            placeholder="e.g. 'I spend two hours every Sunday entering receipts into Xero instead of heading down the beach with the kids...'"
            className="suss-textarea"
          />
        </div>

        {/* Step 3: Direct Hand-off */}
        <div className="suss-step">
          <label htmlFor="fuss-contact" className="step-label">
            <strong>3.</strong> Where can we send the fix?
          </label>
          <div className="suss-contact-row">
            <input
              id="fuss-contact"
              type="text"
              required
              disabled={submitted}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Mobile number or email"
              className="suss-input"
            />
            <m.button
              type="submit"
              disabled={submitting || submitted}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.02, y: -2 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98, y: 0 }}
              transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
              className={`button suss-submit ${submitted ? "is-sorted" : ""}`}
            >
              {submitted ? (
                <>
                  <span>Sorted</span>
                  <Check size={17} />
                </>
              ) : submitting ? (
                <>
                  <span>Sorting...</span>
                  <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>Handball your work</span>
                  <ArrowUpRight size={17} />
                </>
              )}
            </m.button>
          </div>
          <p className="text-xs text-brand-ink/70 mt-2 leading-tight">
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
        </div>

        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
        {error && (
          <div role="alert" className="text-sm text-brand-coral space-y-2">
            <p>{error}</p>
            <p className="text-brand-ink/80">
              Prefer a human?{" "}
              <a href={PHONE_HREF} className="underline underline-offset-2">
                Call {PHONE_DISPLAY}
              </a>
              {" "}or{" "}
              <a href={LEAD_EMAIL_HREF} className="underline underline-offset-2">
                {LEAD_EMAIL}
              </a>
              .
            </p>
          </div>
        )}

        <AnimatePresence>
          {submitted && (
            <m.div
              initial={shouldReduceMotion ? undefined : { opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: 10 }}
              transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
              className="suss-success-note"
              role="status"
              aria-live="polite"
            >
              <p>
                <strong>Too easy, mate. We’ve got it.</strong> Knock off early—we’ll take a proper look at what’s eating your week and get back to you today.
              </p>
              <button
                type="button"
                className="text-link suss-reset"
                onClick={() => {
                  setSubmitted(false);
                  setSelected([]);
                  setFussNote("");
                  setContact("");
                }}
              >
                Handball another task ←
              </button>
            </m.div>
          )}
        </AnimatePresence>

        {/* Mate-ship Trust Bar */}
        <div className="suss-trust">
          <span>✓ No corporate sales reps</span>
          <span>✓ No lock-in contracts</span>
          <span>✓ Just practical systems that work</span>
        </div>
      </form>
    </div>
  );
}
