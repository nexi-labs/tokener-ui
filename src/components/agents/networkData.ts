"use client";

import { useMemo } from "react";
import { agentNetworks, meshes as sampleMeshOps, useAgents, type AgentsState } from "@/lib/agents/store";
import type { Mesh, MeshStatus } from "@/lib/agents/mesh";
import { agentsDriver, toApproval, useAgentsLive, useLiveAgents, useLiveApprovals, useLiveMeshes, useLiveNetworks, useLiveSpaces, useLiveTraces, useLiveWorkflows } from "@/lib/agents/live/store";
import { agentsStoreApprovals } from "@/lib/agents/store";
import type { Approval, Outcome as DecisionOutcome } from "@/lib/agents/approvals";
import { contexts, workflows as wfSample } from "@/lib/agents/store";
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
