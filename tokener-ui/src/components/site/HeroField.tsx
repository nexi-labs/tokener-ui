"use client";

import { useEffect, useRef } from "react";

/**
 * Hero background. Move the pointer over the hero and a patch of small squares wakes up under it,
 * following slowly (the glow eases towards the pointer), and the squares it touched stay lit and fade out over a few seconds, so a trail is left
 * behind wherever the pointer has been. Squares are faint grey-green with some in the brand green.
 * It listens on the parent section and stops drawing when the trail is gone or the hero is off screen.
 * When the system asks for reduced motion (Windows does this when "Show animations" is off, and so do remote sessions and battery saver) the patches are drawn
 * still, with no wandering and no shimmer, and the pointer trail still follows the pointer, so the pattern is never missing.
 */
const CELL = 12;
const SIZE = 5;
const RADIUS = 150;
const DECAY = 0.991;

/**
 * `spots` are patches that stay lit on their own, with no pointer needed, each at its own place (x and y are fractions of the host, `k` is how strong, 0 to 1).
 * Every page gives its own places, so the pattern turns up in different corners; keep them off the text. Each patch wanders only a little around its place.
 */
export type FieldSpot = { x: number; y: number; k?: number };
export function HeroField({ spots = [] }: { spots?: FieldSpot[] }) {
  const key = spots.map((s) => `${s.x},${s.y},${s.k ?? 0.6}`).join("|");
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = cv.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, cols = 0, rows = 0, raf = 0, running = false, visible = true;
    let heat = new Float32Array(0);   // how lit each square is, 0 to 1
    let base = new Float32Array(0);   // still patches, used only for reduced motion (they do not fade)
    let tone = new Uint8Array(0);     // which colour each square uses, fixed so squares do not change colour as they fade
    const mouse = { x: 0, y: 0, sx: 0, sy: 0, on: false };
    let t = 0;

    const size = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
      heat = new Float32Array(cols * rows);
      base = new Float32Array(cols * rows);
      tone = new Uint8Array(cols * rows);
      for (let i = 0; i < tone.length; i++) { const v = Math.random(); tone[i] = v < 0.6 ? 0 : v < 0.88 ? 1 : 2; }
    };

    const lightAround = (px: number, py: number, k: number, into: Float32Array = heat, p = 0.14) => {
      const c0 = Math.max(0, Math.floor((px - RADIUS) / CELL)), c1 = Math.min(cols - 1, Math.ceil((px + RADIUS) / CELL));
      const r0 = Math.max(0, Math.floor((py - RADIUS) / CELL)), r1 = Math.min(rows - 1, Math.ceil((py + RADIUS) / CELL));
      for (let c = c0; c <= c1; c++) {
        for (let r = r0; r <= r1; r++) {
          const d = Math.hypot(c * CELL + CELL / 2 - px, r * CELL + CELL / 2 - py);
          if (d > RADIUS) continue;
          const f = 1 - d / RADIUS;
          // Each square picks a random brightness now and then, which gives the shimmer.
          if (Math.random() < p) {
            const v = f * (0.3 + Math.random() * 0.7) * k;
            const i = r * cols + c;
            if (v > into[i]) into[i] = v;
          }
        }
      }
    };

    const frame = () => {
      raf = 0;
      if (!visible) { running = false; return; }
      if (spots.length && !still) {
        t += 0.006;
        spots.forEach((sp, n) => {
          const cx = sp.x * w + 36 * Math.sin(t * 0.9 + n * 2.1), cy = sp.y * h + 24 * Math.sin(t * 1.15 + n * 3.4);
          lightAround(cx, cy, sp.k ?? 0.6);
        });
      }
      if (mouse.on) {
        mouse.sx += (mouse.x - mouse.sx) * 0.09;
        mouse.sy += (mouse.y - mouse.sy) * 0.09;
        lightAround(mouse.sx, mouse.sy, 1);
      }
      ctx.clearRect(0, 0, w, h);
      let any = false;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const i = r * cols + c;
          const v = Math.max(heat[i], base[i]);
          if (v < 0.015) { heat[i] = 0; continue; }
          if (heat[i] >= 0.015) any = true;
          const t = tone[i];
          const a = Math.min(0.85, v * 0.9);
          ctx.fillStyle = t === 0 ? `rgba(2,245,161,${a.toFixed(2)})` : t === 1 ? `rgba(0,184,118,${(a * 0.85).toFixed(2)})` : `rgba(150,165,168,${(a * 0.8).toFixed(2)})`;
          ctx.fillRect(c * CELL + (CELL - SIZE) / 2, r * CELL + (CELL - SIZE) / 2, SIZE, SIZE);
          heat[i] *= DECAY;
        }
      }
      if (any || mouse.on || (spots.length && !still)) raf = requestAnimationFrame(frame); else running = false;
    };
    const wake = () => { if (!running && visible) { running = true; raf = requestAnimationFrame(frame); } };
    // Reduced motion: stamp every patch once (many passes so it is filled in), then paint it.
    const stampStill = () => {
      if (!still) return;
      for (let n = 0; n < 14; n++) spots.forEach((sp) => lightAround(sp.x * w, sp.y * h, sp.k ?? 0.6, base, 0.3));
    };

    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      if (!mouse.on) { mouse.sx = mouse.x; mouse.sy = mouse.y; mouse.on = true; }
      wake();
    };
    const leave = () => { mouse.on = false; };

    size();
    stampStill();
    if (spots.length) wake();
    const ro = new ResizeObserver(() => { size(); stampStill(); wake(); });
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
    io.observe(host);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return <canvas ref={cv} aria-hidden="true" className="absolute inset-0 pointer-events-none" />;
}
