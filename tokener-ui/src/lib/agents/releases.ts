import type { Agent } from "./types";
import type { EvalRun, EvalSuite } from "./evals";
import { rng } from "./sample";

/**
 * Release gates. A new agent version does not go to everyone at once. It goes through three checks, and any of them can stop it:
 *  1. The gate: the version is run through the agent's evaluation suite. A pass rate below the bar, or a case that passed before and fails now, blocks it.
 *  2. The canary: a small share of real traffic goes to the new version while the rest stays on the old one. The share grows in steps.
 *  3. The watch: at every step the new version's quality, cost and speed are compared with the old one. If any is worse than its limit,
 *     the release is rolled back by itself, with the reason written down.
 * A person can also roll back, or hold at the current share, at any time.
 */

export type Stage = "canary" | "promoted" | "rolled-back" | "blocked";
export type Limits = { /** The lowest pass rate on the suite that lets a version through the gate, 0 to 1. */ minPassRate: number; /** How far quality may fall against the old version, 0 to 1. */ maxQualityDrop: number; /** How much more a run may cost, as a fraction (0.2 is 20% more). */ maxCostRise: number; /** How much slower p95 may be, as a fraction. */ maxLatencyRise: number };
export const DEFAULT_LIMITS: Limits = { minPassRate: 0.8, maxQualityDrop: 0.03, maxCostRise: 0.2, maxLatencyRise: 0.25 };
export const STEPS = [5, 25, 50, 100] as const;
export type Metrics = { quality: number; costUsd: number; p95Ms: number; samples: number; /** How long this step had to run to see that many runs. */ watchHours?: number };
export type Behaviour = "same" | "better" | "worse-quality" | "costly" | "slow";
export const BEHAVIOURS: { id: Behaviour; label: string }[] = [
  { id: "same", label: "Behaves like the old version" }, { id: "better", label: "Slightly better" }, { id: "worse-quality", label: "Answers get worse" }, { id: "costly", label: "Costs more per run" }, { id: "slow", label: "Slower" },
];
export type Gate = { suiteId: string | null; runId: string | null; passRate: number | null; regressions: string[]; passed: boolean; reason: string };
export type Event = { at: string; kind: "started" | "gate" | "advanced" | "held" | "promoted" | "rolled-back"; by: "tok∑ner" | string; text: string };
export type Breach = { metric: "quality" | "cost" | "latency"; observed: number; baseline: number; limit: number; text: string };
export type Release = {
  id: string; agentId: string; from: string; to: string; startedAt: string; stage: Stage; /** Percent of traffic on the new version. */ share: number; held: boolean;
  limits: Limits; gate: Gate; baseline: Metrics; candidate: Metrics | null; behaviour: Behaviour; events: Event[]; reason?: string;
};
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
/** A step is judged once this many runs have gone to the new version. At a small share of a quiet agent that takes a long time. */
export const MIN_SAMPLES = 40;
/** A step that would need longer than this (a week) to collect enough runs is not worth waiting for, and the release says so instead. */
export const MAX_WATCH_H = 168;
/** Runs a day that go to the new version at a share of traffic. The baseline holds a week of runs. */
export const ratePerDay = (m: Metrics, share: number) => (m.samples / 7) * (share / 100);
/** How many hours a step needs at this share, at least a day so that daily patterns show. */
export const watchHours = (m: Metrics, share: number) => Math.max(24, (MIN_SAMPLES / Math.max(1e-9, ratePerDay(m, share))) * 24);

export function baselineOf(agent: Agent): Metrics {
  const days = agent.daily.slice(-7); const runs = days.reduce((n, d) => n + d.executions, 0) || 1;
  const cost = days.reduce((n, d) => n + d.costUsd, 0);
  const fail = days.reduce((n, d) => n + d.failures, 0);
  return { quality: Math.round((1 - fail / runs) * 1000) / 1000, costUsd: Math.max(0.001, cost / runs), p95Ms: agent.p95Ms || 3000, samples: runs };
}

/** Runs the gate: the newest eval run of the agent's suites, with the cases that passed in the run before and fail in this one. */
export function gateFor(agentId: string, suites: EvalSuite[], runs: EvalRun[], limits: Limits): Gate {
  const mine = suites.filter((s) => s.agentId === agentId);
  if (!mine.length) return { suiteId: null, runId: null, passRate: null, regressions: [], passed: false, reason: "This agent has no evaluation suite, so there is nothing to check the new version against. Add one in Evals." };
  const sorted = mine.flatMap((s) => runs.filter((r) => r.suiteId === s.id)).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const last = sorted.at(-1); if (!last) return { suiteId: mine[0].id, runId: null, passRate: null, regressions: [], passed: false, reason: "The suite has not been run. Run it on the new version first." };
  const before = sorted.filter((r) => r.suiteId === last.suiteId).at(-2);
  const regressions = before ? last.results.filter((c) => !c.pass && before.results.find((p) => p.caseId === c.caseId)?.pass).map((c) => c.caseId) : [];
  const passed = last.passRate >= limits.minPassRate && regressions.length === 0;
  const pct = Math.round(last.passRate * 100), bar = Math.round(limits.minPassRate * 100);
  const reason = last.passRate < limits.minPassRate ? `Pass rate ${pct}% is below the ${bar}% bar.` : regressions.length ? `${regressions.join(", ")} passed before and fail now.` : `Pass rate ${pct}% meets the ${bar}% bar and nothing regressed.`;
  return { suiteId: last.suiteId, runId: last.id, passRate: last.passRate, regressions, passed, reason };
}

export function startRelease(agent: Agent, to: string, gate: Gate, o: { id: string; limits?: Limits; behaviour?: Behaviour; now?: number }): Result<Release> {
  if (!to.trim()) return { ok: false, error: "Name the version to release." };
  if (to.trim() === agent.version) return { ok: false, error: `${agent.title} is already on ${agent.version}. Choose a new version.` };
  if (agent.state !== "active") return { ok: false, error: "Only an active agent can be released." };
  if (agent.control !== "governed") return { ok: false, error: "A release needs the agent to call through tok∑ner, so that traffic can be split and measured. This agent is not governed." };
  const now = new Date(o.now ?? Date.now()).toISOString(); const limits = o.limits ?? DEFAULT_LIMITS;
  const r: Release = { id: o.id, agentId: agent.id, from: agent.version, to: to.trim(), startedAt: now, stage: gate.passed ? "canary" : "blocked", share: gate.passed ? STEPS[0] : 0, held: false, limits, gate, baseline: baselineOf(agent), candidate: null, behaviour: o.behaviour ?? "same",
    events: [{ at: now, kind: "started", by: "tok∑ner", text: `Release of ${to.trim()} started.` }, { at: now, kind: "gate", by: "tok∑ner", text: gate.passed ? `Gate passed. ${gate.reason}` : `Blocked at the gate. ${gate.reason}` }], reason: gate.passed ? undefined : gate.reason };
  if (gate.passed) r.events.push({ at: now, kind: "advanced", by: "tok∑ner", text: `${STEPS[0]}% of traffic now goes to ${to.trim()}.` });
  return { ok: true, value: r };
}

/** What the new version measured at a share of traffic. More traffic means more runs and a steadier number. */
export function observe(r: Release, seed: number): Metrics {
  const rand = rng(seed); const base = r.baseline; const hours = watchHours(base, r.share); const samples = Math.max(MIN_SAMPLES, Math.round(ratePerDay(base, r.share) * (hours / 24)));
  const noise = (scale: number) => (rand() - 0.5) * 2 * scale / Math.sqrt(Math.max(1, samples / 100));
  const drift = { same: [0, 0, 0], better: [0.012, -0.05, -0.08], "worse-quality": [-0.07, 0.02, 0.03], costly: [0, 0.42, 0.05], slow: [0, 0.04, 0.55] }[r.behaviour];
  return { quality: Math.round(Math.min(1, base.quality + drift[0] + noise(0.012)) * 1000) / 1000, costUsd: Math.max(0.0001, base.costUsd * (1 + drift[1] + noise(0.05))), p95Ms: Math.round(base.p95Ms * (1 + drift[2] + noise(0.06))), samples, watchHours: Math.round(hours) };
}

/** Compares the new version's numbers with the old one's against the limits. An empty list means it is within bounds. */
export function breaches(r: Release, m: Metrics): Breach[] {
  const out: Breach[] = []; const b = r.baseline; const L = r.limits;
  if (b.quality - m.quality > L.maxQualityDrop) out.push({ metric: "quality", observed: m.quality, baseline: b.quality, limit: L.maxQualityDrop, text: `Quality fell from ${(b.quality * 100).toFixed(1)}% to ${(m.quality * 100).toFixed(1)}%, more than the ${(L.maxQualityDrop * 100).toFixed(0)} points allowed.` });
  const cost = m.costUsd / b.costUsd - 1; if (cost > L.maxCostRise) out.push({ metric: "cost", observed: m.costUsd, baseline: b.costUsd, limit: L.maxCostRise, text: `A run costs ${(cost * 100).toFixed(0)}% more, above the ${(L.maxCostRise * 100).toFixed(0)}% allowed.` });
  const lat = m.p95Ms / b.p95Ms - 1; if (lat > L.maxLatencyRise) out.push({ metric: "latency", observed: m.p95Ms, baseline: b.p95Ms, limit: L.maxLatencyRise, text: `p95 is ${(lat * 100).toFixed(0)}% slower, above the ${(L.maxLatencyRise * 100).toFixed(0)}% allowed.` });
  return out;
}

const ev = (r: Release, kind: Event["kind"], by: string, text: string, now: number): Release => ({ ...r, events: [...r.events, { at: new Date(now).toISOString(), kind, by, text }] });

/** Moves a canary on by one step: measures it at the current share, rolls it back if it is out of bounds, otherwise widens it, and promotes it at 100%. */
export function advance(r: Release, o: { seed: number; now?: number }): Result<Release> {
  const now = o.now ?? Date.now();
  if (r.stage !== "canary") return { ok: false, error: r.stage === "blocked" ? "This version did not pass the gate, so it never started." : "This release has finished." };
  if (r.held) return { ok: false, error: "The release is held. Resume it first." };
  const m = observe(r, o.seed); const next = { ...r, candidate: m };
  if ((m.watchHours ?? 0) > MAX_WATCH_H) return { ok: true, value: ev({ ...next, held: true }, "held", "tok∑ner", `Held at ${r.share}%. This agent gets about ${Math.round(r.baseline.samples / 7)} runs a day, so ${r.share}% of it would take about ${Math.round((m.watchHours ?? 0) / 24)} days to give ${MIN_SAMPLES} runs. Raise the share, or resume to wait.`, now) };
  const bad = breaches(r, m);
  if (bad.length) return { ok: true, value: ev({ ...next, stage: "rolled-back", share: 0, reason: bad.map((b) => b.text).join(" ") }, "rolled-back", "tok∑ner", `Rolled back by itself at ${r.share}%. ${bad.map((b) => b.text).join(" ")} All traffic is back on ${r.from}.`, now) };
  const i = STEPS.indexOf(r.share as (typeof STEPS)[number]);
  if (i === STEPS.length - 1 || i < 0) return { ok: true, value: ev({ ...next, stage: "promoted", share: 100, reason: undefined }, "promoted", "tok∑ner", `${r.to} is within every limit at 100%. It is now the version in use.`, now) };
  const to = STEPS[i + 1];
  return { ok: true, value: ev({ ...next, share: to }, "advanced", "tok∑ner", `Within every limit at ${r.share}% after ${m.samples} runs over ${Math.round((m.watchHours ?? 24) / 24 * 10) / 10 || 1} days. ${to}% of traffic now goes to ${r.to}.`, now) };
}

export function rollback(r: Release, by: string, why: string, now = Date.now()): Result<Release> {
  if (r.stage !== "canary") return { ok: false, error: "Only a release in progress can be rolled back." };
  const text = why.trim() || "Rolled back by a person.";
  return { ok: true, value: ev({ ...r, stage: "rolled-back", share: 0, held: false, reason: text }, "rolled-back", by, `${text} All traffic is back on ${r.from}.`, now) };
}
export function hold(r: Release, by: string, on: boolean, now = Date.now()): Release {
  return r.stage !== "canary" ? r : ev({ ...r, held: on }, "held", by, on ? `Held at ${r.share}%. The share will not grow until it is resumed.` : `Resumed at ${r.share}%.`, now);
}

export function sampleReleases(agents: Agent[], now = Date.now()): Release[] {
  const D = 86_400_000; const mk = (id: string, agentId: string, to: string, startedAgo: number, patch: Partial<Release>, events: [number, Event["kind"], string, string][]): Release | null => {
    const a = agents.find((x) => x.id === agentId); if (!a) return null; const b = baselineOf(a);
    const g: Gate = { suiteId: null, runId: null, passRate: 0.9, regressions: [], passed: true, reason: "Pass rate 90% meets the 80% bar and nothing regressed." };
    return { id, agentId, from: patch.from ?? a.version, to, startedAt: new Date(now - startedAgo).toISOString(), stage: "canary", share: 5, held: false, limits: DEFAULT_LIMITS, gate: g, baseline: b, candidate: null, behaviour: "same", ...patch,
      events: events.map(([ago, kind, by, text]) => ({ at: new Date(now - ago).toISOString(), kind, by, text })) };
  };
  const m = (a: Agent | undefined, q: number, c: number, l: number, samples: number): Metrics | null => { if (!a) return null; const b = baselineOf(a); return { quality: Math.round((b.quality + q) * 1000) / 1000, costUsd: b.costUsd * (1 + c), p95Ms: Math.round(b.p95Ms * (1 + l)), samples }; };
  const by = (id: string) => agents.find((a) => a.id === id);
  return [
    mk("rel_a1", "agt_05", by("agt_05")?.version ?? "1.2.3", 6 * D, { from: (by("agt_05")?.version ?? "1.2.3").replace(/\d+$/, (m) => String(Math.max(0, Number(m) - 1))), stage: "promoted", share: 100, candidate: m(by("agt_05"), 0.004, -0.03, -0.02, 410) }, [[6 * D, "started", "tok∑ner", "Release started."], [6 * D, "gate", "tok∑ner", "Gate passed. Pass rate 90% meets the 80% bar and nothing regressed."], [6 * D, "advanced", "tok∑ner", "5% of traffic goes to the new version."], [5 * D, "advanced", "tok∑ner", "Within every limit at 5%. 25% of traffic now goes to the new version."], [4 * D, "advanced", "tok∑ner", "Within every limit at 25%. 50% of traffic now goes to the new version."], [3 * D, "advanced", "tok∑ner", "Within every limit at 50%. 100% of traffic now goes to the new version."], [2 * D, "promoted", "tok∑ner", "Within every limit at 100%. It is now the version in use."]]),
    mk("rel_a2", "agt_01", "1.5.0", 2 * 3_600_000, { share: 25, candidate: m(by("agt_01"), 0.006, 0.04, 0.05, 520) }, [[2 * 3_600_000, "started", "tok∑ner", "Release started."], [2 * 3_600_000, "gate", "tok∑ner", "Gate passed. Pass rate 90% meets the 80% bar and nothing regressed."], [2 * 3_600_000, "advanced", "tok∑ner", "5% of traffic goes to the new version."], [3_600_000, "advanced", "tok∑ner", "Within every limit at 5%. 25% of traffic now goes to the new version."]]),
    mk("rel_a3", "agt_02", "1.0.0", 3 * D, { stage: "rolled-back", share: 0, candidate: m(by("agt_02"), -0.002, 0.38, 0.06, 320), reason: "A run costs 38% more, above the 20% allowed." }, [[3 * D, "started", "tok∑ner", "Release started."], [3 * D, "gate", "tok∑ner", "Gate passed. Pass rate 90% meets the 80% bar and nothing regressed."], [3 * D, "advanced", "tok∑ner", "5% of traffic goes to the new version."], [3 * D - 5_000_000, "advanced", "tok∑ner", "Within every limit at 5%. 25% of traffic now goes to the new version."], [3 * D - 11_000_000, "rolled-back", "tok∑ner", "Rolled back by itself at 25%. A run costs 38% more, above the 20% allowed. All traffic is back on the old version."]]),
    mk("rel_a4", "agt_03", "2.2.0", D, { stage: "blocked", share: 0, gate: { suiteId: "evs_03", runId: null, passRate: 0, regressions: [], passed: false, reason: "Pass rate 0% is below the 80% bar." }, reason: "Pass rate 0% is below the 80% bar." }, [[D, "started", "tok∑ner", "Release started."], [D, "gate", "tok∑ner", "Blocked at the gate. Pass rate 0% is below the 80% bar."]]),
  ].filter((r): r is Release => !!r);
}
