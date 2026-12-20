# Good'Ai site: where things live

Root router. It points to files and stores no rules. Rules and commands are in `AGENTS.md` and `CLAUDE.md`; current state is in `STATE.md`.

## Find the work

| Task | Go to |
|---|---|
| Pages and routes (`/`, `/blog`, `/contact`, `/services/[slug]`, `/admin-engine`, `/lab`) | `app/` (homepage: `app/page.tsx`, site-wide mounts: `app/layout.tsx`) |
| Current site components (header, footer, Goodie, motion layer, lead form) | `components/studio/` |
| Shared UI primitives | `components/ui/` (exempt from design-contract lint rules) |
| Homepage sections (hero, CTA, FAQ, services list) | `components/sections/` (hero: `Hero.tsx`; parked old-design components are reuse material only) |
| CTA targets, phone and email addresses | `lib/links.ts` |
| Service data | `lib/services.ts` |
| Lead delivery (form to mail and webhook) | `lib/contact.ts`, `app/api/contact/` |
| Blog source and rendering | `lib/instatic.ts`, `lib/blog-render.ts`, `app/blog/` |
| Brand tokens and visual rules | `DESIGN.md`, canonical palette in `app/goodai-tokens.css` |
| Site invariants (nav labels, blog image rules, admin-engine copy) | `schemas/site-contracts.ts`, enforced by `tests/site-contracts.test.ts` |
| Motion | `components/studio/ScrollFx.tsx` (site-wide GSAP layer), `docs/ANIMATION-LOG.md` (history) |

## Before you change a contract

Read `schemas/site-contracts.ts` first when a change touches navigation, `/blog`, `/admin-engine` or `/api/chat`. Then run `tests/site-contracts.test.ts` with the rest of the gate, which is listed in `CLAUDE.md` under Commands.

## Keep in mind

- Production is `main`. Lead path: `lib/links.ts`, then `/contact`, then `POST /api/contact`.
- Secrets stay in Vercel env. CSP changes live in `next.config.ts`.
