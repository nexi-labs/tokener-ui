"use client";

import { useSyncExternalStore } from "react";
import { agentsNow, type Result } from "./store";
import { diffRuns, fork, release as releaseRun, resume, sampleRuns, type DurableRun, type Outcome } from "./runs";
import { identityFor, revoke, rotate, type Identity } from "./identity";
import { DEFAULT_LIMITS, advance, gateFor, hold, rollback, sampleReleases, startRelease, type Behaviour, type Limits, type Release } from "./releases";

/**
 * In memory store behind durable runs, per-agent identity and release gates in the sample workspace. Like the rest of the Agent OS sample it lives in this
 * browser tab and starts again from the sample on reload, or when the sample data is reset. These screens read from the service only once it provides them.
 */
type State = { runs: DurableRun[]; identities: Record<string, Identity>; releases: Release[] };
let state: State | null = null; let seq = 100; let tick = 1;
const listeners = new Set<() => void>();
const init = (): State => { const { agents } = agentsNow(); return { runs: sampleRuns(agents), identities: {}, releases: sampleReleases(agents) }; };
const get = (): State => (state ??= init());
const set = (p: Partial<State>) => { state = { ...get(), ...p }; listeners.forEach((l) => l()); };
const nid = (p: string) => `${p}_${(++seq).toString(36)}`;
export const useDurable = (): State => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, get, get);
export const resetDurable = () => { state = init(); listeners.forEach((l) => l()); };
const ME = "You";

export const durableRuns = {
  resume(id: string, input?: string): Result<Outcome> {
    const run = get().runs.find((r) => r.id === id); if (!run) return { ok: false, error: "Run not found." };
    const r = resume(run, { input }); if (!r.ok) return r;
    set({ runs: get().runs.map((x) => (x.id === id ? r.value.run : x)) }); return { ok: true, value: r.value };
  },
  release(id: string, answer: string): Result<DurableRun> {
    const run = get().runs.find((r) => r.id === id); if (!run) return { ok: false, error: "Run not found." };
    const r = releaseRun(run, answer); if (!r.ok) return r;
    set({ runs: get().runs.map((x) => (x.id === id ? r.value : x)) }); return r;
  },
  fork(id: string, fromIdx: number, input: string): Result<Outcome & { changed: number }> {
    const run = get().runs.find((r) => r.id === id); if (!run) return { ok: false, error: "Run not found." };
    const r = fork(run, fromIdx, input, { id: nid("run") }); if (!r.ok) return r;
    set({ runs: [r.value.run, ...get().runs] }); return { ok: true, value: { ...r.value, changed: diffRuns(run, r.value.run).length } };
  },
};

export const identities = {
  of: (id: string): Identity | undefined => { const a = agentsNow().agents.find((x) => x.id === id); return a ? get().identities[id] ?? identityFor(a) : undefined; },
  rotate(id: string): Result<Identity> { const cur = identities.of(id); if (!cur?.credential) return { ok: false, error: "This agent has no credential to rotate." }; const n = rotate(cur); set({ identities: { ...get().identities, [id]: n } }); return { ok: true, value: n }; },
  revoke(id: string, reason: string): Result<Identity> { const cur = identities.of(id); if (!cur?.credential) return { ok: false, error: "This agent has no credential to revoke." }; if (!reason.trim()) return { ok: false, error: "Write why it is being revoked, so the record explains it." }; const n = revoke(cur, reason); set({ identities: { ...get().identities, [id]: n } }); return { ok: true, value: n }; },
};

export const releases = {
  start(agentId: string, to: string, o: { behaviour: Behaviour; limits?: Limits }): Result<Release> {
    const s = agentsNow(); const agent = s.agents.find((a) => a.id === agentId); if (!agent) return { ok: false, error: "Agent not found." };
    if (get().releases.some((r) => r.agentId === agentId && r.stage === "canary")) return { ok: false, error: "This agent already has a release in progress. Finish or roll it back first." };
    const limits = o.limits ?? DEFAULT_LIMITS; const gate = gateFor(agentId, s.evalSuites, s.evalRuns, limits);
    const r = startRelease(agent, to, gate, { id: nid("rel"), limits, behaviour: o.behaviour }); if (!r.ok) return r;
    set({ releases: [r.value, ...get().releases] }); return r;
  },
  advance(id: string): Result<Release> { const r = get().releases.find((x) => x.id === id); if (!r) return { ok: false, error: "Release not found." }; const n = advance(r, { seed: (++tick) * 7919 + id.length }); if (n.ok) set({ releases: get().releases.map((x) => (x.id === id ? n.value : x)) }); return n; },
  rollback(id: string, why: string): Result<Release> { const r = get().releases.find((x) => x.id === id); if (!r) return { ok: false, error: "Release not found." }; const n = rollback(r, ME, why); if (n.ok) set({ releases: get().releases.map((x) => (x.id === id ? n.value : x)) }); return n; },
  hold(id: string, on: boolean): void { const r = get().releases.find((x) => x.id === id); if (r) set({ releases: get().releases.map((x) => (x.id === id ? hold(r, ME, on) : x)) }); },
};
