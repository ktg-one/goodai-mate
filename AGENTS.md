# Good'Ai frontend

Next.js 16 · React 19 · TS · Tailwind v4 · Framer Motion · GSAP · Radix.
Marketing site. Keep `Good'Ai` spelling. Never invent testimonials, outcomes, pricing, or compliance claims. CTAs use the site's central intake link only.

Where code, contracts and design live: `CONTEXT.md` (root router). Current state: `STATE.md`.

## Rules

- Don't revert user changes or touch unrelated files.
- Reuse `components/ui/`, `lib/`, `schemas/`, and brand tokens: `brand-ink`, `brand-paper`, `brand-coral`, `brand-eucalyptus`.
- Check `schemas/site-contracts.ts` and `tests/site-contracts.test.ts` before changing navigation, `/blog`, `/admin-engine`, or `/api/chat`.
- Any motion work: responsive, keyboard-focusable, works with `prefers-reduced-motion`.
- `ProductDemo.tsx` uses example data — never present it as live operational data.

## Production

- `main` is production (https://www.goodai.au, Vercel project `goodai-mate`). Work on a branch; merge only after `bun run check` and `bun run build` pass.
- Package manager is bun only. Never add `package-lock.json` or `pnpm-lock.yaml`.
- Commands, lint contract, design tokens, architecture and planning state: read `docs/AGENT-GUIDE.md` before changing code.

## Verify before handing off

```bash
bun run lint    # 0 errors required
bun run build   # must pass
```

`@shadcn/lint` (in eslint.config.mjs): **errors** = broken classes/off-theme colors, always fix. **warnings** = design contracts (no-restyle, no-arbitrary-values, no-inline-styles) — don't add new ones.
Visual changes: check mobile and desktop widths. Report checks you didn't run.

<!-- CODEGRAPH_START -->
## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
<!-- CODEGRAPH_END -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
