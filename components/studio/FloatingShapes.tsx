"use client";

// Good'Ai brand shapes, floating anywhere on the site (Kev, 2026-12-01: "all around the site, not bunched up").
// Mood (Kev): a lazy Sunday afternoon. Hot, no wind, plant shadows on the wall. So: almost no motion
// (Kev: "like a small breeze moved them but then still"). Every 12-26 s a light breeze crosses the
// screen left to right: each shape leans and rocks a little as it arrives, then settles over ~5 s. In
// between, only a faint breathing. A low warm sun from the upper left, and every
// shape casting a soft long shadow down-right onto the page as if it were a wall.
//
// How to use: drop an empty anchor anywhere in the page and size it with CSS (its height = the shape's size):
//   <span data-float-shape="arches" className="..." />     kinds: arches | blob | domes | ring | disc
// One fixed, full-viewport three.js canvas (mounted once in app/layout.tsx) draws each shape centred on
// its anchor every frame. So animate the ANCHOR with ScrollTrigger (x/y/scale/opacity) and the shape follows:
// no measuring, no shape code. Anchors added or removed later are picked up automatically.
// The shapes add only a slow idle breathing of their own (periods of 25 s and up). Decorative: aria-hidden,
// no pointer events, three.js loaded on demand. Reduced motion: no drift; shapes still sit on their anchors.

import { useEffect, useRef } from "react";

type Kind = "arches" | "blob" | "domes" | "ring" | "disc";
const KINDS: Kind[] = ["arches", "blob", "domes", "ring", "disc"];

export function FloatingShapes() {
  const hostRef = useRef<HTMLDivElement>(null);
  const plantARef = useRef<HTMLDivElement>(null);
  const plantBRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const plantA = plantARef.current;
    const plantB = plantBRef.current;
    if (!host || !plantA || !plantB) return;
    let disposed = false;
    let cleanup = () => {};
    let starting = false;
    let tries = 0;
    // Displayed anchors only (PageShapes hides its anchors on phones, where three.js should never download).
    const shown = () => Array.from(document.querySelectorAll<HTMLElement>("[data-float-shape]")).filter((el) => el.getClientRects().length > 0);
    const hasAnchors = () => shown().length > 0;

    // Nothing loads (no three.js download, no WebGL context) until a page actually has an anchor.
    const start = async () => {
      if (starting || disposed || !hasAnchors()) return;
      starting = true;
      let THREE: typeof import("three");
      try {
        THREE = await import("three");
      } catch {
        // a transient chunk failure: allow another try on the next anchor change, a few times at most
        starting = false;
        if (++tries < 3) window.setTimeout(start, 4000);
        return;
      }
      if (disposed) return;
      starter.disconnect();
      // Reduced motion is read live: switching it on mid-visit stops drift, breeze and pointer tilt.
      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      let reduce = motionQuery.matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: no floating shapes
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.VSMShadowMap; // soft, blurred shadow edges
      renderer.domElement.setAttribute("aria-hidden", "true");
      host.appendChild(renderer.domElement);

      const css = getComputedStyle(host);
      const color = (name: string, fallback: string) => new THREE.Color(css.getPropertyValue(name).trim() || fallback);
      const rust = color("--rust", "#a44328");
      const ink = color("--ink", "#333b32");
      const sage = color("--sage", "#dce3cc");

      const scene = new THREE.Scene();
      // Orthographic camera in CSS pixels: world units = screen pixels, origin at the viewport centre.
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -4000, 4000);
      camera.position.z = 2000;
      scene.add(new THREE.HemisphereLight(0xfff8ee, 0xe9e2d2, 2.2));
      // Low afternoon sun, upper left and in front: shadows fall long and down-right onto the "wall".
      const sun = new THREE.DirectionalLight(0xffe2b8, 1.5);
      sun.position.set(-700, 760, 900);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.radius = 14;
      sun.shadow.blurSamples = 16;
      sun.shadow.bias = -0.0004;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 4000;
      scene.add(sun, sun.target);
      // The wall behind the shapes: shows only the shadows falling on it, in a warm brown.
      const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShadowMaterial({ color: 0x5a3d22, opacity: 0.16 }),
      );
      wall.position.z = -110;
      wall.receiveShadow = true;
      scene.add(wall);

      const disposables: { dispose: () => void }[] = [];
      const keep = <T extends { dispose: () => void }>(item: T) => (disposables.push(item), item);
      const matte = (c: import("three").Color, transparent = true) =>
        keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, transparent }));

      // Unit-height geometry (about 1 tall, centred), scaled to the anchor's height.
      const archShape = (outer: number, inner: number, leg: number) => {
        const s = new THREE.Shape();
        s.moveTo(-outer, 0); s.lineTo(-outer, leg); s.absarc(0, leg, outer, Math.PI, 0, true);
        s.lineTo(outer, 0); s.lineTo(inner, 0); s.lineTo(inner, leg); s.absarc(0, leg, inner, 0, Math.PI, false);
        s.lineTo(-inner, 0); s.closePath();
        return s;
      };
      const archGeos = [0, 1, 2, 3].map((i) => {
        const outer = 0.5 - i * 0.1;
        const g = keep(new THREE.ExtrudeGeometry(archShape(outer, outer - 0.045, 0.32), { depth: 0.04, bevelEnabled: false, curveSegments: 36 }));
        g.translate(0, -0.41, 0);
        return g;
      });
      const blobGeo = keep(new THREE.SphereGeometry(0.5, 40, 40));
      const blobBase = Float32Array.from(blobGeo.attributes.position.array);
      const domeGeo = keep(new THREE.SphereGeometry(0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2));
      const ringGeo = keep(new THREE.TorusGeometry(0.5, 0.004, 8, 160));
      const dotGeo = keep(new THREE.SphereGeometry(0.025, 16, 16));
      const discGeo = keep(new THREE.CircleGeometry(0.5, 72));

      type Item = { el: HTMLElement; kind: Kind; group: import("three").Group; mats: import("three").Material[]; phase: number };
      const build = (kind: Kind) => {
        const g = new THREE.Group();
        // own materials per shape, so each anchor's opacity is its own
        const mats: import("three").Material[] = [];
        const mat = (c: import("three").Color) => { const m = matte(c); mats.push(m); return m; };
        if (kind === "arches") { const m = mat(rust); archGeos.forEach((geo, i) => { const a = new THREE.Mesh(geo, m); a.position.z = i * 0.03; g.add(a); }); }
        if (kind === "blob") { const m = new THREE.Mesh(blobGeo, mat(rust)); m.scale.set(1.3, 0.92, 0.4); g.add(m); }
        if (kind === "domes") { const m = mat(ink); [-0.62, 0, 0.62].forEach((x, i) => { const d = new THREE.Mesh(domeGeo, m); d.position.set(x, -0.25, i * 0.05); g.add(d); }); }
        if (kind === "ring") {
          const line = keep(new THREE.MeshBasicMaterial({ color: ink, transparent: true })); mats.push(line);
          g.add(new THREE.Mesh(ringGeo, line));
          const d = new THREE.Mesh(dotGeo, mat(ink)); d.name = "dot"; g.add(d);
        }
        if (kind === "disc") g.add(new THREE.Mesh(discGeo, mat(sage)));
        g.traverse((o) => { o.castShadow = true; });
        scene.add(g);
        return { group: g, mats };
      };

      let items: Item[] = [];
      const sync = () => {
        const els = shown(); // a hidden anchor gets no shape; with none left the loop stops
        items = items.filter((it) => {
          if (els.includes(it.el)) return true;
          scene.remove(it.group);
          // free its GPU materials now, not only when the whole canvas unmounts
          it.mats.forEach((m) => { m.dispose(); const at = disposables.indexOf(m); if (at >= 0) disposables.splice(at, 1); });
          return false;
        });
        els.forEach((el, i) => {
          if (items.some((it) => it.el === el)) return;
          const kind = el.dataset.floatShape as Kind;
          if (!KINDS.includes(kind)) return;
          items.push({ el, kind, ...build(kind), phase: i * 1.7 });
        });
        // C6: only animate while there is something to draw; clear the canvas when the last anchor goes
        if (items.length) wake();
        else { cancelAnimationFrame(frame); frame = 0; renderer.clear(); }
      };

      let w = 0, h = 0;
      const resize = () => {
        w = window.innerWidth; h = window.innerHeight;
        renderer.setSize(w, h, false);
        camera.left = -w / 2; camera.right = w / 2; camera.top = h / 2; camera.bottom = -h / 2;
        camera.updateProjectionMatrix();
        wall.scale.set(w * 3, h * 3, 1);
        const cam = sun.shadow.camera, span = Math.max(w, h) * 1.2;
        cam.left = -span; cam.right = span; cam.top = span; cam.bottom = -span;
        cam.updateProjectionMatrix();
      };

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const onPointer = (e: PointerEvent) => { pointer.tx = e.clientX / w - 0.5; pointer.ty = e.clientY / h - 0.5; };

      // The breeze: one gust at a time, crossing the viewport left to right in ~1.8 s.
      const breeze = { start: -100, strength: 0, next: 6 + Math.random() * 6 };
      /** How far a gust has pushed something at horizontal position fx (0 = left edge, 1 = right). */
      const gustAt = (t: number, fx: number) => {
        const dt = t - (breeze.start + Math.min(1, Math.max(0, fx)) * 1.8);
        if (dt <= 0 || dt > 9) return 0;
        return breeze.strength * Math.exp(-dt / 1.5) * Math.sin(dt * 2.1); // lean, rock back, settle (~3 s rocks)
      };
      // Perf: the breeze vars live on the two plant-shadow divs that read them, not on <html>. A custom
      // property set on <html> is inherited, so writing it there re-styled every element on the page each
      // frame, and the getBoundingClientRect/getComputedStyle reads below then forced that recalc to run
      // synchronously. Writes are also skipped when the value has not changed: between gusts (dt > 9 s,
      // over half the time) it sits at "0.0000", so those frames now do no style writes at all.
      const breezeEls = [plantA, plantB] as const;
      const lastBreeze = ["", ""];
      const setBreeze = (i: 0 | 1, value: string) => {
        if (lastBreeze[i] === value) return;
        lastBreeze[i] = value;
        breezeEls[i].style.setProperty(i === 0 ? "--breeze-a" : "--breeze-b", value);
      };
      const clearBreeze = () => {
        plantA.style.removeProperty("--breeze-a");
        plantB.style.removeProperty("--breeze-b");
        lastBreeze[0] = lastBreeze[1] = "";
      };

      const draw = (now: number) => {
        const t = reduce ? 0 : now / 1000;
        if (!reduce && t > breeze.next) {
          breeze.start = t;
          breeze.strength = 0.55 + Math.random() * 0.45;
          breeze.next = t + 12 + Math.random() * 14;
        }
        pointer.x += ((reduce ? 0 : pointer.tx) - pointer.x) * 0.02; // lazy: the shapes take their time to notice you
        pointer.y += ((reduce ? 0 : pointer.ty) - pointer.y) * 0.02;
        if (reduce) { pointer.x = 0; pointer.y = 0; }
        let anyBlob = false;
        let anyVisible = false;
        for (const it of items) {
          const r = it.el.getBoundingClientRect();
          const size = r.height;
          const visible = size > 0 && r.bottom > -size && r.top < h + size && r.right > -size && r.left < w + size;
          it.group.visible = visible;
          if (!visible) continue;
          anyVisible = true;
          const opacity = Number(getComputedStyle(it.el).opacity);
          it.mats.forEach((m) => { m.opacity = opacity; });
          const bob = Math.sin(t / 5 + it.phase) * size * 0.008; // faint ~31 s breathing between breezes
          const cx = r.left + r.width / 2;
          const light = it.kind === "ring" || it.kind === "disc" ? 1.4 : it.kind === "domes" ? 0.4 : 1; // heavy domes barely move
          const gust = gustAt(t, cx / w) * light;
          it.group.position.set(cx - w / 2 + gust * size * 0.025, h / 2 - (r.top + r.height / 2) + bob, 0);
          it.group.scale.setScalar(size);
          it.group.rotation.z = Math.sin(t / 6.5 + it.phase) * 0.01 - gust * 0.07;
          it.group.rotation.y = -0.25 + pointer.x * 0.08 + gust * 0.12;
          it.group.rotation.x = 0.08 + pointer.y * 0.05;
          if (it.kind === "ring") {
            const a = t * 0.04 + it.phase; // one lap every ~2.5 minutes
            it.group.getObjectByName("dot")?.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0);
          }
          if (it.kind === "blob") anyBlob = true;
        }
        if (!reduce) {
          // the plant shadows on the wall catch the same breeze (left one first). Written after the
          // layout reads above, so this frame's reads never wait on a style recalc.
          setBreeze(1, gustAt(t, 0.05).toFixed(4));
          setBreeze(0, gustAt(t, 0.9).toFixed(4));
        }
        if (anyBlob && !reduce) {
          const p = blobGeo.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const x = blobBase[i * 3], y = blobBase[i * 3 + 1], z = blobBase[i * 3 + 2];
            const k = 1 + 0.22 * Math.sin(3 * x + t * 0.16 + 1.3) * Math.cos(2.5 * y - t * 0.12) + 0.12 * Math.sin(3.8 * y + 2.8 * x + t * 0.1);
            p.setXYZ(i, x * k, y * k, z * k);
          }
          p.needsUpdate = true;
          blobGeo.computeVertexNormals();
        }
        // Perf: with every shape scrolled out of view (most of the homepage below ~830vh, the lower half of
        // long blog posts) the scene is empty, yet each frame still paid for the 2048x2048 VSM shadow pass,
        // its 16-sample blur and a full-viewport draw. An empty scene always renders the same transparent
        // frame, so draw it once (that also wipes the last shapes and shadows) and skip the GPU work until a
        // shape is back in range. Canvas resizes clear the buffer to the same transparent frame.
        if (anyVisible || !drewEmpty) renderer.render(scene, camera);
        drewEmpty = !anyVisible;
      };
      let drewEmpty = false;

      // Shapes track their anchors through scrolling and ScrollTrigger, so draw every frame (paused when the tab is hidden).
      let frame = 0;
      const loop = (now: number) => { draw(now); frame = document.hidden || !items.length ? 0 : requestAnimationFrame(loop); };
      function wake() { if (!frame && !document.hidden && items.length) frame = requestAnimationFrame(loop); }
      const onMotion = (e: MediaQueryListEvent) => {
        reduce = e.matches;
        if (reduce) clearBreeze();
      };

      resize();
      sync();
      const mo = new MutationObserver(sync);
      mo.observe(document.body, { childList: true, subtree: true });
      const onResize = () => { resize(); sync(); }; // breakpoints show or hide anchors with no DOM change
      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", wake);
      motionQuery.addEventListener("change", onMotion);
      host.dataset.ready = "true";
      wake();

      cleanup = () => {
        cancelAnimationFrame(frame);
        mo.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", wake);
        motionQuery.removeEventListener("change", onMotion);
        items.forEach((it) => scene.remove(it.group));
        disposables.forEach((d) => d.dispose());
        clearBreeze();
        wall.geometry.dispose();
        (wall.material as import("three").Material).dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
        delete host.dataset.ready;
      };
    };

    const starter = new MutationObserver(() => { if (hasAnchors()) start(); });
    starter.observe(document.body, { childList: true, subtree: true });
    const startOnResize = () => { if (hasAnchors()) start(); }; // anchors hidden at phone width can appear on widening
    window.addEventListener("resize", startOnResize);
    start();

    return () => { disposed = true; starter.disconnect(); window.removeEventListener("resize", startOnResize); cleanup(); };
  }, []);

  return (
    <>
      {/* Plant shadows on the wall: a blurred leafy branch from the top corners; they sway with the breeze (--breeze-*). */}
      <div ref={plantARef} className="plant-shadow plant-shadow-a" aria-hidden="true" />
      <div ref={plantBRef} className="plant-shadow plant-shadow-b" aria-hidden="true" />
      <div ref={hostRef} className="floating-shapes" aria-hidden="true" />
    </>
  );
}
