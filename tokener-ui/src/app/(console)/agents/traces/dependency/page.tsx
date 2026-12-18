"use client";

import Link from "next/link";
import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Kpi } from "@/components/mlops/ui";
import { AgentChip, useAgentColors } from "@/components/agents/bits";
import { useMeshData, useTraceData } from "@/components/agents/networkData";
import { hops, percentile } from "@/lib/agents/observe";
import { AUTH_LABEL, REACH, type AgentNetwork } from "@/lib/agents/network";
import { PROTOCOL_BY_ID, type Protocol } from "@/lib/agents/topology";
import type { Agent } from "@/lib/agents/types";
import { ago, dur, pct } from "@/lib/agents/format";

export default function DependencyPage() { return <Suspense fallback={null}><Inner /></Suspense>; }

function End({ title, agent, color, networks }: { title: string; agent?: Agent; color: string; networks: AgentNetwork[] }) {
  const n = agent?.network; const reach = n ? REACH.find((r) => r.id === n.reach)?.label : undefined;
  const host = n?.ingress.tls.hostname?.trim() || agent?.endpoint || (n && agent ? `${agent.name}.agents.tokener.example` : ""); const netName = n?.network ? (networks.find((x) => x.id === n.network || x.name === n.network)?.name ?? n.network) : "";
  const rows: [string, string][] = [
    ["Address", host || "None recorded"],
    ["Reach", reach ? `${reach}${netName ? `, network ${netName}` : ""}` : "No network setup"],
    ["Who may call", n ? (n.ingress.auth.length ? n.ingress.auth.map((a) => AUTH_LABEL[a]).join(", ") : "Anyone who can reach it") : "Not set"],
    ["May call out to", n ? (n.egress.mode === "deny-all" ? "Nothing" : n.egress.mode === "allowlist" ? `${n.egress.rules.length} allowed destinations` : "Anywhere") : "Not set"],
    ["Allowed source ranges", n?.ingress.allowCidrs.length ? n.ingress.allowCidrs.join(", ") : "Not limited"],
  ];
  return (
    <Card>
      <CardHeader title={title} subtitle={agent?.title ?? ""} action={agent ? <Link className="text-[13px] underline underline-offset-2" href={`/agents/registry/${agent.id}`}>Open agent</Link> : undefined} />
      <CardBody>
        <div className="mb-3"><AgentChip name={agent?.title ?? "Unknown agent"} color={color} /></div>
        <dl className="grid grid-cols-[150px_1fr] gap-y-2 text-sm">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-text-secondary">{k}</dt><dd className="font-mono text-[12.5px] break-all">{v}</dd></div>)}</dl>
      </CardBody>
    </Card>
  );
}

function Inner() {
  const q = useSearchParams(); const from = q.get("from") ?? ""; const to = q.get("to") ?? ""; const protocol = (q.get("protocol") ?? "") as Protocol;
  const { agents, traces } = useTraceData(); const { meshes, networks } = useMeshData(); const colors = useAgentColors();
  const a = agents.find((x) => x.id === from); const b = agents.find((x) => x.id === to); const p = PROTOCOL_BY_ID[protocol];
  const calls = useMemo(() => traces.flatMap((t) => hops(t).filter((h) => h.from === from && h.to === to && (!p || h.protocol === protocol)).map((h) => ({ t, h }))).sort((x, y) => +new Date(y.t.startedAt) - +new Date(x.t.startedAt)), [traces, from, to, protocol, p]);
  const durs = calls.map((c) => c.h.durMs); const failed = calls.filter((c) => c.h.status === "error").length;
  const declared = meshes.filter((m) => m.handoffs.some((h) => h.from === from && h.to === to));
  if (!p || (!a && !b)) return <div className="max-w-xl py-10"><h2 className="text-lg font-semibold">That dependency is not here</h2><p className="text-sm text-text-secondary mt-2">The link may be old, or the agents may have been removed.</p><Link className="text-sm underline mt-3 inline-block" href="/agents/traces">Back to traces</Link></div>;
  return (
    <div className="space-y-5">
      <Link href="/agents/traces" className="inline-flex items-center gap-1.5 text-[13px] text-text-secondary hover:text-text-primary"><ArrowLeft size={14} /> All traces</Link>
      <div>
        <div className="flex items-center gap-2.5 flex-wrap"><h2 className="text-lg font-semibold">{a?.title ?? from} to {b?.title ?? to}</h2><Badge tone="neutral"><span style={{ color: p.color }}>{p.label}</span></Badge></div>
        <p className="text-sm text-text-secondary mt-1 max-w-3xl">{p.blurb} This is every time the first agent handed work to the second in the traces the service holds.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Kpi label="Calls" value={calls.length} sub="In the traces held" />
        <Kpi label="Failed" value={failed} tone={failed ? "bad" : undefined} sub={calls.length ? pct(failed / calls.length) : "No calls"} />
        <Kpi label="Median" value={dur(percentile(durs, 50))} sub="Time for the callee" />
        <Kpi label="Slowest 5%" value={dur(percentile(durs, 95))} sub="95th percentile" />
        <Kpi label="Slowest 1%" value={dur(percentile(durs, 99))} sub="99th percentile" />
      </div>
      <div className="grid md:grid-cols-2 gap-4"><End title="Caller" agent={a} color={colors[from]} networks={networks} /><End title="Callee" agent={b} color={colors[to]} networks={networks} /></div>
      {declared.length > 0 && (
        <Card><CardHeader title="Declared in a mesh" subtitle="Meshes that say this hand-off is part of the design" />
          <CardBody><ul className="text-sm space-y-1">{declared.map((m) => <li key={m.id}><Link className="underline underline-offset-2" href={`/agents/mesh/${m.id}`}>{m.name}</Link> <span className="text-text-secondary">{m.handoffs.find((h) => h.from === from && h.to === to)?.when}</span></li>)}</ul></CardBody></Card>
      )}
      <Card>
        <CardHeader title="Calls" subtitle="Newest first. Open one to read the whole trace" />
        <Table>
          <Thead><tr><Th>Started</Th><Th>Trace</Th><Th className="text-right">Time</Th><Th>Status</Th></tr></Thead>
          <tbody>
            {calls.slice(0, 50).map(({ t, h }, i) => (
              <Tr key={`${t.id}-${i}`}><Td className="text-text-secondary">{ago(t.startedAt)}</Td>
                <Td><Link className="font-mono text-[12px] underline underline-offset-2" href={`/agents/traces?trace=${t.id}`}>{t.id.slice(0, 8)}...{t.id.slice(-4)}</Link></Td>
                <Td className="text-right tabular-nums">{dur(h.durMs)}</Td><Td>{h.status === "error" ? <Badge tone="down">Failed</Badge> : <Badge tone="healthy">OK</Badge>}</Td></Tr>
            ))}
            {!calls.length && <Tr><Td colSpan={4} className="text-text-secondary">No calls in the traces held.</Td></Tr>}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
