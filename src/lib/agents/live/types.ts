import type { Execution, RuntimeKind } from "../execution";
import type { AutoSwitch, Sample } from "../autoswitch";
import type { Plan, Strategy } from "../switching";
import type { Agent, ControlLevel, ToolGrant } from "../types";
import type { AgentNetwork, NetworkConfig } from "../network";
import type { Mesh } from "../mesh";
import type { Activity, ApprovalStatus, DecisionRecord, Outcome } from "../approvals";

/** The shapes the Agent OS service returns (tokener-agentos, docs/47 section 14). Only what the service stores is here: no cost, runs, network or bindings. */
export type Me = { orgId: string; userId: string; role: "viewer" | "developer" | "approver" | "admin"; permissions: string[] };

export type ServerSwitchEvent = { at: string; from: RuntimeKind; to: RuntimeKind; rule: string; reason: string; strategy: Strategy; inFlight: number; cancelled: number; auto: boolean; by: string };
export type ServerAgent = {
  id: string; name: string; title: string; description: string; owner: string; department: string; framework: string; control: ControlLevel; state: "active" | "suspended" | "retired";
  version: string; models: string[]; tools: ToolGrant[]; p95Ms: number; execution?: Execution;
  lastSwitch?: { from: Execution; to: RuntimeKind; strategy: Strategy; at: string };
  switching: { lastSwitchAt?: string; log: ServerSwitchEvent[] };
  versions: { version: string; at: string; note: string; by: string }[]; createdAt: string; createdBy: string; updatedAt: string;
};
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };
export type NewAgent = { name: string; title: string; description?: string; owner?: string; department?: string; framework?: string; control?: ControlLevel; version?: string; models?: string[]; tools?: ToolGrant[]; p95Ms?: number; runtime?: RuntimeKind };
export type Details = { title?: string; description?: string; owner?: string; department?: string; models?: string[]; tools?: ToolGrant[] };
export type Issue = { path: string; message: string; level: "error" | "warning" };
export type Saved = { agent: ServerAgent; warnings: Issue[] };
export type SwitchResult = { agent: ServerAgent; plan: Plan; real: boolean; detail: string };
export type Evaluation = { kind: "off" | "hold" | "switch" | "blocked"; reason: string; waitMin?: number; rule?: string; to?: RuntimeKind; plan?: Plan };
export type History = { versions: ServerAgent["versions"]; switches: ServerSwitchEvent[] };
export type AuditEntry = { seq: number; at: string; actor: string; action: string; targetType: string; targetId: string; detail: Record<string, unknown> };
export type AuditQuery = { actor?: string; action?: string; targetId?: string; q?: string; page?: number; size?: number };
/** A named network as the service returns it: the console's own AgentNetwork plus the agents that are members. */
export type ServerNetwork = AgentNetwork & { updatedAt: string; members: string[] };
export type NewNetwork = { name: string; description?: string; kind: AgentNetwork["kind"]; identity: AgentNetwork["identity"]; owner?: string };
export type NetworkPatch = Partial<NewNetwork>;
export type SetupView = { agentId: string; configured: boolean; config?: NetworkConfig; issues: Issue[] };
export type SavedSetup = { config: NetworkConfig; warnings: Issue[] };
/** A mesh as the service returns it, with what its checks find now. */
export type ServerMesh = Mesh & { updatedAt: string };
export type MeshBody = Omit<Mesh, "id" | "createdAt" | "status">;
export type MeshView = { mesh: ServerMesh; issues: Issue[] };
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; code?: string };
export type { NetworkConfig, AgentNetwork };
export type { AutoSwitch, Sample, Plan, Strategy, Execution, RuntimeKind, Agent };

const DAYS = 30;
const zeroDays = () => Array.from({ length: DAYS }, () => ({ executions: 0, failures: 0, costUsd: 0, tokens: 0 }));

/**
 * The service's agent in the console's agent shape, so the pieces shared with the sample workspace (the runtime editor, the badges) can draw it. What the service does not hold
 * is left empty and no screen of the connected workspace shows it: cost, runs, budget, network, bindings and memory.
 */
/** What Agent Forge saved for an agent it built: the console's own spec. An agent with one reads as built in Forge. */
export type ServerForge = { agentId: string; spec: import("../codegen").ForgeSpec; savedAt: string; savedBy: string };
export type ForgeBuilt = { agent: ServerAgent; forge: ServerForge; issues: Issue[] };
export function toAgent(s: ServerAgent, network?: NetworkConfig, forge?: ServerForge): Agent {
  return {
    id: s.id, name: s.name, title: s.title, description: s.description, owner: s.owner, department: s.department, framework: s.framework,
    runtime: s.control === "governed" ? "cloud" : "external", environment: "production", risk: s.tools.some((x) => x.sensitive) ? "high" : "medium", version: s.version, state: s.state, control: s.control, origin: forge ? "forge" : "registered",
    models: s.models, tools: s.tools, capabilities: forge?.spec.capabilities.map((c) => c.id) ?? [], budget: { monthlyUsd: forge?.spec.budget.monthlyUsd ?? 0, spentUsd: 0 }, daily: zeroDays(), p95Ms: s.p95Ms, lastSeen: s.updatedAt, createdAt: s.createdAt,
    versions: s.versions.map((v) => ({ version: v.version, at: v.at, note: v.note })), execution: s.execution, lastSwitch: s.lastSwitch, network, spec: forge?.spec,
    switching: { lastSwitchSim: s.switching.lastSwitchAt ? Date.parse(s.switching.lastSwitchAt) : undefined, log: s.switching.log.map((e) => ({ ...e, simAt: Date.parse(e.at) })) },
  };
}

/** A request as the service sends it. The console's Approval is built from it (see toApproval in store.ts): an amount of 0 means none, and details are label and value pairs. */
export type ServerApproval = {
  id: string; agentId: string; kind: string; subject: string; summary: string; tool: string; amountUsd: number; packRef: string; requestedAt: string; dueAt: string; status: ApprovalStatus;
  decisions: DecisionRecord[]; activity: Activity[]; channelKeys: string[]; details: { label: string; value: string }[]; findings: { label: string; result: "pass" | "warn" | "fail"; note: string }[];
  trigger: string; assignee: string; requireReason: boolean; needsSecond: boolean;
};
export type { Outcome };

/** A context space as the service sends it: the console's Space plus the time it last changed. */
export type ServerSpace = import("../context").Space & { updatedAt: string };
export type SpaceView = { space: ServerSpace; issues: Issue[] };

/** A trace as the service sends it. It is the console's own Trace: the service works out the agents, totals, depth and status from the spans. */
export type ServerTrace = import("../types").Trace;

/** A workflow as the service sends it: the console's own Workflow, runs included. */
export type ServerWorkflow = import("../types").Workflow;
export type WorkflowView = { workflow: ServerWorkflow; issues: Issue[] };
/** What a person sends to create or change a workflow. */
export type WorkflowBody = Pick<ServerWorkflow, "name" | "description" | "pattern" | "agents" | "timeoutSec" | "budgetUsd" | "owner" | "request" | "flow">;

/** An evaluation run as the service sends it, kept inside its suite: the console's EvalRun without the ids of its suite and agent, with a null reason where a case has none. */
export type ServerEvalRun = Omit<import("../evals").EvalRun, "suiteId" | "agentId" | "results"> & { results: (Omit<import("../evals").CaseResult, "reason"> & { reason: string | null })[] };
/** A suite as the service sends it, runs included. A case carries no "wrong" answer here: that exists only in the sample simulation. */
export type ServerEvalSuite = Omit<import("../evals").EvalSuite, "cases"> & { cases: Omit<import("../evals").EvalCase, "wrong">[]; runs: ServerEvalRun[] };
export type EvalSuiteView = { suite: ServerEvalSuite; issues: Issue[] };
/** What a person sends to create or change a suite. */
export type EvalBody = Pick<ServerEvalSuite, "agentId" | "name" | "description" | "scorers" | "cases">;
