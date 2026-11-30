---
updated: 2026-12-01
by: Palette
surface: goodai-studio
---
# STATE: goodai-studio

## Now

`origin/main` contains PR #342, which uses the existing ElevenLabs agent for Goodie text and voice. Written enquiries use the existing `/contact` intake form.

## UX review

The workflow demo scenario buttons now expose their selected state to screen readers and show an explicit keyboard focus outline. This remains a small, reviewable change on `palette/scenario-choice-accessibility`.

Verification: 140 tests pass, lint has 0 errors and 53 existing warnings, and the production build passes. Live voice and enquiry delivery were not exercised.
