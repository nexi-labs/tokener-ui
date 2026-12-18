"use client";

import clsx from "clsx";
import { useState } from "react";
import { CheckCircle2, CircleDashed, Hourglass, History, RotateCcw, Save, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Form";
import { Kpi, Modal, Notice } from "@/components/mlops/ui";
import { useAgents } from "@/lib/agents/store";
import { durableRuns, useDurable } from "@/lib/agents/durable-store";
import { diffRuns, failedStep, lineage, runCost, runMs, waitingStep, type DurableRun, type RunStep } from "@/lib/agents/runs";
import { ago } from "@/lib/agents/format";
import { toast } from "@/lib/mlops/toast";

const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const secs = (ms: number) => (ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : `${(ms / 1000).toFixed(1)} s`);
const TONE = { succeeded: "healthy", failed: "down", paused: "degraded", running: "info" } as const;
const LABEL = { succeeded: "Succeeded", failed: "Failed", paused: "Waiting for a person", running: "Running" } as const;
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function RunsPage() {
  const { agents } = useAgents(); const { runs } = useDurable();
  const [sel, setSel] = useState(""); const [rewind, setRewind] = useState<RunStep | null>(null);
  const run = runs.find((r) => r.id === sel) ?? runs[0];
  const name = (id: string) => agents.find((a) => a.id === id)?.title ?? id;
  const failed = runs.filter((r) => r.status === "failed").length, paused = runs.filter((r) => r.status === "paused").length;
  const saved = runs.reduce((n, r) => n + (r.saved?.usd ?? 0), 0), savedMs = runs.reduce((n, r) => n + (r.saved?.ms ?? 0), 0);
  return (
    <>
      <div className="mb-6"><h1 className="text-xl font-semibold tracking-tight">Runs</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">Every step that finishes is written down. A run that stops is not lost work: resume it from the step that failed, or go back to an earlier step, change what it receives and replay from there.</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"><Kpi label="Runs" value={runs.length} /><Kpi label="Failed, can be resumed" value={failed} tone={failed ? "bad" : undefined} /><Kpi label="Waiting for a person" value={paused} tone={paused ? "warn" : undefined} sub="Nothing is spent while waiting" /><Kpi label="Not repeated" value={usd(saved)} sub={`${secs(savedMs)} of work read from checkpoints`} /></div>
      <Notice tone="info" title="Runs here are a sample">The runs are invented, and resuming or replaying one changes the sample in this browser only. In your own workspace the runtime reports a checkpoint after each step, and Agent OS keeps them.</Notice>
      {!run ? <div className="mt-5"><EmptyState icon={History} title="No runs yet" description="A run appears here when an agent starts one." /></div> : (
        <div className="grid lg:grid-cols-[340px_1fr] gap-5 items-start pt-5">
          <Card><ul className="divide-y divide-border">{runs.map((r) => (
            <li key={r.id}><button onClick={() => setSel(r.id)} aria-current={run.id === r.id} className={clsx("w-full text-left px-5 py-3.5 hover:bg-surface-subtle", run.id === r.id && "bg-surface-subtle")}>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium truncate">{r.title}</span><Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge></div>
              <div className="text-xs text-text-tertiary mt-0.5">{name(r.agentId)}, {ago(r.startedAt)}{r.parentRunId && <span>, replay of step {(r.forkedAtStep ?? 0) + 1}</span>}</div></button></li>))}</ul></Card>
          <Detail key={run.id} run={run} runs={runs} agent={name(run.agentId)} onRewind={setRewind} onOpen={setSel} />
        </div>
      )}
      {rewind && run && <Rewind run={run} step={rewind} onClose={() => setRewind(null)} onDone={(id) => { setRewind(null); setSel(id); }} />}
    </>
  );
}

function StepIcon({ s }: { s: RunStep }) {
  if (s.status === "error") return <XCircle size={18} className="text-status-down" aria-label="Failed" />;
  if (s.status === "waiting") return <Hourglass size={18} className="text-status-degraded" aria-label="Waiting" />;
  if (s.status === "pending") return <CircleDashed size={18} className="text-text-tertiary" aria-label="Not started" />;
  return <CheckCircle2 size={18} className="text-status-healthy" aria-label={s.status === "reused" ? "Read from a checkpoint" : "Finished"} />;
}

function Detail({ run, runs, agent, onRewind, onOpen }: { run: DurableRun; runs: DurableRun[]; agent: string; onRewind: (s: RunStep) => void; onOpen: (id: string) => void }) {
  const bad = failedStep(run), wait = waitingStep(run); const [fix, setFix] = useState(""); const [answer, setAnswer] = useState("");
  const kin = lineage(runs, run.id).filter((r) => r.id !== run.id); const parent = runs.find((r) => r.id === run.parentRunId);
  const diff = parent ? diffRuns(parent, run) : [];
  const doResume = () => { const r = durableRuns.resume(run.id, fix); r.ok ? toast(`Resumed. ${r.value.reused} ${r.value.reused === 1 ? "step" : "steps"} read from checkpoints, ${usd(r.value.savedUsd)} not spent again`, "success") : toast(r.error, "error"); };
  return (
    <div className="space-y-5">
      <Card><CardHeader title={run.title} subtitle={`${agent}, started ${ago(run.startedAt)} by ${run.trigger}, for ${run.behalfOf}`} action={<Badge tone={TONE[run.status]}>{LABEL[run.status]}</Badge>} />
        <CardBody className="space-y-4">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm"><div><dt className="text-xs text-text-tertiary">Steps</dt><dd>{run.steps.filter((s) => s.checkpointAt).length} of {run.steps.length} written down</dd></div><div><dt className="text-xs text-text-tertiary">Time</dt><dd>{secs(runMs(run))}</dd></div><div><dt className="text-xs text-text-tertiary">Cost</dt><dd>{usd(runCost(run))}</dd></div><div><dt className="text-xs text-text-tertiary">Resumed</dt><dd>{run.resumes === 0 ? "Never" : `${run.resumes} ${run.resumes === 1 ? "time" : "times"}`}</dd></div></dl>
          {run.saved && run.saved.steps > 0 && <Notice tone="ok" title={`${run.saved.steps} ${run.saved.steps === 1 ? "step was" : "steps were"} not run again`}>They were read from checkpoints, which saved {secs(run.saved.ms)} and {usd(run.saved.usd)}.</Notice>}
          {parent && <Notice tone="info" title={`Replay of step ${(run.forkedAtStep ?? 0) + 1} of ${parent.title}`}>{diff.length ? `The changed input changed ${diff.length} ${diff.length === 1 ? "step" : "steps"}: ${diff.map((d) => d.name).join(", ")}.` : "The input is the same, so every step gave the same result."} <button className="underline" onClick={() => onOpen(parent.id)}>Open the original run</button></Notice>}
          {bad && <Notice tone="bad" title={`Stopped at step ${bad.idx + 1}, ${bad.name}`}>{bad.error?.message} {bad.error?.transient ? "This kind of error often passes, so trying again can work." : "Trying again would fail the same way, so the step needs a corrected input."}</Notice>}
          {bad && <div className="flex flex-wrap items-end gap-3">{!bad.error?.transient && <div className="flex-1 min-w-[240px]"><Field label={`Corrected input for ${bad.name}`}><Input value={fix} onChange={(e) => setFix(e.target.value)} placeholder="order 4411" /></Field></div>}<Button variant="primary" onClick={doResume}><RotateCcw size={14} /> Resume from step {bad.idx + 1}</Button></div>}
          {wait && <div className="flex flex-wrap items-end gap-3"><div className="flex-1 min-w-[240px]"><Field label={`Answer for ${wait.name}`} hint="The run has been written down at the step before, and is waiting. Nothing is running or costing money."><Input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Approved" /></Field></div><Button variant="primary" onClick={() => { const r = durableRuns.release(run.id, answer); r.ok ? toast("The run carried on from where it waited", "success") : toast(r.error, "error"); }}>Carry on</Button></div>}
        </CardBody></Card>
      <Card><CardHeader title="Steps" subtitle="A filled square is a checkpoint. Go back to any finished step to try it with a different input." />
        <ol className="divide-y divide-border">{run.steps.map((s) => (
          <li key={s.idx} className="flex items-start gap-3 px-5 py-3.5 text-sm">
            <span className="pt-0.5"><StepIcon s={s} /></span>
            <div className="flex-1 min-w-0"><div className="flex flex-wrap items-center gap-x-2"><span className="font-medium">{s.idx + 1}. {s.name}</span><span className="text-xs text-text-tertiary">{s.kind}{s.attempt > 1 && `, tried ${s.attempt} times`}</span></div>
              <div className="text-xs text-text-tertiary mt-0.5 truncate">In: {s.input}</div>
              {s.output && <div className="text-xs text-text-secondary mt-0.5">Out: {s.output}</div>}
              <div className="flex items-center gap-1.5 text-xs text-text-tertiary mt-1"><Save size={12} className={s.checkpointAt ? "text-status-healthy" : ""} />{s.status === "reused" ? "Read from the checkpoint of the original run" : s.checkpointAt ? `Checkpoint ${clock(s.checkpointAt)}` : "No checkpoint yet"}</div></div>
            <div className="text-right text-xs text-text-tertiary tabular-nums shrink-0">{s.checkpointAt ? <><div>{secs(s.durMs)}</div><div>{usd(s.costUsd)}</div></> : null}</div>
            {s.checkpointAt && <Button variant="secondary" onClick={() => onRewind(s)}>Rewind here</Button>}
          </li>))}</ol></Card>
      {kin.length > 0 && <Card><CardHeader title="Related runs" subtitle="The runs this one was made from, and the replays made from it." /><ul className="divide-y divide-border">{kin.map((r) => <li key={r.id} className="px-5 py-3 text-sm flex items-center justify-between gap-3"><button className="underline text-left" onClick={() => onOpen(r.id)}>{r.title}{r.parentRunId ? `, replay from step ${(r.forkedAtStep ?? 0) + 1}` : ""}</button><Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge></li>)}</ul></Card>}
    </div>
  );
}

function Rewind({ run, step, onClose, onDone }: { run: DurableRun; step: RunStep; onClose: () => void; onDone: (id: string) => void }) {
  const [input, setInput] = useState(step.input); const [err, setErr] = useState("");
  return (
    <Modal open onClose={onClose} title={`Rewind to step ${step.idx + 1}, ${step.name}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => { const r = durableRuns.fork(run.id, step.idx, input); if (!r.ok) return setErr(r.error); toast(`Replayed as a new run. ${r.value.reused} ${r.value.reused === 1 ? "step" : "steps"} reused, ${r.value.rerun} run again, ${r.value.changed} changed`, "success"); onDone(r.value.run.id); }}>Replay from here</Button></>}>
      <div className="space-y-4"><p className="text-sm text-text-secondary">{step.idx === 0 ? "This is the first step, so nothing is read from a checkpoint. " : `The ${step.idx} earlier ${step.idx === 1 ? "step is" : "steps are"} read from their checkpoints and do not run again. `}This step and the ones after it run with the input below, as a new run. The original run is not changed.</p>
        <Field label="Input for this step"><Input autoFocus value={input} onChange={(e) => setInput(e.target.value)} /></Field>{err && <Notice tone="bad">{err}</Notice>}</div>
    </Modal>
  );
}
