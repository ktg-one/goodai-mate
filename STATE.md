---
updated: 2026-12-01
by: Codex
surface: goodai-studio
---
# STATE: goodai-studio

## Now

Production `main` contains PRs #338–#341. Its Goodie text endpoint returns a fallback because Vercel AI Gateway rejected the configured Anthropic route. ElevenLabs handles the website voice demo.

## Enquiries follow-up

Local branch `fix/goodie-review` removes the Gateway route, pricing prompt, and separate chat lead tool. Goodie uses the existing ElevenLabs agent for browser text and voice. Written enquiries use the existing `/contact` form and its email and webhook pipeline. The Goodie launcher and ElevenLabs voice fallback point to the intake form. The webhook docs include the historical chat source.

The follow-up passes 140 tests and the production build. It is pending merge and deployment. Live voice and enquiry delivery were not exercised.

## Five-question contact form

Branch `fix/contact-form-other` gives question headings space above their buttons and adds a typed Other answer to each question. Drafts survive going back, changing the first answer clears dependent answers, and the review and enquiry note include typed responses. The cost step accepts typed and preset answers together.

The contact card no longer includes the promotional footer strip.

The build and 142 tests pass, and lint reports zero errors. Chrome checks passed at 320, 390, and 1440 pixels, including keyboard navigation, draft retention, and an intercepted enquiry request.
