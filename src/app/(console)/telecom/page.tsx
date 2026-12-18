"use client";

import Link from "next/link";
import { ArrowRight, Check, Circle, Lock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Kpi, Notice } from "@/components/mlops/ui";
import { CONNECTORS, JOBS, PHASES, TELECOM_HUB } from "@/lib/telecom/hub";
import { useTelecom } from "@/lib/telecom/store";
import { ago } from "@/lib/agents/format";

export default function TelecomOverview() {
  const { sites, placements, calls, connected } = useTelecom();
  const live = placements.filter((p) => p.status === "live");
  const online = sites.filter((s) => s.online);
  const denied = calls.filter((c) => c.decision === "denied").length;
  const free = online.reduce((n, s) => n + s.gpuFree, 0);
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
        <div><h1 className="text-xl font-semibold tracking-tight">{TELECOM_HUB}</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">Put an AI agent to work on your alarms, tickets and bills without write access. Each agent runs at the site that suits it, can only read, and reaches your systems through one gateway that logs every call.</p></div>
        <Link href="/telecom/deploy"><Button variant="primary">Deploy an agent <ArrowRight size={15} /></Button></Link>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Kpi label="Agents deployed" value={live.length} sub="Read-only" />
        <Kpi label="Sites online" value={`${online.length} of ${sites.length}`} />
        <Kpi label="Free GPUs" value={free} sub="Across online sites" />
        <Kpi label="Calls denied" value={denied} sub="Changes and untrusted servers" tone={denied ? "warn" : undefined} />
      </div>
      <Notice tone="info" title={`${TELECOM_HUB} is a sample`}>Sites, systems and calls here are examples. Nothing connects to a real network, controller or billing system, and a secret reference is only checked for its shape. In your own workspace the same screens will run against your systems.</Notice>
      <div className="grid lg:grid-cols-[1fr_380px] gap-5 items-start pt-5">
        <Card><CardHeader title="Deployed agents" subtitle="Where each one runs and what it may do." action={<Link href="/telecom/deploy" className="text-xs text-accent-700 hover:underline">Deploy another</Link>} />
          {live.length === 0 ? <CardBody><EmptyState icon={Lock} title="No agents deployed yet" description="Pick a job, pick where it runs, connect the systems it needs and set its limits." action={<Link href="/telecom/deploy"><Button variant="primary">Deploy an agent</Button></Link>} /></CardBody> : (
            <ul className="divide-y divide-border">{live.map((p) => {
              const job = JOBS.find((j) => j.id === p.jobId)!; const site = sites.find((s) => s.id === p.siteId)!;
              return (<li key={p.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0"><div className="text-sm font-medium truncate">{p.name}</div><div className="text-xs text-text-tertiary mt-0.5">{job.name} at {site.name}, {ago(p.createdAt)}</div>
                  <div className="text-xs text-text-tertiary mt-0.5">{p.limits.perMinute} calls per minute, {p.limits.maxRecords} records per call</div></div>
                <Badge tone="healthy">Read-only</Badge></li>);
            })}</ul>)}
        </Card>
        <div className="space-y-5">
          <Card><CardHeader title="Systems" subtitle="What agents can be connected to." />
            <ul className="divide-y divide-border">{CONNECTORS.map((c) => (
              <li key={c.id} className="px-5 py-2.5 flex items-center justify-between gap-3"><div className="min-w-0"><div className="text-sm truncate">{c.name}</div><div className="text-xs text-text-tertiary">{c.family}, {c.protocol}</div></div>
                {c.phase > 1 ? <Badge>Phase {c.phase}</Badge> : connected[c.id] ? <Badge tone="healthy">Connected</Badge> : <Badge tone="degraded">Not connected</Badge>}</li>))}</ul></Card>
        </div>
      </div>
      <Card className="mt-5"><CardHeader title="Roadmap" subtitle="Phase 1 is what you can use here today." />
        <CardBody><ol className="grid md:grid-cols-3 gap-4">{PHASES.map((p) => (
          <li key={p.phase} className="rounded-lg border border-border p-4">
            <div className="flex items-center justify-between"><div className="text-sm font-semibold">Phase {p.phase}: {p.name}</div><Badge tone={p.phase === 1 ? "healthy" : "neutral"}>{p.phase === 1 ? "Here now" : "Later"}</Badge></div>
            <p className="text-xs text-text-secondary mt-1">{p.summary}</p>
            <ul className="mt-3 space-y-1.5">{p.items.map((i) => (<li key={i} className="flex items-start gap-2 text-xs text-text-secondary">{p.phase === 1 ? <Check size={13} className="mt-0.5 text-status-healthy shrink-0" /> : <Circle size={11} className="mt-1 text-text-tertiary shrink-0" />}{i}</li>))}</ul>
          </li>))}</ol></CardBody></Card>
    </>
  );
}
