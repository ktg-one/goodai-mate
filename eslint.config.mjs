import { defineConfig, globalIgnores } from "eslint/config";
import { plugin as shadcn } from "@shadcn/lint";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    plugins: { shadcn },
    settings: {
      shadcn: {
        note: "Palette: app/globals.css @theme (mirrors DESIGN.md) - brand-ink, brand-paper, brand-coral, brand-eucalyptus, brand-eucalyptus-ink, brand-teal, brand-line, brand-surface; brand-navy = legacy alias of brand-ink. Not app/tokens/*.css.",
      },
    },
    rules: {
      // Bug-finding: classes that generate no CSS and colors outside the
      // theme fail lint. Plain-CSS classes from app/studio-controls.css and
      // @designcodeio/threeui are allow-listed; story-text-section and
      // story-visual are GSAP selectors in VisualStory.tsx, not styles.
      "shadcn/no-unknown-classes": ["error", {
        allow: [
          "contact-phone",
          "header-phone",
          "footer-phone",
          "phone-caption",
          "voice-phone",
          "pen-underline",
          "threeui-background",
          "story-text-section",
          "story-visual",
          // Goodie chat widget skin, plain CSS in app/goodie-widget.css
          "gd-action",
          "gd-action-ico",
          "gd-body-art",
          "gd-bubble",
          "gd-card",
          "gd-chip",
          "gd-chips",
          "gd-chips-label",
          "gd-composer",
          "gd-convo",
          "gd-convo-inner",
          "gd-dock",
          "gd-dot",
          "gd-fineprint",
          "gd-head",
          "gd-head-art",
          "gd-input",
          "gd-msg",
          "gd-orb",
          "gd-orb-btn",
          "gd-orb-label",
          "gd-ring",
          "gd-ring-face",
          "floating-shapes",
          "plant-shadow",
          "plant-shadow-a",
          "plant-shadow-b",
          "shape-anchor",
          "shape-anchor-alt",
          "shape-anchor-1",
          "shape-anchor-2",
          "shape-anchor-3",
          "shape-anchor-4",
          "shape-anchor-5",
          "shape-anchor-6",
          "shape-anchor-7",
          "shape-anchor-8",
          "shape-anchor-9",
          "shape-anchor-10",
          "shape-anchor-11",
          "shape-anchor-12",
          // inner-page brand shapes (components/studio/PageShapes.tsx) and the contact column
          "page-shapes",
          "page-shapes-service",
          "page-shapes-blog",
          "page-shapes-contact",
          "page-shapes-policy",
          "page-shapes-lost",
          "page-shape",
          "page-shape-1",
          "page-shape-2",
          "page-shape-3",
          "contact-page",
          "hero-line",
          "gd-panel",
          "gd-pill",
          "gd-round",
          "gd-send",
          "gd-status",
          "gd-tab",
          "gd-tabs",
          "gd-title",
          "gd-typing",
          "gd-voice",
          "gd-voice-note",
          "gd-voice-sub",
          "gd-voice-title",
          "gd-welcome",
          "gd-who",
          "gd-who-name",
          "goodie-root",
          "is-assistant",
          "is-error",
          "is-goodie",
          "is-ink",
          "is-on",
          "is-sage",
          "is-solid",
          "is-stop",
          "is-user",
        ],
      }],
      "shadcn/no-raw-colors": "error",
      "shadcn/require-static-classes": "error",
      // Design-system contracts, ratcheting from warn to error:
      // - Consumers restyle layout (margins, width, position) freely; color,
      //   typography, spacing, shape, effects, and motion belong to the
      //   component's variants/sizes.
      // - Arbitrary values are discouraged on content surfaces.
      "shadcn/no-restyle": ["warn", { allow: ["layout"] }],
      "shadcn/no-arbitrary-values": "warn",
    },
  },
  // components/ai-elements/** is vendored from the AI Elements registry and
  // treated like components/ui. Components own their styling; component authoring is exempt from the
  // contract rules (matches the @shadcn/lint adoption guide).
  {
    files: ["components/ui/**", "components/ai-elements/**"],
    rules: {
      "shadcn/no-restyle": "off",
      "shadcn/no-arbitrary-values": "off",
      "shadcn/require-static-classes": "off",
    },
  },
  // The Goodie widget skins vendored AI Elements parts with plain-CSS classes
  // (app/goodie-widget.css); no-restyle cannot see those classes.
  {
    files: ["components/studio/ElevenLabsMascot.tsx"],
    rules: { "shadcn/no-restyle": "off" },
  },
  // Inline styles: content surfaces (pages, sections, layout) must style
  // through classes. Motion primitives (components/ui, components/studio,
  // components/carousel, shaders) position themselves with GSAP / Framer
  // Motion and are exempt.
  {
    files: ["app/**", "components/sections/**", "components/layout/**"],
    rules: { "shadcn/no-inline-styles": "warn" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-dev/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Kilo worktree copies duplicate every file; lint the main tree only.
    ".kilo/**",
    // Agent office runtime (hive harness scripts), not site code.
    "hive/**",
    // Vendored third-party files served as-is (three.js for the machine page); not our code.
    "public/machine/vendor/**",
    // Agent skills (templates, render scripts), not site code.
    ".claude/**",
    ".agents/**",
    // Parked copies of removed components (incl. old GSAP VisualStory); not
    // imported or built.
    "docs/components/**",
    // Brand canon export (vendored viewer script), not site code.
    "public/BRAND-CANON-JULY2026/**",
  ]),
]);

export default eslintConfig;
