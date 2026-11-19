"use client";

// The Good'Ai brand shapes, built in three.js: the nested terracotta arches,
// the soft terracotta blob, the olive half-domes and the thin ring from the
// social kit. At rest it reads as the flat brand graphic.
//
// Scroll is the ScrollStory pin hack: pin + scrub, pinSpacing false, endTrigger
// on the last page section. The canvas stays put until the rest of the page's
// ScrollTriggers have finished. No duration math — progress is the pin's
// progress. Decorative only: hidden from assistive tech, no pointer events.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const ARCH_COUNT = 6;
const BASELINE = -4.55;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
/** Progress of one staggered item inside a shared 0..1 intro clock. */
const staged = (clock: number, start: number, length: number) => clamp01((clock - start) / length);

function token(el: Element, name: string, fallback: string) {
  const value = getComputedStyle(el).getPropertyValue(name).trim();
  return new THREE.Color(value || fallback);
}

/** One arch band: two legs joined by a half circle, anchored on its baseline. */
function archShape(outer: number, inner: number, leg: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-outer, 0);
  shape.lineTo(-outer, leg);
  shape.absarc(0, leg, outer, Math.PI, 0, true);
  shape.lineTo(outer, 0);
  shape.lineTo(inner, 0);
  shape.lineTo(inner, leg);
  shape.absarc(0, leg, inner, 0, Math.PI, false);
  shape.lineTo(-inner, 0);
  shape.closePath();
  return shape;
}

export function BrandShapes() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return; // No WebGL: the sepia study underneath stays as the hero art.
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const rust = token(host, "--rust", "#a44328");
    const ink = token(host, "--ink", "#333b32");
    const sage = token(host, "--sage", "#dce3cc");
    const paper = token(host, "--paper", "#eceee4");

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
    camera.position.set(0, 0, 18);

    scene.add(new THREE.HemisphereLight(0xffffff, paper, 2.6));
    const sun = new THREE.DirectionalLight(0xfff4e6, 0.95);
    sun.position.set(-5, 8, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.radius = 10;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    const disposables: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(item: T) => {
      disposables.push(item);
      return item;
    };
    const matte = (color: THREE.Color) =>
      keep(new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 }));

    // Everything turns together around the middle of the composition.
    const stage = new THREE.Group();
    scene.add(stage);

    // Sage disc and thin ink ring: the circle the logo sits in.
    const discMaterial = keep(
      new THREE.MeshStandardMaterial({ color: sage, roughness: 1, metalness: 0, transparent: true }),
    );
    const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(3.3, 96)), discMaterial);
    disc.position.set(0.4, 0.7, -1.7);
    disc.receiveShadow = true;
    stage.add(disc);

    const ringPivot = new THREE.Group();
    ringPivot.position.set(0.4, 0.7, -1.1);
    stage.add(ringPivot);
    const ringMaterial = keep(new THREE.MeshBasicMaterial({ color: ink, transparent: true }));
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(3.78, 0.02, 12, 220)), ringMaterial);
    ringPivot.add(ring);
    const marker = new THREE.Mesh(keep(new THREE.SphereGeometry(0.13, 24, 24)), matte(ink));
    ringPivot.add(marker);

    // Nested terracotta arches, biggest at the back.
    const archGroup = new THREE.Group();
    archGroup.position.set(2.55, BASELINE, 0);
    stage.add(archGroup);
    const archMaterial = matte(rust);
    const arches: THREE.Mesh[] = [];
    for (let i = 0; i < ARCH_COUNT; i++) {
      const outer = 3.3 - i * 0.5;
      const geometry = keep(
        new THREE.ExtrudeGeometry(archShape(outer, outer - 0.26, 1.95), {
          depth: 0.18,
          bevelEnabled: true,
          bevelSize: 0.03,
          bevelThickness: 0.03,
          bevelSegments: 2,
          curveSegments: 56,
        }),
      );
      const arch = new THREE.Mesh(geometry, archMaterial);
      arch.castShadow = true;
      arch.receiveShadow = true;
      archGroup.add(arch);
      arches.push(arch);
    }

    // Soft terracotta blob. Its surface is pushed in and out every frame.
    const blobGeometry = keep(new THREE.SphereGeometry(1.28, 56, 56));
    const blobBase = Float32Array.from(blobGeometry.attributes.position.array);
    const blob = new THREE.Mesh(blobGeometry, matte(rust));
    blob.position.set(-2.6, 2.75, 0.7);
    blob.scale.set(1.3, 0.92, 0.4);
    blob.castShadow = true;
    stage.add(blob);

    const shapeBlob = (time: number) => {
      const position = blobGeometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const x = blobBase[i * 3];
        const y = blobBase[i * 3 + 1];
        const z = blobBase[i * 3 + 2];
        const swell =
          1 +
          0.26 * Math.sin(1.5 * x + time * 0.45 + 1.3) * Math.cos(1.25 * y - time * 0.35 + 0.4) +
          0.16 * Math.sin(1.9 * y + 1.4 * x + time * 0.3 + 2.1) +
          0.08 * Math.sin(2.6 * z + time * 0.55 + 0.7);
        position.setXYZ(i, x * swell, y * swell, z * swell);
      }
      position.needsUpdate = true;
      blobGeometry.computeVertexNormals();
    };
    shapeBlob(0);

    // Olive half-domes along the bottom edge.
    const domeGeometry = keep(new THREE.SphereGeometry(0.84, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2));
    const domeMaterial = matte(ink);
    const domeX = [-3.3, -1.6, 0.1];
    const domes = domeX.map((x) => {
      const dome = new THREE.Mesh(domeGeometry, domeMaterial);
      dome.position.set(x, BASELINE, 1.3);
      dome.castShadow = true;
      stage.add(dome);
      return dome;
    });

    // Ground that only shows the shadows falling on it.
    const ground = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(40, 40)),
      keep(new THREE.ShadowMaterial({ color: ink, opacity: 0.12 })),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = BASELINE;
    ground.receiveShadow = true;
    stage.add(ground);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (event: PointerEvent) => {
      pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
    };

    // 0 → 1 is the pin's own progress. Scrub writes this; we do not tween it.
    const scroll = { value: 0 };

    let introStart = 0;
    const draw = (now: number) => {
      const time = now / 1000;
      if (!introStart) introStart = now;
      const intro = reduceMotion ? 1 : clamp01((now - introStart) / 2200);
      const turn = reduceMotion ? 0 : easeInOut(clamp01(scroll.value));

      pointer.x = lerp(pointer.x, pointer.tx, 0.06);
      pointer.y = lerp(pointer.y, pointer.ty, 0.06);

      stage.rotation.y = lerp(-0.16, -0.92, turn) + pointer.x * 0.09;
      stage.rotation.x = lerp(0.05, 0.3, turn) + pointer.y * 0.05;
      stage.position.y = lerp(0, 0.5, turn);

      const base = easeOutCubic(staged(intro, 0, 0.5));
      disc.scale.setScalar(lerp(0.82, 1, base));
      discMaterial.opacity = base;
      ringMaterial.opacity = base;
      ring.scale.setScalar(lerp(0.9, 1, base));
      ringPivot.rotation.x = turn * 1.15;
      ringPivot.rotation.z = reduceMotion ? 0 : time * 0.05;
      const orbit = reduceMotion ? 0.9 : time * 0.22 + 0.9;
      marker.position.set(Math.cos(orbit) * 3.78, Math.sin(orbit) * 3.78, 0);
      marker.scale.setScalar(base);

      arches.forEach((arch, i) => {
        const grow = easeOutBack(staged(intro, 0.14 + i * 0.07, 0.42));
        arch.scale.y = Math.max(grow, 0.0001);
        arch.visible = grow > 0.001;
        arch.position.z = i * 0.2 * (1 + turn * 3.4);
      });

      const blobIn = easeOutBack(staged(intro, 0.3, 0.5));
      blob.scale.set(1.3 * blobIn, 0.92 * blobIn, 0.4 * blobIn);
      blob.visible = blobIn > 0.001;
      blob.position.y = 2.75 + turn * 0.5 + (reduceMotion ? 0 : Math.sin(time * 0.7) * 0.07);
      blob.position.z = 0.7 + turn * 1.6;
      blob.rotation.z = turn * 0.55 + (reduceMotion ? 0 : Math.sin(time * 0.3) * 0.05);
      if (!reduceMotion) shapeBlob(time);

      domes.forEach((dome, i) => {
        const rise = easeOutBack(staged(intro, 0.42 + i * 0.09, 0.4));
        dome.scale.setScalar(Math.max(rise, 0.0001));
        dome.visible = rise > 0.001;
        dome.position.z = 1.3 + turn * (0.4 + i * 0.75);
        dome.position.x = domeX[i] - turn * i * 0.18;
      });

      renderer.render(scene, camera);
    };

    let frame = 0;
    let visible = true;
    const loop = (now: number) => {
      draw(now);
      frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!frame && visible && !document.hidden && !reduceMotion) frame = requestAnimationFrame(loop);
    };

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (reduceMotion || !frame) draw(performance.now());
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    // Pinning re-parents the hero, which can deliver "left" and "entered" in one
    // batch: only the newest entry says where the canvas is now.
    const viewObserver = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      wake();
    });
    viewObserver.observe(host);

    resize();
    host.dataset.ready = "true";
    document.documentElement.dataset.shapes = "ready";

    const media = gsap.matchMedia();
    if (!reduceMotion) {
      media.add("(min-width: 761px)", () => {
        const hero = host.closest(".hero") ?? document.querySelector<HTMLElement>(".hero") ?? host;
        // pinReparent lifts the canvas to body so it outlasts the hero's own pin.
        // end: "max" = stay pinned until the page cannot scroll. No duration.
        const trigger = ScrollTrigger.create({
          trigger: hero,
          start: "top top",
          end: "max",
          pin: host,
          pinSpacing: false,
          pinReparent: true,
          scrub: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          refreshPriority: 1,
          onUpdate: (self) => {
            scroll.value = self.progress;
            host.dataset.progress = self.progress.toFixed(3);
          },
          onToggle: (self) => {
            host.classList.toggle("is-pinned", self.isActive);
          },
        });
        requestAnimationFrame(() => ScrollTrigger.refresh());
        return () => {
          trigger.kill();
          host.classList.remove("is-pinned");
          delete host.dataset.progress;
          scroll.value = 0;
        };
      });
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("visibilitychange", wake);
      wake();
    }

    return () => {
      media.revert();
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", wake);
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      delete host.dataset.ready;
      delete document.documentElement.dataset.shapes;
    };
  }, []);

  return <div ref={hostRef} className="brand-shapes" aria-hidden="true" />;
}
