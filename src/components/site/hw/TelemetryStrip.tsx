"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Wallet } from "lucide-react";
import { GpuIcon, NvlinkIcon, TensorIcon } from "./icons";

/**
 * A strip of figures under the hero, in the ranges a mid-sized estate sees. They move slowly so the strip reads as live; nothing here reads a real system.
 * The first render uses fixed values so server and client markup match, then values drift every second.
 */
const N = 28;
const seed = (base: number, amp: number, phase: number) => Array.from({ length: N }, (_, i) => base + Math.sin(i * 0.55 + phase) * amp + Math.sin(i * 1.7 + phase * 2) * amp * 0.35);

type M = { key: string; label: string; unit: string; base: number; amp: number; icon: React.ReactNode; fmt: (v: number) => string };
const METRICS: M[] = [
  { key: "req", label: "Requests routed", unit: "per minute", base: 14820, amp: 620, icon: <NvlinkIcon size={18} />, fmt: (v) => Math.round(v).toLocaleString("en-US") },
  { key: "tok", label: "Tokens", unit: "per second", base: 52400, amp: 1900, icon: <TensorIcon size={18} />, fmt: (v) => Math.round(v).toLocaleString("en-US") },
  { key: "blk", label: "Blocked by policy", unit: "today", base: 61870, amp: 18, icon: <ShieldCheck size={18} strokeWidth={1.5} />, fmt: (v) => Math.round(v).toLocaleString("en-US") },
  { key: "bud", label: "Spend against budget", unit: "of $65,000 this month", base: 63, amp: 0.6, icon: <Wallet size={18} strokeWidth={1.5} />, fmt: (v) => `${v.toFixed(0)}%` },
  { key: "gpu", label: "GPU utilisation", unit: "fleet average, 8 GPUs", base: 71, amp: 3, icon: <GpuIcon size={18} />, fmt: (v) => `${Math.min(99, Math.max(8, v)).toFixed(0)}%` },
];

function Spark({ data, base, amp }: { data: number[]; base: number; amp: number }) {
  const lo = base - amp * 1.6, hi = base + amp * 1.6;
  const pts = data.map((v, i) => `${(i / (N - 1)) * 100},${30 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 28}`).join(" ");
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <polyline points={`0,32 ${pts} 100,32`} fill="rgba(2,245,161,0.10)" stroke="none" />
      <polyline points={pts} fill="none" stroke="#00B876" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function TelemetryStrip() {
  const [series, setSeries] = useState<number[][]>(() => METRICS.map((m, i) => seed(m.base, m.amp, i * 1.3)));
  useEffect(() => {
    const id = setInterval(() => setSeries((s) => s.map((arr, i) => {
      const m = METRICS[i];
      const last = arr[arr.length - 1];
      const next = last + (m.base - last) * 0.15 + (Math.random() - 0.5) * m.amp * 0.9;
      return [...arr.slice(1), next];
    })), 1100);
    return () => clearInterval(id);
  }, []);
  return (
    <section className="border-y border-border bg-surface-subtle">
      <div className="mx-auto w-full max-w-[1360px] px-5 sm:px-8 lg:px-12 py-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-x-8 gap-y-6">
          {METRICS.map((m, i) => {
            const v = series[i][series[i].length - 1];
            return (
              <div key={m.key}>
                <div className="flex items-center gap-2 text-text-tertiary text-xs font-mono uppercase tracking-[0.12em]"><span className="text-accent-700">{m.icon}</span>{m.label}</div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-canela text-[2rem] leading-none text-text-primary tabular-nums">{m.fmt(v)}</span>
                  <span className="text-xs text-text-tertiary">{m.unit}</span>
                </div>
                <Spark data={series[i]} base={m.base} amp={m.amp} />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
