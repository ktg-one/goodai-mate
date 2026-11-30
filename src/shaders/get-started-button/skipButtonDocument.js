import { CANONICAL_GET_STARTED_BUTTON_HTML } from "./canonical.js";

// Runtime patches that turn ThreeUI's GetStartedButton (liquid-chrome "Sign Up" pill on dark grey) into the
// Perth sketchbook's Skip button (Kev, 2026-12-01: "if it isn't standardised, at least make it super cool").
// The canonical source stays untouched in canonical.js / sources/get-started-button.html.
//   - transparent page (it sits over the book's paper, not on #222225)
//   - sized to its frame instead of to a 1080px showcase stage
//   - the orange glow becomes terracotta (--rust #a44328), so it belongs to Good'Ai
//   - its heavy black drop shadow (made for a dark page) becomes a soft warm one on our light paper
//   - our label (SKIP, then ENTER on the last page), set by the host with skip-button:label
//   - a click tells the host (skip-button:click); the host closes the book
//   - keyboard focus on the host's real button lights the chrome's own hover look (skip-button:focus)
const BRIDGE = `<script>(function(){
  var b=document.querySelector(".cta"),l=document.querySelector(".label");
  if(!b)return;
  b.tabIndex=-1;
  b.addEventListener("click",function(){parent.postMessage({type:"skip-button:click"},"*")});
  addEventListener("message",function(e){
    if(e.source!==parent||!e.data)return;
    if(e.data.type==="skip-button:focus"){b.classList.toggle("is-hover",!!e.data.on);return}
    if(e.data.type!=="skip-button:label")return;
    if(l)l.textContent=String(e.data.text||"").slice(0,8);
    b.setAttribute("aria-label",String(e.data.aria||e.data.text||""));
  });
})();</script>`;

/** @param {string} [label] */
export function createSkipButtonDocument(label = "SKIP") {
  const text = label.replace(/[<>&"]/g, "");
  return CANONICAL_GET_STARTED_BUTTON_HTML
    .replace("--u: min(calc(100vw / 1080), calc(100vh / 1080), 0.62px);", "--u: calc(100vw / 960);")
    .replace("rgba(0,0,0,.72)", "rgba(74,52,32,.22)")
    .replace("rgba(0,0,0,.32)", "rgba(74,52,32,.07)")
    .replace("--bg:#222225;", "--bg:transparent;")
    .replace("--accent:255,138,40;", "--accent:196,92,58;")
    .replace(".cta:focus-visible{outline:2px solid #ff9a3c;", ".cta:focus-visible{outline:2px solid #a44328;")
    .replace('aria-label="Sign up"', `aria-label="${text}"`)
    .replace('<span class="label" aria-hidden="true">SIGN UP</span>', `<span class="label" aria-hidden="true">${text}</span>`)
    .replace("<title>Sign Up</title>", "<title>Skip to the site</title>")
    .replace("</head>", "<style>html,body{background:transparent!important;color-scheme:normal}@media(prefers-reduced-motion:reduce){.cta .pen-wiggle{animation:none!important}}</style></head>")
    .replace("</body>", `${BRIDGE}</body>`);
}
