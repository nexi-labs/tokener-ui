"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Bot, Plus, Search, Zap } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { ControlBadge, FrameworkMark, StateBadge } from "@/components/agents/bits";
import { ForgeGlyph } from "@/components/agents/AgentGlyphs";
import { LiveRegisterAgent } from "@/components/agents/live/Register";
import { ADAPTER_BY_ID } from "@/lib/agents/adapters";
import { RUNTIME_BY_ID } from "@/lib/agents/execution";
import { ago } from "@/lib/agents/format";
import { useAgentsCan, useLiveAgents } from "@/lib/agents/live/store";
import { CONTROL_LABEL, type ControlLevel } from "@/lib/agents/types";

/** The registry of the organisation, as the Agent OS service holds it. */
export function LiveRegistry() {
  const agents = useLiveAgents(); const can = useAgentsCan();
  const [q, setQ] = useState(""); const [control, setControl] = useState<"all" | ControlLevel>("all"); const [state, setState] = useState("active"); const [dept, setDept] = useState("all"); const [runtime, setRuntime] = useState("all");
  const [open, setOpen] = useState(false);
  const depts = useMemo(() => [...new Set(agents.map((a) => a.department).filter(Boolean))].sort(), [agents]);
  const rows = useMemo(() => agents.filter((a) => (control === "all" || a.control === control) && (dept === "all" || a.department === dept) && (runtime === "all" || a.execution?.runtime === runtime)
    && (state === "all" || (state === "active" ? a.state !== "retired" : a.state === state))
    && (!q || [a.title, a.name, a.owner, a.department, ADAPTER_BY_ID[a.framework]?.name ?? ""].join(" ").toLowerCase().includes(q.toLowerCase()))), [agents, q, control, state, dept, runtime]);
  return (
    <div>
      <PageHeader title="Agents" description="Every AI agent in the organisation, with an owner, a control level and how it runs. Build one in Agent Forge or register one that already runs elsewhere."
        action={<div className="flex gap-2"><Link href="/agents/forge"><Button><ForgeGlyph size={15} /> Build in Agent Forge</Button></Link><Button variant="primary" disabled={!can("edit")} title={can("edit") ? undefined : "Needs the developer role"} onClick={() => setOpen(true)}><Plus size={15} /> Register agent</Button></div>} />
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <div className="relative w-64"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" /><Input className="pl-8" placeholder="Search name, owner, framework" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search agents" /></div>
        <Select className="!w-auto" value={control} onChange={(e) => setControl(e.target.value as typeof control)} aria-label="Control level"><option value="all">Any control level</option>{(["governed", "observed", "inventory"] as const).map((c) => <option key={c} value={c}>{CONTROL_LABEL[c]}</option>)}</Select>
        <Select className="!w-auto" value={runtime} onChange={(e) => setRuntime(e.target.value)} aria-label="Runtime"><option value="all">Any runtime</option>{(["serverless", "service", "streaming", "batch"] as const).map((r) => <option key={r} value={r}>{RUNTIME_BY_ID[r].label}</option>)}</Select>
        <Select className="!w-auto" value={state} onChange={(e) => setState(e.target.value)} aria-label="State"><option value="active">In use</option><option value="suspended">Suspended</option><option value="retired">Retired</option><option value="all">All</option></Select>
        <Select className="!w-auto" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department"><option value="all">Any department</option>{depts.map((d) => <option key={d}>{d}</option>)}</Select>
        <span className="text-xs text-text-tertiary ml-auto">{rows.length} of {agents.length}</span>
      </div>
      <Card>
        {rows.length === 0 ? <EmptyState icon={Bot} title={agents.length === 0 ? "No agents yet" : "No agents match"} description={agents.length === 0 ? "Register an agent that already runs elsewhere, or build one in Agent Forge." : "Change the filters, or register an agent."} /> : (
          <Table>
            <Thead><tr><Th>Agent</Th><Th>Control</Th><Th>State</Th><Th>Runs on</Th><Th>Owner</Th><Th>Switching</Th><Th>Version</Th><Th>Changed</Th></tr></Thead>
            <tbody>
              {rows.map((a) => (
                <Tr key={a.id}>
                  <Td>
                    <Link href={`/agents/registry/${a.id}`} className="flex items-center gap-3 group">
                      <FrameworkMark id={a.framework} size={18} />
                      <span className="min-w-0"><span className="block font-medium group-hover:underline truncate">{a.title}</span><span className="block text-xs text-text-tertiary font-mono truncate">{a.name}</span></span>
                    </Link>
                  </Td>
                  <Td><ControlBadge c={a.control} /></Td>
                  <Td><StateBadge s={a.state} /></Td>
                  <Td className="text-[13px]">{a.execution ? RUNTIME_BY_ID[a.execution.runtime].label : <span className="text-text-tertiary">Runs elsewhere</span>}</Td>
                  <Td><div className="text-[13px]">{a.owner || "No owner"}</div><div className="text-xs text-text-tertiary">{a.department || "No department"}</div></Td>
                  <Td>{a.execution?.autoSwitch?.enabled ? <Badge tone="healthy"><Zap size={11} className="inline mr-1" />By rules</Badge> : <span className="text-xs text-text-tertiary">{a.execution ? "By hand" : "n/a"}</span>}</Td>
                  <Td className="font-mono text-xs">{a.version}</Td>
                  <Td className="text-xs text-text-secondary whitespace-nowrap">{ago(a.lastSeen)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <LiveRegisterAgent open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
