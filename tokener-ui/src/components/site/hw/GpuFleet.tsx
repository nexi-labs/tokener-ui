"use client";

import { useEffect, useState } from "react";

/**
 * A fleet of eight 80 GB GPUs across two servers, with utilisation, memory, power and temperature in the ranges H100-class cards show under inference load.
 * Power and temperature follow utilisation, and so does fan speed. First render is fixed so server and client markup match.
 */
const CARDS = [
  { n: "gpu0", srv: "node-a", job: "chat-70b", u: 88, m: 74.2 }, { n: "gpu1", srv: "node-a", job: "chat-70b", u: 84, m: 73.8 },
  { n: "gpu2", srv: "node-a", job: "embed-large", u: 71, m: 31.5 }, { n: "gpu3", srv: "node-a", job: "rerank", u: 52, m: 18.9 },
  { n: "gpu4", srv: "node-b", job: "vision-11b", u: 76, m: 46.1 }, { n: "gpu5", srv: "node-b", job: "speech-v3", u: 68, m: 27.3 },
  { n: "gpu6", srv: "node-b", job: "fine-tune-8b", u: 93, m: 68.4 }, { n: "gpu7", srv: "node-b", job: "batch-scoring", u: 38, m: 22.6 },
];
const TOTAL = 80;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function GpuFleet() {
  const [s, setS] = useState(CARDS.map((c) => ({ u: c.u, m: c.m })));
  useEffect(() => {
    const id = setInterval(() => setS((cur) => cur.map((x, i) => ({
      u: clamp(x.u + (CARDS[i].u - x.u) * 0.2 + (Math.random() - 0.5) * 14, 3, 99),
      m: clamp(x.m + (CARDS[i].m - x.m) * 0.2 + (Math.random() - 0.5) * 0.8, 2, 78),
    }))), 1200);
    return () => clearInterval(id);
  }, []);
  const avg = Math.round(s.reduce((a, x) => a + x.u, 0) / s.length);
  return (
    <div className="rounded-2xl border border-border bg-surface shadow-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-surface-subtle">
        <div className="flex items-center gap-3 text-sm"><span className="font-semibold text-text-primary">GPU fleet</span><span className="text-text-tertiary">8 x 80 GB, 2 servers</span></div>
        <div className="font-mono text-xs text-text-tertiary">fleet utilisation <span className="text-text-primary font-semibold tabular-nums">{avg}%</span></div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border">
        {CARDS.map((c, i) => {
          const u = s[i].u, t = Math.round(38 + u * 0.36), w = Math.round(70 + u * 5.8), hot = t > 70;
          return (
            <div key={c.n} className="bg-surface p-4">
              <div className="flex items-center gap-3">
                <svg viewBox="-20 -20 40 40" className="h-11 w-11 shrink-0" aria-hidden>
                  <circle r="18" fill="#07191E" stroke="#1B434D" />
                  <g className="tok-fan tok-keep" style={{ animationDuration: `${Math.max(0.35, 2.6 - u / 40)}s` }} stroke="#02F5A1" strokeWidth="1.8" fill="none" strokeLinecap="round">
                    {[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0 C-2 -6 -1 -12 4 -15" />)}
                  </g>
                  <circle r="2.4" fill="#02F5A1" />
                </svg>
                <div className="min-w-0">
                  <div className="font-mono text-[11px] text-text-tertiary">{c.srv} / {c.n}</div>
                  <div className="text-sm font-semibold text-text-primary truncate">{c.job}</div>
                </div>
              </div>
              <div className="mt-4 space-y-2.5 text-[11px] font-mono text-text-tertiary">
                <div><div className="flex justify-between"><span>util</span><span className="text-text-primary tabular-nums">{Math.round(u)}%</span></div><div className="mt-1 h-1.5 rounded-full bg-surface-muted overflow-hidden"><div className="h-full rounded-full bg-accent-500 transition-[width] duration-1000" style={{ width: `${u}%` }} /></div></div>
                <div><div className="flex justify-between"><span>memory</span><span className="text-text-primary tabular-nums">{s[i].m.toFixed(1)} / {TOTAL} GB</span></div><div className="mt-1 h-1.5 rounded-full bg-surface-muted overflow-hidden"><div className="h-full rounded-full bg-ink-500 transition-[width] duration-1000" style={{ width: `${(s[i].m / TOTAL) * 100}%` }} /></div></div>
                <div className="flex justify-between"><span>power</span><span className="text-text-primary tabular-nums">{w} W</span></div>
                <div className="flex justify-between"><span>temp</span><span className={`tabular-nums ${hot ? "text-status-degraded" : "text-text-primary"}`}>{t} C</span></div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
