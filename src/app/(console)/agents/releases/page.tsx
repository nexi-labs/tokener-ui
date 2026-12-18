"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import { Pause, Play, Rocket, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input, Select } from "@/components/ui/Form";
import { Kpi, Modal, Notice } from "@/components/mlops/ui";
import { useAgents } from "@/lib/agents/store";
import { releases, useDurable } from "@/lib/agents/durable-store";
import { BEHAVIOURS, DEFAULT_LIMITS, STEPS, breaches, gateFor, type Behaviour, type Release, type Stage } from "@/lib/agents/releases";
import { ago } from "@/lib/agents/format";
import { toast } from "@/lib/mlops/toast";

const TONE: Record<Stage, "healthy" | "info" | "down" | "degraded"> = { promoted: "healthy", canary: "info", "rolled-back": "down", blocked: "degraded" };
const LABEL: Record<Stage, string> = { promoted: "In use", canary: "Canary", "rolled-back": "Rolled back", blocked: "Blocked at the gate" };
const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;

export default function ReleasesPage() {
  const { agents } = useAgents(); const { releases: list } = useDurable();
  const [sel, setSel] = useState(""); const [open, setOpen] = useState(false);
  const rel = list.find((r) => r.id === sel) ?? list[0];
  const name = (id: string) => agents.find((a) => a.id === id)?.title ?? id;
  const n = (s: Stage) => list.filter((r) => r.stage === s).length;
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
        <div><h1 className="text-xl font-semibold tracking-tight">Releases</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">A new agent version does not go to everyone at once. It must pass its evaluation suite, then takes a growing share of real traffic while quality, cost and speed are compared with the old version. If any is worse than its limit, it is rolled back by itself.</p></div>
        <Button variant="primary" onClick={() => setOpen(true)}><Rocket size={15} /> New release</Button>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"><Kpi label="In canary" value={n("canary")} /><Kpi label="In use" value={n("promoted")} /><Kpi label="Rolled back by a limit" value={n("rolled-back")} tone={n("rolled-back") ? "warn" : undefined} /><Kpi label="Stopped at the gate" value={n("blocked")} sub="Never saw any traffic" /></div>
      <Notice tone="info" title="Releases here are a sample">Traffic is simulated: choose how the new version behaves and each step measures it from a seeded model. In your own workspace the gateway splits real traffic and the numbers are measured from it.</Notice>
      {!rel ? <div className="mt-5"><EmptyState icon={Rocket} title="No releases yet" description="Release a new version of an agent to see it go through the gate." action={<Button variant="primary" onClick={() => setOpen(true)}>New release</Button>} /></div> : (
        <div className="grid lg:grid-cols-[340px_1fr] gap-5 items-start pt-5">
          <Card><ul className="divide-y divide-border">{list.map((r) => (
            <li key={r.id}><button onClick={() => setSel(r.id)} aria-current={rel.id === r.id} className={clsx("w-full text-left px-5 py-3.5 hover:bg-surface-subtle", rel.id === r.id && "bg-surface-subtle")}>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium truncate">{name(r.agentId)} {r.to}</span><Badge tone={TONE[r.stage]}>{LABEL[r.stage]}</Badge></div>
              <div className="text-xs text-text-tertiary mt-0.5">From {r.from}, {ago(r.startedAt)}{r.stage === "canary" && `, ${r.share}% of traffic`}</div></button></li>))}</ul></Card>
          <Detail key={rel.id} r={rel} title={name(rel.agentId)} />
        </div>
      )}
      {open && <NewRelease onClose={() => setOpen(false)} onStarted={(id) => { setSel(id); setOpen(false); }} />}
    </>
  );
}

function Detail({ r, title }: { r: Release; title: string }) {
  const [why, setWhy] = useState(""); const [asking, setAsking] = useState(false);
  const bad = r.candidate ? breaches(r, r.candidate) : [];
  return (
    <div className="space-y-5">
      <Card><CardHeader title={`${title}: ${r.from} to ${r.to}`} subtitle={`Started ${ago(r.startedAt)}`} action={<Badge tone={TONE[r.stage]}>{LABEL[r.stage]}</Badge>} />
        <CardBody className="space-y-5">
          <Journey r={r} />
          {r.stage === "rolled-back" && <Notice tone="bad" title="Rolled back">{r.reason} All traffic is on {r.from}.</Notice>}
          {r.stage === "blocked" && <Notice tone="warn" title="Stopped at the gate">{r.gate.reason} Fix the failing cases in Evals, then release again.</Notice>}
          {r.stage === "promoted" && <Notice tone="ok" title={`${r.to} is the version in use`}>It stayed within every limit all the way to 100% of traffic.</Notice>}
          {r.stage === "canary" && r.held && <Notice tone="warn" title="Held">The share will not grow until it is resumed.</Notice>}
          {r.stage === "canary" && (
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={r.held} onClick={() => { const x = releases.advance(r.id); if (!x.ok) toast(x.error, "error"); else toast(x.value.stage === "rolled-back" ? "Out of bounds, rolled back by itself" : x.value.stage === "promoted" ? "Promoted" : x.value.held ? "Held, too little traffic" : `Now at ${x.value.share}%`, x.value.stage === "rolled-back" ? "error" : "success"); }}><Play size={14} /> Finish this step</Button>
              <Button variant="secondary" onClick={() => releases.hold(r.id, !r.held)}><Pause size={14} /> {r.held ? "Resume" : "Hold here"}</Button>
              <Button variant="secondary" onClick={() => setAsking(true)}><Undo2 size={14} /> Roll back</Button>
            </div>)}
        </CardBody></Card>
      <Card><CardHeader title="The gate" subtitle="The new version runs through the agent's evaluation suite before it sees any traffic." />
        <CardBody><div className="flex items-start gap-3 text-sm"><Badge tone={r.gate.passed ? "healthy" : "down"}>{r.gate.passed ? "Passed" : "Blocked"}</Badge><p className="text-text-secondary">{r.gate.reason}</p></div></CardBody></Card>
      <Card><CardHeader title="Old version against new" subtitle={r.candidate ? `Measured at ${r.share || "the last"}${r.share ? "%" : " share"} of traffic over ${r.candidate.samples} runs.` : "Measured once traffic reaches the new version."} />
        {r.candidate ? <CardBody className="space-y-3"><Compare label="Quality" a={pct(r.baseline.quality, 1)} b={pct(r.candidate.quality, 1)} limit={`at most ${Math.round(r.limits.maxQualityDrop * 100)} points lower`} bad={bad.some((x) => x.metric === "quality")} />
          <Compare label="Cost per run" a={usd(r.baseline.costUsd)} b={usd(r.candidate.costUsd)} limit={`at most ${pct(r.limits.maxCostRise)} higher`} bad={bad.some((x) => x.metric === "cost")} />
          <Compare label="p95 time" a={`${(r.baseline.p95Ms / 1000).toFixed(1)} s`} b={`${(r.candidate.p95Ms / 1000).toFixed(1)} s`} limit={`at most ${pct(r.limits.maxLatencyRise)} slower`} bad={bad.some((x) => x.metric === "latency")} /></CardBody>
          : <CardBody><p className="text-sm text-text-secondary">No traffic has reached {r.to} yet.</p></CardBody>}
      </Card>
      <Card><CardHeader title="What happened" /><ol className="divide-y divide-border">{[...r.events].reverse().map((e, i) => <li key={i} className="px-5 py-3 text-sm flex gap-3"><span className="w-20 shrink-0 text-xs text-text-tertiary pt-0.5">{ago(e.at)}</span><div><p>{e.text}</p><p className="text-xs text-text-tertiary mt-0.5">{e.by === "tok∑ner" ? "Decided by tok∑ner" : `Decided by ${e.by}`}</p></div></li>)}</ol></Card>
      {asking && <Modal open onClose={() => setAsking(false)} title="Roll this release back?" footer={<><Button variant="secondary" onClick={() => setAsking(false)}>Keep going</Button><Button variant="primary" onClick={() => { const x = releases.rollback(r.id, why); setAsking(false); x.ok ? toast(`All traffic is back on ${r.from}`, "success") : toast(x.error, "error"); }}>Roll back</Button></>}>
        <div className="space-y-4"><p className="text-sm text-text-secondary">All traffic goes back to {r.from} at once. The reason is kept with the release.</p><Field label="Reason"><Input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Customers complained about the answers" /></Field></div></Modal>}
    </div>
  );
}

function Journey({ r }: { r: Release }) {
  const adv = r.events.filter((e) => e.kind === "advanced").length; const idx = STEPS.indexOf(r.share as (typeof STEPS)[number]);
  const stopCol = Math.max(1, adv);
  const state = (i: number): "passed" | "now" | "stopped" | "next" => {
    if (r.stage === "promoted") return "passed";
    if (r.stage === "blocked") return i === 0 ? "stopped" : "next";
    if (r.stage === "rolled-back") return i < stopCol ? "passed" : i === stopCol ? "stopped" : "next";
    return i === 0 ? "passed" : i - 1 < idx ? "passed" : i - 1 === idx ? "now" : "next";
  };
  const words = { passed: "Passed", now: "Now", stopped: "Stopped", next: "Next" };
  return (
    <ol className="grid grid-cols-5 gap-2 text-center text-xs" aria-label="Release stages">
      {["Gate", ...STEPS.map((s) => `${s}%`)].map((l, i) => { const st = state(i); return (
        <li key={l} className={clsx("rounded-md border px-2 py-2.5", st === "stopped" ? "border-status-down text-status-down" : st === "now" ? "border-ink-800 bg-surface-subtle font-semibold text-text-primary" : st === "passed" ? "border-border bg-surface text-text-primary" : "border-border text-text-tertiary")}><div>{l}</div><div className="text-[10px] mt-0.5">{words[st]}</div></li>); })}
    </ol>
  );
}

function Compare({ label, a, b, limit, bad }: { label: string; a: string; b: string; limit: string; bad: boolean }) {
  return <div className={clsx("grid grid-cols-[1fr_auto_auto] sm:grid-cols-[160px_90px_90px_1fr] items-center gap-3 rounded-md border px-4 py-2.5 text-sm", bad ? "border-status-down/50 bg-status-down/5" : "border-border")}><span className="font-medium">{label}</span><span className="tabular-nums text-text-secondary">{a}</span><span className={clsx("tabular-nums font-medium", bad && "text-status-down")}>{b}</span><span className="hidden sm:block text-xs text-text-tertiary">Limit: {limit}{bad && ", exceeded"}</span></div>;
}

function NewRelease({ onClose, onStarted }: { onClose: () => void; onStarted: (id: string) => void }) {
  const { agents, evalSuites, evalRuns } = useAgents();
  const usable = useMemo(() => agents.filter((a) => a.control === "governed" && a.state === "active"), [agents]);
  const [agentId, setAgentId] = useState(usable.find((a) => a.id === "agt_05")?.id ?? usable[0]?.id ?? ""); const [to, setTo] = useState(""); const [b, setB] = useState<Behaviour>("same"); const [err, setErr] = useState("");
  const gate = agentId ? gateFor(agentId, evalSuites, evalRuns, DEFAULT_LIMITS) : null; const agent = usable.find((a) => a.id === agentId);
  return (
    <Modal open onClose={onClose} title="New release" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => { const r = releases.start(agentId, to, { behaviour: b }); if (!r.ok) return setErr(r.error); toast(r.value.stage === "blocked" ? "Blocked at the gate" : "Gate passed. 5% of traffic now goes to the new version", r.value.stage === "blocked" ? "error" : "success"); onStarted(r.value.id); }}>Start release</Button></>}>
      <div className="space-y-4">
        <Field label="Agent" hint="Only governed agents can be released, because the gateway has to split and measure their traffic."><Select aria-label="Agent" value={agentId} onChange={(e) => setAgentId(e.target.value)}>{usable.map((a) => <option key={a.id} value={a.id}>{a.title} (now {a.version})</option>)}</Select></Field>
        <Field label="New version"><Input autoFocus value={to} onChange={(e) => setTo(e.target.value)} placeholder={agent ? `${agent.version.replace(/\d+$/, (m) => String(Number(m) + 1))}` : "1.0.0"} /></Field>
        {gate && <Notice tone={gate.passed ? "ok" : "warn"} title={gate.passed ? "It would pass the gate" : "It would be stopped at the gate"}>{gate.reason}</Notice>}
        <Field label="How the new version behaves (sample only)" hint="Real releases are measured from traffic. Here, choose what the simulation should show."><Select aria-label="Behaviour" value={b} onChange={(e) => setB(e.target.value as Behaviour)}>{BEHAVIOURS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</Select></Field>
        {err && <Notice tone="bad">{err}</Notice>}
      </div>
    </Modal>
  );
}
