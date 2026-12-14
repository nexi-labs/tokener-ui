"use client";

import { useEffect, useRef } from "react";

/**
 * Hero background. Nothing shows when the page loads. Move the pointer over the hero and a patch of small squares wakes up under it,
 * following slowly (the glow eases towards the pointer), and the squares it touched stay lit and fade out over a few seconds, so a trail is left
 * behind wherever the pointer has been. Squares are faint grey-green with some in the brand green.
 * It listens on the parent section, stops drawing when the trail is gone or the hero is off screen, and is not drawn at all for people whose system asks for reduced motion.
 */
const CELL = 12;
const SIZE = 5;
const RADIUS = 150;
const DECAY = 0.991;

/** `ambient` lets a patch drift over the field by itself when nobody is pointing, so the dots show without the pointer. */
export function HeroField({ ambient = false }: { ambient?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = cv.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, cols = 0, rows = 0, raf = 0, running = false, visible = true;
    let heat = new Float32Array(0);   // how lit each square is, 0 to 1
    let tone = new Uint8Array(0);     // which colour each square uses, fixed so squares do not change colour as they fade
    const mouse = { x: 0, y: 0, sx: 0, sy: 0, on: false };
    let t = 0, drift = false;

    const size = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
      heat = new Float32Array(cols * rows);
      tone = new Uint8Array(cols * rows);
      for (let i = 0; i < tone.length; i++) { const v = Math.random(); tone[i] = v < 0.6 ? 0 : v < 0.88 ? 1 : 2; }
    };

    const frame = () => {
      raf = 0;
      if (!visible) { running = false; return; }
      if (ambient && !mouse.on) {
        // Nobody is pointing: a patch drifts over the field on its own slow path, leaving the same fading trail the pointer would.
        t += 0.0045;
        mouse.x = w * (0.5 + 0.42 * Math.sin(t)); mouse.y = h * (0.42 + 0.32 * Math.sin(t * 1.37 + 1));
        if (!drift) { mouse.sx = mouse.x; mouse.sy = mouse.y; drift = true; }
      }
      if (mouse.on || ambient) {
        mouse.sx += (mouse.x - mouse.sx) * 0.09;
        mouse.sy += (mouse.y - mouse.sy) * 0.09;
        const c0 = Math.max(0, Math.floor((mouse.sx - RADIUS) / CELL)), c1 = Math.min(cols - 1, Math.ceil((mouse.sx + RADIUS) / CELL));
        const r0 = Math.max(0, Math.floor((mouse.sy - RADIUS) / CELL)), r1 = Math.min(rows - 1, Math.ceil((mouse.sy + RADIUS) / CELL));
        for (let c = c0; c <= c1; c++) {
          for (let r = r0; r <= r1; r++) {
            const d = Math.hypot(c * CELL + CELL / 2 - mouse.sx, r * CELL + CELL / 2 - mouse.sy);
            if (d > RADIUS) continue;
            const f = 1 - d / RADIUS;
            // Each square under the pointer picks a random brightness now and then, which gives the shimmer.
            if (Math.random() < 0.14) {
              const v = f * (0.3 + Math.random() * 0.7);
              const i = r * cols + c;
              if (v > heat[i]) heat[i] = v;
            }
          }
        }
      }
      ctx.clearRect(0, 0, w, h);
      let any = false;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const i = r * cols + c;
          const v = heat[i];
          if (v < 0.015) { heat[i] = 0; continue; }
          any = true;
          const t = tone[i];
          const a = Math.min(0.85, v * 0.9);
          ctx.fillStyle = t === 0 ? `rgba(2,245,161,${a.toFixed(2)})` : t === 1 ? `rgba(0,184,118,${(a * 0.85).toFixed(2)})` : `rgba(150,165,168,${(a * 0.8).toFixed(2)})`;
          ctx.fillRect(c * CELL + (CELL - SIZE) / 2, r * CELL + (CELL - SIZE) / 2, SIZE, SIZE);
          heat[i] = v * DECAY;
        }
      }
      if (any || mouse.on || ambient) raf = requestAnimationFrame(frame); else running = false;
    };
    const wake = () => { if (!running && visible) { running = true; raf = requestAnimationFrame(frame); } };
    if (ambient) wake();

    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      if (!mouse.on) { mouse.sx = mouse.x; mouse.sy = mouse.y; mouse.on = true; }
      wake();
    };
    const leave = () => { mouse.on = false; };

    size();
    const ro = new ResizeObserver(size);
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
  }, [ambient]);

  return <canvas ref={cv} aria-hidden="true" className="absolute inset-0 pointer-events-none" />;
}
