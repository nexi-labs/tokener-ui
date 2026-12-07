/**
 * The live driver for Agent OS: reads the agent registry into the console's state and carries out every write the connected screens offer. It is used when a person is signed in
 * to a real workspace. The sample workspace never touches it. Each write calls one route and then reads the agents again, so the screens show what the server says.
 */
import { ApiError, http } from "@/lib/api/client";
import type { MeshBody, MeshView, ServerApproval, ServerTrace, ServerWorkflow, WorkflowView, WorkflowBody, ServerEvalSuite, EvalSuiteView, EvalBody, ServerForge, ForgeBuilt, ServerSpace, SpaceView, Outcome, ServerMesh, NetworkConfig, NetworkPatch, NewNetwork, SavedSetup, ServerNetwork, SetupView, Issue } from "./types";
import type { AuditEntry, AuditQuery, Details, Evaluation, Execution, History, Me, NewAgent, Page, Result, RuntimeKind, Sample, Saved, ServerAgent, Strategy, SwitchResult, AutoSwitch, Plan } from "./types";

const fail = (error: string, code?: string): { ok: false; error: string; code?: string } => ({ ok: false, error, code });

export type LiveContext = { orgId: string | null; isPlatform: boolean; userEmail?: string };
export type LiveSnapshot = { me: Me | null; agents: ServerAgent[]; networks: ServerNetwork[]; setups: Record<string, NetworkConfig>; meshes: ServerMesh[]; approvals: ServerApproval[]; spaces: ServerSpace[]; traces: ServerTrace[]; workflows: ServerWorkflow[]; evalSuites: ServerEvalSuite[]; forge: ServerForge[] };
export type Port = { update: (fn: (s: LiveSnapshot) => LiveSnapshot) => void; context: () => LiveContext };

export function createAgentsDriver(port: Port) {
  const org = () => {
    const id = port.context().orgId;
    if (!id) throw new ApiError(0, "no_organisation", "Choose an organisation before using Agent OS.");
    return `/api/v1/orgs/${encodeURIComponent(id)}/agentos`;
  };
  const enc = encodeURIComponent;

  async function run<T extends object>(fn: () => Promise<Result<T>>): Promise<Result<T>> {
    try { return await fn(); }
    catch (e) {
      if (e instanceof ApiError) return fail(e.message, e.code);
      return fail(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }

  /** Reads who this person is here and every agent. The service pages at 200, so a larger registry is read page by page. */
  async function refresh(): Promise<{ failed: { slice: "me" | "agents" | "networks" | "meshes" | "approvals" | "spaces" | "traces" | "workflows" | "evals" | "forge"; error: string }[] }> {
    const failed: { slice: "me" | "agents" | "networks" | "meshes" | "approvals" | "spaces" | "traces" | "workflows" | "evals" | "forge"; error: string }[] = [];
    try { const me = await http.get<Me>(`${org()}/me`); port.update((s) => ({ ...s, me })); } catch (e) { failed.push({ slice: "me", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try {
      const all: ServerAgent[] = []; let page = 1; let pages = 1;
      do { const p = await http.get<Page<ServerAgent>>(`${org()}/agents`, { page, size: 200 }); all.push(...p.content); pages = p.totalPages; page++; } while (page <= pages && page <= 50);
      port.update((s) => ({ ...s, agents: all }));
    } catch (e) { failed.push({ slice: "agents", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try {
      const [networks, setups] = await Promise.all([http.get<ServerNetwork[]>(`${org()}/networks`), http.get<SetupView[]>(`${org()}/network-setups`)]);
      port.update((s) => ({ ...s, networks, setups: Object.fromEntries(setups.filter((x) => x.config).map((x) => [x.agentId, x.config as NetworkConfig])) }));
    } catch (e) { failed.push({ slice: "networks", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const meshes = await http.get<ServerMesh[]>(`${org()}/meshes`); port.update((s) => ({ ...s, meshes })); }
    catch (e) { failed.push({ slice: "meshes", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const approvals = await http.get<ServerApproval[]>(`${org()}/approvals`); port.update((s) => ({ ...s, approvals })); }
    catch (e) { failed.push({ slice: "approvals", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const spaces = await http.get<ServerSpace[]>(`${org()}/spaces`); port.update((s) => ({ ...s, spaces })); }
    catch (e) { failed.push({ slice: "spaces", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const traces = await http.get<ServerTrace[]>(`${org()}/traces?limit=500`); port.update((s) => ({ ...s, traces })); }
    catch (e) { failed.push({ slice: "traces", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const workflows = await http.get<ServerWorkflow[]>(`${org()}/workflows`); port.update((s) => ({ ...s, workflows })); }
    catch (e) { failed.push({ slice: "workflows", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const evalSuites = await http.get<ServerEvalSuite[]>(`${org()}/eval-suites`); port.update((s) => ({ ...s, evalSuites })); }
    catch (e) { failed.push({ slice: "evals", error: e instanceof ApiError ? e.message : "Could not load." }); }
    try { const forge = await http.get<ServerForge[]>(`${org()}/forge/agents`); port.update((s) => ({ ...s, forge })); }
    catch (e) { failed.push({ slice: "forge", error: e instanceof ApiError ? e.message : "Could not load." }); }
    return { failed };
  }

  const after = async <T extends object>(value: T): Promise<Result<T>> => { await refresh(); return { ok: true, ...value }; };

  // ---- registry
  const register = (b: NewAgent) => run<{ agent: ServerAgent }>(async () => after({ agent: await http.post<ServerAgent>(`${org()}/agents`, b) }));
  const edit = (id: string, d: Details) => run<{ agent: ServerAgent }>(async () => after({ agent: await http.patch<ServerAgent>(`${org()}/agents/${enc(id)}`, d) }));
  const suspend = (id: string, reason: string) => run<{ agent: ServerAgent }>(async () => after({ agent: await http.post<ServerAgent>(`${org()}/agents/${enc(id)}:suspend`, { reason }) }));
  const resume = (id: string) => run<{ agent: ServerAgent }>(async () => after({ agent: await http.post<ServerAgent>(`${org()}/agents/${enc(id)}:resume`) }));
  const retire = (id: string, reason: string) => run<{ agent: ServerAgent }>(async () => after({ agent: await http.post<ServerAgent>(`${org()}/agents/${enc(id)}:retire`, { reason }) }));
  const history = (id: string) => run<History>(async () => ({ ok: true, ...(await http.get<History>(`${org()}/agents/${enc(id)}/history`)) }));

  // ---- runtime
  const saveRuntime = (id: string, execution: Execution) => run<Saved>(async () => after(await http.put<Saved>(`${org()}/agents/${enc(id)}/runtime`, execution)));
  const plan = (id: string, to: RuntimeKind, strategy: Strategy) => run<{ plan: Plan }>(async () => ({ ok: true, plan: await http.post<Plan>(`${org()}/agents/${enc(id)}/runtime:plan`, { to, strategy }) }));
  const switchRuntime = (id: string, to: RuntimeKind, strategy: Strategy, reason: string) => run<SwitchResult>(async () => after(await http.post<SwitchResult>(`${org()}/agents/${enc(id)}/runtime:switch`, { to, strategy, reason })));
  const undo = (id: string) => run<SwitchResult>(async () => after(await http.post<SwitchResult>(`${org()}/agents/${enc(id)}/runtime:undo`)));
  const saveAutoSwitch = (id: string, rules: AutoSwitch) => run<Saved>(async () => after(await http.put<Saved>(`${org()}/agents/${enc(id)}/autoswitch`, rules)));
  const evaluate = (id: string) => run<{ evaluation: Evaluation }>(async () => ({ ok: true, evaluation: await http.get<Evaluation>(`${org()}/agents/${enc(id)}/autoswitch`) }));
  const signals = (id: string, minutes = 60) => run<{ samples: Sample[] }>(async () => ({ ok: true, samples: await http.get<Sample[]>(`${org()}/agents/${enc(id)}/signals`, { minutes }) }));
  const postSignal = (id: string, s: Sample) => run(async () => { await http.post(`${org()}/agents/${enc(id)}/signals`, s); return { ok: true as const }; });

  // ---- networks
  const createNetwork = (b: NewNetwork) => run<{ network: ServerNetwork }>(async () => after({ network: await http.post<ServerNetwork>(`${org()}/networks`, b) }));
  const updateNetwork = (id: string, b: NetworkPatch) => run<{ network: ServerNetwork }>(async () => after({ network: await http.patch<ServerNetwork>(`${org()}/networks/${enc(id)}`, b) }));
  const deleteNetwork = (id: string) => run(async () => { await http.delete(`${org()}/networks/${enc(id)}`); return after({}); });
  const setPeers = (id: string, peers: string[]) => run<{ network: ServerNetwork }>(async () => after({ network: await http.put<ServerNetwork>(`${org()}/networks/${enc(id)}/peers`, { peers }) }));
  const addMember = (netId: string, agentId: string) => run<{ setup: SetupView }>(async () => after({ setup: await http.put<SetupView>(`${org()}/networks/${enc(netId)}/members/${enc(agentId)}`) }));
  const removeMember = (netId: string, agentId: string) => run<{ setup: SetupView }>(async () => after({ setup: await http.delete<SetupView>(`${org()}/networks/${enc(netId)}/members/${enc(agentId)}`) }));
  const saveSetup = (agentId: string, cfg: NetworkConfig) => run<SavedSetup>(async () => after(await http.put<SavedSetup>(`${org()}/agents/${enc(agentId)}/network`, cfg)));
  const clearSetup = (agentId: string) => run(async () => { await http.delete(`${org()}/agents/${enc(agentId)}/network`); return after({}); });
  const validateSetup = (agentId: string, cfg: NetworkConfig) => run<{ issues: Issue[] }>(async () => ({ ok: true, issues: await http.post<Issue[]>(`${org()}/agents/${enc(agentId)}/network:validate`, cfg) }));

  // ---- meshes
  const createMesh = (b: MeshBody) => run<MeshView>(async () => after(await http.post<MeshView>(`${org()}/meshes`, b)));
  const saveMesh = (id: string, b: MeshBody) => run<MeshView>(async () => after(await http.put<MeshView>(`${org()}/meshes/${enc(id)}`, b)));
  const meshLive = (id: string) => run<MeshView>(async () => after(await http.post<MeshView>(`${org()}/meshes/${enc(id)}:live`)));
  const meshPause = (id: string) => run<MeshView>(async () => after(await http.post<MeshView>(`${org()}/meshes/${enc(id)}:pause`)));
  const deleteMesh = (id: string) => run(async () => { await http.delete(`${org()}/meshes/${enc(id)}`); return after({}); });

  // ---- approvals
  const decideApproval = (id: string, outcome: Outcome, reason: string) => run<{ approval: ServerApproval }>(async () => after({ approval: await http.post<ServerApproval>(`${org()}/approvals/${enc(id)}:decide`, { outcome, reason }) }));

  // ---- context spaces
  const createSpace = (b: Omit<ServerSpace, "updatedAt">) => run<SpaceView>(async () => after(await http.post<SpaceView>(`${org()}/spaces`, b)));
  const saveSpace = (id: string, b: Omit<ServerSpace, "updatedAt">) => run<SpaceView>(async () => after(await http.put<SpaceView>(`${org()}/spaces/${enc(id)}`, b)));
  const deleteSpace = (id: string) => run(async () => { await http.delete(`${org()}/spaces/${enc(id)}`); return after({}); });

  // ---- workflows (Conductor)
  const createWorkflow = (b: WorkflowBody) => run<WorkflowView>(async () => after(await http.post<WorkflowView>(`${org()}/workflows`, b)));
  const saveWorkflow = (id: string, b: WorkflowBody) => run<WorkflowView>(async () => after(await http.put<WorkflowView>(`${org()}/workflows/${enc(id)}`, b)));
  const deleteWorkflow = (id: string) => run(async () => { await http.delete(`${org()}/workflows/${enc(id)}`); return after({}); });

  // ---- eval suites (Evals)
  const createEvalSuite = (b: EvalBody) => run<EvalSuiteView>(async () => after(await http.post<EvalSuiteView>(`${org()}/eval-suites`, b)));
  const saveEvalSuite = (id: string, b: EvalBody) => run<EvalSuiteView>(async () => after(await http.put<EvalSuiteView>(`${org()}/eval-suites/${enc(id)}`, b)));
  const deleteEvalSuite = (id: string) => run(async () => { await http.delete(`${org()}/eval-suites/${enc(id)}`); return after({}); });

  // ---- Agent Forge
  const buildForge = (spec: import("../codegen").ForgeSpec) => run<ForgeBuilt>(async () => after(await http.post<ForgeBuilt>(`${org()}/forge/agents`, { spec })));
  const saveForge = (agentId: string, spec: import("../codegen").ForgeSpec) => run<ForgeBuilt>(async () => after(await http.put<ForgeBuilt>(`${org()}/forge/agents/${enc(agentId)}`, { spec })));

  // ---- audit
  const audit = (q: AuditQuery = {}) => run<{ page: Page<AuditEntry> }>(async () => ({ ok: true, page: await http.get<Page<AuditEntry>>(`${org()}/audit`, { ...q }) }));

  return { refresh, register, edit, suspend, resume, retire, history, saveRuntime, plan, switchRuntime, undo, saveAutoSwitch, evaluate, signals, postSignal, audit, createWorkflow, saveWorkflow, deleteWorkflow, createEvalSuite, saveEvalSuite, deleteEvalSuite, buildForge, saveForge, createNetwork, updateNetwork, deleteNetwork, setPeers, addMember, removeMember, saveSetup, clearSetup, validateSetup, createMesh, saveMesh, meshLive, meshPause, deleteMesh, decideApproval, createSpace, saveSpace, deleteSpace };
}
export type AgentsDriver = ReturnType<typeof createAgentsDriver>;
