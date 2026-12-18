import type { Agent, Trace } from "./types";
import { hash32 } from "./observe";

/**
 * Per-agent identity. Every agent has an identity of its own, separate from the people who use it and from every other agent:
 *  - a subject, which is its address (agent:org/name),
 *  - a short-lived credential that is rotated, and that can be revoked at once,
 *  - scopes: the tools it may call, taken from what it was granted,
 *  - a record, for every tool call, of the agent that made it and the person it acted for.
 * A person's own permissions are never lent to an agent. The agent acts with its own scopes, and the person is written beside each call, so
 * "who did this" has two honest answers: which agent, and for whom.
 */

export const CREDENTIAL_TTL_H = 24;
/** A credential this close to its end (in hours) is rotated. */
export const ROTATE_WITHIN_H = 6;
const H = 3_600_000;

export type Credential = { id: string; issuedAt: string; expiresAt: string; rotations: number; status: "active" | "revoked" };
export type Scope = { server: string; tool: string; sensitive: boolean; approval: boolean; /** A sensitive tool is only called when a person is named. */ needsPerson: boolean };
export type Identity = { agentId: string; subject: string; credential: Credential | null; scopes: Scope[]; revokedReason?: string };
export type Decision = { allow: boolean; reason: string };
export type Action = {
  at: string; traceId: string; spanId: string; agentId: string; subject: string; server: string; tool: string; sensitive: boolean; approval: boolean;
  /** The person, service or app the call was made for. */
  onBehalfOf: string; actor: "person" | "service"; outcome: "ok" | "error";
  /** The agents the work passed through to reach this one, oldest first, ending with the agent that made the call. */
  chain: string[];
};

export const subjectOf = (a: Pick<Agent, "name">, org = "acme") => `agent:${org}/${a.name}`;
const credId = (agentId: string, n: number) => `cred_${hash32(`${agentId}:${n}`).toString(16).padStart(8, "0")}`;

export function identityFor(agent: Agent, now = Date.now()): Identity {
  const scopes: Scope[] = agent.tools.map((t) => ({ server: t.server, tool: t.tool, sensitive: t.sensitive, approval: t.approval, needsPerson: t.sensitive }));
  // Only an agent that calls through tok∑ner can hold a credential from it. An observed or inventory agent has an identity on record and nothing to enforce it with.
  if (agent.control !== "governed" || agent.state === "retired") return { agentId: agent.id, subject: subjectOf(agent), credential: null, scopes };
  const age = (hash32(agent.id) % 16) * H;
  const issued = now - age;
  return { agentId: agent.id, subject: subjectOf(agent), scopes, credential: { id: credId(agent.id, 0), issuedAt: new Date(issued).toISOString(), expiresAt: new Date(issued + CREDENTIAL_TTL_H * H).toISOString(), rotations: 0, status: "active" } };
}

export const hoursLeft = (c: Credential, now = Date.now()) => (Date.parse(c.expiresAt) - now) / H;
export const needsRotation = (id: Identity, now = Date.now()) => !!id.credential && id.credential.status === "active" && hoursLeft(id.credential, now) <= ROTATE_WITHIN_H;
export type CredState = "none" | "active" | "expiring" | "expired" | "revoked";
export function credState(id: Identity, now = Date.now()): CredState {
  const c = id.credential; if (!c) return "none"; if (c.status === "revoked") return "revoked";
  const h = hoursLeft(c, now); return h <= 0 ? "expired" : h <= ROTATE_WITHIN_H ? "expiring" : "active";
}

/** A new credential. The old one stops working the moment the new one is issued. */
export function rotate(id: Identity, now = Date.now()): Identity {
  if (!id.credential) return id;
  const n = id.credential.rotations + 1;
  return { ...id, revokedReason: undefined, credential: { id: credId(id.agentId, n), issuedAt: new Date(now).toISOString(), expiresAt: new Date(now + CREDENTIAL_TTL_H * H).toISOString(), rotations: n, status: "active" } };
}
export function revoke(id: Identity, reason: string): Identity {
  return id.credential ? { ...id, revokedReason: reason.trim() || "Revoked by an administrator", credential: { ...id.credential, status: "revoked" } } : id;
}

/** Whether a tool call is allowed for this identity. Checked on every call, before the tool runs. */
export function check(id: Identity, call: { server: string; tool: string; onBehalfOf?: string }, now = Date.now()): Decision {
  const state = credState(id, now);
  if (state === "none") return { allow: false, reason: "This agent has no credential from tok∑ner, so its calls are not enforced." };
  if (state === "revoked") return { allow: false, reason: `The credential was revoked: ${id.revokedReason ?? "no reason recorded"}.` };
  if (state === "expired") return { allow: false, reason: "The credential has expired. Rotate it." };
  const scope = id.scopes.find((s) => s.server === call.server && s.tool === call.tool);
  if (!scope) return { allow: false, reason: `${call.server}.${call.tool} is not in this agent's scopes.` };
  if (scope.needsPerson && !isPerson(call.onBehalfOf)) return { allow: false, reason: `${call.server}.${call.tool} changes something, so a person must be named. This call was made for ${call.onBehalfOf || "nobody"}.` };
  return { allow: true, reason: scope.approval ? "Allowed. A person approves it before it runs." : "Allowed." };
}

export const isPerson = (who?: string) => !!who && /^[^\s:@]+@[^\s:@]+$/.test(who);

/** Every tool call in a set of traces, as who made it and for whom. This is the record the audit trail reads. */
export function actionsFrom(traces: Trace[], agents: Agent[]): Action[] {
  const by = new Map(agents.map((a) => [a.id, a]));
  return traces.flatMap((t) => t.spans.filter((s) => s.kind === "mcp").map((s): Action => {
    const server = String(s.attrs?.["mcp.server"] ?? s.name.split(".")[0]); const tool = String(s.attrs?.["mcp.tool"] ?? s.name.split(".").slice(1).join("."));
    const upto = t.agentIds.indexOf(s.agentId); const a = by.get(s.agentId);
    return {
      at: new Date(Date.parse(t.startedAt) + s.startMs).toISOString(), traceId: t.id, spanId: s.id, agentId: s.agentId, subject: a ? subjectOf(a) : `agent:acme/${s.agentId}`, server, tool,
      sensitive: s.attrs?.["tokener.tool.sensitive"] === true, approval: s.attrs?.["tokener.tool.approval"] === true, onBehalfOf: t.behalfOf, actor: isPerson(t.behalfOf) ? "person" : "service",
      outcome: s.status, chain: t.agentIds.slice(0, upto < 0 ? 1 : upto + 1),
    };
  })).sort((a, b) => b.at.localeCompare(a.at));
}

export type Who = { who: string; calls: number; sensitive: number; agents: string[] };
/** Who the calls were made for, most first. */
export function byRequester(actions: Action[]): Who[] {
  const m = new Map<string, Who>();
  for (const a of actions) { const w = m.get(a.onBehalfOf) ?? { who: a.onBehalfOf, calls: 0, sensitive: 0, agents: [] }; w.calls++; if (a.sensitive) w.sensitive++; if (!w.agents.includes(a.agentId)) w.agents.push(a.agentId); m.set(a.onBehalfOf, w); }
  return [...m.values()].sort((x, y) => y.calls - x.calls);
}
