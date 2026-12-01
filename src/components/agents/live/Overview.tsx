"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Kpi } from "@/components/mlops/ui";
import { ACTION_LABEL, describe } from "@/components/agents/live/Audit";
import { useRead, when } from "@/components/agents/live/hooks";
import { RUNTIMES, RUNTIME_BY_ID } from "@/lib/agents/execution";
import { agentsDriver, useLiveAgents } from "@/lib/agents/live/store";
import { CONTROL_LABEL, type ControlLevel } from "@/lib/agents/types";

/** The Agent OS front page of a connected workspace: what is registered and how it runs, from the registry. Cost, runs and traces are not here because the service does not hold them yet. */
export function LiveOverview() {
  const agents = useLiveAgents(); const live = agents.filter((a) => a.state !== "retired");
  const trail = useRead(() => agentsDriver().audit({ size: 8 }), [agents.length], 8000);
  const by = useMemo(() => {
    const rt = RUNTIMES.map((r) => ({ id: r.id, label: r.label, n: live.filter((a) => a.execution?.runtime === r.id).length })).filter((r) => r.id !== "external");
    const elsewhere = live.filter((a) => !a.execution).length;
    const depts = new Map<string, number>(); for (const a of live) depts.set(a.department || "No department", (depts.get(a.department || "No department") ?? 0) + 1);
    return { rt, elsewhere, depts: [...depts.entries()].sort((x, y) => y[1] - x[1]) };
  }, [live]);
  const governed = live.filter((a) => a.control === "governed").length; const suspended = live.filter((a) => a.state === "suspended");
  const rules = live.filter((a) => a.execution?.autoSwitch?.enabled).length; const noOwner = live.filter((a) => !a.owner.trim());
  const attention = [
    ...suspended.map((a) => ({ id: a.id, title: a.title, why: "Suspended, so it refuses requests." })),
    ...noOwner.map((a) => ({ id: a.id, title: a.title, why: "Has no owner." })),
    ...live.filter((a) => a.control === "inventory").map((a) => ({ id: a.id, title: a.title, why: "Inventory only: nothing is measured or controlled." })),
  ];
  const max = Math.max(1, ...by.rt.map((r) => r.n), by.elsewhere);
  return (
    <div className="space-y-6">
      <PageHeader title="Agent OS" description="The agents of your organisation, and how each one runs." />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Kpi label="Agents in use" value={String(live.length)} /><Kpi label="Governed" value={String(governed)} sub={live.length ? `${Math.round((governed / live.length) * 100)}% of agents` : undefined} />
        <Kpi label="Suspended" value={String(suspended.length)} tone={suspended.length ? "warn" : undefined} /><Kpi label="Switch by rules" value={String(rules)} /><Kpi label="Departments" value={String(by.depts.length)} />
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card><CardHeader title="How agents run" subtitle="Governed agents by runtime." />
          <CardBody className="space-y-2.5">
            {by.rt.map((r) => <Bar key={r.id} label={r.label} n={r.n} max={max} />)}
            <Bar label="Runs elsewhere" n={by.elsewhere} max={max} muted />
          </CardBody></Card>
        <Card><CardHeader title="By department" />
          <CardBody className="space-y-2.5">{by.depts.length === 0 ? <p className="text-sm text-text-tertiary">No agents yet.</p> : by.depts.map(([d, n]) => <Bar key={d} label={d} n={n} max={by.depts[0][1]} />)}</CardBody></Card>
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card><CardHeader title="Needs attention" />
          {attention.length === 0 ? <CardBody><p className="text-sm text-text-secondary">Nothing needs attention.</p></CardBody> : (
            <ul className="divide-y divide-border">{attention.map((x, i) => <li key={x.id + i}><Link href={`/agents/registry/${x.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-subtle"><AlertTriangle size={14} className="text-[#B57F12] shrink-0" /><span className="min-w-0 flex-1"><span className="block text-[13px] font-medium truncate">{x.title}</span><span className="block text-xs text-text-secondary">{x.why}</span></span><ArrowRight size={14} className="text-text-tertiary" /></Link></li>)}</ul>)}
        </Card>
        <Card><CardHeader title="Recent changes" action={<Link href="/agents/audit" className="text-xs text-text-secondary underline underline-offset-2">Audit trail</Link>} />
          {!trail.data ? <CardBody><p className="text-sm text-text-tertiary">Loading</p></CardBody> : trail.data.page.content.length === 0 ? <CardBody><p className="text-sm text-text-secondary">No changes yet.</p></CardBody> : (
            <ul className="divide-y divide-border">{trail.data.page.content.map((e) => (
              <li key={e.seq} className="px-5 py-2.5 text-[13px]"><div className="flex items-center justify-between gap-3"><span className="font-medium">{ACTION_LABEL[e.action] ?? e.action} <span className="text-text-tertiary font-normal">{String(e.detail.name ?? "")}</span></span><span className="text-[11px] text-text-tertiary whitespace-nowrap">{when(e.at)}</span></div>
                <div className="text-xs text-text-secondary">{e.actor === "system:autoswitch" ? "A switching rule" : e.actor}{describe(e.action, e.detail) ? `. ${describe(e.action, e.detail)}` : ""}</div></li>))}</ul>)}
        </Card>
      </div>
      <p className="text-xs text-text-tertiary">Cost, runs, traces, networks and meshes are not held by the Agent OS service yet. Those screens show the sample workspace only.</p>
    </div>
  );
}
function Bar({ label, n, max, muted }: { label: string; n: number; max: number; muted?: boolean }) {
  return <div className="flex items-center gap-3 text-[13px]"><span className="w-40 shrink-0 truncate">{label}</span><span className="flex-1 h-2.5 rounded-full bg-surface-muted overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: muted ? "#A9B4B8" : "#12B58A" }} /></span><span className="w-6 text-right tabular-nums">{n}</span></div>;
}
void CONTROL_LABEL; void RUNTIME_BY_ID;
