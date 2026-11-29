# Vendored three.js for the machine page

- Package: `three` 0.170.0 (pinned on purpose; the site's own `three` dependency is a different version)
- Source: `https://cdn.jsdelivr.net/npm/three@0.170.0/<path>` (fetched once, 2026-11-29)
- Location: `public/machine/vendor/three-0.170.0/` (21 files, 1,478,267 bytes), the same relative layout as the package (`build/`, `examples/jsm/`)
- Used by: the import map in `public/machine/goodai-machine.html`
- SHA-256 of `build/three.module.js`: `ce1fa418de16a19495a9f72495580e3015d7745c296d3ce0485897f902ddedfb`
- Licence: MIT (three.js authors)
- ESLint ignores `public/machine/vendor/**` (third-party code, not ours).

Regenerating the page is safe: `.claude/skills/machine/kit/template.html` already names `/machine/vendor/three-0.170.0/`, and `scripts/inline.mjs` only re-pastes `kit/lab-kit.js` (it never touches the import map). Pages built from the template are served by the site, not opened from disk, so the vendored paths resolve. If a CDN URL ever comes back (template, kit, inline script or page), re-point it at the vendored path; `tests/no-public-cdn.test.ts` fails if a CDN host reappears in any of them.
Adding a new `three/addons/...` import to the machine needs that file (and its imports) copied here too.
