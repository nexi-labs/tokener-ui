"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import clsx from "clsx";
import { FrameworkMark } from "@/components/agents/bits";
import { DependencyPanel, edgeKey, hostOf, type DepSel } from "@/components/agents/DependencyPanel";
import { layoutLayers, serviceGraph, type ServiceEdge } from "@/lib/agents/observe";
import { PROTOCOL_BY_ID } from "@/lib/agents/topology";
import { AUTH_LABEL, REACH } from "@/lib/agents/network";
import type { AgentNetwork } from "@/lib/agents/network";
import type { Mesh } from "@/lib/agents/mesh";
import type { Agent, Trace } from "@/lib/agents/types";
import { dur, usd } from "@/lib/agents/format";

const RED = "#DC2626";
const GX = 280; const GY = 200;
type Pt = { x: number; y: number };
type View = { x: number; y: number; k: number };
export { edgeKey };
const POS_KEY = "tokener.depcanvas.positions";
const radiusOf = (n: number, max: number) => 20 + (n / Math.max(1, max)) * 12;

/**
 * The dependency map as a canvas, in the same spirit as the Constellation. A node is an agent and can be dragged; a thin line is a hand-off, coloured by its protocol.
 * Hover for the facts, click to read the traces through it (the Jaeger and Zipkin way), double click to open the agent or the dependency page.
 * Layers add the Agent Network each agent sits in, the links a mesh declares, and the addresses and network settings, which can be hidden.
 */
export function DependencyCanvas({ traces, agents, networks, meshes, colors, height = 680 }: { traces: Trace[]; agents: Agent[]; networks: AgentNetwork[]; meshes: Mesh[]; colors: Record<string, string>; height?: number }) {
  const router = useRouter();
  const g = useMemo(() => serviceGraph(traces), [traces]);
  const ids = useMemo(() => g.nodes.map((n) => n.agentId), [g]);
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const maxT = Math.max(1, ...g.nodes.map((n) => n.traces)); const maxCalls = Math.max(1, ...g.edges.map((e) => e.calls));

  const home = useMemo<Record<string, Pt>>(() => {
    const w = (id: string) => g.nodes.find((n) => n.agentId === id)?.traces ?? 0;
    const cells = layoutLayers(ids, g.edges, w); const out: Record<string, Pt> = {};
    for (const id of ids) out[id] = { x: 120 + cells[id].col * GX, y: 80 + cells[id].row * GY };
    return out;
  }, [ids, g.edges, g.nodes]);
  const [moved, setMoved] = useState<Record<string, Pt>>({});
  useEffect(() => { try { const raw = localStorage.getItem(POS_KEY); if (raw) setMoved(JSON.parse(raw)); } catch { /* storage may be blocked */ } }, []);
  const pos = (id: string): Pt => moved[id] ?? home[id] ?? { x: 0, y: 0 };
  const saveMoved = (m: Record<string, Pt>) => { try { localStorage.setItem(POS_KEY, JSON.stringify(m)); } catch { /* storage may be blocked */ } };

  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [layers, setLayers] = useState({ networks: true, mesh: false, details: false });
  const [hover, setHover] = useState<{ kind: "node" | "edge"; id: string; at: Pt } | null>(null);
  const [sel, setSel] = useState<DepSel | null>(null);
  const outer = useRef<HTMLDivElement>(null);
  const [outerW, setOuterW] = useState(1100);
  const [glide, setGlide] = useState(false);
  const panelW = Math.round(Math.min(720, Math.max(420, outerW * 0.62)));
  const open = !!sel;
  const suppress = useRef(false);
  const drag = useRef<{ kind: "node" | "pan"; id?: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);

  const fit = (): void => {
    const el = box.current; if (!el || !ids.length) return;
    const pts = ids.map(pos); const x0 = Math.min(...pts.map((p) => p.x)) - 110; const x1 = Math.max(...pts.map((p) => p.x)) + 110;
    const y0 = Math.min(...pts.map((p) => p.y)) - 90; const y1 = Math.max(...pts.map((p) => p.y)) + 100;
    const k = Math.min(1.25, el.clientWidth / (x1 - x0), el.clientHeight / (y1 - y0));
    setView({ k, x: (el.clientWidth - (x1 - x0) * k) / 2 - x0 * k, y: (el.clientHeight - (y1 - y0) * k) / 2 - y0 * k });
  };
  useEffect(() => {
    const el = outer.current; if (!el) return; setOuterW(el.clientWidth);
    const ro = new ResizeObserver(() => setOuterW(el.clientWidth)); ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => { if (!sel) return; const on = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(null); }; window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, [sel]);
  useEffect(() => { fit(); }, [ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom with the wheel around the pointer. A native listener, because React's wheel handler cannot stop the page from scrolling.
  useEffect(() => {
    const el = box.current; if (!el) return;
    const on = (e: WheelEvent) => {
      e.preventDefault(); const r = el.getBoundingClientRect(); const mx = e.clientX - r.left; const my = e.clientY - r.top;
      setView((v) => { const k = Math.min(2.5, Math.max(0.3, v.k * Math.exp(-e.deltaY * 0.0012))); const f = k / v.k; return { k, x: mx - (mx - v.x) * f, y: my - (my - v.y) * f }; });
    };
    el.addEventListener("wheel", on, { passive: false }); return () => el.removeEventListener("wheel", on);
  }, []);
  const zoom = (f: number) => { const el = box.current; if (!el) return; const mx = el.clientWidth / 2; const my = el.clientHeight / 2; setView((v) => { const k = Math.min(2.5, Math.max(0.3, v.k * f)); const r = k / v.k; return { k, x: mx - (mx - v.x) * r, y: my - (my - v.y) * r }; }); };

  const local = (e: { clientX: number; clientY: number }): Pt => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: React.PointerEvent, kind: "node" | "pan", id?: string) => {
    if (e.button !== 0) return; e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const p = kind === "node" && id ? pos(id) : { x: view.x, y: view.y };
    drag.current = { kind, id, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.sx; const dy = e.clientY - d.sy; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (!d.moved) return;
    if (d.kind === "pan") setView((v) => ({ ...v, x: d.ox + dx, y: d.oy + dy }));
    else if (d.id) { const id = d.id; setHover(null); setMoved((m) => ({ ...m, [id]: { x: d.ox + dx / view.k, y: d.oy + dy / view.k } })); }
  };
  const up = () => { const d = drag.current; drag.current = null; suppress.current = !!d?.moved; if (d?.kind === "node" && d.moved) setMoved((m) => { saveMoved(m); return m; }); };
  const reset = () => { setMoved({}); saveMoved({}); setTimeout(fit, 0); };

  // Network groups: a soft outline around the agents that share an Agent Network.
  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const id of ids) { const n = byId.get(id)?.network?.network; if (n) m.set(n, [...(m.get(n) ?? []), id]); }
    return [...m.entries()].map(([name, members]) => ({ name, members, net: networks.find((x) => x.name === name || x.id === name) }));
  }, [ids, byId, networks]);

  // Links a mesh declares between agents that appear on the map. Drawn dotted, so they read as intent beside the measured lines.
  const meshLinks = useMemo(() => {
    const seen = new Set<string>(); const out: { from: string; to: string; mesh: string }[] = [];
    for (const m of meshes) for (const h of m.handoffs) { const k = `${h.from}>${h.to}`; if (seen.has(k) || !ids.includes(h.from) || !ids.includes(h.to)) continue; seen.add(k); out.push({ from: h.from, to: h.to, mesh: m.name }); }
    return out;
  }, [meshes, ids]);

  if (!g.nodes.length) return <div className="border border-border rounded-lg bg-surface p-10 text-center text-sm text-text-secondary">No traces match, so there is nothing to draw.</div>;

  const pairCount = new Map<string, number>(); const pairIdx = (e: ServiceEdge) => { const k = [e.from, e.to].sort().join("|"); const i = pairCount.get(k) ?? 0; pairCount.set(k, i + 1); return i; };
  const edges = g.edges.map((e) => ({ e, idx: pairIdx(e) }));
  const dep = (key: string) => g.edges.find((e) => edgeKey(e) === key);
  // Selecting opens the side panel, which takes the right part of the window, so bring the chosen agent or hand-off to the middle of what is left.
  const choose = (next: DepSel | null) => {
    setSel(next); const el = box.current; if (!next || !el) return;
    const at = next.kind === "node" ? pos(next.id) : (() => { const e = g.edges.find((x) => edgeKey(x) === next.id); if (!e) return null; const a = pos(e.from); const b = pos(e.to); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; })();
    if (!at) return; const w = outerW - panelW; setGlide(true); setTimeout(() => setGlide(false), 320);
    setView((v) => { const k = Math.max(v.k, 0.75); return { k, x: w / 2 - at.x * k, y: el.clientHeight / 2 - at.y * k }; });
  };
  const depUrl = (e: ServiceEdge) => `/agents/traces/dependency?from=${e.from}&to=${e.to}&protocol=${e.protocol}`;

  const hoverBody = () => {
    if (!hover) return null;
    if (hover.kind === "node") {
      const n = g.nodes.find((x) => x.agentId === hover.id); const a = byId.get(hover.id); if (!n) return null; const net = a?.network;
      return (<><div className="font-medium">{a?.title ?? hover.id}</div>
        <div className="text-text-secondary">{n.traces} traces, {n.errors ? `${n.errors} failed spans` : "no failed spans"}, {usd(n.costUsd)} spent</div>
        {net && <div className="text-text-secondary">{REACH.find((r) => r.id === net.reach)?.label} reach{net.network ? `, network ${networks.find((x) => x.id === net.network)?.name ?? net.network}` : ""}</div>}
        {hostOf(a) && <div className="font-mono text-[11px] text-text-secondary">{hostOf(a)}</div>}
        <div className="text-text-tertiary mt-1">Click for its traces. Double click to open the agent.</div></>);
    }
    const e = dep(hover.id); if (!e) return null; const p = PROTOCOL_BY_ID[e.protocol]; const to = byId.get(e.to); const auth = to?.network?.ingress.auth.map((x) => AUTH_LABEL[x]).join(", ");
    return (<><div className="font-medium"><span style={{ color: p.color }}>{p.label}</span> {byId.get(e.from)?.title ?? e.from} to {to?.title ?? e.to}</div>
      <div className="text-text-secondary">{e.calls} calls, {e.errors ? `${e.errors} failed` : "none failed"}, p95 {dur(e.p95Ms)}</div>
      {auth && <div className="text-text-secondary">Callee accepts {auth}</div>}
      <div className="text-text-tertiary mt-1">Click for the traces. Double click to open the dependency.</div></>);
  };

  const Toggle = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
    <button role="switch" aria-checked={on} onClick={() => set(!on)} className={clsx("inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[12px]", on ? "border-text-primary bg-surface-muted" : "border-border bg-surface text-text-secondary hover:bg-surface-muted")}>
      <span className={clsx("inline-block h-2 w-2 rounded-full", on ? "bg-brand" : "bg-border-strong")} />{label}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Toggle on={layers.networks} set={(v) => setLayers((l) => ({ ...l, networks: v }))} label="Agent Networks" />
        <Toggle on={layers.mesh} set={(v) => setLayers((l) => ({ ...l, mesh: v }))} label="Mesh links" />
        <Toggle on={layers.details} set={(v) => setLayers((l) => ({ ...l, details: v }))} label="Addresses and network settings" />
        <span className="ml-auto text-xs text-text-tertiary">Drag an agent to move it. Scroll to zoom.</span>
      </div>

      <div ref={outer} className="relative border border-border rounded-lg bg-surface overflow-hidden" style={{ height }}>
      <div ref={box} className="absolute inset-y-0 left-0 overflow-hidden select-none touch-none transition-[right] duration-200 ease-out" style={{ right: open ? panelW : 0 }}>
        <svg width="100%" height="100%" role="img" aria-label={`Dependency map of ${g.nodes.length} agents and ${g.edges.length} hand-offs`}
          onPointerDown={(e) => { down(e, "pan"); }} onPointerMove={move} onPointerUp={up} onClick={() => { if (suppress.current) { suppress.current = false; return; } setSel(null); }} style={{ cursor: "grab" }}>
          <defs><pattern id="dc-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="var(--chart-grid, #CBD5E1)" opacity="0.5" /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#dc-dots)" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`} style={glide ? { transition: "transform 280ms ease-out" } : undefined}>
            {layers.networks && groups.map((gr) => {
              const pts = gr.members.map(pos); const x0 = Math.min(...pts.map((p) => p.x)) - 70; const x1 = Math.max(...pts.map((p) => p.x)) + 70; const y0 = Math.min(...pts.map((p) => p.y)) - 70; const y1 = Math.max(...pts.map((p) => p.y)) + 78;
              return (<g key={gr.name} pointerEvents="none"><rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={26} fill="rgb(var(--c-surface-muted))" fillOpacity="0.55" stroke="rgb(var(--c-border-strong))" strokeDasharray="2 5" strokeWidth="1" />
                <text x={x0 + 16} y={y0 + 18} fontSize="11" fontWeight="600" fill="var(--chart-legend)">{gr.net?.name ?? gr.name}{gr.net ? `, ${gr.net.kind}, ${gr.net.identity === "mtls" ? "mTLS" : "signed tokens"}` : ""}</text></g>);
            })}

            {layers.mesh && meshLinks.map((m, i) => { const a = pos(m.from); const b = pos(m.to); return (
              <g key={`m${i}`} pointerEvents="none"><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#9333EA" strokeWidth="1" strokeDasharray="1 5" strokeLinecap="round" opacity="0.8" />
                <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + 14} textAnchor="middle" fontSize="9.5" fill="#9333EA" stroke="rgb(var(--c-surface))" strokeWidth="3" paintOrder="stroke">mesh: {m.mesh}</text></g>); })}

            {edges.map(({ e, idx }) => {
              const a = pos(e.from); const b = pos(e.to); const ra = radiusOf(g.nodes.find((n) => n.agentId === e.from)?.traces ?? 0, maxT); const rb = radiusOf(g.nodes.find((n) => n.agentId === e.to)?.traces ?? 0, maxT);
              const dx = b.x - a.x; const dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1; const ux = dx / len; const uy = dy / len;
              const sx = a.x + ux * (ra + 4); const sy = a.y + uy * (ra + 4); const ex = b.x - ux * (rb + 7); const ey = b.y - uy * (rb + 7);
              const off = 26 + idx * 26; const cx = (sx + ex) / 2 - uy * off; const cy = (sy + ey) / 2 + ux * off; const mx = 0.25 * sx + 0.5 * cx + 0.25 * ex; const my = 0.25 * sy + 0.5 * cy + 0.25 * ey;
              const key = edgeKey(e); const p = PROTOCOL_BY_ID[e.protocol]; const on = sel?.kind === "edge" && sel.id === key; const dim = sel && !on && !(sel.kind === "node" && (sel.id === e.from || sel.id === e.to));
              const to = byId.get(e.to); const detail = layers.details ? (to?.network?.ingress.auth.length ? to.network.ingress.auth.map((x) => AUTH_LABEL[x]).join(", ") : "no caller identity set") : "";
              const d = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
              return (
                <g key={key} opacity={dim ? 0.18 : 1}>
                  <path d={d} fill="none" stroke={e.errors ? RED : p.color} strokeWidth={on ? 2.2 : 1 + (e.calls / maxCalls) * 0.8} strokeLinecap="round" strokeDasharray={e.protocol === "queue" ? "6 4" : undefined} />
                  <path d={`M ${ex - ux * 7 - uy * 4} ${ey - uy * 7 + ux * 4} L ${ex} ${ey} L ${ex - ux * 7 + uy * 4} ${ey - uy * 7 - ux * 4}`} fill="none" stroke={e.errors ? RED : p.color} strokeWidth="1.2" />
                  <path d={d} fill="none" stroke="transparent" strokeWidth="14" style={{ cursor: "pointer" }}
                    onPointerDown={(ev) => ev.stopPropagation()} onClick={(ev) => { ev.stopPropagation(); choose({ kind: "edge", id: key }); }} onDoubleClick={(ev) => { ev.stopPropagation(); router.push(depUrl(e)); }}
                    onPointerEnter={(ev) => setHover({ kind: "edge", id: key, at: local(ev) })} onPointerMove={(ev) => setHover({ kind: "edge", id: key, at: local(ev) })} onPointerLeave={() => setHover(null)} />
                  <g transform={`translate(${mx} ${my})`} pointerEvents="none">
                    <rect x={-(layers.details && detail ? 62 : 30)} y={-9} width={layers.details && detail ? 124 : 60} height={layers.details && detail ? 28 : 18} rx={9} fill="rgb(var(--c-surface))" stroke={e.errors ? RED : p.color} strokeWidth="0.8" />
                    <text y={4} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={p.color}>{p.label} {e.calls}</text>
                    {layers.details && detail && <text y={15} textAnchor="middle" fontSize="8.5" fill="var(--chart-legend)">{detail.length > 26 ? detail.slice(0, 25) + "..." : detail}</text>}
                  </g>
                </g>
              );
            })}

            {g.nodes.map((n) => {
              const p = pos(n.agentId); const r = radiusOf(n.traces, maxT); const a = byId.get(n.agentId); const on = sel?.kind === "node" && sel.id === n.agentId;
              const near = sel?.kind === "node" ? (sel.id === n.agentId || g.edges.some((e) => (e.from === sel.id && e.to === n.agentId) || (e.to === sel.id && e.from === n.agentId))) : sel?.kind === "edge" ? (() => { const e = dep(sel.id); return !!e && (e.from === n.agentId || e.to === n.agentId); })() : true;
              const host = layers.details ? hostOf(a) : ""; const reach = layers.details && a?.network ? REACH.find((x) => x.id === a.network!.reach)?.label : "";
              return (
                <g key={n.agentId} transform={`translate(${p.x} ${p.y})`} opacity={near ? 1 : 0.28} style={{ cursor: "grab" }} role="button" aria-label={`${a?.title ?? n.agentId}, ${n.traces} traces`} aria-pressed={on}
                  onPointerDown={(ev) => down(ev, "node", n.agentId)} onPointerMove={(ev) => { move(ev); if (!drag.current?.moved) setHover({ kind: "node", id: n.agentId, at: local(ev) }); }} onPointerUp={up}
                  onPointerLeave={() => setHover(null)} onClick={(ev) => { ev.stopPropagation(); if (suppress.current) { suppress.current = false; return; } choose(on ? null : { kind: "node", id: n.agentId }); }}
                  onDoubleClick={(ev) => { ev.stopPropagation(); router.push(`/agents/registry/${n.agentId}`); }}>
                  <circle r={r + 5} fill={colors[n.agentId]} opacity={on ? 0.22 : 0.08} />
                  <circle r={r} fill="rgb(var(--c-surface))" stroke={colors[n.agentId]} strokeWidth={on ? 3 : 2} />
                  <foreignObject x={-9} y={-9} width={18} height={18} pointerEvents="none"><div style={{ width: 18, height: 18 }}><FrameworkMark id={a?.framework ?? "custom"} size={18} /></div></foreignObject>
                  <text y={r + 16} textAnchor="middle" fontSize="12" fontWeight="500" fill="rgb(var(--c-text-primary))" pointerEvents="none">{a?.title ?? n.agentId}</text>
                  <text y={r + 29} textAnchor="middle" fontSize="10" fill="var(--chart-legend)" pointerEvents="none">{n.traces} traces{n.errors ? `, ${n.errors} failed spans` : ""}</text>
                  {layers.details && <text y={r + 42} textAnchor="middle" fontSize="9.5" fontFamily="ui-monospace, monospace" fill="var(--chart-legend)" pointerEvents="none">{host ? (host.length > 30 ? host.slice(0, 29) + "..." : host) : "no address recorded"}{reach ? `, ${reach}` : ""}</text>}
                  {n.errors > 0 && <circle cx={r * 0.72} cy={-r * 0.72} r={4.5} fill={RED} pointerEvents="none" />}
                </g>
              );
            })}
          </g>
        </svg>

        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          {([[Plus, "Zoom in", () => zoom(1.25)], [Minus, "Zoom out", () => zoom(0.8)], [Maximize2, "Fit the map", fit], [RotateCcw, "Put agents back where they were laid out", reset]] as const).map(([Icon, label, fn]) => (
            <button key={label} aria-label={label} title={label} onClick={fn} className="h-8 w-8 grid place-items-center rounded-md border border-border bg-surface hover:bg-surface-muted"><Icon size={14} /></button>
          ))}
        </div>
        <div className="absolute left-3 bottom-3 flex flex-wrap gap-x-3 gap-y-1 rounded-md border border-border bg-surface/90 px-2.5 py-1.5 text-[11px]">
          {Object.values(PROTOCOL_BY_ID).filter((p) => g.edges.some((e) => e.protocol === p.id)).map((p) => <span key={p.id} className="inline-flex items-center gap-1.5"><span className="inline-block h-0 w-5 border-t-2" style={{ borderColor: p.color, borderStyle: p.id === "queue" ? "dashed" : "solid" }} />{p.label}</span>)}
          {layers.mesh && <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0 w-5 border-t-2 border-dotted" style={{ borderColor: "#9333EA" }} />Mesh link</span>}
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: RED }} />Failed</span>
        </div>
        {hover && !drag.current?.moved && <div className="pointer-events-none absolute z-10 max-w-[280px] rounded-md border border-border bg-surface px-3 py-2 text-[12px] shadow-lg" style={{ left: Math.min(hover.at.x + 14, (box.current?.clientWidth ?? 600) - 290), top: hover.at.y + 14 }}>{hoverBody()}</div>}
      </div>

      <DependencyPanel sel={sel} open={open} width={panelW} graph={g} traces={traces} byId={byId} networks={networks} meshes={meshes} colors={colors} onSelect={choose} onClose={() => setSel(null)} depUrl={depUrl} />
      </div>
    </div>
  );
}
