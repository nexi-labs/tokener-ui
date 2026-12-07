"use client";

import { useEffect, useRef } from "react";
import { Bot, Brain, Cpu, Database, Gauge, Network, ShieldCheck, Sparkles, Server, Workflow, type LucideIcon } from "lucide-react";
import { BRANDS } from "@/lib/icons/collection";

/**
 * Site-wide background: long green glass lines behind every page. It is fixed to the window, so it shows through every white section
 * and is covered by the grey bands, cards and dark sections, which is what makes it follow "the white spots" without being drawn per section.
 *
 * Motion is not a wave travelling one way. Each line's shape is the sum of a few sine waves whose phases swing back and forth at slow,
 * unrelated rates, and whose height wanders the same way, so the lines drift, bend and trade places with no common direction and no loop that repeats.
 * Between the lines, small glass tiles carry the marks the console uses: AI models, agents and infrastructure. They are spread over the window and each one
 * drifts on its own slow path, so nothing moves together.
 * Seeded, so every load starts from the same picture. Drawn once and still for people whose system asks for reduced motion.
 */
const LINES = 5;

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Swing = { a: number; w: number; q: number };      // amplitude, rate (rad/s), offset
type Wave = { base: number; sway: Swing; terms: { amp: number; freq: number; p: number; swing: Swing }[] };


type Mark = { kind: "brand"; path: string; title: string } | { kind: "glyph"; Icon: LucideIcon; title: string };
const BRAND_IDS = [
  "si-openai", "si-anthropic", "si-meta", "si-googlegemini", "si-ollama", "si-huggingface", "si-pytorch",
  "si-nvidia", "si-kubernetes", "si-docker", "si-amazonwebservices", "si-googlecloud", "si-postgresql", "si-redis", "si-apachekafka", "si-grafana", "si-prometheus", "si-terraform",
];
const GLYPHS: [LucideIcon, string][] = [[Bot, "Agent"], [Brain, "Model"], [Workflow, "Pipeline"], [Network, "Mesh"], [ShieldCheck, "Policy"], [Cpu, "GPU"], [Server, "Server"], [Database, "Data"], [Gauge, "Budget"], [Sparkles, "Generative AI"]];
const MARKS: Mark[] = (() => {
  const byId = new Map(BRANDS.map((b) => [b.id, b]));
  const brands: Mark[] = BRAND_IDS.flatMap((id) => { const b = byId.get(id); return b ? [{ kind: "brand" as const, path: b.path, title: b.title }] : []; });
  const glyphs: Mark[] = GLYPHS.map(([Icon, title]) => ({ kind: "glyph" as const, Icon, title }));
  // Interleave so neighbours alternate between a mark and a glyph.
  const out: Mark[] = [];
  for (let i = 0; i < Math.max(brands.length, glyphs.length); i++) { if (brands[i]) out.push(brands[i]); if (glyphs[i]) out.push(glyphs[i]); }
  return out;
})();
const COLS = 4, ROWS = 3;           // 12 slots, jittered, with two left empty: a few marks, far apart
type Tile = { x: number; y: number; ax: number; ay: number; wx: number; wy: number; px: number; py: number; size: number; mark: Mark };

const TILES: Tile[] = (() => {
  const r = rng(77031);
  const out: Tile[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const i = row * COLS + col;
      if (i === 5 || i === 10) continue;    // keep the middle of the window quieter
      const dir = () => (r() < 0.5 ? -1 : 1);
      out.push({
        x: (col + 0.15 + r() * 0.7) / COLS, y: (row + 0.15 + r() * 0.7) / ROWS,
        ax: 24 + r() * 46, ay: 24 + r() * 46,
        wx: (0.05 + r() * 0.1) * dir(), wy: (0.05 + r() * 0.1) * dir(), px: r() * 6.28, py: r() * 6.28,
        size: 40 + Math.round(r() * 14), mark: MARKS[(i * 5) % MARKS.length],
      });
    }
  }
  return out;
})();

export function SiteWaves() {
  const cv = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = rng(20261207);
    const swing = (a: number, lo: number, hi: number): Swing => ({ a, w: (lo + rand() * (hi - lo)) * (rand() < 0.5 ? -1 : 1), q: rand() * 6.28 });

    const waves: Wave[] = Array.from({ length: LINES }, (_, i) => ({
      base: 0.06 + (i / (LINES - 1)) * 0.88,
      sway: swing(0.035 + rand() * 0.03, 0.04, 0.11),
      terms: [
        { amp: 0.045 + rand() * 0.05, freq: 0.9 + rand() * 0.9, p: rand() * 6.28, swing: swing(1.6 + rand() * 1.4, 0.05, 0.16) },
        { amp: 0.015 + rand() * 0.025, freq: 2.2 + rand() * 1.6, p: rand() * 6.28, swing: swing(1.0 + rand() * 1.2, 0.07, 0.2) },
      ],
    }));

    let w = 0, h = 0, raf = 0, t = 0, last = 0;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const sw = (s: Swing) => s.a * Math.sin(t * s.w + s.q);
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const step = Math.max(10, Math.round(w / 120));
      const n = Math.ceil(w / step) + 2;
      const pts = waves.map((wv) => {
        const base = wv.base + sw(wv.sway);
        const phase = wv.terms.map((tm) => tm.p + sw(tm.swing));
        const a = new Array<number>(n);
        for (let k = 0; k < n; k++) {
          const u = (k * step) / w * Math.PI * 2;
          let y = base;
          for (let j = 0; j < wv.terms.length; j++) y += wv.terms[j].amp * Math.sin(u * wv.terms[j].freq + phase[j]);
          a[k] = y * h;
        }
        return a;
      });

      for (let i = 0; i < LINES - 1; i++) {
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, "rgba(2,245,161,0)"); g.addColorStop(0.5, i % 2 ? "rgba(2,245,161,0.05)" : "rgba(0,184,118,0.04)"); g.addColorStop(1, "rgba(2,245,161,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        pts[i].forEach((y, k) => (k ? ctx.lineTo(k * step, y) : ctx.moveTo(0, y)));
        for (let k = n - 1; k >= 0; k--) ctx.lineTo(k * step, pts[i + 1][k]);
        ctx.closePath(); ctx.fill();
      }

      const stroke = (a: number[], dy: number, width: number, c0: string, c1: string) => {
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.2, c0); g.addColorStop(0.8, c1); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g; ctx.lineWidth = width;
        ctx.beginPath(); a.forEach((y, k) => (k ? ctx.lineTo(k * step, y + dy) : ctx.moveTo(0, y + dy))); ctx.stroke();
      };
      pts.forEach((a) => {
        stroke(a, 0, 7, "rgba(2,245,161,0.05)", "rgba(2,245,161,0.05)");
        stroke(a, 1.5, 1, "rgba(255,255,255,0.9)", "rgba(255,255,255,0.9)");
        stroke(a, 0, 1, "rgba(0,184,118,0.24)", "rgba(2,245,161,0.3)");
      });
    };

    const place = () => {
      const kids = layer.current?.children;
      if (!kids) return;
      for (let i = 0; i < TILES.length; i++) {
        const k = TILES[i];
        (kids[i] as HTMLElement).style.transform = `translate3d(${(k.ax * Math.sin(t * k.wx + k.px)).toFixed(1)}px, ${(k.ay * Math.sin(t * k.wy + k.py)).toFixed(1)}px, 0)`;
      }
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      t += Math.min(now - last, 60) / 1000;
      last = now;
      draw(); place();
    };

    size(); draw(); place();
    const onResize = () => { size(); draw(); };
    window.addEventListener("resize", onResize);
    if (!reduce) { last = performance.now(); raf = requestAnimationFrame(loop); }
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);

  return (
    <>
      <canvas ref={cv} aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" />
      <div ref={layer} aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {TILES.map((k, i) => {
          const m = k.mark;
          return (
            <span key={i} title="" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${k.x * 100}%`, top: `${k.y * 100}%` }}>
              <span
                className={`grid place-items-center rounded-xl border border-white/80 bg-white/50 backdrop-blur-[2px] shadow-[0_10px_28px_-14px_rgba(7,25,30,0.28)] ${i % 4 === 1 ? "text-accent-700/60" : "text-ink-800/30"}`}
                style={{ width: k.size, height: k.size }}
              >
                {m.kind === "brand"
                  ? <svg viewBox="0 0 24 24" width={k.size * 0.5} height={k.size * 0.5} fill="currentColor"><path d={m.path} /></svg>
                  : <m.Icon size={k.size * 0.5} strokeWidth={1.5} />}
              </span>
            </span>
          );
        })}
      </div>
    </>
  );
}
