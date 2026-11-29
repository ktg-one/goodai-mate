---
updated: 2026-11-29
by: Codex
surface: goodai-studio
---
# STATE: goodai-studio

## Now

Production `main` contains PRs #338–#341. Its Goodie text endpoint returns a fallback because Vercel AI Gateway rejected the configured Anthropic route. ElevenLabs handles the website voice demo.

## Enquiries follow-up

Local branch `fix/goodie-review` removes the Gateway route, pricing prompt, and separate chat lead tool. Goodie uses the existing ElevenLabs agent for browser text and voice. Written enquiries use the existing `/contact` form and its email and webhook pipeline. The Goodie launcher and ElevenLabs voice fallback point to the intake form. The webhook docs include the historical chat source.

The follow-up passes 140 tests and the production build. It is pending merge and deployment. Live voice and enquiry delivery were not exercised.
