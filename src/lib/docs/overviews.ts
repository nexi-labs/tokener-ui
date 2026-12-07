import type { Block, DiagramIcon } from "./types";

/**
 * The landing page of each documentation section: a short introduction and the diagrams that show how the area fits together, drawn from what the pages
 * in the section already describe. The list of pages under them is built from the section itself, so adding a page needs no change here.
 */
export type SectionOverview = {
  /** Lucide icon name, resolved in the directory and the section page. */
  icon: "rocket" | "shield" | "bot" | "brain" | "flask" | "filter" | "server" | "activity" | "building" | "code" | "cog";
  /** What the area is for, in a sentence a newcomer can use. */
  tagline: string;
  intro: string;
  blocks: Block[];
  /** Pages in other sections worth reading next. */
  related: { title: string; body: string; href: string }[];
};

const d = (label: string, icon: DiagramIcon, sub: string, section: string, slug: string) => ({ label, icon, sub, href: `/docs/${section}/${slug}` });

export const OVERVIEWS: Record<string, SectionOverview> = {
  start: {
    icon: "rocket",
    tagline: "From first call to a governed system.",
    intro: "tok∑ner sits between everything that calls AI and everything that provides it. Start here for the ideas, a first request that proves the path works, and a tour of the console.",
    blocks: [
      { t: "h2", text: "Where tok∑ner sits" },
      { t: "hub", leftTitle: "What calls AI", rightTitle: "What provides it", center: { label: "tok∑ner control plane", sub: "decide, limit, record, explain" },
        left: [{ label: "Your applications", sub: "keep the OpenAI compatible client", icon: "app" }, { label: "Agents", sub: "built here or connected", icon: "bot" }, { label: "Pipelines and functions", sub: "run on your infrastructure", icon: "workflow" }],
        right: [{ label: "Model providers", sub: "OpenAI, Anthropic, Gemini, Bedrock", icon: "cloud" }, { label: "Your own models", sub: "trained or imported", icon: "brain" }, { label: "Tools and data", sub: "MCP servers, stores, documents", icon: "database" }],
        caption: "One layer in the middle. The applications on the left change a base URL and nothing else." },
    ],
    related: [{ title: "Governance", body: "Write the first policy and budget.", href: "/docs/governance" }, { title: "Observability", body: "See the call you just made.", href: "/docs/observability" }],
  },

  governance: {
    icon: "shield",
    tagline: "Rules for what may be called, what it may cost and how much of it.",
    intro: "Governance is written once and enforced on every request, whichever application or agent makes it. Policies decide, budgets cap cost and tokens, quotas protect the platform, and document rules decide what files may enter.",
    blocks: [
      { t: "h2", text: "How the pieces fit" },
      { t: "hub", leftTitle: "Decide", rightTitle: "Limit", center: { label: "Every request", sub: "checked on the way through" },
        left: [d("Policy Studio", "shield", "build rules on a canvas", "governance", "policy-studio"), d("Policy Builder", "file", "read what is in force", "governance", "policy-builder"), d("Document Policies", "lock", "which files may be sent", "governance", "document-policies")],
        right: [d("Budgets", "wallet", "a ceiling on cost or tokens", "governance", "budgets"), d("Quotas", "gauge", "rate and volume limits", "governance", "quotas"), d("Cost Optimization", "sparkles", "fewer tokens, same meaning", "governance", "cost-optimization")] },
      { t: "h2", text: "What a request meets" },
      { t: "flow", steps: [
        { label: "Request arrives", sub: "with a key that names its tenant and application", tone: "muted" },
        { label: "Policies", sub: "allow, change or refuse", tone: "accent", alt: ["Refused with the rule that did it"] },
        { label: "Budget and quota", sub: "warn, throttle or block", tone: "accent", alt: ["Blocked at the ceiling"] },
        { label: "Model", sub: "routed and answered", tone: "muted" },
        { label: "Ledger", sub: "tokens, cost, decision", tone: "ink" },
      ], caption: "Every decision is written to the ledger, so a refusal can be explained afterwards." },
    ],
    related: [{ title: "Request Trace", body: "See each stage and its decision for one call.", href: "/docs/observability/request-trace" }, { title: "Tenants", body: "Where rules are inherited from.", href: "/docs/organization/tenants" }],
  },

  agents: {
    icon: "bot",
    tagline: "Register, connect and govern the agents that act for you.",
    intro: "Agent OS gives every agent an owner, a set of things it may reach, a cost and a record. It governs agents you build here and agents that run somewhere else.",
    blocks: [
      { t: "h2", text: "The shape of Agent OS" },
      { t: "hub", leftTitle: "See and shape", rightTitle: "Control and prove", center: { label: "Agent OS", sub: "every agent, one set of controls" },
        left: [d("Control Arena", "layers", "all agents, cost and attention", "agents", "control-arena"), d("Constellation", "map", "agents by department", "agents", "constellation"), d("Agent Networks", "network", "who can reach whom", "agents", "networks")],
        right: [d("Approvals", "check", "a person decides", "agents", "approvals"), d("Agent Traces", "activity", "every run, one id", "agents", "traces"), d("Evals", "flask", "checks before and after change", "agents", "evals")] },
      { t: "h2", text: "From an idea to a governed run" },
      { t: "flow", steps: [
        { label: "Get the agent on", sub: "build in Forge, or connect one that runs elsewhere", tone: "muted" },
        { label: "Register it", sub: "owner, runtime, memory, keys, versions", tone: "accent" },
        { label: "Set its reach", sub: "networks and mesh: who it calls and hands off to", tone: "accent" },
        { label: "Run", sub: "calls go through the gateway", tone: "ink", alt: ["Stops for an approval"] },
        { label: "Trace and evaluate", sub: "follow the run, check for regressions", tone: "muted" },
      ] },
      { t: "h2", text: "When an agent stops to ask" },
      { t: "sequence", actors: [{ label: "Agent" }, { label: "tok∑ner", sub: "gateway and Agent OS" }, { label: "Approver", sub: "a person" }], messages: [
        { from: 0, to: 1, text: "Wants to do something that needs a person" },
        { from: 1, to: 2, text: "Approval request, run saved" },
        { from: 2, to: 1, text: "Approves or rejects, with a reason" },
        { from: 1, to: 0, text: "Run resumes or stops", dashed: true },
      ], caption: "The run is kept while it waits, and the decision and the reason are recorded." },
    ],
    related: [{ title: "Gateway governance", body: "The rules every agent call passes.", href: "/docs/governance" }, { title: "MCP Servers", body: "Tools that agents can call.", href: "/docs/mlops/mcp-servers" }],
  },

  models: {
    icon: "brain",
    tagline: "Connect providers, name the models, give assistants documents.",
    intro: "Applications ask for a friendly name. The registry resolves it to a model, the provider registry holds the credentials, and the gateway records what happened.",
    blocks: [
      { t: "h2", text: "From a name to a model" },
      { t: "hub", leftTitle: "Where models come from", rightTitle: "How they are used", center: { label: "Gateway", sub: "resolves, routes, records" },
        left: [d("Provider Registry", "cloud", "the providers you pay for", "models", "providers"), d("Model Catalogue", "search", "find new vendor models", "models", "model-catalogue"), d("Model Versions", "git", "models you train or import", "models", "model-versions")],
        right: [d("Model Registry", "brain", "models and aliases", "models", "model-registry"), d("RAG", "file", "documents assistants answer from", "models", "rag"), d("Data and AI Services", "database", "stores pipelines use", "models", "data-services")] },
      { t: "h2", text: "What happens to an alias" },
      { t: "flow", steps: [
        { label: "Application asks", sub: "for an alias such as a friendly model name", tone: "muted" },
        { label: "Model Registry", sub: "maps the alias to a model", tone: "accent" },
        { label: "Provider Registry", sub: "supplies the credential and route", tone: "accent" },
        { label: "Provider or own model", sub: "answers", tone: "muted" },
        { label: "Usage recorded", sub: "against your account", tone: "ink" },
      ], caption: "Change the alias in one place and every application follows." },
    ],
    related: [{ title: "Cost Optimization", body: "Spend fewer tokens on the same prompt.", href: "/docs/governance/cost-optimization" }, { title: "Crucible", body: "Train the models you register.", href: "/docs/crucible" }],
  },

  crucible: {
    icon: "flask",
    tagline: "Experiments, training jobs and models that stay fresh.",
    intro: "Crucible tracks the runs of your training code, runs jobs on your GPUs, plans memory before a job takes a GPU, and retrains a model when new data arrives.",
    blocks: [
      { t: "h2", text: "How Crucible fits together" },
      { t: "hub", leftTitle: "What goes in", rightTitle: "What runs and what comes out", center: { label: "Crucible", sub: "experiments, jobs, lineage" },
        left: [d("Projects", "git", "a repository that trains models", "crucible", "projects"), d("Datasets", "database", "cleaned data from the Refinery", "crucible", "datasets"), d("Storage", "boxes", "plots, checkpoints, models", "crucible", "storage")],
        right: [d("Jobs", "cpu", "training code on GPUs", "crucible", "jobs"), d("Memory planner", "gauge", "will it fit, before it starts", "crucible", "memory"), d("Lineage", "network", "from raw data to serving", "crucible", "lineage")] },
      { t: "h2", text: "Keeping a model fresh" },
      { t: "flow", steps: [
        { label: "New data arrives", sub: "a dataset version", tone: "muted" },
        { label: "Candidate trained", sub: "a job runs on GPUs", tone: "accent" },
        { label: "Beats the champion?", sub: "and passes the gates", tone: "accent", alt: ["Not better: kept as history"] },
        { label: "Approval", sub: "a person signs off", tone: "accent" },
        { label: "New champion", sub: "registered as a model version", tone: "ink" },
      ], caption: "A policy on a registered model drives this loop." },
    ],
    related: [{ title: "Refinery", body: "Where the datasets come from.", href: "/docs/refinery" }, { title: "Model Versions", body: "Approve a model before production.", href: "/docs/models/model-versions" }],
  },

  refinery: {
    icon: "filter",
    tagline: "Prepare data for AI: connect, clean, shape and run at scale.",
    intro: "The Refinery turns data in your systems into clean datasets. Connections reach the data, recipes describe the changes, runs apply them, and the result can feed Crucible or a RAG index.",
    blocks: [
      { t: "h2", text: "The path data takes" },
      { t: "hub", leftTitle: "Reach and read", rightTitle: "Change and place", center: { label: "Refinery", sub: "recipes, runs, versions" },
        left: [d("Connections", "plug", "how it reaches your systems", "refinery", "connections"), d("Datasets", "database", "schema and profile, versioned", "refinery", "datasets"), d("Streams", "activity", "clean data as it arrives", "refinery", "streams")],
        right: [d("Recipes", "workflow", "ordered steps, versioned", "refinery", "recipes"), d("Runners", "server", "native engine or your pool", "refinery", "runners"), d("Data location", "lock", "where data may be", "refinery", "sovereignty")] },
      { t: "h2", text: "A run, start to finish" },
      { t: "flow", steps: [
        { label: "Source dataset", sub: "a snapshot is pinned", tone: "muted" },
        { label: "Recipe version", sub: "clean, reshape, check, mask, label, split", tone: "accent" },
        { label: "Run", sub: "on the native engine or a runner pool", tone: "ink", alt: ["Checked against your data location list"] },
        { label: "New dataset", sub: "a new version", tone: "accent" },
        { label: "Used by", sub: "Crucible, RAG, pipelines", tone: "muted" },
      ], caption: "Because a run pins the recipe version and the input snapshot, a result can be traced and repeated." },
    ],
    related: [{ title: "Crucible datasets", body: "Pin an exact version in a run.", href: "/docs/crucible/datasets" }, { title: "RAG", body: "Answer from the documents you prepared.", href: "/docs/models/rag" }],
  },

  mlops: {
    icon: "server",
    tagline: "Connect your infrastructure, release pipelines, serve models.",
    intro: "MLOps connects the infrastructure you already run, builds and releases pipelines, deploys models and functions, and publishes tools to agents, with health taken from what is observed, not from the last apply.",
    blocks: [
      { t: "h2", text: "What MLOps covers" },
      { t: "hub", leftTitle: "Infrastructure", rightTitle: "Delivery", center: { label: "MLOps control plane", sub: "build, release, observe" },
        left: [d("Integrations", "plug", "approved connectors", "mlops", "integrations"), d("Build Agents", "server", "builds on infrastructure you own", "mlops", "build-agents"), d("GPU and CUDA", "cpu", "size and check before you provision", "mlops", "gpu")],
        right: [d("Pipelines", "workflow", "versioned, immutable once published", "mlops", "pipelines"), d("Deployments", "boxes", "what serves where", "mlops", "deployments"), d("MCP Servers", "code", "tools for agents", "mlops", "mcp-servers")] },
      { t: "h2", text: "From design to serving" },
      { t: "flow", steps: [
        { label: "Pipeline Studio", sub: "design on a canvas or with a wizard", tone: "muted" },
        { label: "Pipeline version", sub: "published versions are immutable", tone: "accent" },
        { label: "Run", sub: "a snapshot of the spec, stages, logs, artifacts", tone: "ink", alt: ["Simulate first, for free"] },
        { label: "Deployment", sub: "version, resources, traffic", tone: "accent" },
        { label: "Observe", sub: "health from observed state", tone: "muted" },
      ] },
    ],
    related: [{ title: "MLOps observability", body: "GPU use, queues and alerts.", href: "/docs/observability/mlops-observability" }, { title: "Crucible", body: "Train what you deploy.", href: "/docs/crucible" }],
  },

  observability: {
    icon: "activity",
    tagline: "See what happened: spend, every request, usage and the audit trail.",
    intro: "Every request leaves a trace and a ledger row, and every change leaves an audit entry. Observability is where you read them back, from the headline numbers down to one request's stages.",
    blocks: [
      { t: "h2", text: "From the overview to one request" },
      { t: "hub", leftTitle: "Overview", rightTitle: "Detail and proof", center: { label: "Ledger and audit", sub: "written for every request and change" },
        left: [d("Dashboard", "gauge", "spend against budget, health", "observability", "dashboard"), d("Analytics Explorer", "activity", "chart with filters and groups", "observability", "analytics"), d("MLOps observability", "cpu", "GPU use, queues, alerts", "observability", "mlops-observability")],
        right: [d("Request Trace", "search", "one request, stage by stage", "observability", "request-trace"), d("Usage Explorer", "database", "one row per request", "observability", "usage"), d("Audit Explorer", "scroll", "who changed what and when", "observability", "audit")] },
      { t: "h2", text: "Following a number down" },
      { t: "flow", steps: [
        { label: "Dashboard", sub: "a number looks wrong", tone: "muted" },
        { label: "Usage Explorer", sub: "find the rows behind it", tone: "accent" },
        { label: "Request Trace", sub: "see each stage and its decision", tone: "accent" },
        { label: "Audit Explorer", sub: "who changed the rule that decided", tone: "ink" },
      ], caption: "Each step links to the next, so the answer is a few clicks away." },
    ],
    related: [{ title: "Budgets", body: "Act on what you see.", href: "/docs/governance/budgets" }, { title: "Policy Studio", body: "Change the rule that decided.", href: "/docs/governance/policy-studio" }],
  },

  organization: {
    icon: "building",
    tagline: "Tenants, people, roles, billing and notifications.",
    intro: "The organization is the account. Inside it, tenants isolate teams and environments, people get roles, usage becomes invoices and events reach the right channels.",
    blocks: [
      { t: "h2", text: "Setting up the organization" },
      { t: "hub", leftTitle: "Structure and access", rightTitle: "Money and messages", center: { label: "Your organization", sub: "the account and its rules" },
        left: [d("Tenants", "building", "the isolation boundary", "organization", "tenants"), d("People and access", "users", "who can sign in", "organization", "people"), d("Roles and permissions", "key", "who can do what, where", "organization", "roles")],
        right: [d("Billing", "wallet", "usage and invoices", "organization", "billing"), d("Payments", "wallet", "what agents collect", "organization", "payments"), d("Notification Center", "bell", "channels and rules", "organization", "notifications")] },
      { t: "h2", text: "From usage to invoice" },
      { t: "flow", steps: [
        { label: "Requests and runs", sub: "metered as they happen", tone: "muted" },
        { label: "Usage accrues", sub: "hourly", tone: "accent" },
        { label: "Month closes", sub: "a fixed figure per organization", tone: "accent" },
        { label: "Invoice", sub: "monthly, in arrears", tone: "ink" },
      ] },
    ],
    related: [{ title: "Budgets", body: "Cap what a tenant can spend.", href: "/docs/governance/budgets" }, { title: "Roles and access", body: "The four console roles.", href: "/docs/start/roles-and-access" }],
  },

  developer: {
    icon: "code",
    tagline: "Call the platform from code.",
    intro: "Applications use an API key against the data plane. Machines use a service account to get a short-lived token for the control plane. Errors share one shape with a stable code.",
    blocks: [
      { t: "h2", text: "Two APIs, two kinds of credential" },
      { t: "hub", leftTitle: "Who calls", rightTitle: "What they call", center: { label: "tok∑ner APIs", sub: "one error shape" },
        left: [d("API Keys", "key", "issued to applications", "developer", "api-keys"), d("Service Accounts", "users", "machine identities", "developer", "service-accounts")],
        right: [d("Data plane", "network", "what applications call", "developer", "api-reference"), d("Control plane", "cog", "what the console uses", "developer", "api-reference"), d("Errors", "shield", "stable codes", "developer", "errors")] },
      { t: "h2", text: "A service account gets a token" },
      { t: "sequence", actors: [{ label: "Your service" }, { label: "tok∑ner", sub: "token endpoint" }, { label: "Control plane API" }], messages: [
        { from: 0, to: 1, text: "Client ID and secret" },
        { from: 1, to: 0, text: "Short-lived token", dashed: true },
        { from: 0, to: 2, text: "API call with the token" },
        { from: 2, to: 0, text: "Response, or an error with a stable code", dashed: true },
      ], caption: "The secret is exchanged for a token, so it is not sent on every call." },
    ],
    related: [{ title: "Make your first request", body: "Create a key and call the gateway.", href: "/docs/start/first-request" }, { title: "Roles and permissions", body: "What a token may do.", href: "/docs/organization/roles" }],
  },

};
