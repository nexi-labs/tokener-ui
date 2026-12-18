"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Pause, Play, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Form";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Confirm, Kpi, KeyValue, Notice, Tabs } from "@/components/mlops/ui";
import { ControlBadge, FrameworkMark, StateBadge } from "@/components/agents/bits";
import { ForgeGlyph } from "@/components/agents/AgentGlyphs";
import { RuntimePanel } from "@/components/agents/RuntimePanel";
import { NetworkPanel } from "@/components/agents/NetworkPanel";
import { AuditTable } from "@/components/agents/live/Audit";
import { when } from "@/components/agents/live/hooks";
import { ADAPTER_BY_ID } from "@/lib/agents/adapters";
import { RUNTIME_BY_ID } from "@/lib/agents/execution";
import { ago } from "@/lib/agents/format";
import { agentsDriver, useAgentsCan, useLiveAgents } from "@/lib/agents/live/store";
import { toast } from "@/lib/mlops/toast";

type Tab = "overview" | "runtime" | "network" | "history" | "activity";

/** One agent, as the Agent OS service holds it: what it is, how it runs, what changed and who changed it. */
export function LiveAgentPage({ id, initialTab }: { id: string; initialTab?: string | null }) {
  const router = useRouter(); const can = useAgentsCan();
  const agents = useLiveAgents(); const a = agents.find((x) => x.id === id);
  const [tab, setTab] = useState<Tab>(initialTab === "runtime" || initialTab === "network" || initialTab === "history" || initialTab === "activity" ? initialTab : "overview");
  const [confirm, setConfirm] = useState<"suspend" | "retire" | null>(null); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  if (!a) return <EmptyState icon={ArrowLeft} title="This agent does not exist" description="It may belong to another organisation, or the link is wrong." action={<Link href="/agents/registry"><Button>Back to agents</Button></Link>} />;

  const adapter = ADAPTER_BY_ID[a.framework];
  const tabs: { id: Tab; label: string; count?: number }[] = [{ id: "overview", label: "Overview" }, { id: "runtime", label: "Runtime" }, { id: "network", label: "Network" }, { id: "history", label: "History", count: a.versions.length }, { id: "activity", label: "Activity" }];
  const act = async (fn: () => Promise<{ ok: boolean; error?: string }>, done: string, after?: () => void) => {
    setBusy(true); const r = await fn(); setBusy(false);
    if (!r.ok) { toast(r.error ?? "That did not work", "error"); return; }
    toast(done, "success"); setConfirm(null); setReason(""); after?.();
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/agents/registry" className="text-[13px] text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 mb-3"><ArrowLeft size={14} /> Agents</Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <span className="h-12 w-12 rounded-lg bg-surface-muted grid place-items-center shrink-0"><FrameworkMark id={a.framework} size={26} /></span>
            <div className="min-w-0"><h1 className="text-xl font-semibold tracking-tight truncate">{a.title}</h1><p className="text-xs text-text-tertiary font-mono mt-0.5">{a.name}</p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2"><StateBadge s={a.state} /><ControlBadge c={a.control} /><Badge tone="neutral">{adapter?.name ?? a.framework}</Badge>{a.origin === "forge" && <Badge tone="info">Built in Forge</Badge>}{a.execution && <Badge tone="neutral">{RUNTIME_BY_ID[a.execution.runtime].label}</Badge>}</div></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {a.origin === "forge" && a.state !== "retired" && <Link href={`/agents/forge?agent=${a.id}`}><Button><ForgeGlyph size={15} /> Edit in Forge</Button></Link>}
            {a.state === "active" && <Button disabled={!can("suspend")} title={can("suspend") ? undefined : "Needs the approver role"} onClick={() => setConfirm("suspend")}><Pause size={14} /> Suspend</Button>}
            {a.state === "suspended" && <Button variant="primary" disabled={!can("suspend") || busy} onClick={() => void act(() => agentsDriver().resume(a.id), `${a.title} is active again`)}><Play size={14} /> Resume</Button>}
            {a.state !== "retired" && <Button variant="ghost" disabled={!can("retire")} title={can("retire") ? undefined : "Needs the admin role"} onClick={() => setConfirm("retire")}><Trash2 size={14} /> Retire</Button>}
          </div>
        </div>
      </div>

      {a.control !== "governed" && a.state !== "retired" && <Notice tone={a.control === "observed" ? "info" : "warn"} title={a.control === "observed" ? "Observed, not governed" : "Inventory only"}>{a.control === "observed" ? "This agent reports what it did, so tok∑ner sees it but cannot stop it. It has no runtime here, because tok∑ner does not run it." : "Registered by hand. tok∑ner knows who owns it and what it is for, and nothing more. It has no runtime here."}</Notice>}
      {a.state === "suspended" && <Notice tone="warn" title="Suspended">Requests are refused until it is resumed. The reason is in the Activity tab.</Notice>}

      <Tabs<Tab> label="Agent sections" value={tab} onChange={setTab} tabs={tabs} />

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Kpi label="Version" value={a.version} /><Kpi label="Runs on" value={a.execution ? RUNTIME_BY_ID[a.execution.runtime].label : "Elsewhere"} />
            <Kpi label="Switching" value={a.execution ? (a.execution.autoSwitch?.enabled ? "By rules" : "By hand") : "n/a"} /><Kpi label="Moves logged" value={String(a.switching?.log.length ?? 0)} /><Kpi label="Last changed" value={ago(a.lastSeen)} />
          </div>
          <Card><CardHeader title="About" /><CardBody><p className="text-sm text-text-secondary mb-4 max-w-2xl">{a.description || "No description."}</p>
            <KeyValue rows={[["Owner", a.owner || "No owner"], ["Department", a.department || "None"], ["Built with", adapter?.name ?? a.framework], ["Models", a.models.length ? a.models.map((m) => <code key={m} className="text-[11px] bg-surface-muted rounded px-1.5 py-0.5 mr-1">{m}</code>) : "None recorded"], ["Registered", `${when(a.createdAt)}`]]} /></CardBody></Card>
          <Card><CardHeader title="Tools this agent can reach" subtitle="A sensitive tool changes money, records, access or code." />
            {a.tools.length === 0 ? <CardBody><p className="text-sm text-text-tertiary">No tools recorded.</p></CardBody> : (
              <Table><Thead><tr><Th>Tool</Th><Th>Sensitive</Th><Th>A person approves first</Th></tr></Thead>
                <tbody>{a.tools.map((x) => <Tr key={x.server + x.tool}><Td className="font-mono text-xs">{x.server}.{x.tool}</Td><Td>{x.sensitive ? <Badge tone="degraded">Sensitive</Badge> : <span className="text-xs text-text-tertiary">No</span>}</Td><Td className="text-[13px]">{x.approval ? "Yes" : "No"}</Td></Tr>)}</tbody></Table>)}
          </Card>
          <p className="text-xs text-text-tertiary">Runs, cost, budget and connections are not held by the Agent OS service yet, so they are not shown here.</p>
        </div>
      )}

      {tab === "runtime" && <RuntimePanel key={a.id} a={a} />}

      {tab === "network" && <NetworkPanel key={a.id + (a.network?.updatedAt ?? "")} a={a} />}

      {tab === "history" && (
        <div className="space-y-5">
          <Card><CardHeader title="Versions" /><Table><Thead><tr><Th>Version</Th><Th>Date</Th><Th>Note</Th></tr></Thead><tbody>{a.versions.map((v, i) => <Tr key={i}><Td className="font-mono text-xs">{v.version}</Td><Td className="text-[13px] text-text-secondary whitespace-nowrap">{when(v.at)}</Td><Td className="text-[13px]">{v.note}</Td></Tr>)}</tbody></Table></Card>
          <Card><CardHeader title="Runtime switches" subtitle="The newest 200 are kept." />
            {(a.switching?.log.length ?? 0) === 0 ? <CardBody><p className="text-sm text-text-tertiary">This agent has not changed runtime.</p></CardBody> : (
              <Table><Thead><tr><Th>When</Th><Th>Move</Th><Th>By</Th><Th>Why</Th></tr></Thead>
                <tbody>{a.switching!.log.map((e, i) => <Tr key={i}><Td className="text-[13px] text-text-secondary whitespace-nowrap">{when(e.at)}</Td><Td className="text-[13px]">{RUNTIME_BY_ID[e.from].label} to {RUNTIME_BY_ID[e.to].label}</Td><Td className="text-[13px]">{e.auto ? <Badge tone="healthy">A rule</Badge> : "A person"}</Td><Td className="text-xs text-text-secondary">{e.reason || e.rule || "No reason given"}</Td></Tr>)}</tbody></Table>)}
          </Card>
        </div>
      )}

      {tab === "activity" && <AuditTable agentId={a.id} size={15} />}

      <Confirm open={confirm === "suspend"} onClose={() => setConfirm(null)} title={`Suspend ${a.title}?`} confirmLabel={busy ? "Suspending" : "Suspend"} danger
        body={<div className="space-y-3"><p>{a.control === "governed" ? "New requests are refused from the next call. Work in progress ends at its next model or tool call." : "tok∑ner records the suspend and tells the agent, but it cannot stop an agent that does not pass through it."}</p><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why (goes in the trail)" aria-label="Reason" /></div>}
        onConfirm={() => void act(() => agentsDriver().suspend(a.id, reason.trim()), `${a.title} is suspended`)} />
      <Confirm open={confirm === "retire"} onClose={() => setConfirm(null)} title={`Retire ${a.title}?`} confirmLabel={busy ? "Retiring" : "Retire"} danger phrase={a.name}
        body={<div className="space-y-3"><p>A retired agent stays in the registry for the record, with its history, and cannot be changed or resumed.</p><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why (goes in the trail)" aria-label="Reason" /></div>}
        onConfirm={() => void act(() => agentsDriver().retire(a.id, reason.trim()), `${a.title} is retired`, () => router.push("/agents/registry"))} />
    </div>
  );
}
