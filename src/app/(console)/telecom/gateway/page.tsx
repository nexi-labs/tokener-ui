"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Select } from "@/components/ui/Form";
import { Kpi, Notice } from "@/components/mlops/ui";
import { CONNECTORS, toolsOf } from "@/lib/telecom/hub";
import { telecom, useTelecom } from "@/lib/telecom/store";
import { ago } from "@/lib/agents/format";
import { toast } from "@/lib/mlops/toast";

export default function GatewayPage() {
  const { servers, placements, calls } = useTelecom();
  const live = placements.filter((p) => p.status === "live");
  const [pid, setPid] = useState(""); const [sid, setSid] = useState("tmf-alarms"); const [tool, setTool] = useState("clear_alarm");
  const server = servers.find((s) => s.id === sid); const tools = server ? toolsOf(server) : [];
  const agent = pid || live[0]?.id || "";
  const send = () => { const r = telecom.call(agent, sid, tool); if (!r.ok) toast(r.error, "error"); else toast(r.value.decision === "allowed" ? "Allowed" : `Denied: ${r.value.reason}`, r.value.decision === "allowed" ? "success" : "error"); };
  const denied = calls.filter((c) => c.decision === "denied").length;
  return (
    <>
      <div className="mb-6"><h1 className="text-xl font-semibold tracking-tight">Gateway</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">Every call an agent makes to a telecom system goes through here. A call is allowed only if the server is trusted, the agent was given that system, and the call is within the agent&apos;s limits. Allowed and denied calls are both logged.</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"><Kpi label="Trusted servers" value={servers.filter((s) => s.trusted).length} /><Kpi label="Not trusted" value={servers.filter((s) => !s.trusted).length} /><Kpi label="Calls logged" value={calls.length} /><Kpi label="Denied" value={denied} tone={denied ? "warn" : undefined} /></div>
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <Card><CardHeader title="Servers" subtitle="Only servers in the trusted catalogue can be called." />
          <ul className="divide-y divide-border">{servers.map((s) => { const c = CONNECTORS.find((x) => x.id === s.connectorId); return (
            <li key={s.id} className="px-5 py-3 flex items-center justify-between gap-3"><div className="min-w-0"><div className="text-sm font-medium truncate flex items-center gap-1.5">{s.trusted && <ShieldCheck size={13} className="text-status-healthy" />}{s.name}</div><div className="text-xs text-text-tertiary">{c ? `${c.family}, ${c.protocol}` : "Not in the catalogue"}, {toolsOf(s).filter((t) => t.kind === "read").length} read and {toolsOf(s).filter((t) => t.kind === "change").length} change tools</div></div>
              <Button onClick={() => { telecom.trust(s.id, !s.trusted); toast(s.trusted ? `${s.name} is no longer trusted` : `${s.name} is trusted`, "info"); }}>{s.trusted ? "Stop trusting" : "Trust"}</Button></li>); })}</ul></Card>
        <Card><CardHeader title="Try a call" subtitle="See what the gateway decides. Nothing is sent to a real system." /><CardBody className="space-y-3">
          {live.length === 0 ? <Notice tone="warn" title="No agents deployed">Deploy an agent first, then try its calls here.</Notice> : (<>
            <Field label="Agent"><Select value={agent} onChange={(e) => setPid(e.target.value)}>{live.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
            <Field label="Server"><Select value={sid} onChange={(e) => { setSid(e.target.value); const t = toolsOf(servers.find((s) => s.id === e.target.value)!); setTool(t[0]?.name ?? ""); }}>{servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="Tool"><Select value={tool} onChange={(e) => setTool(e.target.value)}>{tools.map((t) => <option key={t.name} value={t.name}>{t.name} ({t.kind})</option>)}</Select></Field>
            <Button variant="primary" onClick={send}>Send through the gateway</Button></>)}
        </CardBody></Card>
      </div>
      <Card className="mt-5"><CardHeader title="Call log" subtitle="Newest first." />
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-text-tertiary border-b border-border"><th className="px-5 py-2 font-medium">When</th><th className="px-3 py-2 font-medium">Agent</th><th className="px-3 py-2 font-medium">Call</th><th className="px-3 py-2 font-medium">Decision</th><th className="px-5 py-2 font-medium">Why</th></tr></thead>
          <tbody className="divide-y divide-border">{calls.map((c) => (
            <tr key={c.id}><td className="px-5 py-2.5 whitespace-nowrap text-text-secondary">{ago(c.at)}</td><td className="px-3 py-2.5 whitespace-nowrap">{c.agent}</td><td className="px-3 py-2.5 whitespace-nowrap"><span className="font-mono text-xs">{c.tool}</span> <span className="text-text-tertiary text-xs">on {c.server}</span></td>
              <td className="px-3 py-2.5">{c.decision === "allowed" ? <Badge tone="healthy">Allowed</Badge> : <Badge tone="down">Denied</Badge>}</td><td className="px-5 py-2.5 text-text-secondary min-w-[220px]">{c.reason}</td></tr>))}</tbody></table></div></Card>
    </>
  );
}
