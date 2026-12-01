"use client";

import Link from "next/link";
import { X } from "lucide-react";
import clsx from "clsx";
import { AgentChip } from "@/components/agents/bits";
import { Badge } from "@/components/ui/Badge";
import { hops, percentile, type ServiceEdge, type ServiceNode } from "@/lib/agents/observe";
import { PROTOCOL_BY_ID } from "@/lib/agents/topology";
import { AUTH_LABEL, REACH } from "@/lib/agents/network";
import type { AgentNetwork } from "@/lib/agents/network";
import type { Mesh } from "@/lib/agents/mesh";
import type { Agent, Trace } from "@/lib/agents/types";
import { ago, dur, pct, usd } from "@/lib/agents/format";

export type DepSel = { kind: "node" | "edge"; id: string };
export type ServiceGraph = { nodes: ServiceNode[]; edges: ServiceEdge[] };
export const edgeKey = (e: { from: string; to: string; protocol: string }) => `${e.from}>${e.to}>${e.protocol}`;

/** An agent's address: the one it declares, its endpoint, or the gateway default when it has a network setup. */
export function hostOf(a?: Agent): string {
  if (!a) return "";
  const h = a.network?.ingress.tls.hostname?.trim();
  if (h) return h;
  if (a.endpoint) { try { return new URL(a.endpoint).host; } catch { return a.endpoint; } }
  return a.network ? `${a.name}.agents.tokener.example` : "";
}

const Stat = ({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "bad" }) => (
  <div className="rounded-md border border-border px-3 py-2"><div className="text-[11px] text-text-tertiary">{label}</div><div className={clsx("text-lg font-semibold tabular-nums", tone === "bad" && "text-status-down")}>{value}</div></div>
);

function Settings({ agent, networks }: { agent?: Agent; networks: AgentNetwork[] }) {
  const n = agent?.network; const reach = n ? REACH.find((r) => r.id === n.reach)?.label : undefined;
  const net = n?.network ? networks.find((x) => x.id === n.network || x.name === n.network)?.name ?? n.network : "";
  const rows: [string, string][] = [
    ["Address", hostOf(agent) || "None recorded"],
    ["Reach", reach ? `${reach}${net ? `, network ${net}` : ""}` : "No network setup"],
    ["Who may call", n ? (n.ingress.auth.length ? n.ingress.auth.map((a) => AUTH_LABEL[a]).join(", ") : "Anyone who can reach it") : "Not set"],
    ["Source ranges", n?.ingress.allowCidrs.length ? n.ingress.allowCidrs.join(", ") : "Not limited"],
    ["May call out to", n ? (n.egress.mode === "deny-all" ? "Nothing" : n.egress.mode === "allowlist" ? `${n.egress.rules.length} allowed destinations` : "Anywhere") : "Not set"],
  ];
  return <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 text-[13px]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-text-tertiary">{k}</dt><dd className="font-mono text-[12px] break-all">{v}</dd></div>)}</dl>;
}

/**
 * The side panel of the dependency canvas. It slides in from the right over the map, wide enough to read a table, and the map moves aside so the chosen agent or hand-off stays in view.
 * It shows what the Dependency page shows, and lets you walk from one agent or hand-off to the next without closing it.
 */
export function DependencyPanel({ sel, open, width, graph, traces, byId, networks, meshes, colors, onSelect, onClose, depUrl }: {
  sel: DepSel | null; open: boolean; width: number; graph: ServiceGraph; traces: Trace[]; byId: Map<string, Agent>; networks: AgentNetwork[]; meshes: Mesh[]; colors: Record<string, string>;
  onSelect: (s: DepSel) => void; onClose: () => void; depUrl: (e: ServiceEdge) => string;
}) {
  const title = (id: string) => byId.get(id)?.title ?? id;
  const edge = sel?.kind === "edge" ? graph.edges.find((e) => edgeKey(e) === sel.id) : undefined;
  const node = sel?.kind === "node" ? graph.nodes.find((n) => n.agentId === sel.id) : undefined;

  const calls = edge ? traces.flatMap((t) => hops(t).filter((h) => h.from === edge.from && h.to === edge.to && h.protocol === edge.protocol).map((h) => ({ t, h }))).sort((x, y) => +new Date(y.t.startedAt) - +new Date(x.t.startedAt)) : [];
  const mine = node ? traces.filter((t) => t.agentIds.includes(node.agentId)).sort((x, y) => +new Date(y.startedAt) - +new Date(x.startedAt)) : [];
  const durs = edge ? calls.map((c) => c.h.durMs) : mine.map((t) => t.durationMs);
  const failed = edge ? calls.filter((c) => c.h.status === "error").length : mine.filter((t) => t.status === "error").length;
  const total = edge ? calls.length : mine.length;
  const p = edge ? PROTOCOL_BY_ID[edge.protocol] : undefined;
  const declared = edge ? meshes.filter((m) => m.handoffs.some((h) => h.from === edge.from && h.to === edge.to)) : [];
  const around = node ? graph.edges.filter((e) => e.from === node.agentId || e.to === node.agentId) : [];

  return (
    <aside aria-label="Dependency details" aria-hidden={!open} className="absolute right-0 top-0 bottom-0 z-30 flex flex-col bg-surface border-l border-border shadow-popover transition-transform duration-200 ease-out"
      style={{ width, maxWidth: "100%", transform: open ? "translateX(0)" : "translateX(100%)" }}>
      {(edge || node) && (<>
        <div className="flex items-start gap-3 px-6 pt-5 pb-4 border-b border-border">
          <div className="min-w-0 flex-1">
            {edge && p && <><div className="flex items-center gap-2"><span className="h-2.5 w-7 rounded-full" style={{ background: p.color }} /><h2 className="text-base font-semibold">{p.label} hand-off</h2></div>
              <p className="text-sm text-text-secondary mt-1">{title(edge.from)} to {title(edge.to)}</p></>}
            {node && <><h2 className="text-base font-semibold truncate">{title(node.agentId)}</h2><p className="text-xs text-text-tertiary font-mono truncate mt-0.5">{byId.get(node.agentId) ? `agent://${byId.get(node.agentId)!.name}` : node.agentId}</p></>}
          </div>
          <div className="flex items-center gap-3 text-[13px] shrink-0">
            {edge ? <Link className="font-medium underline underline-offset-2" href={depUrl(edge)}>Open the page</Link> : node && <Link className="font-medium underline underline-offset-2" href={`/agents/registry/${node.agentId}`}>Open the agent</Link>}
            <button aria-label="Close panel" onClick={onClose} className="h-8 w-8 grid place-items-center rounded-md text-text-tertiary hover:bg-surface-muted"><X size={16} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="grid grid-cols-3 gap-2.5">
            <Stat label={edge ? "Calls" : "Traces"} value={total} />
            <Stat label="Failed" value={failed} tone={failed ? "bad" : undefined} />
            <Stat label="Error rate" value={total ? pct(failed / total) : "None"} tone={failed / Math.max(1, total) > 0.05 ? "bad" : undefined} />
            <Stat label="Median" value={dur(percentile(durs, 50))} />
            <Stat label="Slowest 5%" value={dur(percentile(durs, 95))} />
            {edge ? <Stat label="Slowest 1%" value={dur(percentile(durs, 99))} /> : <Stat label="Spent" value={usd(node?.costUsd ?? 0)} />}
          </div>

          {edge && (
            <div className="grid grid-cols-2 gap-4">
              {[["Caller", edge.from], ["Callee", edge.to]].map(([role, id]) => (
                <div key={role} className="rounded-md border border-border p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2"><span className="text-[11px] uppercase tracking-wide text-text-tertiary">{role}</span>
                    <button onClick={() => onSelect({ kind: "node", id })} className="text-[12px] underline underline-offset-2">Inspect</button></div>
                  <AgentChip name={title(id)} color={colors[id] ?? "#8A9A9F"} />
                  <Settings agent={byId.get(id)} networks={networks} />
                </div>
              ))}
            </div>
          )}

          {node && (<>
            <div><div className="text-[13px] font-medium mb-2">Network settings</div><div className="rounded-md border border-border p-3"><Settings agent={byId.get(node.agentId)} networks={networks} /></div></div>
            <div><div className="text-[13px] font-medium mb-2">Hand-offs ({around.length})</div>
              <ul className="rounded-md border border-border divide-y divide-border">{around.map((e) => { const out = e.from === node.agentId; const other = out ? e.to : e.from; const pp = PROTOCOL_BY_ID[e.protocol];
                return <li key={edgeKey(e)}><button onClick={() => onSelect({ kind: "edge", id: edgeKey(e) })} className="w-full flex items-center gap-3 px-3 py-2 text-left text-[13px] hover:bg-surface-subtle">
                  <span className="h-2 w-5 rounded-full shrink-0" style={{ background: pp.color }} /><span className="flex-1 min-w-0 truncate">{out ? "Calls" : "Called by"} {title(other)}</span>
                  <span className="text-text-tertiary">{pp.label}</span><span className="tabular-nums text-text-secondary w-20 text-right">{e.calls} calls</span>{e.errors > 0 && <Badge tone="down">{e.errors} failed</Badge>}</button></li>; })}
                {around.length === 0 && <li className="px-3 py-2 text-sm text-text-secondary">No hand-offs in these traces.</li>}</ul></div>
          </>)}

          {declared.length > 0 && <div><div className="text-[13px] font-medium mb-2">Declared in a mesh</div>
            <ul className="text-sm space-y-1">{declared.map((m) => <li key={m.id}><Link className="underline underline-offset-2" href={`/agents/mesh/${m.id}`}>{m.name}</Link></li>)}</ul></div>}

          <div>
            <div className="text-[13px] font-medium mb-2">{edge ? "Recent calls" : "Recent traces"}</div>
            <div className="rounded-md border border-border overflow-hidden">
              <table className="w-full text-[13px]"><thead><tr className="text-left text-[11px] text-text-tertiary bg-surface-subtle"><th className="px-3 py-2 font-medium">Started</th><th className="px-3 font-medium">Trace</th><th className="px-3 font-medium text-right">Time</th><th className="px-3 font-medium">Result</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {(edge ? calls.slice(0, 15).map(({ t, h }) => ({ t, ms: h.durMs, bad: h.status === "error" })) : mine.slice(0, 15).map((t) => ({ t, ms: t.durationMs, bad: t.status === "error" }))).map(({ t, ms, bad }, i) => (
                    <tr key={`${t.id}${i}`} className="hover:bg-surface-subtle"><td className="px-3 py-2 text-text-secondary">{ago(t.startedAt)}</td>
                      <td className="px-3"><Link className="font-mono text-[12px] underline underline-offset-2" href={`/agents/traces?trace=${t.id}`}>{t.id.slice(0, 8)}...{t.id.slice(-4)}</Link></td>
                      <td className="px-3 text-right tabular-nums">{dur(ms)}</td><td className="px-3">{bad ? <Badge tone="down">Failed</Badge> : <Badge tone="healthy">OK</Badge>}</td></tr>))}
                  {total === 0 && <tr><td colSpan={4} className="px-3 py-3 text-text-secondary">None in the current filters.</td></tr>}
                </tbody></table>
            </div>
            {total > 15 && <p className="text-xs text-text-tertiary mt-2">Showing the newest 15 of {total}.</p>}
          </div>
        </div>
      </>)}
    </aside>
  );
}
