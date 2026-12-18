"use client";

import { useMemo } from "react";
import { agentNetworks, meshes as sampleMeshOps, useAgents, type AgentsState } from "@/lib/agents/store";
import type { Mesh, MeshStatus } from "@/lib/agents/mesh";
import { agentsDriver, toApproval, useLiveEvals, useAgentsLive, useLiveAgents, useLiveApprovals, useLiveMeshes, useLiveNetworks, useLiveSpaces, useLiveTraces, useLiveWorkflows } from "@/lib/agents/live/store";
import { agentsStoreApprovals } from "@/lib/agents/store";
import type { Approval, Outcome as DecisionOutcome } from "@/lib/agents/approvals";
import { agents as agentsSample, contexts, evals as evalSample, workflows as wfSample } from "@/lib/agents/store";
import type { ForgeSpec } from "@/lib/agents/codegen";
import type { NetworkConfig } from "@/lib/agents/network";
import { DEFAULT_SCORERS, nextCaseId, type EvalRun, type EvalSuite } from "@/lib/agents/evals";
import type { Space } from "@/lib/agents/context";
import type { Trace, Workflow } from "@/lib/agents/types";
import type { Hub } from "@/lib/agents/connectors";
import type { AgentNetwork } from "@/lib/agents/network";
import type { Agent } from "@/lib/agents/types";

/**
 * The agents and networks a network screen draws: the service's in a signed-in workspace, the sample store's in the demo. Both hooks are always called, so the order of hooks
 * never changes; only the one that matches the workspace is read.
 */
export function useNetworkData(): { agents: Agent[]; networks: AgentNetwork[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const ln = useLiveNetworks();
  return live ? { agents: la, networks: ln, live } : { agents: sample.agents, networks: sample.networks, live };
}

type Fields = { name: string; description: string; kind: AgentNetwork["kind"]; identity: AgentNetwork["identity"]; owner: string };
export type Outcome = { ok: true } | { ok: false; error: string };
const plain = (r: { ok: boolean; error?: string }): Outcome => (r.ok ? { ok: true } : { ok: false, error: r.error ?? "That did not work." });

/**
 * What the network screens do. In a signed-in workspace each one is a call to the service and the answer is read back; in the demo it is the sample store, which answers at once.
 * Either way the screen awaits the same shape.
 */
export function useNetworkOps(live: boolean) {
  return {
    create: async (f: Fields): Promise<Outcome> => (live ? plain(await agentsDriver().createNetwork(f)) : plain(agentNetworks.create(f))),
    update: async (id: string, f: Fields): Promise<Outcome> => (live ? plain(await agentsDriver().updateNetwork(id, f)) : plain(agentNetworks.update(id, f))),
    remove: async (id: string): Promise<Outcome> => (live ? plain(await agentsDriver().deleteNetwork(id)) : plain(agentNetworks.remove(id))),
    setPeers: async (id: string, peers: string[]): Promise<Outcome> => (live ? plain(await agentsDriver().setPeers(id, peers)) : plain(agentNetworks.setPeers(id, peers))),
    setMember: async (netId: string, agentId: string, join: boolean): Promise<Outcome> =>
      live ? plain(join ? await agentsDriver().addMember(netId, agentId) : await agentsDriver().removeMember(netId, agentId)) : plain(agentNetworks.setMember(netId, agentId, join)),
  };
}

/** The meshes with the agents and networks around them: the service's in a signed-in workspace, the sample store's in the demo. */
export function useMeshData(): { meshes: Mesh[]; agents: Agent[]; networks: AgentNetwork[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const ln = useLiveNetworks(); const lm = useLiveMeshes();
  return live ? { meshes: lm, agents: la, networks: ln, live } : { meshes: sample.meshes, agents: sample.agents, networks: sample.networks, live };
}

type Body = Omit<Mesh, "id" | "createdAt" | "status">;
export type MeshOutcome = { ok: true; mesh: Mesh } | { ok: false; error: string };
const meshOut = (r: { ok: true; mesh: Mesh } | { ok: true; value: Mesh } | { ok: false; error: string }): MeshOutcome => ("ok" in r && r.ok === false ? { ok: false, error: r.error } : { ok: true, mesh: bare("mesh" in r ? r.mesh : r.value) });
/** A mesh from the service carries an updatedAt the console's own shape does not, which would make a saved mesh look changed. */
const bare = (m: Mesh): Mesh => { const { updatedAt: _u, ...rest } = m as Mesh & { updatedAt?: string }; return rest; };

/** What the mesh screens do: a call to the service in a signed-in workspace, the sample store in the demo. Either way the screen awaits the same shape. */
export function useMeshOps(live: boolean) {
  return {
    create: async (b: Body): Promise<MeshOutcome> => (live ? meshOut(await agentsDriver().createMesh(b)) : meshOut(sampleMeshOps.create(b))),
    save: async (id: string, b: Body): Promise<MeshOutcome> => (live ? meshOut(await agentsDriver().saveMesh(id, b)) : meshOut(sampleMeshOps.update(id, b))),
    setStatus: async (id: string, status: MeshStatus): Promise<MeshOutcome> =>
      live ? meshOut(status === "live" ? await agentsDriver().meshLive(id) : await agentsDriver().meshPause(id)) : meshOut(sampleMeshOps.setStatus(id, status)),
    remove: async (id: string): Promise<Outcome> => (live ? plain(await agentsDriver().deleteMesh(id)) : plain(sampleMeshOps.remove(id))),
  };
}

/**
 * Everything the Constellation and the Graph draw. In a signed-in workspace that is the service's agents, networks, meshes and approval requests and nothing else: the service holds no links between agents,
 * exposures, policies, runs or traces, so those are empty and the canvas says so rather than showing sample ones.
 */
export function useConstellationData(): AgentsState & { isLive: boolean } {
  const isLive = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const ln = useLiveNetworks(); const lm = useLiveMeshes(); const lp = useLiveApprovals();
  return useMemo(() => isLive
    ? { ...sample, agents: la, networks: ln, meshes: lm, traces: [], workflows: [], links: [], exposures: [], policies: [], live: {}, evalSuites: [], evalRuns: [], memoryItems: {}, approvals: lp, spaces: [], isLive }
    : { ...sample, isLive }, [isLive, sample, la, ln, lm, lp]);
}

/** The approval requests a screen shows: the service's in a signed-in workspace, the sample store's in the demo. */
export function useApprovalData(): { approvals: Approval[]; agents: Agent[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const lp = useLiveApprovals();
  return live ? { approvals: lp, agents: la, live } : { approvals: sample.approvals, agents: sample.agents, live };
}

export type DecideOutcome = { ok: true; value: Approval } | { ok: false; error: string };
/**
 * Deciding a request. In a signed-in workspace the service decides who the person is, so the name passed in is ignored there; in the demo the chosen person decides in the sample store.
 */
export function useApprovalOps(live: boolean) {
  return {
    decide: async (id: string, actor: string, outcome: DecisionOutcome, reason: string): Promise<DecideOutcome> => {
      if (!live) return agentsStoreApprovals.decide(id, actor, outcome, reason);
      const r = await agentsDriver().decideApproval(id, outcome, reason);
      return r.ok ? { ok: true, value: toApproval(r.approval) } : { ok: false, error: r.error };
    },
  };
}

/** The context spaces a screen shows: the service's in a signed-in workspace, the sample store's in the demo. */
export function useSpaceData(): { agents: Agent[]; spaces: Space[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const ls = useLiveSpaces();
  return live ? { agents: la, spaces: ls, live } : { agents: sample.agents, spaces: sample.spaces, live };
}

export type SpaceOutcome = { ok: true } | { ok: false; error: string };
/** Creating, saving and deleting a space. In a signed-in workspace each is a call to the service; the sample store keeps its own rules in the demo. */
export function useSpaceOps(live: boolean) {
  return {
    save: async (space: Space, hub: Hub, isNew: boolean): Promise<SpaceOutcome> => {
      if (!live) { const r = contexts.save(space, hub); return r.ok ? { ok: true } : { ok: false, error: r.error }; }
      const r = isNew ? await agentsDriver().createSpace(space) : await agentsDriver().saveSpace(space.id, space);
      return r.ok ? { ok: true } : { ok: false, error: r.error };
    },
    remove: async (id: string): Promise<SpaceOutcome> => {
      if (!live) { const r = contexts.remove(id); return r.ok ? { ok: true } : { ok: false, error: r.error }; }
      const r = await agentsDriver().deleteSpace(id); return r.ok ? { ok: true } : { ok: false, error: r.error };
    },
  };
}

/** The traces a screen shows: the service's newest 500 in a signed-in workspace, the sample store's in the demo. */
export function useTraceData(): { agents: Agent[]; traces: Trace[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const lt = useLiveTraces();
  return live ? { agents: la, traces: lt, live } : { agents: sample.agents, traces: sample.traces, live };
}

/** The workflows a screen shows: the service's in a signed-in workspace, the sample store's in the demo. */
export function useWorkflowData(): { agents: Agent[]; workflows: Workflow[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const lw = useLiveWorkflows();
  return live ? { agents: la, workflows: lw, live } : { agents: sample.agents, workflows: sample.workflows, live };
}
export type WorkflowOutcome = { ok: true; id: string } | { ok: false; error: string };
/** Creating, changing and deleting a workflow. In a signed-in workspace each is a call to the service; the sample store keeps its own rules in the demo. */
export function useWorkflowOps(live: boolean) {
  type Body = { name: string; description: string; pattern: Workflow["pattern"]; agents: string[]; timeoutSec: number; budgetUsd: number; owner: string; request?: Workflow["request"]; flow?: Workflow["flow"] };
  return {
    save: async (body: Body, id?: string): Promise<WorkflowOutcome> => {
      if (!live) { const r = id ? wfSample.update(id, body) : wfSample.save(body); return r.ok ? { ok: true, id: r.value.id } : { ok: false, error: r.error }; }
      const r = id ? await agentsDriver().saveWorkflow(id, body) : await agentsDriver().createWorkflow(body);
      return r.ok ? { ok: true, id: r.workflow.id } : { ok: false, error: r.error };
    },
    remove: async (id: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!live) { wfSample.remove(id); return { ok: true }; }
      const r = await agentsDriver().deleteWorkflow(id); return r.ok ? { ok: true } : { ok: false, error: r.error };
    },
  };
}
/** "Run now" in the sample workspace: a simulated run from each agent's typical cost and speed. It calls nothing, and a signed-in workspace does not offer it. */
export function useWorkflowSimulator() { return (id: string) => wfSample.run(id); }

/** The evaluation suites and runs a screen shows: the service's in a signed-in workspace, the sample store's in the demo. */
export function useEvalData(): { agents: Agent[]; suites: EvalSuite[]; runs: EvalRun[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents(); const le = useLiveEvals();
  return live ? { agents: la, suites: le.suites, runs: le.runs, live } : { agents: sample.agents, suites: sample.evalSuites, runs: sample.evalRuns, live };
}
export type EvalOutcome = { ok: true; id: string } | { ok: false; error: string };
const evalBody = (s: EvalSuite, cases = s.cases) => ({ agentId: s.agentId, name: s.name, description: s.description, scorers: s.scorers, cases: cases.map(({ wrong: _w, ...c }) => c) });
/**
 * Creating a suite, adding and removing its cases, deleting it, and running it. In a signed-in workspace the first four are calls to the service. A run is not: the service does not run an agent,
 * it keeps what an evaluation runner reports, so only the sample workspace offers "Run suite".
 */
export function useEvalOps(live: boolean) {
  return {
    createSuite: async (agentId: string, name: string): Promise<EvalOutcome> => {
      if (!live) { const r = evalSample.createSuite(agentId, name); return r.ok ? { ok: true, id: r.value.id } : { ok: false, error: r.error }; }
      const r = await agentsDriver().createEvalSuite({ agentId, name, description: "", scorers: DEFAULT_SCORERS, cases: [] });
      return r.ok ? { ok: true, id: r.suite.id } : { ok: false, error: r.error };
    },
    addCase: async (suite: EvalSuite, input: string, expected: string): Promise<EvalOutcome> => {
      if (!live) { const r = evalSample.addCase(suite.id, { input, expected }); return r.ok ? { ok: true, id: r.value.id } : { ok: false, error: r.error }; }
      if (!input.trim() || !expected.trim()) return { ok: false, error: "A case needs an input and the answer you expect." };
      const id = nextCaseId(suite.cases);
      const r = await agentsDriver().saveEvalSuite(suite.id, evalBody(suite, [...suite.cases, { id, input: input.trim(), expected: expected.trim(), wrong: "", tags: [] }]));
      return r.ok ? { ok: true, id } : { ok: false, error: r.error };
    },
    removeCase: async (suite: EvalSuite, caseId: string): Promise<EvalOutcome> => {
      if (!live) { evalSample.removeCase(suite.id, caseId); return { ok: true, id: caseId }; }
      const r = await agentsDriver().saveEvalSuite(suite.id, evalBody(suite, suite.cases.filter((c) => c.id !== caseId)));
      return r.ok ? { ok: true, id: caseId } : { ok: false, error: r.error };
    },
    remove: async (suiteId: string): Promise<EvalOutcome> => {
      if (!live) { evalSample.removeSuite(suiteId); return { ok: true, id: suiteId }; }
      const r = await agentsDriver().deleteEvalSuite(suiteId); return r.ok ? { ok: true, id: suiteId } : { ok: false, error: r.error };
    },
    run: (suiteId: string) => evalSample.run(suiteId),
  };
}

/** The agents Agent Forge opens and edits: the service's in a signed-in workspace, the sample store's in the demo. */
export function useForgeData(): { agents: Agent[]; live: boolean } {
  const live = useAgentsLive(); const sample = useAgents(); const la = useLiveAgents();
  return { agents: live ? la : sample.agents, live };
}
export type ForgeOutcome = { ok: true; id: string; title: string } | { ok: false; error: string };
/**
 * Building an agent in Forge and saving it again. In a signed-in workspace both are calls to the service, which registers or updates the agent and keeps the spec; the network settings chosen in Forge
 * are saved to the agent right after it is built. Generating the project stays in the console.
 */
export function useForgeOps(live: boolean) {
  return {
    create: async (spec: ForgeSpec, network?: NetworkConfig): Promise<ForgeOutcome> => {
      if (!live) { const r = agentsSample.createFromForge(spec, network); return r.ok ? { ok: true, id: r.value.id, title: r.value.title } : { ok: false, error: r.error }; }
      const r = await agentsDriver().buildForge(spec); if (!r.ok) return { ok: false, error: r.error };
      if (network) { const n = await agentsDriver().saveSetup(r.agent.id, network); if (!n.ok) return { ok: false, error: `${r.agent.title} was created, but its network settings were refused: ${n.error}` }; }
      return { ok: true, id: r.agent.id, title: r.agent.title };
    },
    update: async (id: string, spec: ForgeSpec): Promise<ForgeOutcome> => {
      if (!live) { const r = agentsSample.updateFromForge(id, spec); return r.ok ? { ok: true, id: r.value.id, title: r.value.title } : { ok: false, error: r.error }; }
      const r = await agentsDriver().saveForge(id, spec); return r.ok ? { ok: true, id: r.agent.id, title: r.agent.title } : { ok: false, error: r.error };
    },
  };
}
