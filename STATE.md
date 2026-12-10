---
updated: 2026-12-10
by: Codex
surface: goodai-studio
---
# STATE: goodai-studio

## Contact interview accessibility

Keyboard navigation exposes the current question number with the focused question heading. Verified forward and back in Chrome at 390px and 1440px. All 143 tests and the production build passed. Lint reported zero errors.

## Blog index motion

On `/blog`, the hero plays once the preloader exits: back link, card lift, pills, headline and lead rise with a 50ms stagger, and the art scales in last. The wavy dividers draw left to right using only transforms (a clipping box slides in while the svg counter-slides). The featured post rises while its cover settles from 1.08. Grid cards stagger in at 50ms, capped at 300ms. The newsletter aside reuses the service-page entrance. Entrances animate the individual `translate`/`scale` properties, so the 150ms hover lift and arrow nudge stay fast. Reduced motion and disabled JavaScript show the finished page, and a 6s CSS failsafe covers stalled hydration.

Checks: build, motion lint and 143 tests passed. ESLint reported 0 errors; the changed files add no warnings. Chromium screenshots at 1440px were taken against a local stub CMS, plus computed-style checks under reduced motion and with JavaScript off. Pending in the ledger: blog post and 404 page (contact is in PR #356).

## Contact header motion

On `/contact`, the badge, headline and intro rise and fade in over 1.2 seconds with a 40ms stagger. The shared reveal waits for the preloader and uses the 85vh trigger. The form stays keyboard-accessible during the entrance. Reduced motion and disabled JavaScript show the header immediately, and the CSS failsafe restores it if hydration stalls.

The production build, motion lint and 143 tests passed. ESLint reported 0 errors and 53 existing warnings. Chromium checks passed at 320, 390 and 1440 pixels, including keyboard navigation, reduced motion, disabled JavaScript and stalled hydration. The animation ledger has three pending entries covering the blog index, blog post and 404 page.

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
