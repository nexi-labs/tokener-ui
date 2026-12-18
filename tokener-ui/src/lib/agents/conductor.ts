import type { Agent, Workflow, WorkflowPattern } from "./types";

/** The data flow of a workflow: what its request holds and what each step receives. The server runs the same rules (WorkflowRules); this copy serves the sample workspace and the editor. */
export type FlowIssue = { level: "error" | "warning"; message: string };
const NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
export const FIELD_TYPES: { id: "text" | "number" | "flag" | "record"; label: string }[] = [{ id: "text", label: "Text" }, { id: "number", label: "Number" }, { id: "flag", label: "Yes or no" }, { id: "record", label: "Record" }];

type Flowish = Pick<Workflow, "pattern" | "agents"> & Partial<Pick<Workflow, "request" | "flow">>;

export function validateFlow(w: Flowish, agents: Agent[]): FlowIssue[] {
  const request = w.request ?? []; const flow = w.flow ?? []; const out: FlowIssue[] = [];
  if (!request.length && !flow.length) return out;
  const title = (id: string) => agents.find((a) => a.id === id)?.title ?? id;
  const fields = new Set<string>();
  for (const f of request) {
    if (!NAME.test(f.name)) out.push({ level: "error", message: "Name the request field with letters, digits and underscores, starting with a letter." });
    else if (fields.has(f.name)) out.push({ level: "error", message: `The request has the field ${f.name} twice.` });
    else fields.add(f.name);
  }
  const seen = new Set<string>(); const used = new Set<string>();
  for (const s of flow) {
    const at = w.agents.indexOf(s.agentId); const who = title(s.agentId);
    if (at < 0) { out.push({ level: "error", message: `Agent ${s.agentId} is not part of this workflow, so it cannot be given inputs.` }); continue; }
    if (seen.has(s.agentId)) out.push({ level: "error", message: `${who} is listed twice in the data flow.` }); seen.add(s.agentId);
    const names = new Set<string>();
    for (const m of s.inputs) {
      if (!NAME.test(m.name)) { out.push({ level: "error", message: `Name each input of ${who} with letters, digits and underscores, starting with a letter.` }); continue; }
      if (names.has(m.name)) out.push({ level: "error", message: `${who} receives ${m.name} twice.` }); names.add(m.name);
      const dot = m.from.indexOf(".");
      if (dot < 1 || dot === m.from.length - 1) { out.push({ level: "error", message: `Say where ${who} gets ${m.name} from.` }); continue; }
      const head = m.from.slice(0, dot); const tail = m.from.slice(dot + 1);
      if (head === "request") { const field = tail.split(".")[0]; used.add(field); if (!fields.has(field)) out.push({ level: "error", message: `${who} reads request.${field}, but the request has no field ${field}.` }); continue; }
      const src = w.agents.indexOf(head);
      if (src < 0) { out.push({ level: "error", message: `${who} reads from ${head}, which is not part of this workflow.` }); continue; }
      if (src === at) { out.push({ level: "error", message: `${who} cannot read its own result.` }); continue; }
      if (w.pattern === "parallel") out.push({ level: "error", message: `Agents in a parallel workflow run at once, so ${who} cannot read the result of ${title(head)}. Read the request instead.` });
      else if (w.pattern === "supervisor" && (src !== 0 || at === 0)) out.push({ level: "error", message: at === 0 ? "The supervisor starts first, so it can only read the request." : `${who} can read the supervisor's result or the request, not ${title(head)}.` });
      else if (w.pattern === "sequential" && src > at) out.push({ level: "error", message: `${who} runs before ${title(head)}, so it cannot read its result.` });
    }
  }
  for (const f of request) if (fields.has(f.name) && !used.has(f.name) && flow.length) out.push({ level: "warning", message: `No step reads request.${f.name}.` });
  if (flow.length) for (const id of w.agents) if (!flow.some((s) => s.agentId === id && s.inputs.length)) out.push({ level: "warning", message: `${title(id)} has no inputs mapped, so it receives ${w.agents.indexOf(id) === 0 || w.pattern === "parallel" ? "the whole request." : "the whole result of the step before it."}` });
  return out;
}

/** What a step may read: the request fields, and the results of the agents that have run when it starts. */
export function sourceOptions(pattern: WorkflowPattern, agentIds: string[], index: number, request: { name: string }[], title: (id: string) => string): { value: string; label: string }[] {
  const out = request.filter((f) => f.name).map((f) => ({ value: `request.${f.name}`, label: `Request: ${f.name}` }));
  const before = pattern === "parallel" ? [] : pattern === "supervisor" ? (index > 0 ? [agentIds[0]] : []) : agentIds.slice(0, index);
  for (const id of before) out.push({ value: `${id}.result`, label: `Result of ${title(id)}` });
  return out;
}

/** A source in plain words: request.orderId becomes "the request's orderId". */
export function describeSource(from: string, title: (id: string) => string): string {
  const dot = from.indexOf("."); if (dot < 1) return from; const head = from.slice(0, dot); const tail = from.slice(dot + 1);
  if (head === "request") return `the request's ${tail}`;
  const path = tail.replace(/^result\.?/, ""); return path ? `${path} from ${title(head)}` : `the whole result of ${title(head)}`;
}
