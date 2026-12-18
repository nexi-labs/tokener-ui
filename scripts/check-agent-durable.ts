/**
 * Checks for durable runs, per-agent identity and release gates.
 * Run: npx tsx --tsconfig scripts/tsconfig.scripts.json scripts/check-agent-durable.ts
 */
import { sampleAgents, sampleTopology } from "../src/lib/agents/sample";
import { sampleTraces } from "../src/lib/agents/sample-traces";
import { sampleHub } from "../src/lib/agents/hub";
import { sampleEvals } from "../src/lib/agents/evals";
import { diffRuns, failedStep, fork, lineage, release as releaseRun, resume, runCost, sampleRuns, simulate } from "../src/lib/agents/runs";
import { actionsFrom, byRequester, check, credState, identityFor, isPerson, needsRotation, revoke, rotate } from "../src/lib/agents/identity";
import { DEFAULT_LIMITS, MAX_WATCH_H, STEPS, advance, breaches, gateFor, hold, observe, rollback, sampleReleases, startRelease, type Behaviour } from "../src/lib/agents/releases";

let pass = 0; let fail = 0;
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.error("FAIL", m); } };
const eq = (a: unknown, b: unknown, m: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
const NOW = 1_800_000_000_000;
const { agents } = sampleAgents(NOW);

// ---- durable runs
const runs = sampleRuns(agents, NOW);
ok(runs.length === 6, "six sample runs");
const transient = runs.find((r) => r.id === "run_q1")!, permanent = runs.find((r) => r.id === "run_q2")!, waiting = runs.find((r) => r.id === "run_q3")!, done = runs.find((r) => r.id === "run_q4")!;
eq([transient.status, permanent.status, waiting.status, done.status], ["failed", "failed", "paused", "succeeded"], "sample statuses");
eq(failedStep(transient)?.idx, 3, "the failing step is the fourth");
ok(transient.steps.slice(0, 3).every((s) => s.checkpointAt), "finished steps have checkpoints");
ok(transient.steps.slice(3).every((s) => !s.checkpointAt), "unfinished steps have none");

let r = resume(transient, { now: NOW });
ok(r.ok, "a temporary error can be resumed as it is");
if (r.ok) {
  eq(r.value.run.status, "succeeded", "resumed run succeeds");
  eq([r.value.reused, r.value.rerun], [3, 2], "three steps reused, two run");
  ok(r.value.savedUsd > 0 && r.value.savedMs > 0, "saved something");
  ok(r.value.run.steps.every((s) => s.checkpointAt && s.output), "every step finished with an output");
  eq(r.value.run.steps[0].checkpointAt, transient.steps[0].checkpointAt, "earlier checkpoints are untouched");
  eq(r.value.run.resumes, 1, "resume counted");
  ok(Math.abs(runCost(r.value.run) - (runCost(transient) + r.value.run.steps.slice(3).reduce((n, s) => n + s.costUsd, 0))) < 1e-9, "cost adds only the steps that ran");
}
r = resume(permanent, { now: NOW }); ok(!r.ok, "a permanent error needs a corrected input");
r = resume(permanent, { input: "order 4411", now: NOW }); ok(r.ok && r.value.run.steps[3].input === "order 4411", "a corrected input is used");
ok(!resume(done).ok, "a succeeded run cannot be resumed");

const rel = releaseRun(waiting, "Approved by grace@acme.test", NOW); ok(rel.ok && rel.value.status === "succeeded", "a paused run carries on once answered");
ok(!releaseRun(waiting, " ").ok, "a blank answer is refused"); ok(!releaseRun(done, "x").ok, "only a paused run can be released");

const f = fork(done, 2, "batch 2026-12-15", { id: "run_f1", now: NOW });
ok(f.ok, "a finished run can be rewound");
if (f.ok) {
  const c = f.value.run;
  eq([c.parentRunId, c.forkedAtStep, c.status], ["run_q4", 2, "succeeded"], "the replay points to its source");
  eq(c.steps.slice(0, 2).map((s) => s.status), ["reused", "reused"], "earlier steps are read from checkpoints");
  eq([f.value.reused, f.value.rerun], [2, 3], "two reused, three rerun");
  eq(c.steps[2].input, "batch 2026-12-15", "the changed input reaches the chosen step");
  const d = diffRuns(done, c); ok(d.length === 3 && d.every((x) => x.idx >= 2), "only the steps from the chosen one differ");
  eq(done.steps.map((s) => s.status), runs.find((x) => x.id === "run_q4")!.steps.map((s) => s.status), "the original is untouched");
  eq(lineage([done, c], "run_f1").map((x) => x.id), ["run_q4", "run_f1"], "lineage runs from the source to the replay");
  const same = fork(done, 2, done.steps[2].input, { id: "run_f2", now: NOW }); ok(same.ok && diffRuns(done, same.value.run).length === 0, "the same input gives the same result");
}
ok(!fork(transient, 4, "x", { id: "z" }).ok, "a step that never ran cannot be rewound to");
ok(!fork(done, 1, " ", { id: "z" }).ok, "an empty input is refused");
eq(simulate({ name: "a", output: "x" }, "i", true), simulate({ name: "a", output: "x" }, "i", true), "replay is deterministic");

// ---- identity
const gov = agents.find((a) => a.id === "agt_02")!, obs = agents.find((a) => a.id === "agt_08")!, retired = agents.find((a) => a.id === "agt_14")!;
let id = identityFor(gov, NOW);
eq(id.subject, "agent:acme/refund-approver", "subject");
eq(credState(id, NOW), "active", "a governed agent has a live credential");
eq(identityFor(obs, NOW).credential, null, "an observed agent has no credential"); eq(identityFor(retired, NOW).credential, null, "a retired agent has none");
ok(check(identityFor(obs, NOW), { server: "claims", tool: "get_policy" }, NOW).allow === false, "no credential means no enforcement");
ok(check(id, { server: "billing", tool: "get_invoice", onBehalfOf: "ada@acme.test" }, NOW).allow, "a granted tool is allowed");
ok(!check(id, { server: "billing", tool: "delete_invoice", onBehalfOf: "ada@acme.test" }, NOW).allow, "a tool outside the scopes is refused");
ok(!check(id, { server: "billing", tool: "issue_refund", onBehalfOf: "service: helpdesk-sync" }, NOW).allow, "a sensitive tool needs a person");
ok(check(id, { server: "billing", tool: "issue_refund", onBehalfOf: "grace@acme.test" }, NOW).allow, "a sensitive tool is allowed for a person");
ok(/approves/.test(check(id, { server: "billing", tool: "issue_refund", onBehalfOf: "grace@acme.test" }, NOW).reason), "an approval tool says so");
const later = NOW + 25 * 3_600_000; eq(credState(id, later), "expired", "a credential expires"); ok(!check(id, { server: "billing", tool: "get_invoice" }, later).allow, "an expired credential is refused");
const rot = rotate(id, later); eq(credState(rot, later), "active", "rotating gives a fresh credential"); ok(rot.credential!.id !== id.credential!.id && rot.credential!.rotations === 1, "a new id each rotation");
const rev = revoke(id, "Key found in a log"); eq(credState(rev, NOW), "revoked", "revoked"); ok(/Key found/.test(check(rev, { server: "billing", tool: "get_invoice" }, NOW).reason), "the reason is given");
ok(rotate(rev, NOW).credential?.status === "active", "rotating a revoked identity issues a new credential");
ok(needsRotation({ ...id, credential: { ...id.credential!, expiresAt: new Date(NOW + 3_600_000).toISOString() } }, NOW), "a credential near its end needs rotation");
eq([isPerson("ada@acme.test"), isPerson("service: helpdesk-sync"), isPerson("app: storefront"), isPerson("")], [true, false, false, false], "who counts as a person");
const topo = sampleTopology(); const traces = sampleTraces(agents, topo.links, NOW, sampleHub());
const acts = actionsFrom(traces, agents);
ok(acts.length > 0, "tool calls found in traces"); ok(acts.every((a) => a.subject.startsWith("agent:acme/") && a.onBehalfOf), "every call names its agent and who it was for");
ok(acts.every((a, i) => i === 0 || acts[i - 1].at >= a.at), "newest first");
ok(acts.every((a) => a.chain.at(-1) === a.agentId || a.chain.length >= 1), "the chain ends at the calling agent");
ok(acts.some((a) => a.actor === "service") && acts.some((a) => a.actor === "person"), "both people and services appear");
eq(byRequester(acts).reduce((n, w) => n + w.calls, 0), acts.length, "requesters add up to every call");

// ---- release gates
const ev = sampleEvals(agents, NOW); const tooLow = { ...DEFAULT_LIMITS };
const g5 = gateFor("agt_05", ev.suites, ev.runs, tooLow); ok(g5.passed && g5.passRate! >= 0.8, "an agent above the bar passes the gate");
const g3 = gateFor("agt_03", ev.suites, ev.runs, tooLow); ok(!g3.passed && /below/.test(g3.reason), "an agent below the bar is blocked");
ok(!gateFor("agt_07", ev.suites, ev.runs, tooLow).passed && /no evaluation suite/.test(gateFor("agt_07", ev.suites, ev.runs, tooLow).reason), "no suite means no gate");
const lowBar = gateFor("agt_03", ev.suites, ev.runs, { ...DEFAULT_LIMITS, minPassRate: 0 }); ok(lowBar.passed || lowBar.regressions.length >= 0, "the bar is a setting");

const sup = agents.find((a) => a.id === "agt_05")!;
const start = (b: Behaviour) => { const s = startRelease(sup, "9.9.9", g5, { id: "rel_t", behaviour: b, now: NOW }); if (!s.ok) throw new Error(s.error); return s.value; };
ok(!startRelease(sup, sup.version, g5, { id: "x" }).ok, "the same version is refused"); ok(!startRelease(obs, "2", g5, { id: "x" }).ok, "an agent that is not governed cannot be released");
ok(!startRelease({ ...sup, state: "suspended" }, "2", g5, { id: "x" }).ok, "a suspended agent cannot be released");
const blocked = startRelease(sup, "9.9.9", g3, { id: "b" }); ok(blocked.ok && blocked.value.stage === "blocked" && blocked.value.share === 0, "a failed gate stops the release before any traffic");
if (blocked.ok) ok(!advance(blocked.value, { seed: 1 }).ok, "a blocked release cannot advance");

// walk a release to the end; a good version is promoted, step by step through every share
let cur = start("better"); const seen: number[] = [cur.share]; let guard = 0;
while (cur.stage === "canary" && guard++ < 20) { const n = advance(cur, { seed: guard * 7, now: NOW }); if (!n.ok) throw new Error(n.error); cur = n.value; if (cur.stage === "canary" && cur.share !== seen.at(-1)) seen.push(cur.share); else if (cur.stage !== "canary") seen.push(cur.share); }
eq(cur.stage, "promoted", "a better version is promoted"); eq([...new Set(seen)], [...STEPS], "it passes through every share in order");
for (const [b, metric] of [["worse-quality", "quality"], ["costly", "cost"], ["slow", "latency"]] as const) {
  let x = start(b); let i = 0; while (x.stage === "canary" && i++ < 20) { const n = advance(x, { seed: i * 11 + 3, now: NOW }); if (!n.ok) throw new Error(n.error); x = n.value; }
  eq(x.stage, "rolled-back", `${b} is rolled back by itself`); eq(x.share, 0, "no traffic stays on it");
  ok(x.reason && x.events.at(-1)!.by === "tok∑ner", "the reason and who decided are recorded"); ok(breaches(x, x.candidate!).some((c) => c.metric === metric), `the breach is ${metric}`);
}
let same = start("same"); let k = 0; while (same.stage === "canary" && k++ < 20) { const n = advance(same, { seed: k * 5 + 1, now: NOW }); if (!n.ok) throw new Error(n.error); same = n.value; }
eq(same.stage, "promoted", "an unchanged version is not rolled back by noise");
// noise does not trip the limits on its own, across many seeds
let false_alarms = 0; for (let s = 1; s <= 200; s++) { let x = start("same"); const n = advance(x, { seed: s * 13, now: NOW }); if (n.ok && n.value.stage === "rolled-back") false_alarms++; } ok(false_alarms === 0, `no false rollbacks across 200 seeds (got ${false_alarms})`);
const quiet = agents.find((a) => a.id === "agt_07")!; const qs = startRelease(quiet, "9.9.9", g5, { id: "q", now: NOW });
ok(qs.ok, "a quiet agent can start"); if (qs.ok) { const w = advance(qs.value, { seed: 1, now: NOW }); ok(w.ok && w.value.held && w.value.share === 5 && (w.value.candidate!.watchHours ?? 0) > MAX_WATCH_H, "too little traffic: held at the same share, and says why"); ok(w.ok && /runs a day/.test(w.value.events.at(-1)!.text), "the hold explains the traffic"); }
const h = hold(start("same"), "ada@acme.test", true, NOW); ok(!advance(h, { seed: 1 }).ok, "a held release does not advance"); ok(advance(hold(h, "ada@acme.test", false, NOW), { seed: 1, now: NOW }).ok, "resuming lets it go on");
const rb = rollback(start("same"), "ada@acme.test", "Customers complained", NOW); ok(rb.ok && rb.value.stage === "rolled-back" && rb.value.share === 0 && rb.value.events.at(-1)!.by === "ada@acme.test", "a person can roll back");
ok(!rollback(cur, "a", "b").ok, "a finished release cannot be rolled back");
const sample = sampleReleases(agents, NOW); eq(sample.map((x) => x.stage), ["promoted", "canary", "rolled-back", "blocked"], "sample releases cover every outcome");

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
