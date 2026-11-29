# Vendored three.js for the machine page

- Package: `three` 0.170.0 (pinned on purpose; the site's own `three` dependency is a different version)
- Source: `https://cdn.jsdelivr.net/npm/three@0.170.0/<path>` (fetched once, 2026-11-29)
- Location: `public/machine/vendor/three-0.170.0/` (21 files, 1,478,267 bytes), the same relative layout as the package (`build/`, `examples/jsm/`)
- Used by: the import map in `public/machine/goodai-machine.html`
- SHA-256 of `build/three.module.js`: `ce1fa418de16a19495a9f72495580e3015d7745c296d3ce0485897f902ddedfb`
- Licence: MIT (three.js authors)
- ESLint ignores `public/machine/vendor/**` (third-party code, not ours).

If the machine is re-exported from the lab tool, the import map may come back with CDN URLs. Re-point it at `/machine/vendor/three-0.170.0/`; `tests/no-public-cdn.test.ts` fails if a CDN host reappears.
Adding a new `three/addons/...` import to the machine needs that file (and its imports) copied here too.
