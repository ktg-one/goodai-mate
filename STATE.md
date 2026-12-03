---
updated: 2026-12-01
by: Codex
surface: goodai-studio
---
# STATE: goodai-studio

## Now

`origin/main` contains PR #342, which uses the existing ElevenLabs agent for Goodie text and voice. Written enquiries use the existing `/contact` intake form.

## UX review

The workflow demo scenario buttons now expose their selected state to screen readers and show an explicit keyboard focus outline. This remains a small, reviewable change on `palette/scenario-choice-accessibility`.

Verification: 140 tests pass, lint has 0 errors and 53 existing warnings, and the production build passes. Live voice and enquiry delivery were not exercised.
The follow-up passes 140 tests and the production build. It is pending merge and deployment. Live voice and enquiry delivery were not exercised.

## Five-question contact form

Local branch `fix/goodie-panel-motion` keeps Goodie’s face as the button and gives the launcher and quick actions panel a slow spring on opening and closing. Reduced motion makes the disclosure instant. Closed actions are inert, and keyboard dismissal returns focus to Goodie.

## Service reveal review

Branch `fix/service-reveal-review` addresses the review of PR #344. Reveals wait for the preloader exit and trigger at 85% of viewport height on initial load and after resize. The service aside observes its own position. Service controls stay inert during entrances, missing observers fail open, and late hydration preserves visible content. Service scroll transitions take at least 1.5s. The carousel ledger includes the `/lab` route.

The build, motion lint and 140 tests pass, and ESLint reports zero errors. Production Chrome checks covered desktop and mobile, reduced motion, disabled JavaScript, late hydration and observer failure.
Branch `fix/contact-form-other` gives question headings space above their buttons and adds a typed Other answer to each question. Drafts survive going back, changing the first answer clears dependent answers, and the review and enquiry note include typed responses. The cost step accepts typed and preset answers together.

The contact card no longer includes the promotional footer strip.
The Other field is required when a question has no preset options.

The build and 142 tests pass, and lint reports zero errors. Chrome checks passed at 320, 390, and 1440 pixels, including keyboard navigation, draft retention, and an intercepted enquiry request.
