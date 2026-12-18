/**
 * Product modules, and the features inside them, that an organization can switch on or off.
 *
 * A module that is off hides all of its pages. A feature that is off hides only its own pages. Features declare what they need: a feature
 * whose requirement is off is shown as unavailable, and switching a requirement off or a dependent on first shows the administrator what
 * else is affected. Governance, models, organization and developer tools are the core and cannot be switched off.
 *
 * The platform operator decides, in Platform Administration, under Feature Flags. In a signed-in workspace the list is held by the service and applies to every customer; in the sample
 * workspace it is kept in this browser. It hides pages and does not stop API calls. The dependencies are declared here and should be reviewed with product owners.
 */
import { useSyncExternalStore } from "react";
import { ApiError, http } from "@/lib/api/client";

export type ModuleId = "agents" | "refinery" | "crucible" | "mlops" | "rag" | "optimization" | "documents" | "observability";

/** A module id ("agents") or a feature id ("agents.traces"). */
export type Id = string;

export type Feature = {
  id: Id;
  name: string;
  summary: string;
  /** Route prefixes owned by the feature. */
  routes: string[];
  /** Ids that must be on for this feature to work. */
  requires?: Id[];
};

export type ModuleDef = {
  id: ModuleId;
  name: string;
  summary: string;
  /** Route prefixes that belong to the module. */
  prefixes: string[];
  /** Prefixes inside those that belong to another module or to the core. */
  except?: string[];
  /** The module's landing page, available while the module is on and at least one feature is. */
  home?: string;
  features: Feature[];
  /** Ids that must be on for the whole module to work. */
  requires?: Id[];
};

const f = (module: ModuleId, key: string, name: string, summary: string, routes: string[], requires?: Id[]): Feature =>
  ({ id: `${module}.${key}`, name, summary, routes, requires });

export const MODULES: ModuleDef[] = [
  {
    id: "agents", name: "Agent OS", summary: "Govern, build and run agents.", prefixes: ["/agents"], home: "/agents",
    features: [
      f("agents", "registry", "Agents", "The registry: every agent, its owner, versions, tools and runtime.", ["/agents/registry"]),
      f("agents", "constellation", "Constellation", "The map of agents, networks and what they reach.", ["/agents/constellation"], ["agents.registry"]),
      f("agents", "networks", "Agent Networks", "Groups of agents with shared limits and ownership.", ["/agents/networks"], ["agents.registry"]),
      f("agents", "mesh", "Agent Mesh", "Which agents may call which, with live traffic.", ["/agents/mesh"], ["agents.networks"]),
      f("agents", "approvals", "Approvals", "A person approves risky tool calls before they run.", ["/agents/approvals"], ["agents.registry"]),
      f("agents", "traces", "Agent Traces", "Every run as a trace, with cost and dependencies.", ["/agents/traces"], ["agents.registry"]),
      f("agents", "runs", "Runs", "Durable runs: resume from the failed step, or rewind and replay.", ["/agents/runs"], ["agents.registry", "agents.traces"]),
      f("agents", "evals", "Evals", "Test suites that score an agent's runs.", ["/agents/evals"], ["agents.registry", "agents.traces"]),
      f("agents", "releases", "Releases", "Gate, canary and automatic rollback for a new agent version.", ["/agents/releases"], ["agents.registry", "agents.evals"]),
      f("agents", "identity", "Identity", "Each agent's own credential and scopes, and who it acted for.", ["/agents/identity"], ["agents.registry", "agents.traces"]),
      f("agents", "audit", "Audit trail", "Who changed what in Agent OS.", ["/agents/audit"], ["agents.registry"]),
      f("agents", "forge", "Agent Forge", "Describe an agent and generate its project.", ["/agents/forge"], ["agents.registry"]),
      f("agents", "conductor", "Conductor", "Workflows that pass work between agents.", ["/agents/conductor"], ["agents.registry", "agents.traces"]),
      f("agents", "context", "Context", "Shared context spaces for agents.", ["/agents/context"], ["agents.registry"]),
      f("agents", "adapters", "Framework Adapters", "Connect agents built with other frameworks.", ["/agents/adapters"]),
      f("agents", "cli", "CLI", "The command line for Agent OS.", ["/agents/cli"], ["agents.registry"]),
      f("agents", "protocols", "Protocols", "Reference for the protocols agents speak.", ["/agents/protocols"]),
    ],
  },
  {
    id: "refinery", name: "Refinery", summary: "Prepare data for AI.", prefixes: ["/refinery"], home: "/refinery",
    features: [
      f("refinery", "connections", "Connections", "Sources the data is read from.", ["/refinery/connections"]),
      f("refinery", "datasets", "Datasets", "Governed datasets built from connections.", ["/refinery/datasets"], ["refinery.connections"]),
      f("refinery", "recipes", "Recipes", "Cleaning and shaping steps applied to a dataset.", ["/refinery/recipes"], ["refinery.datasets"]),
      f("refinery", "runs", "Runs", "Executions of recipes, with results.", ["/refinery/runs"], ["refinery.recipes"]),
      f("refinery", "runners", "Runners", "Where recipes execute.", ["/refinery/runners"]),
      f("refinery", "streams", "Streams", "Continuous data from live sources.", ["/refinery/streams"], ["refinery.connections"]),
      f("refinery", "sovereignty", "Data location", "Where data is allowed to live.", ["/refinery/sovereignty"]),
      f("refinery", "activity", "Activity", "What happened in Refinery.", ["/refinery/activity"]),
    ],
  },
  {
    id: "crucible", name: "Crucible", summary: "Train and fine tune models.", prefixes: ["/crucible"], home: "/crucible",
    features: [
      f("crucible", "projects", "Projects", "Training projects and their code.", ["/crucible/projects"]),
      f("crucible", "datasets", "Datasets", "Training datasets.", ["/crucible/datasets"]),
      f("crucible", "storage", "Storage", "Where checkpoints and artefacts are kept.", ["/crucible/storage"]),
      f("crucible", "experiments", "Experiments", "Tracked experiments and their metrics.", ["/crucible/experiments"], ["crucible.projects"]),
      f("crucible", "jobs", "Jobs", "Training jobs on GPUs.", ["/crucible/jobs"], ["crucible.projects", "crucible.datasets", "mlops.gpu"]),
      f("crucible", "continuous", "Continuous training", "Retrain on a schedule or when data changes.", ["/crucible/continuous"], ["crucible.jobs", "mlops.pipelines"]),
      f("crucible", "lineage", "Lineage", "Which data and code produced which model.", ["/crucible/lineage"], ["crucible.experiments"]),
      f("crucible", "memory", "Memory planner", "Estimate GPU memory before a job.", ["/crucible/memory"]),
      f("crucible", "adapters", "Adapters", "Fine tuning adapters.", ["/crucible/adapters"]),
      f("crucible", "activity", "Activity", "What happened in Crucible.", ["/crucible/activity"]),
    ],
  },
  {
    id: "mlops", name: "MLOps and Infrastructure", summary: "Deploy and operate models.", prefixes: ["/mlops"], except: ["/mlops/rag", "/mlops/models", "/mlops/payments", "/mlops/data-services"], home: "/mlops",
    features: [
      f("mlops", "gpu", "GPU and CUDA", "GPU capacity and CUDA versions.", ["/mlops/gpu"]),
      f("mlops", "deployments", "Deployments", "Models serving traffic.", ["/mlops/deployments"]),
      f("mlops", "pipelines", "Pipelines", "Build and release pipelines.", ["/mlops/pipelines"]),
      f("mlops", "functions", "Functions", "Serverless functions.", ["/mlops/functions"]),
      f("mlops", "runs", "Runs", "Pipeline and function executions.", ["/mlops/runs"], ["mlops.pipelines"]),
      f("mlops", "build-agents", "Build Agents", "Machines that run builds.", ["/mlops/build-agents"], ["mlops.pipelines"]),
      f("mlops", "integrations", "Integrations", "Connections to the tools your team uses.", ["/mlops/integrations"]),
      f("mlops", "mcp-servers", "MCP Servers", "Model Context Protocol servers.", ["/mlops/mcp-servers"], ["mlops.integrations"]),
      f("mlops", "canvas", "AI Canvas", "Draw an AI system and run it.", ["/mlops/canvas"], ["mlops.integrations"]),
      f("mlops", "observability", "Observability", "Metrics for what is deployed.", ["/mlops/observability"], ["mlops.deployments"]),
      f("mlops", "learn", "Learn", "Guides and tutorials.", ["/mlops/learn"]),
      f("mlops", "settings", "Settings and access", "Who may use MLOps.", ["/mlops/settings"]),
    ],
  },
  { id: "rag", name: "RAG", summary: "Retrieval over your own documents with grounded answers.", prefixes: ["/mlops/rag"], home: "/mlops/rag", requires: ["documents"], features: [] },
  { id: "optimization", name: "Cost Optimization", summary: "Savings found in prompts, routing and caching.", prefixes: ["/optimization"], home: "/optimization", requires: ["observability.usage"], features: [] },
  { id: "documents", name: "Document Processing", summary: "OCR, malware scanning and document policies.", prefixes: ["/document-policies"], home: "/document-policies", features: [] },
  {
    id: "observability", name: "Analytics and Tracing", summary: "Analytics, request tracing and usage. The audit explorer stays on.", prefixes: ["/analytics", "/trace-studio", "/usage"],
    features: [
      f("observability", "analytics", "Analytics Explorer", "Charts across requests, cost and latency.", ["/analytics"]),
      f("observability", "trace", "Request Trace", "Follow one request through the gateway.", ["/trace-studio"]),
      f("observability", "usage", "Usage Explorer", "Usage by team, model and key.", ["/usage"]),
    ],
  },
];

export const CORE_AREAS = ["Governance: policies, budgets, quotas", "Models: providers, registry, versions, data services", "Organization: tenants, people, roles, billing", "Developer: API keys, service accounts, SDKs", "Audit explorer"];

const within = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");
const FEATURES: Feature[] = MODULES.flatMap((m) => m.features);

export const moduleById = (id: Id) => MODULES.find((m) => m.id === id);
export const featureById = (id: Id) => FEATURES.find((x) => x.id === id);
const moduleIdOf = (id: Id): ModuleId => id.split(".")[0] as ModuleId;
export const nameOf = (id: Id) => featureById(id)?.name ?? moduleById(id)?.name ?? id;
/** "Agents (Agent OS)" for a feature, the module name for a module. */
export const labelOf = (id: Id) => { const x = featureById(id); return x ? `${x.name} (${moduleById(moduleIdOf(id))!.name})` : nameOf(id); };
const requiresOf = (id: Id): Id[] => featureById(id)?.requires ?? moduleById(id)?.requires ?? [];

/** The module a route belongs to, or undefined for core pages. */
export function moduleOf(path: string): ModuleDef | undefined {
  return MODULES.find((m) => m.prefixes.some((p) => within(path, p)) && !(m.except ?? []).some((x) => within(path, x)));
}

/** The feature owning a route, the most specific match. */
export function featureOf(path: string): Feature | undefined {
  let best: Feature | undefined; let len = -1;
  for (const x of FEATURES) for (const r of x.routes) if (within(path, r) && r.length > len) { best = x; len = r.length; }
  return best;
}

export type Off = ReadonlySet<Id>;

/**
 * Whether a module or feature works: it is not switched off itself, its module is on, and everything it requires works.
 * A module with features but none working is treated as off.
 */
export function isOn(off: Off, id: Id, seen: Id[] = []): boolean {
  if (seen.includes(id)) return true;
  if (off.has(id)) return false;
  const mod = moduleIdOf(id);
  if (id.includes(".") && off.has(mod)) return false;
  const next = [...seen, id];
  if (!requiresOf(id).every((r) => isOn(off, r, next))) return false;
  if (!id.includes(".")) { const m = moduleById(id)!; if (m.features.length > 0 && m.features.every((x) => !isOn(off, x.id, next))) return false; }
  return true;
}

/** What is stopping an id from working right now: its own switch, its module, or requirements that are off. */
export function blockers(off: Off, id: Id): Id[] {
  if (isOn(off, id)) return [];
  const mod = moduleIdOf(id);
  if (id.includes(".") && off.has(mod) && !off.has(id)) return [mod];
  return requiresOf(id).filter((r) => !isOn(off, r));
}

const ALL_IDS: Id[] = [...MODULES.map((m) => m.id), ...FEATURES.map((x) => x.id)];

/** Ids that work now and would stop working if `id` were switched off. The id itself and, for a module, its own features are left out. */
export function affectedByOff(off: Off, id: Id): Id[] {
  const after = new Set(off); after.add(id);
  return ALL_IDS.filter((x) => x !== id && moduleIdOf(x) !== id && isOn(off, x) && !isOn(after, x));
}

/** Switches that must be turned on for `id` to work when it is switched on: its module and every requirement, recursively. */
export function neededForOn(off: Off, id: Id): Id[] {
  const out = new Set<Id>(); const seen = new Set<Id>();
  const walk = (x: Id) => {
    if (seen.has(x)) return; seen.add(x);
    for (const n of [...(x.includes(".") ? [moduleIdOf(x)] : []), ...requiresOf(x)]) {
      const m = moduleIdOf(n);
      if (n !== id && off.has(n)) out.add(n);
      if (n.includes(".") && m !== id && off.has(m)) out.add(m);
      walk(n);
    }
  };
  walk(id);
  return [...out];
}

/** True when a route belongs to something that is not working. Core pages are never off. */
export function pathIsOff(off: Off, path: string): boolean {
  const feat = featureOf(path);
  if (feat) return !isOn(off, feat.id);
  const m = moduleOf(path);
  if (!m) return false;
  return !isOn(off, m.id);
}

/** The reason a route is hidden, in the words of the "switched off" screen. */
export function reasonFor(off: Off, path: string): { title: string; id: Id; blockedBy: Id[] } | undefined {
  const feat = featureOf(path);
  const id = feat?.id ?? moduleOf(path)?.id;
  if (!id || isOn(off, id)) return undefined;
  return { title: nameOf(id), id, blockedBy: blockers(off, id) };
}

const KEY = "tokener.modules.off";
type Listener = () => void;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());
let cache: { raw: string | null; off: Off } = { raw: null, off: new Set() };
const NONE: Off = new Set();

/** In a signed-in workspace the list is the platform's, held by the service. Without one (the sample workspace, a developer without the service) it is kept in this browser. */
let remote: Off | null = null;
let remoteOrg: string | null = null;
let remoteLoad = 0;

function read(): Off {
  if (remote) return remote;
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  if (raw === cache.raw) return cache.off;
  let list: string[] = [];
  try { list = raw ? (JSON.parse(raw) as string[]).filter((x) => ALL_IDS.includes(x)) : []; } catch { list = []; }
  cache = { raw, off: new Set(list) };
  return cache.off;
}

const path = (org: string) => `/api/v1/orgs/${encodeURIComponent(org)}/agentos/platform/visibility`;
export type Visibility = { off: string[]; updatedBy: string; updatedAt: string | null };
export let visibilityMeta: { updatedBy: string; updatedAt: string | null } | null = null;

/** Reads what the platform has switched off. Calling it again for the same organisation does nothing. A failure leaves everything on rather than hiding pages by guesswork. */
export function connectVisibility(orgId: string | null) {
  if (!orgId || remoteOrg === orgId) return;
  remoteOrg = orgId; const ticket = ++remoteLoad;
  void http.get<Visibility>(path(orgId)).then((v) => {
    if (ticket !== remoteLoad) return;
    remote = new Set(v.off.filter((x) => ALL_IDS.includes(x))); visibilityMeta = { updatedBy: v.updatedBy, updatedAt: v.updatedAt }; emit();
  }).catch(() => { if (ticket === remoteLoad) { remoteOrg = null; } });
}
export function disconnectVisibility() { if (!remoteOrg && !remote) return; remoteLoad++; remote = null; remoteOrg = null; visibilityMeta = null; emit(); }
/** True when the list is held by the service, so a change is shared with everyone. */
export const visibilityIsShared = () => remote !== null;

/** Saves a new list. Resolves with an error message, or null when it was saved. */
async function write(off: Iterable<Id>): Promise<string | null> {
  const list = [...off];
  if (remoteOrg) {
    try {
      const v = await http.put<Visibility>(path(remoteOrg), { off: list });
      remote = new Set(v.off); visibilityMeta = { updatedBy: v.updatedBy, updatedAt: v.updatedAt }; emit(); return null;
    } catch (e) { return e instanceof ApiError ? e.message : "The change could not be saved."; }
  }
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
  emit(); return null;
}

/** Set one switch. With `withNeeded`, the switches it needs are turned on too. */
export function setOn(id: Id, on: boolean, withNeeded = false): Promise<string | null> {
  const off = new Set(read());
  if (on) { if (withNeeded) neededForOn(off, id).forEach((n) => off.delete(n)); off.delete(id); } else off.add(id);
  return write(off);
}

export function setAll(on: boolean): Promise<string | null> { return write(on ? [] : ALL_IDS.filter((x) => !x.includes("."))); }

function subscribe(l: Listener) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) l(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

/** Everything switched off. On the server and before the browser is read, nothing is, so the first paint matches. */
export function useModulesOff(): Off {
  return useSyncExternalStore(subscribe, read, () => NONE);
}
