import type { Agent, StepKind } from "./types";
import { hash32 } from "./observe";

/**
 * Durable runs. A run is a list of steps, and every step that finishes is written down (a checkpoint) with what it received and what it produced.
 * Because of that a run that stops is not lost work:
 *  - Resume starts again at the step that failed. Earlier steps are read back from their checkpoints, so they cost no time and no money.
 *  - Rewind and replay goes back to any earlier step, lets you change what it receives, and runs from there as a new run that points to the one it came from.
 * A run also pauses at a step that waits for a person. Nothing is spent while it waits, and it carries on from the same place.
 */

export type StepStatus = "ok" | "error" | "waiting" | "reused" | "pending";
export type RunStep = {
  idx: number; name: string; kind: StepKind; agentId: string; status: StepStatus; input: string; output: string; durMs: number; costUsd: number;
  /** How many times this step has been tried. */
  attempt: number;
  /** When the result was written down. Null for a step that has not finished. */
  checkpointAt: string | null;
  /** For a failed step: what went wrong, and whether trying again can help. */
  error?: { message: string; transient: boolean };
};
export type RunStatus = "succeeded" | "failed" | "paused" | "running";
export type DurableRun = {
  id: string; agentId: string; title: string; startedAt: string; status: RunStatus; trigger: string; behalfOf: string; steps: RunStep[];
  /** Set on a run made by rewinding another one. */
  parentRunId?: string; forkedAtStep?: number;
  /** How many times the run was resumed after a failure. */
  resumes: number;
  /** What the last resume or replay did not have to repeat. */
  saved?: { steps: number; ms: number; usd: number };
};
export type Outcome = { run: DurableRun; reused: number; rerun: number; savedMs: number; savedUsd: number };
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

type Tpl = { title: string; trigger: string; behalfOf: string; steps: [name: string, kind: StepKind, input: string, output: string, durMs: number, usd: number][] };
const TEMPLATES: Record<string, Tpl> = {
  agt_01: { title: "Ticket 4411: duplicate charge", trigger: "Helpdesk webhook", behalfOf: "ada@acme.test", steps: [
    ["Read the ticket", "tool", "ticket 4411", "Customer says order 4411 was charged twice.", 420, 0], ["Classify", "llm", "Customer says order 4411 was charged twice.", "billing.duplicate_charge", 1900, 0.006],
    ["Look up the invoice", "mcp", "order 4411", "Two charges of 59.00 USD, 4 minutes apart.", 700, 0], ["Draft a reply", "llm", "billing.duplicate_charge + invoice", "Draft: apology, refund started, 3 to 5 days.", 3100, 0.011], ["Check the draft for personal data", "guardrail", "Draft", "Clean", 380, 0.001] ] },
  agt_02: { title: "Refund request for invoice 7120", trigger: "Approval queue", behalfOf: "grace@acme.test", steps: [
    ["Read the request", "tool", "refund 7120", "Refund 240.00 USD, reason: service outage.", 350, 0], ["Check the refund policy", "retrieval", "outage refunds", "Policy 4.2: full refund up to 30 days.", 900, 0.002],
    ["Check the customer", "mcp", "customer 8841", "Good standing, 3 years.", 640, 0], ["Wait for a person", "guardrail", "Refund over 200.00 USD", "Approved by grace@acme.test", 52000, 0], ["Issue the refund", "mcp", "refund 240.00 USD", "Refund r_5521 created.", 980, 0] ] },
  agt_03: { title: "Review: supply agreement, Orion Ltd", trigger: "Upload", behalfOf: "linus@acme.test", steps: [
    ["Split into clauses", "tool", "contract.pdf, 42 pages", "118 clauses", 2400, 0.004], ["Find risky clauses", "llm", "118 clauses", "9 flagged", 9200, 0.082], ["Compare with the playbook", "retrieval", "9 flagged", "6 differ from the playbook", 1500, 0.003],
    ["Write redlines", "llm", "6 differences", "6 redlines with reasons", 11800, 0.094], ["Save the review", "tool", "6 redlines", "Saved as review 311.", 450, 0] ] },
  agt_05: { title: "Match batch 2026-12-14", trigger: "Schedule", behalfOf: "service: helpdesk-sync", steps: [
    ["Load invoices", "tool", "batch 2026-12-14", "212 invoices", 1300, 0], ["Load purchase orders", "mcp", "batch 2026-12-14", "198 orders", 1700, 0], ["Match lines", "llm", "212 invoices + 198 orders", "190 matched, 22 left", 8400, 0.061],
    ["Explain the 22 left", "llm", "22 unmatched", "22 notes", 6100, 0.044], ["Post the result", "mcp", "190 matches", "Posted.", 900, 0] ] },
  agt_15: { title: "Claim 55-0192: water damage", trigger: "Claims inbox", behalfOf: "ada@acme.test", steps: [
    ["Read the claim form", "tool", "claim 55-0192", "Water damage, kitchen, 4 photos.", 600, 0.003], ["Read the photos", "llm", "4 photos", "Damage consistent with a burst pipe.", 7200, 0.071], ["Check the policy", "retrieval", "policy 8801", "Water damage is covered, 250 USD excess.", 1100, 0.002],
    ["Estimate the cost", "llm", "photos + policy", "Estimate 3,900 USD.", 5400, 0.038], ["Write the decision letter", "llm", "estimate + policy", "Letter drafted.", 4800, 0.032] ] },
};

const ago = (now: number, ms: number) => new Date(now - ms).toISOString();
function build(id: string, agentId: string, now: number, startedMsAgo: number, doneTo: number, tail: "ok" | "fail-transient" | "fail-permanent" | "waiting"): DurableRun {
  const t = TEMPLATES[agentId]; let at = now - startedMsAgo;
  const steps: RunStep[] = t.steps.map(([name, kind, input, output, durMs, usd], idx) => {
    const done = idx < doneTo; at += durMs;
    return { idx, name, kind, agentId, status: done ? "ok" : "pending", input, output: done ? output : "", durMs: done ? durMs : 0, costUsd: done ? usd : 0, attempt: done ? 1 : 0, checkpointAt: done ? new Date(at).toISOString() : null };
  });
  let status: RunStatus = "succeeded";
  if (tail !== "ok") {
    const s = steps[doneTo];
    if (tail === "waiting") { s.status = "waiting"; s.attempt = 1; status = "paused"; }
    else { s.status = "error"; s.attempt = 1; s.durMs = 800; s.error = tail === "fail-transient" ? { message: "The model did not answer within 30 s while writing the draft.", transient: true } : { message: "The step received a value it cannot use: the order number is missing.", transient: false }; status = "failed"; }
  }
  return { id, agentId, title: t.title, startedAt: ago(now, startedMsAgo), status, trigger: t.trigger, behalfOf: t.behalfOf, steps, resumes: 0 };
}

export function sampleRuns(agents: Agent[], now = Date.now()): DurableRun[] {
  const have = new Set(agents.map((a) => a.id)); const H = 3_600_000;
  const list: DurableRun[] = [
    build("run_q1", "agt_01", now, 26 * 60_000, 3, "fail-transient"), build("run_q2", "agt_03", now, 2 * H, 3, "fail-permanent"), build("run_q3", "agt_02", now, 40 * 60_000, 3, "waiting"),
    build("run_q4", "agt_05", now, 5 * H, 5, "ok"), build("run_q5", "agt_15", now, 9 * H, 5, "ok"), build("run_q6", "agt_01", now, 7 * H, 5, "ok"),
  ];
  return list.filter((r) => have.has(r.agentId));
}

/** What a step produces for an input. The same input always gives the same output, so a replay can be compared with the run it came from. */
export function simulate(step: Pick<RunStep, "name" | "output">, input: string, changed: boolean): string {
  if (!changed) return step.output;
  const code = hash32(`${step.name}|${input}`).toString(36).slice(0, 5);
  return `${step.output.replace(/\s*\[[0-9a-z]{5}\]$/, "")} [${code}]`;
}

const total = (steps: RunStep[], f: (s: RunStep) => number) => steps.reduce((n, s) => n + f(s), 0);
export const runCost = (r: DurableRun) => total(r.steps, (s) => s.costUsd);
export const runMs = (r: DurableRun) => total(r.steps, (s) => s.durMs);
export const failedStep = (r: DurableRun) => r.steps.find((s) => s.status === "error");
export const waitingStep = (r: DurableRun) => r.steps.find((s) => s.status === "waiting");
export const lastCheckpoint = (r: DurableRun) => [...r.steps].reverse().find((s) => s.checkpointAt);

const tpl = (run: DurableRun, i: number) => TEMPLATES[run.agentId]?.steps[i];
/** The output a step normally gives, before any change of input. */
const baseOf = (run: DurableRun, s: RunStep) => tpl(run, s.idx)?.[3] ?? s.output;

/** Marks the steps from one index on as finished, one after the other, each with the time and cost it normally takes. */
function complete(run: DurableRun, steps: RunStep[], from: number, now: number): RunStep[] {
  let t = now;
  return steps.map((s) => {
    if (s.idx < from) return s;
    const tp = tpl(run, s.idx); const dur = tp?.[4] ?? (s.durMs || 1000); t += dur;
    return { ...s, status: "ok" as StepStatus, attempt: s.attempt + 1, output: s.output || baseOf(run, s), durMs: dur, costUsd: tp?.[5] ?? s.costUsd, checkpointAt: new Date(Math.min(now, t)).toISOString(), error: undefined };
  });
}

/**
 * Resume a failed run. A temporary error (a timeout, a rate limit) is tried again as it is. A permanent one needs a corrected input for the failed step,
 * because trying the same thing would fail the same way. Steps before the failure are not run again.
 */
export function resume(run: DurableRun, opts: { input?: string; now?: number } = {}): Result<Outcome> {
  const now = opts.now ?? Date.now(); const bad = failedStep(run);
  if (run.status !== "failed" || !bad) return { ok: false, error: "Only a failed run can be resumed." };
  const fix = opts.input?.trim();
  if (!bad.error?.transient && !fix) return { ok: false, error: "This step failed for a reason that trying again will not change. Give it a corrected input first." };
  const start = run.steps.map((s) => (s.idx === bad.idx && fix ? { ...s, input: fix, output: simulate({ name: s.name, output: baseOf(run, s) }, fix, true) } : s));
  const steps = complete(run, start, bad.idx, now); const before = run.steps.slice(0, bad.idx);
  const saved = { steps: before.length, ms: total(before, (s) => s.durMs), usd: total(before, (s) => s.costUsd) };
  return { ok: true, value: { run: { ...run, steps, status: "succeeded", resumes: run.resumes + 1, saved }, reused: before.length, rerun: run.steps.length - before.length, savedMs: saved.ms, savedUsd: saved.usd } };
}

/** Carry on a run that was waiting for a person. The step that waited is given its answer, and the run goes on from there. */
export function release(run: DurableRun, answer: string, now = Date.now()): Result<DurableRun> {
  const w = waitingStep(run);
  if (run.status !== "paused" || !w) return { ok: false, error: "This run is not waiting for anyone." };
  if (!answer.trim()) return { ok: false, error: "Write the answer the step was waiting for." };
  const steps = run.steps.map((s) => (s.idx === w.idx ? { ...s, output: answer.trim(), attempt: 0 } : s));
  return { ok: true, value: { ...run, steps: complete(run, steps, w.idx, now), status: "succeeded" } };
}

/**
 * Rewind to a step, change what it receives and run from there. The original run is untouched. The new run keeps the steps before the chosen one
 * as they were (read from their checkpoints) and runs the rest again, so what changed shows up as a difference between the two runs.
 */
export function fork(run: DurableRun, fromIdx: number, input: string, opts: { id: string; now?: number }): Result<Outcome> {
  const now = opts.now ?? Date.now(); const at = run.steps[fromIdx];
  if (!at || !at.checkpointAt) return { ok: false, error: "Pick a step that finished. A step that never ran has no checkpoint to go back to." };
  if (!input.trim()) return { ok: false, error: "Write the input the step should receive." };
  if (run.steps.slice(0, fromIdx).some((s) => !s.checkpointAt)) return { ok: false, error: "An earlier step has no checkpoint, so the run cannot be rebuilt up to here." };
  const kept = run.steps.slice(0, fromIdx).map((s) => ({ ...s, status: "reused" as StepStatus }));
  const changed = input.trim() !== at.input; let prev = ""; let t = now;
  const rest = run.steps.slice(fromIdx).map((s) => {
    const first = s.idx === fromIdx; const inp = first ? input.trim() : prev; const tp = tpl(run, s.idx);
    const out = simulate({ name: s.name, output: baseOf(run, s) }, inp, changed); prev = `${s.name}: ${out}`; t += tp?.[4] ?? (s.durMs || 1000);
    return { ...s, status: "ok" as StepStatus, input: inp, output: out, attempt: 1, durMs: tp?.[4] ?? s.durMs, costUsd: tp?.[5] ?? s.costUsd, checkpointAt: new Date(Math.min(now, t)).toISOString(), error: undefined };
  });
  const savedMs = total(kept, (s) => s.durMs), savedUsd = total(kept, (s) => s.costUsd);
  const child: DurableRun = { ...run, id: opts.id, startedAt: new Date(now).toISOString(), status: "succeeded", steps: [...kept, ...rest], parentRunId: run.id, forkedAtStep: fromIdx, resumes: 0, saved: { steps: kept.length, ms: savedMs, usd: savedUsd } };
  return { ok: true, value: { run: child, reused: kept.length, rerun: rest.length, savedMs, savedUsd } };
}

/** The steps whose output differs between a run and the run made from it. */
export function diffRuns(a: DurableRun, b: DurableRun): { idx: number; name: string; before: string; after: string }[] {
  return a.steps.flatMap((s, i) => (b.steps[i] && b.steps[i].output !== s.output ? [{ idx: i, name: s.name, before: s.output, after: b.steps[i].output }] : []));
}

/** The run a replay came from, its own replays, and so on, oldest first. */
export function lineage(runs: DurableRun[], id: string): DurableRun[] {
  const by = new Map(runs.map((r) => [r.id, r])); const up: DurableRun[] = []; let cur = by.get(id);
  while (cur) { up.unshift(cur); cur = cur.parentRunId ? by.get(cur.parentRunId) : undefined; }
  const down = (pid: string): DurableRun[] => runs.filter((r) => r.parentRunId === pid).flatMap((r) => [r, ...down(r.id)]);
  return [...up, ...down(id)];
}
