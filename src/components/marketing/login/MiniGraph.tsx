"use client";

import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BY_KIND } from "@/components/studio/catalog";
import { NodeIcon } from "@/components/studio/icons";
import { EDGE_STYLE, TONE, type EdgeType, type NodeStatus } from "@/components/studio/types";

export type MNode = { id: string; kind: string; col: number; row: number; label?: string; sub?: string };
export type MEdge = { from: string; to: string; type?: EdgeType; label?: string };
export type Scenario = { label: string; outcome: string; tone: "ok" | "warn" | "error"; steps: { id: string; status: NodeStatus }[] };

const CW = 138, CH = 40, GX = 46, GY = 30;

const STATUS_RING: Record<NodeStatus, string> = {
  ok: "border-status-healthy ring-2 ring-status-healthy/40",
  warn: "border-status-degraded ring-2 ring-status-degraded/40",
  error: "border-status-down ring-2 ring-status-down/40",
  skip: "",
  active: "border-accent-600 ring-4 ring-accent-500/40",
};

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

/**
 * Compact, read-only render of a Studio graph for marketing surfaces. Cycles through scripted
 * scenarios so a visitor sees a request move through the pipeline, get denied, or fail over.
 */
export function MiniGraph({
  nodes, edges, scenarios, onStatus, onScenario, className,
}: {
  nodes: MNode[]; edges: MEdge[]; scenarios: Scenario[];
  onStatus?: (m: Record<string, NodeStatus>) => void; onScenario?: (s: Scenario) => void; className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.7);
  const [status, setStatus] = useState<Record<string, NodeStatus>>({});
  const [scn, setScn] = useState<Scenario>(scenarios[0]);
  const [done, setDone] = useState(false);

  const maxCol = Math.max(...nodes.map((n) => n.col)), maxRow = Math.max(...nodes.map((n) => n.row));
  const W = (maxCol + 1) * CW + maxCol * GX, H = (maxRow + 1) * CH + maxRow * GY;
  const pos = (n: MNode) => ({ x: n.col * (CW + GX), y: n.row * (CH + GY) });
  const byId = new Map(nodes.map((n) => [n.id, n]));

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1.1, el.clientWidth / W));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W]);

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (fn: () => void, ms: number) => timers.push(setTimeout(() => alive && fn(), ms));
    const run = (si: number) => {
      const sc = scenarios[si % scenarios.length];
      setStatus({});
      setScn(sc);
      setDone(false);
      onScenario?.(sc);
      sc.steps.forEach((s, i) => {
        at(() => setStatus((m) => ({ ...m, [s.id]: "active" })), 600 + i * 460);
        at(() => setStatus((m) => ({ ...m, [s.id]: s.status })), 600 + i * 460 + 320);
      });
      const end = 600 + sc.steps.length * 460 + 400;
      at(() => setDone(true), end);
      at(() => run(si + 1), end + 1700);
    };
    run(0);
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => onStatus?.(status), [status, onStatus]);

  const edgePath = (e: MEdge) => {
    const a = byId.get(e.from)!, b = byId.get(e.to)!;
    const pa = pos(a), pb = pos(b);
    if (a.col === b.col) {
      const down = b.row > a.row;
      const x = pa.x + CW / 2;
      return `M ${x} ${pa.y + (down ? CH : 0)} L ${x} ${pb.y + (down ? 0 : CH) - (down ? 3 : -3)}`;
    }
    const x1 = pa.x + CW, y1 = pa.y + CH / 2, x2 = pb.x - 3, y2 = pb.y + CH / 2;
    const dx = Math.max(24, Math.abs(x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  return (
    <div className={className}>
      <div ref={wrap} style={{ height: H * scale }} className="relative w-full">
        <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "0 0" }} className="absolute left-0 top-0">
          <svg className="absolute left-0 top-0 overflow-visible" width={W} height={H} aria-hidden>
            <defs>
              {Object.entries(EDGE_STYLE).map(([t, s]) => (
                <marker key={t} id={`mg-${t}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 9 5 L 0 9 z" fill={s.color} />
                </marker>
              ))}
            </defs>
            {edges.map((e) => {
              const type = e.type ?? "flow";
              const st = EDGE_STYLE[type];
              const lit = !!status[e.to] && !!status[e.from] && status[e.from] !== "active";
              const d = edgePath(e);
              const pa = pos(byId.get(e.from)!), pb = pos(byId.get(e.to)!);
              return (
                <g key={e.from + e.to} opacity={status[e.from] === "error" && type !== "deny" && type !== "failover" ? 0.35 : 1}>
                  <path d={d} fill="none" stroke={st.color} strokeWidth={lit ? 2.6 : 1.5} strokeDasharray={st.dash} markerEnd={`url(#mg-${type})`} className={!st.dash && !lit ? "tok-flow" : undefined} />
                  {lit && (
                    <circle r="3.6" fill={st.color}>
                      <animateMotion dur="0.9s" repeatCount="2" path={d} />
                    </circle>
                  )}
                  {e.label && (
                    <text x={(pa.x + CW + pb.x) / 2 + (byId.get(e.from)!.col === byId.get(e.to)!.col ? CW / 2 + 28 : 0)} y={(pa.y + pb.y + CH) / 2 - (byId.get(e.from)!.col === byId.get(e.to)!.col ? -3 : 7)} textAnchor="middle" fontSize="11" fontWeight="600" fill={st.color} stroke="#F6F8F8" strokeWidth="4" paintOrder="stroke">
                      {e.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {nodes.map((n) => {
            const def = BY_KIND[n.kind];
            const tone = TONE[def.tone];
            const p = pos(n);
            const s = status[n.id];
            return (
              <div
                key={n.id}
                className={clsx("absolute rounded-lg border bg-surface shadow-card transition-[box-shadow,border-color,opacity] duration-200", s ? STATUS_RING[s] : "border-border-strong")}
                style={{ left: p.x, top: p.y, width: CW, height: CH }}
              >
                <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-lg" style={{ background: tone.bar }} />
                <div className="flex items-center gap-2 pl-2.5 pr-1.5 h-full">
                  <span className={clsx("h-6 w-6 rounded-md grid place-items-center shrink-0", tone.tile, tone.text)}>
                    <NodeIcon icon={def.icon} size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[12px] font-semibold text-text-primary truncate leading-tight">{n.label ?? def.label}</span>
                    {n.sub && <span className={clsx("block text-[9.5px] font-code truncate mt-px", s === "error" ? "text-status-down" : "text-text-tertiary")}>{n.sub}</span>}
                  </span>
                </div>
                {s && s !== "active" && s !== "skip" && (
                  <span className={clsx("absolute -top-1.5 -left-1.5 h-3.5 w-3.5 rounded-full border-2 border-white", s === "ok" ? "bg-status-healthy" : s === "warn" ? "bg-status-degraded" : "bg-status-down")} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 h-6 flex items-center gap-2 text-[12px]">
        <span className="font-code uppercase tracking-wider text-text-tertiary text-[10.5px]">Request</span>
        <span className="text-text-secondary truncate min-w-0">{scn.label}</span>
        {done && (
          <span className={clsx("shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold font-code border", scn.tone === "ok" ? "bg-accent-50 text-accent-700 border-accent-600/30" : scn.tone === "warn" ? "bg-[#FBF1DE] text-[#9A5F05] border-status-degraded/30" : "bg-[#FCE9E9] text-[#B02A2A] border-status-down/30")}>
            {scn.outcome}
          </span>
        )}
      </div>
    </div>
  );
}

export function AppWindow({ url, children, className }: { url: string; children: ReactNode; className?: string }) {
  return (
    <div className={clsx("rounded-xl overflow-hidden bg-surface shadow-[0_30px_70px_-20px_rgba(0,0,0,0.65)] ring-1 ring-white/10", className)}>
      <div className="flex items-center gap-3 px-4 h-10 bg-surface-muted border-b border-border">
        <span className="flex gap-1.5" aria-hidden>
          <i className="h-2.5 w-2.5 rounded-full bg-border-strong" />
          <i className="h-2.5 w-2.5 rounded-full bg-border-strong" />
          <i className="h-2.5 w-2.5 rounded-full bg-border-strong" />
        </span>
        <span className="flex-1 max-w-[320px] h-6 rounded-md bg-surface border border-border px-2.5 flex items-center font-code text-[11px] text-text-tertiary truncate">{url}</span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-code text-accent-700">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-600 animate-pulse" /> live demo
        </span>
      </div>
      <div className="p-5 bg-surface-subtle" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(7,25,30,0.10) 1px, transparent 0)", backgroundSize: "20px 20px" }}>
        {children}
      </div>
    </div>
  );
}
