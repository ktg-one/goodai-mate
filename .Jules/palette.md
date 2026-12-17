# Palette journal

Critical, reusable UX and accessibility learnings for this app. Routine work is not logged.

## 2026-12-16 - Disabling the focused submit button drops focus to body
**Learning:** `SussTheFussCard` disables its submit button while sending and after success. Chromium moves focus to `<body>` the moment a focused control is disabled, so a keyboard user restarted from the top of the page after every send.
**Action:** When a control disables itself on activation, put focus somewhere on purpose once the state settles (the result message, or the re-enabled control), and only if the user has not already moved focus elsewhere.
