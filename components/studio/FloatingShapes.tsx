"use client";

// Good'Ai brand shapes, floating anywhere on the site (Kev, 2026-12-01: "all around the site, not bunched up").
//
// How to use: drop an empty anchor anywhere in the page and size it with CSS (its height = the shape's size):
//   <span data-float-shape="arches" className="..." />     kinds: arches | blob | domes | ring | disc
// One fixed, full-viewport three.js canvas (mounted once in app/layout.tsx) draws each shape centred on
// its anchor every frame. So animate the ANCHOR with ScrollTrigger (x/y/scale/opacity) and the shape follows:
// no measuring, no shape code. Anchors added or removed later are picked up automatically.
// The shapes add only a slow idle drift of their own (periods of 9 s and up). Decorative: aria-hidden,
// no pointer events, three.js loaded on demand. Reduced motion: no drift; shapes still sit on their anchors.

import { useEffect, useRef } from "react";

type Kind = "arches" | "blob" | "domes" | "ring" | "disc";
const KINDS: Kind[] = ["arches", "blob", "domes", "ring", "disc"];

export function FloatingShapes() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: no floating shapes
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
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
      scene.add(new THREE.HemisphereLight(0xffffff, 0xeceee4, 2.5));
      const sun = new THREE.DirectionalLight(0xfff4e6, 1.1);
      sun.position.set(-0.5, 0.8, 1);
      scene.add(sun);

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
        scene.add(g);
        return { group: g, mats };
      };

      let items: Item[] = [];
      const sync = () => {
        const els = Array.from(document.querySelectorAll<HTMLElement>("[data-float-shape]"));
        items = items.filter((it) => {
          if (els.includes(it.el)) return true;
          scene.remove(it.group);
          return false;
        });
        els.forEach((el, i) => {
          if (items.some((it) => it.el === el)) return;
          const kind = el.dataset.floatShape as Kind;
          if (!KINDS.includes(kind)) return;
          items.push({ el, kind, ...build(kind), phase: i * 1.7 });
        });
      };

      let w = 0, h = 0;
      const resize = () => {
        w = window.innerWidth; h = window.innerHeight;
        renderer.setSize(w, h, false);
        camera.left = -w / 2; camera.right = w / 2; camera.top = h / 2; camera.bottom = -h / 2;
        camera.updateProjectionMatrix();
      };

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const onPointer = (e: PointerEvent) => { pointer.tx = e.clientX / w - 0.5; pointer.ty = e.clientY / h - 0.5; };

      const draw = (now: number) => {
        const t = reduce ? 0 : now / 1000;
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;
        let anyBlob = false;
        for (const it of items) {
          const r = it.el.getBoundingClientRect();
          const size = r.height;
          const visible = size > 0 && r.bottom > -size && r.top < h + size && r.right > -size && r.left < w + size;
          it.group.visible = visible;
          if (!visible) continue;
          const opacity = Number(getComputedStyle(it.el).opacity);
          it.mats.forEach((m) => { m.opacity = opacity; });
          const bob = Math.sin(t / 1.6 + it.phase) * size * 0.04; // ~10 s idle drift
          it.group.position.set(r.left + r.width / 2 - w / 2, h / 2 - (r.top + r.height / 2) + bob, 0);
          it.group.scale.setScalar(size);
          it.group.rotation.z = Math.sin(t / 2.2 + it.phase) * 0.06; // ~14 s sway
          it.group.rotation.y = -0.25 + pointer.x * 0.25 + (it.kind === "arches" ? Math.sin(t / 3 + it.phase) * 0.18 : 0);
          it.group.rotation.x = 0.08 + pointer.y * 0.15;
          if (it.kind === "ring") {
            const a = t * 0.2 + it.phase;
            it.group.getObjectByName("dot")?.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0);
          }
          if (it.kind === "blob") anyBlob = true;
        }
        if (anyBlob && !reduce) {
          const p = blobGeo.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const x = blobBase[i * 3], y = blobBase[i * 3 + 1], z = blobBase[i * 3 + 2];
            const k = 1 + 0.22 * Math.sin(3 * x + t * 0.45 + 1.3) * Math.cos(2.5 * y - t * 0.35) + 0.12 * Math.sin(3.8 * y + 2.8 * x + t * 0.3);
            p.setXYZ(i, x * k, y * k, z * k);
          }
          p.needsUpdate = true;
          blobGeo.computeVertexNormals();
        }
        renderer.render(scene, camera);
      };

      // Shapes track their anchors through scrolling and ScrollTrigger, so draw every frame (paused when the tab is hidden).
      let frame = 0;
      const loop = (now: number) => { draw(now); frame = document.hidden ? 0 : requestAnimationFrame(loop); };
      const wake = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(loop); };

      resize();
      sync();
      const mo = new MutationObserver(sync);
      mo.observe(document.body, { childList: true, subtree: true });
      window.addEventListener("resize", resize);
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", wake);
      host.dataset.ready = "true";
      wake();

      cleanup = () => {
        cancelAnimationFrame(frame);
        mo.disconnect();
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", wake);
        items.forEach((it) => scene.remove(it.group));
        disposables.forEach((d) => d.dispose());
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
        delete host.dataset.ready;
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, []);

  return <div ref={hostRef} className="floating-shapes" aria-hidden="true" />;
}
