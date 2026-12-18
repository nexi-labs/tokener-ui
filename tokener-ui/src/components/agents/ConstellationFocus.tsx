"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { ADAPTER_BY_ID } from "@/lib/agents/adapters";
import { ROLE_LABEL, type UsageEdge, type UsageNode } from "@/lib/agents/connectors";
import { spinSeconds } from "./Splash";
import { totals } from "@/lib/agents/store";
import { CONTROL_LABEL, type Agent } from "@/lib/agents/types";
import { compact, dur, int, pct, usd } from "@/lib/agents/format";
import { HEALTH_COLOR, HEALTH_LABEL, POLICY_BY_ID, PROTOCOL_BY_ID, type AppliedPolicy, type Exposure, type Health, type Link } from "@/lib/agents/topology";
import { MetricChart } from "@/components/mlops/ui";
import { RES_COLOR } from "./ConstellationResources";

export type FocusTarget = { kind: "agent" | "resource"; id: string };

const ink = "rgb(var(--c-text-primary))";
const soft = "rgb(var(--c-text-secondary))";
const faint = "rgb(var(--c-text-tertiary))";
const surface = "rgb(var(--c-surface))";
const border = "rgb(var(--c-border-strong))";
const KIND_LABEL: Record<UsageNode["kind"], string> = { connection: "Connection", knowledge: "RAG index", channel: "Notification channel" };

/** One of the small circles that sit on an agent on the canvas (control level, exposure, state, network, mesh, origin). Here each is pulled off the agent and orbits it. */
export type FocusBadge = { key: string; label: string; detail: string[]; color: string; icon: React.ReactNode };
type Item = { target: FocusTarget; name: string; sub: string; color: string; line: string; dashed?: boolean };
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * What you get when you zoom in on an agent or a resource: a layer in front of the canvas with a see-through surface, so everything else stays visible but quiet.
 * It lists what the node is, and draws what it is connected to. Every connected agent, connector, RAG index or channel can be clicked to bring that one forward in its place.
 */
export function ConstellationFocus({ target, onTarget, onClose, onDetails, agents, links, use, health, live, applied, exposures, agentColor, right, centre, centreWorking, badges = [], onSelect }: {
  target: FocusTarget; onTarget: (t: FocusTarget) => void; onClose: () => void; onDetails: (t: FocusTarget) => void;
  agents: Agent[]; links: Link[]; use: { nodes: UsageNode[]; edges: UsageEdge[] }; health: Map<string, Health>; live: Record<string, { running: number; queued: number; pendingApprovals: number }>;
  applied: Map<string, AppliedPolicy[]>; exposures: Exposure[]; agentColor: (id: string) => string; right: number;
  /** the node itself, drawn the way the canvas draws it (splash, ring, policy arcs, badges); it is centred and scaled here */
  centre?: React.ReactNode;
  /** the agent's small circles (see FocusBadge); they orbit it, turn with its splash, and open its side panel when clicked */
  badges?: FocusBadge[];
  /** whether the splash behind the node is swirling, so the connectors around it turn with it */
  centreWorking?: boolean;
  /** open the side panel for a node without leaving this layer */
  onSelect: (t: FocusTarget) => void;
}) {
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const nodeBy = useMemo(() => new Map(use.nodes.map((n) => [n.key, n])), [use]);
  const agent = target.kind === "agent" ? byId.get(target.id) : undefined;
  const node = target.kind === "resource" ? nodeBy.get(target.id) : undefined;
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { card.current?.focus({ preventScroll: true }); }, [target.kind, target.id]);

  // Esc closes this layer before anything else gets the key.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);

  const { left, rightItems, hiddenLeft, hiddenRight } = useMemo(() => {
    const L: Item[] = []; const Rr: Item[] = [];
    if (agent) {
      const by = new Map<string, { ls: Link[] }>();
      for (const l of links) { const other = l.from === agent.id ? l.to : l.to === agent.id ? l.from : null; if (other && byId.has(other)) by.set(other, { ls: [...(by.get(other)?.ls ?? []), l] }); }
      for (const [id, { ls }] of by) { const o = byId.get(id)!; const l = ls[0]; L.push({ target: { kind: "agent", id }, name: o.title, sub: `${ls.map((x) => PROTOCOL_BY_ID[x.protocol].label).join(", ")}${l.measured ? `, ${compact(ls.reduce((s, x) => s + x.messages24h, 0))} a day` : ""}`, color: agentColor(id), line: PROTOCOL_BY_ID[l.protocol].color, dashed: !l.measured }); }
      for (const e of use.edges.filter((x) => x.agentId === agent.id)) { const n = nodeBy.get(e.nodeKey); if (n) Rr.push({ target: { kind: "resource", id: n.key }, name: n.name, sub: `${KIND_LABEL[n.kind]}, ${ROLE_LABEL[e.roles[0]].toLowerCase()}`, color: RES_COLOR[n.kind], line: RES_COLOR[n.kind] }); }
    } else if (node) {
      for (const id of node.agentIds) { const o = byId.get(id); if (o) L.push({ target: { kind: "agent", id }, name: o.title, sub: `${o.department}, ${HEALTH_LABEL[health.get(id) ?? "unmeasured"].toLowerCase()}`, color: agentColor(id), line: RES_COLOR[node.kind] }); }
    }
    const cap = 7;
    return { left: L.slice(0, cap), rightItems: Rr.slice(0, cap), hiddenLeft: Math.max(0, L.length - cap), hiddenRight: Math.max(0, Rr.length - cap) };
  }, [agent, node, links, use, byId, nodeBy, health, agentColor]);
  const [tip, setTip] = useState<{ b: FocusBadge; x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  if (!agent && !node) return null;
  const color = agent ? agentColor(agent.id) : RES_COLOR[node!.kind];

  // ---- what it is
  const rows: [string, React.ReactNode][] = [];
  let title = "", subtitle = "", chip: { text: string; color: string } | null = null, blurb = "";
  const t30 = agent ? totals(agent) : undefined;
  const days = agent ? agent.daily.map((d, i) => ({ t: new Date(Date.now() - (agent.daily.length - 1 - i) * 86_400_000).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }), runs: d.executions, failed: d.failures, cost: d.costUsd })) : [];
  if (agent) {
    const t = totals(agent, 7); const today = agent.daily[agent.daily.length - 1]; const h = health.get(agent.id) ?? "unmeasured"; const pol = applied.get(agent.id) ?? []; const ex = exposures.find((e) => e.agentId === agent.id); const measured = agent.control !== "inventory";
    title = agent.title; subtitle = `agent://acme/${agent.name}`; chip = { text: HEALTH_LABEL[h], color: HEALTH_COLOR[h] }; blurb = agent.description;
    rows.push(["Control", CONTROL_LABEL[agent.control]], ["Owner", agent.owner], ["Department", agent.department], ["Framework", ADAPTER_BY_ID[agent.framework]?.name ?? agent.framework], ["Runs in", `${agent.environment}, ${agent.runtime}`], ["Version", agent.version],
      ["Runs today", measured ? int(today.executions) : "n/a"], ["Failed, 7 days", measured && t.executions ? pct(t.failureRate) : "n/a"], ["p95 time", agent.p95Ms ? dur(agent.p95Ms) : "n/a"], ["Cost today", measured ? usd(today.costUsd, 2) : "n/a"],
      ["Budget used", agent.budget.monthlyUsd > 0 ? pct(agent.budget.spentUsd / agent.budget.monthlyUsd, 0) : "No budget"], ["Models", agent.models.length ? agent.models.join(", ") : "Not reported"],
      ["Tools", agent.tools.length ? `${agent.tools.length}, ${agent.tools.filter((x) => x.sensitive).length} sensitive` : "None"], ["Policies", pol.length ? pol.map((p) => POLICY_BY_ID[p.kind].label).join(", ") : "None"],
      ["Reachable from outside", ex ? (ex.auth === "none" ? "Yes, with no authentication" : `Yes, ${ex.auth === "jwt" ? "signed token" : "app key"}`) : "No"]);
    if (live[agent.id]) rows.push(["Running now", `${live[agent.id].running}, ${live[agent.id].queued} queued`]);
  } else if (node) {
    title = node.name; subtitle = node.subtitle; chip = { text: node.status === "ready" ? "Ready" : node.status === "warning" ? "Needs a look" : "Problem", color: node.status === "ready" ? "#067A4E" : node.status === "warning" ? "#B45309" : "#B02A2A" };
    blurb = node.problem ?? "";
    rows.push(["Kind", KIND_LABEL[node.kind]], ["Used by", `${node.agentIds.length} ${node.agentIds.length === 1 ? "agent" : "agents"}`], ["For", node.roles.map((r) => ROLE_LABEL[r]).join(", ")]);
  }

  // ---- what it is connected to, drawn
  const ROW = 46, PILL_W = 196, W = 840;
  // The node is drawn at the canvas's own size times SCALE; CR is where the lines from the other nodes meet it.
  // For an agent, its small circles (badges) orbit it at RO, outside its splash, each on a dashed line that starts at INNER.
  const SCALE = agent ? 1.15 : 1.9; const CR = agent ? 62 : 64;
  const RO = 140, INNER = 62, SAT_R = 18, BOUNCE = 7;
  const rowsN = Math.max(left.length + (hiddenLeft ? 1 : 0), rightItems.length + (hiddenRight ? 1 : 0), 3);
  const H = Math.max(rowsN * ROW + 24, agent ? 2 * (RO + SAT_R + BOUNCE + 6) : 330); const cy = agent ? H / 2 : H / 2 - 12; const hasRight = rightItems.length > 0;
  const cx = agent ? W / 2 : W - PILL_W - 90;
  const ys = (n: number) => Array.from({ length: n }, (_, i) => cy + (i - (n - 1) / 2) * ROW);
  const total = (agent ? left.length + hiddenLeft + rightItems.length + hiddenRight : left.length + hiddenLeft);
  const pill = (it: Item, x: number, y: number, side: "l" | "r") => {
    const sx = side === "l" ? x + PILL_W : x; const ex = side === "l" ? cx - CR : cx + CR;
    return (
      <g key={it.target.kind + it.target.id}>
        <path d={`M${sx} ${y} C${(sx + ex) / 2} ${y}, ${(sx + ex) / 2} ${cy}, ${ex} ${cy}`} fill="none" stroke={it.line} strokeWidth={2} strokeDasharray={it.dashed ? "3 6" : undefined} strokeLinecap="round" opacity={0.85} />
        <g role="button" tabIndex={0} aria-label={`Bring ${it.name} forward`} onClick={() => onTarget(it.target)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTarget(it.target); } }}
          className="cursor-pointer outline-none [&:hover>rect]:stroke-[2.4] [&:focus-visible>rect]:stroke-[2.4]">
          <rect x={x} y={y - 19} width={PILL_W} height={38} rx={19} fill={surface} stroke={it.color} strokeWidth={1.4} />
          <circle cx={x + 19} cy={y} r={7} fill={it.color} />
          <text x={x + 34} y={y - 2} fontSize={12.5} fontWeight={600} fill={ink}>{cut(it.name, 21)}</text>
          <text x={x + 34} y={y + 12} fontSize={10.5} fill={soft}>{cut(it.sub, 27)}</text>
        </g>
      </g>
    );
  };
  const more = (n: number, x: number, y: number) => <text x={x + PILL_W / 2} y={y + 4} textAnchor="middle" fontSize={11.5} fill={faint}>and {n} more</text>;
  const lyl = ys(left.length + (hiddenLeft ? 1 : 0)); const ryl = ys(rightItems.length + (hiddenRight ? 1 : 0));
  const rx = W - PILL_W;

  // ---- the connectors, orbiting the agent: they turn with its splash (at its pace while it works, very slowly while it is idle) and bounce a little on their dashed lines
  const spin = centreWorking ? spinSeconds(target.id) : 90;
  const pick = () => { if (agent) onSelect({ kind: "agent", id: agent.id }); };
  const showTip = (bd: FocusBadge, clientX: number, clientY: number) => { const r = wrap.current?.getBoundingClientRect(); if (r) setTip({ b: bd, x: clientX - r.left, y: clientY - r.top }); };
  const hold = (on: boolean) => { const el = svgRef.current; if (!el) return; if (on) el.pauseAnimations(); else el.unpauseAnimations(); };
  const orbit = badges.length === 0 ? null : (
    <g data-orbit>
      <g>
        <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur={`${spin}s`} repeatCount="indefinite" />
        {badges.map((bd, i) => {
          const ang = -Math.PI / 2 + (i / badges.length) * Math.PI * 2; const ux = Math.cos(ang), uy = Math.sin(ang);
          const x = ux * RO, y = uy * RO; const begin = `${-(i * 0.43).toFixed(2)}s`; const k = { calcMode: "spline" as const, keyTimes: "0;0.5;1", keySplines: "0.45 0 0.55 1;0.45 0 0.55 1", dur: "2.4s", repeatCount: "indefinite", begin };
          const ex = x - ux * SAT_R, ey = y - uy * SAT_R; const dx = ux * BOUNCE, dy = uy * BOUNCE;
          return (
            <g key={bd.key} data-badge={bd.key}>
              {/* the line to the agent, in the badge's own colour; it bounces with the bubble and its dashes run outward */}
              <line x1={ux * INNER} y1={uy * INNER} x2={ex} y2={ey} stroke={bd.color} strokeOpacity={0.55} strokeWidth={1.8} strokeLinecap="round" strokeDasharray="5 6" pointerEvents="none">
                <animate attributeName="stroke-dashoffset" from="0" to="-22" dur="1.1s" repeatCount="indefinite" />
                <animate attributeName="x2" values={`${ex};${ex + dx};${ex}`} {...k} />
                <animate attributeName="y2" values={`${ey};${ey + dy};${ey}`} {...k} />
              </line>
              <g transform={`translate(${x} ${y})`}>
                <g>
                  <animateTransform attributeName="transform" type="translate" values={`0 0;${dx} ${dy};0 0`} {...k} />
                  <g>
                    {/* turn the other way at the same pace, so the circle stays upright */}
                    <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="-360 0 0" dur={`${spin}s`} repeatCount="indefinite" />
                    <g role="button" tabIndex={0} aria-label={`${bd.label}. Open the agent's settings`} className="cursor-pointer outline-none [&:hover_.sat-body]:stroke-[3.2] [&:focus-visible_.sat-body]:stroke-[3.2]"
                      onPointerEnter={(e) => { hold(true); showTip(bd, e.clientX, e.clientY); }} onPointerMove={(e) => showTip(bd, e.clientX, e.clientY)} onPointerLeave={() => { hold(false); setTip(null); }}
                      onFocus={(e) => { const r = e.currentTarget.getBoundingClientRect(); showTip(bd, r.left + r.width / 2, r.bottom); }} onBlur={() => setTip(null)}
                      onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>
                      <circle r={SAT_R + 8} fill="transparent" />
                      <circle className="sat-body" r={SAT_R} fill={surface} stroke={bd.color} strokeWidth={2.2} />
                      <g pointerEvents="none">{bd.icon}</g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          );
        })}
      </g>
    </g>
  );

  return (
    <div className="absolute inset-y-0 left-0 z-[32] grid place-items-center p-3 sm:p-6" style={{ right }} data-focus-layer>
      {/* the scrim: the canvas is still there beneath, only quieter */}
      <button type="button" aria-label="Close focus view" onClick={onClose} className="tok-fade-in absolute inset-0 cursor-default" style={{ background: "rgb(var(--c-surface-subtle) / 0.62)" }} />
      <div ref={card} tabIndex={-1} role="dialog" aria-label={`${title}, in focus`} onPointerDown={(e) => e.stopPropagation()}
        className="tok-focus-in relative max-h-full w-full max-w-[1120px] overflow-auto rounded-2xl border border-border-strong shadow-popover outline-none focus-visible:outline-none" style={{ background: "rgb(var(--c-surface) / 0.93)" }}>
        <div className="flex items-start gap-3 px-6 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium uppercase tracking-wide text-text-tertiary">{agent ? "Agent" : KIND_LABEL[node!.kind]}</div>
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold text-text-primary truncate">{title}</h2>{chip && <span className="rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ background: chip.color + "22", color: chip.color }}>{chip.text}</span>}</div>
            <div className="text-xs text-text-tertiary font-mono truncate">{subtitle}</div>
            {blurb && <p className="mt-2 max-w-[60ch] text-sm text-text-secondary">{blurb}</p>}
          </div>
          <button type="button" onClick={() => onDetails(target)} className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-medium text-text-secondary hover:bg-surface-muted">Open details <ArrowRight size={14} /></button>
          <button type="button" aria-label="Close focus view" title="Close (Esc)" onClick={onClose} className="h-8 w-8 grid place-items-center rounded-md text-text-tertiary hover:bg-surface-muted shrink-0"><X size={16} /></button>
        </div>
        <div className={"grid grid-cols-[minmax(0,1fr)] gap-6 px-6 pb-6 " + (right > 0 ? "" : "lg:grid-cols-[minmax(0,270px)_minmax(0,1fr)]")}>
          <dl className={"grid content-start gap-y-1 text-[12.5px] " + (right > 0 ? "gap-x-3 [grid-template-columns:auto_1fr_auto_1fr] [&>div>dd]:mr-4" : "gap-x-3 [grid-template-columns:auto_1fr]")} aria-label="Characteristics">
            {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-text-tertiary">{k}</dt><dd className="min-w-0 font-medium text-text-primary text-right break-words tabular-nums">{v}</dd></div>)}
          </dl>
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-4 text-[13px]"><span className="font-semibold text-text-primary shrink-0">Connections</span><span className="text-text-tertiary text-right">{total === 0 ? "Nothing is connected" : agent ? "Hover an icon around the agent for what it means, click it for settings. Click a name to bring it forward" : "Agents that use it. Click one to bring it forward"}</span></div>
            <div ref={wrap} className="relative max-sm:overflow-x-auto">
              <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full max-sm:min-w-[620px]" role="group" aria-label="Connections" style={{ maxHeight: 400, overflow: "visible" }}>
                <g data-connections>
                  {left.map((it, i) => pill(it, 0, lyl[i], "l"))}
                  {hiddenLeft > 0 && more(hiddenLeft, 0, lyl[left.length])}
                  {rightItems.map((it, i) => pill(it, rx, ryl[i], "r"))}
                  {hiddenRight > 0 && more(hiddenRight, rx, ryl[rightItems.length])}
                </g>
                <g transform={`translate(${cx} ${cy})`}>
                  <g transform={`scale(${SCALE})`} pointerEvents="none">{centre}</g>
                  {!agent && <text y={CR + 30} textAnchor="middle" fontSize={13} fontWeight={600} fill={ink} stroke={surface} strokeWidth={4} paintOrder="stroke" pointerEvents="none">{cut(title, 30)}</text>}
                  {orbit}
                </g>
                {!hasRight && agent && <text x={rx + PILL_W / 2} y={cy + 4} textAnchor="middle" fontSize={12} fill={faint}>No connectors or RAG indexes</text>}
              </svg>
              {tip && (() => {
                const bd = tip.b; const w = wrap.current?.clientWidth ?? 600; const lft = Math.min(Math.max(8, tip.x + 16), Math.max(8, w - 268));
                return (
                  <div role="tooltip" className="pointer-events-none absolute z-10 w-[252px] rounded-lg border border-border-strong bg-surface p-3 text-[12px] shadow-popover" style={{ left: lft, top: tip.y + 18 }} data-badge-tip>
                    <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: bd.color }} /><span className="text-[13px] font-semibold text-text-primary">{bd.label}</span></div>
                    {bd.detail.map((d, i) => <div key={i} className="mt-1.5 text-text-secondary">{d}</div>)}
                    <div className="mt-2 text-text-tertiary">Click to open this agent&apos;s settings</div>
                  </div>
                );
              })()}
            </div>
            {agent && left.length === 0 && rightItems.length > 0 && <p className="text-xs text-text-tertiary">No other agent is linked to this one.</p>}
            {agent && (
              <div className="mt-5 border-t border-border pt-4" data-focus-metrics>
                {agent.control !== "inventory" ? <>
                  <div className="mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[13px]">
                    <span className="font-semibold text-text-primary">Metrics, last 30 days</span>
                    <span className="text-text-tertiary">Runs <b className="font-semibold text-text-primary tabular-nums">{compact(t30!.executions)}</b></span>
                    <span className="text-text-tertiary">Failed <b className="font-semibold text-text-primary tabular-nums">{t30!.executions ? pct(t30!.failureRate) : "n/a"}</b></span>
                    <span className="text-text-tertiary">Cost <b className="font-semibold text-text-primary tabular-nums">{usd(t30!.costUsd, 0)}</b></span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div><div className="mb-1 text-xs font-medium text-text-secondary">Runs and failures per day</div><MetricChart data={days} series={[{ key: "runs", name: "Runs" }, { key: "failed", name: "Failed" }]} height={140} unit="" /></div>
                    <div><div className="mb-1 text-xs font-medium text-text-secondary">Cost per day (USD)</div><MetricChart data={days} series={[{ key: "cost", name: "Cost" }]} area height={140} unit="" /></div>
                  </div>
                </> : <p className="text-sm text-text-secondary">This agent is registered by hand and reports nothing, so there are no figures to chart. Connect it, or move it to Observed, to see runs and cost.</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
