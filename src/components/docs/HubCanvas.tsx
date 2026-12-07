"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Activity, AppWindow, Bell, Bot, Boxes, Brain, Building2, CircleCheck, Cloud, Code2, Cog, Cpu, Database, FileText, FlaskConical, Gauge, GitBranch, KeyRound, Layers as LayersIcon, Lock, Map as MapIcon, Network, Plug, ScrollText, Search, Server, ShieldCheck, Sparkles, Users, Wallet, Workflow, type LucideIcon } from "lucide-react";
import type { DiagramIcon, HubNode } from "@/lib/docs/types";

const ICONS: Record<DiagramIcon, LucideIcon> = {
  bot: Bot, brain: Brain, server: Server, database: Database, shield: ShieldCheck, gauge: Gauge, key: KeyRound, users: Users, cloud: Cloud, cpu: Cpu, workflow: Workflow, file: FileText,
  scroll: ScrollText, network: Network, layers: LayersIcon, git: GitBranch, plug: Plug, bell: Bell, wallet: Wallet, search: Search, boxes: Boxes, sparkles: Sparkles, activity: Activity,
  lock: Lock, code: Code2, building: Building2, flask: FlaskConical, map: MapIcon, check: CircleCheck, app: AppWindow, cog: Cog,
};

function Card({ n, side, active, onEnter, onLeave, innerRef }: { n: HubNode; side: "l" | "r"; active: boolean; onEnter: () => void; onLeave: () => void; innerRef: (el: HTMLDivElement | null) => void }) {
  const Icon = n.icon ? ICONS[n.icon] : undefined;
  const body = (
    <div ref={innerRef} onMouseEnter={onEnter} onMouseLeave={onLeave} className={clsx("relative z-10 flex items-center gap-3 rounded-lg border bg-surface px-3 py-2.5 h-full transition-colors", active ? "border-accent-600" : "border-border")} data-side={side}>
      {Icon && <span className="h-8 w-8 shrink-0 rounded-md bg-ink-800 text-accent-500 grid place-items-center"><Icon size={16} strokeWidth={1.6} aria-hidden /></span>}
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-text-primary leading-snug">{n.label}</span>
        {n.sub && <span className="block text-xs text-text-secondary leading-snug mt-0.5">{n.sub}</span>}
      </span>
    </div>
  );
  return n.href ? <Link href={n.href} className="block h-full">{body}</Link> : body;
}

type Props = { center: { label: string; sub?: string }; left: HubNode[]; right: HubNode[]; leftTitle?: string; rightTitle?: string };

/**
 * A product drawn as a hub, on a canvas. The cards are ordinary markup, so they read, wrap and link like the rest of the page; the links between them
 * and the centre are drawn on a canvas behind, from wherever the cards actually are, with a dot running along each link: what feeds the product on the
 * left flows in, what it drives on the right flows out. Pointing at a card lights its link. On a narrow screen the cards stack and no lines are drawn.
 */
export function HubCanvas({ center, left, right, leftTitle, rightTitle }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const mid = useRef<HTMLDivElement>(null);
  const lefts = useRef<(HTMLDivElement | null)[]>([]);
  const rights = useRef<(HTMLDivElement | null)[]>([]);
  const hot = useRef<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const host = box.current, canvas = cv.current, mc = mid.current;
    const ctx = canvas?.getContext("2d");
    if (!host || !canvas || !mc || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, visible = true, t0 = performance.now();

    const size = () => {
      const r = host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    type Link = { id: string; x0: number; y0: number; x1: number; y1: number; c: number };
    const links = (): Link[] => {
      const hb = host.getBoundingClientRect(), cb = mc.getBoundingClientRect(), out: Link[] = [];
      const ml = cb.left - hb.left, mr = cb.right - hb.left, mt = cb.top - hb.top, mh = cb.height;
      lefts.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect(), n = lefts.current.length;
        const x0 = r.right - hb.left, y0 = r.top - hb.top + r.height / 2, x1 = ml, y1 = mt + mh * (0.2 + 0.6 * ((i + 0.5) / n));
        out.push({ id: `l${i}`, x0, y0, x1, y1, c: (x1 - x0) * 0.5 });
      });
      rights.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect(), n = rights.current.length;
        const x0 = mr, y0 = mt + mh * (0.2 + 0.6 * ((i + 0.5) / n)), x1 = r.left - hb.left, y1 = r.top - hb.top + r.height / 2;
        out.push({ id: `r${i}`, x0, y0, x1, y1, c: (x1 - x0) * 0.5 });
      });
      return out;
    };
    const at = (l: Link, t: number) => {
      const u = 1 - t, c1x = l.x0 + l.c, c2x = l.x1 - l.c;
      return { x: u * u * u * l.x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * l.x1, y: u * u * u * l.y0 + 3 * u * u * t * l.y0 + 3 * u * t * t * l.y1 + t * t * t * l.y1 };
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      if (w < 720) return;                                  // stacked layout: no lines
      const time = (now - t0) / 1000;
      links().forEach((l, i) => {
        const on = hot.current === l.id;
        ctx.beginPath(); ctx.moveTo(l.x0, l.y0); ctx.bezierCurveTo(l.x0 + l.c, l.y0, l.x1 - l.c, l.y1, l.x1, l.y1);
        ctx.strokeStyle = on ? "rgba(0,184,118,0.95)" : "rgba(0,184,118,0.38)";
        ctx.lineWidth = on ? 1.75 : 1.25; ctx.setLineDash(on ? [] : [3, 5]); ctx.stroke(); ctx.setLineDash([]);
        if (reduce) return;
        // Two dots per link, spaced apart, each running the link in about five seconds. Left links run into the centre, right links run out of it.
        for (let k = 0; k < 2; k++) {
          const p = ((time / 5 + i * 0.17 + k * 0.5) % 1);
          const q = at(l, p), fade = Math.sin(p * Math.PI);
          ctx.beginPath(); ctx.arc(q.x, q.y, on ? 3.2 : 2.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(2,245,161,${(0.25 + 0.75 * fade).toFixed(2)})`; ctx.shadowColor = "rgba(2,245,161,0.9)"; ctx.shadowBlur = on ? 10 : 6; ctx.fill(); ctx.shadowBlur = 0;
        }
      });
    };
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (visible) draw(now); };

    size(); draw(performance.now());
    const ro = new ResizeObserver(() => { size(); draw(performance.now()); });
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(host);
    if (!reduce) raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [left.length, right.length]);

  const enter = (id: string) => () => { hot.current = id; setActive(id); };
  const leave = () => { hot.current = null; setActive(null); };

  return (
    <div ref={box} className="relative">
      <canvas ref={cv} aria-hidden className="absolute inset-0 pointer-events-none" />
      <div className="relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1fr)] gap-4 md:gap-x-20 md:items-stretch">
        <div className="flex flex-col gap-2.5">
          {leftTitle && <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-text-tertiary">{leftTitle}</div>}
          <div className="flex flex-col gap-2.5 flex-1">{left.map((n, i) => <div key={n.label} className="flex-1"><Card n={n} side="l" active={active === `l${i}`} onEnter={enter(`l${i}`)} onLeave={leave} innerRef={(el) => { lefts.current[i] = el; }} /></div>)}</div>
        </div>
        <div className="flex items-center justify-center">
          <div ref={mid} className="relative z-10 rounded-2xl bg-ink-800 border border-ink-600 text-center px-5 py-7 w-full shadow-[0_18px_50px_-24px_rgba(7,25,30,0.55)]">
            <div className="mx-auto mb-3 h-10 w-10 rounded-full border border-accent-500/60 grid place-items-center text-accent-500"><Sparkles size={18} strokeWidth={1.5} aria-hidden /></div>
            <div className="text-[15px] font-semibold text-text-inverse leading-snug">{center.label}</div>
            {center.sub && <div className="mt-1 font-mono text-[11px] leading-snug text-white/55">{center.sub}</div>}
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          {rightTitle && <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-text-tertiary">{rightTitle}</div>}
          <div className="flex flex-col gap-2.5 flex-1">{right.map((n, i) => <div key={n.label} className="flex-1"><Card n={n} side="r" active={active === `r${i}`} onEnter={enter(`r${i}`)} onLeave={leave} innerRef={(el) => { rights.current[i] = el; }} /></div>)}</div>
        </div>
      </div>
    </div>
  );
}
