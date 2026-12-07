"use client";

import { useMemo, useSyncExternalStore } from "react";
import { createAgentsDriver, type AgentsDriver, type LiveContext, type LiveSnapshot } from "./driver";
import type { Mesh } from "../mesh";
import type { Approval } from "../approvals";
import type { Space } from "../context";
import type { Trace, Workflow } from "../types";
import type { EvalRun, EvalSuite } from "../evals";
import { toAgent, type Agent, type AgentNetwork, type Me, type ServerApproval } from "./types";

/**
 * The state behind the Agent OS screens in a signed-in workspace. It is only ever a copy of what the service returned: the sample workspace has its own store (../store) and the
 * two never mix. Load readings, history and the audit trail are read by the screen that shows them, through the driver, because they change while open.
 */
export type LiveStatus = { connected: boolean; phase: "idle" | "loading" | "ready" | "error"; error?: string; loadedAt?: number };

const EMPTY = (): LiveSnapshot => ({ me: null, agents: [], networks: [], setups: {}, meshes: [], approvals: [], spaces: [], traces: [], workflows: [], evalSuites: [], forge: [] });
const IDLE: LiveStatus = { connected: false, phase: "idle" };
let snap: LiveSnapshot = EMPTY(); let status: LiveStatus = IDLE; let driver: AgentsDriver | null = null; let ctx: LiveContext = { orgId: null, isPlatform: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
function setStatus(next: LiveStatus) { status = next; emit(); }

export const useAgentsSnapshot = (): LiveSnapshot => useSyncExternalStore(subscribe, () => snap, () => snap);
export const useAgentsStatus = (): LiveStatus => useSyncExternalStore(subscribe, () => status, () => IDLE);
/** The agents in the console's own shape. Memoised on the snapshot, so a screen does not redraw for nothing. */
export function useLiveAgents(): Agent[] { const s = useAgentsSnapshot(); return useMemo(() => s.agents.map((a) => toAgent(a, s.setups[a.id], s.forge.find((f) => f.agentId === a.id))), [s.agents, s.setups, s.forge]); }
/** The meshes, in the console's shape. */
export function useLiveMeshes(): Mesh[] { const s = useAgentsSnapshot(); return useMemo(() => s.meshes.map(({ updatedAt: _u, ...m }) => m), [s.meshes]); }
/** The requests, in the console's shape: an amount of 0 is no amount, details are pairs, and a request keeps what the agent found and whether it needs two people. */
export function toApproval({ amountUsd, packRef, details, ...a }: ServerApproval): Approval {
  return { ...a, amountUsd: amountUsd > 0 ? amountUsd : undefined, packRef: packRef || undefined, kind: a.kind === "claim" ? "claim" : "tool", details: details.map((d): [string, string] => [d.label, d.value]) };
}
export function useLiveApprovals(): Approval[] { const s = useAgentsSnapshot(); return useMemo(() => s.approvals.map(toApproval), [s.approvals]); }
/** The workflows with the runs the service holds, newest workflow first. */
export function useLiveWorkflows(): Workflow[] { return useAgentsSnapshot().workflows; }
/** The evaluation suites and their runs in the console's two lists: suites with cases and scorers, and every run with its suite and agent. Runs come oldest first, as the screen reads them. */
export function useLiveEvals(): { suites: EvalSuite[]; runs: EvalRun[] } {
  const s = useAgentsSnapshot();
  return useMemo(() => ({
    suites: s.evalSuites.map(({ runs: _r, ...x }) => ({ ...x, cases: x.cases.map((c) => ({ ...c, wrong: "" })) })),
    runs: s.evalSuites.flatMap((x) => x.runs.map((r) => ({ ...r, suiteId: x.id, agentId: x.agentId, results: r.results.map((c) => ({ ...c, reason: c.reason ?? undefined })) }))).sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
  }), [s.evalSuites]);
}
/** The newest traces the service holds (up to 500), in the console's shape. */
export function useLiveTraces(): Trace[] { return useAgentsSnapshot().traces; }
/** The context spaces, in the console's shape. */
export function useLiveSpaces(): Space[] { const s = useAgentsSnapshot(); return useMemo(() => s.spaces.map(({ updatedAt: _u, ...x }) => x), [s.spaces]); }
/** The named networks, in the console's shape. */
export function useLiveNetworks(): AgentNetwork[] { const s = useAgentsSnapshot(); return useMemo(() => s.networks.map(({ members: _m, updatedAt: _u, ...n }) => n), [s.networks]); }
export const isAgentsLive = () => status.connected;
export const useAgentsLive = (): boolean => useAgentsStatus().connected;
export function agentsDriver(): AgentsDriver { if (!driver) throw new Error("Agent OS is not connected."); return driver; }

/** What the service says this person may do here: view, edit, runtime, autoswitch, suspend, retire, network (set up an agent's network), networks (create, peer and delete networks). */
export const useAgentsCan = () => { const me: Me | null = useAgentsSnapshot().me; return (p: "view" | "edit" | "runtime" | "autoswitch" | "suspend" | "retire" | "network" | "networks" | "mesh" | "mesh_live" | "approval_raise" | "approval_decide" | "context") => !!me?.permissions.includes(p); };

async function hydrate() {
  const d = driver; if (!d) return;
  setStatus({ connected: true, phase: "loading" });
  const { failed } = await d.refresh();
  if (d !== driver) return;
  if (failed.length === 0) setStatus({ connected: true, phase: "ready", loadedAt: Date.now() });
  else setStatus({ connected: true, phase: "error", error: failed[0].error });
}

/** Switches the console to a signed-in workspace and loads it. Calling it again with the same organisation does nothing. */
export function connectAgentsLive(next: LiveContext) {
  if (driver && ctx.orgId === next.orgId && ctx.userEmail === next.userEmail) return;
  disconnect(false);
  ctx = next; snap = EMPTY();
  driver = createAgentsDriver({ update: (fn) => { snap = fn(snap); emit(); }, context: () => ctx });
  if (!next.orgId) { setStatus({ connected: true, phase: "error", error: "Your account is not a member of an organisation yet." }); return; }
  void hydrate();
}
/** Back to the sample workspace. */
export function connectAgentsDemo() { if (!driver && !status.connected) return; disconnect(true); }
function disconnect(notify: boolean) { driver = null; snap = EMPTY(); ctx = { orgId: null, isPlatform: false }; status = IDLE; if (notify) emit(); }
export function reloadAgents() { void hydrate(); }
/** Reads the registry again without the loading state, for a screen that polls so it follows what the background pass does. */
export async function refreshAgents() { const d = driver; if (d) await d.refresh(); }
