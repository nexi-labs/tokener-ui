/** What each unit of the home rack shows when it slides out. Names and notes match the product pages they link to. */
export type RackFeature = { name: string; note: string; href: string };
export type RackUnit = { key: "gateway" | "policy" | "budgets" | "models" | "agents" | "audit"; label: string; title: string; href: string; tagline: string; features: RackFeature[] };

export const RACK_UNITS: RackUnit[] = [
  {
    key: "gateway", label: "GATEWAY", title: "AI Gateway", href: "/product/gateway", tagline: "One endpoint in front of every model",
    features: [
      { name: "Drop-in compatible", note: "Change the base URL and keep your client", href: "/product/gateway" },
      { name: "Streaming and realtime", note: "SSE and WebSocket, metered as they flow", href: "/product/gateway" },
      { name: "Fail-mode control", note: "Fail open or closed, per tenant", href: "/product/gateway" },
      { name: "Provider registry", note: "Health-aware routing and failover", href: "/product/provider-registry" },
    ],
  },
  {
    key: "policy", label: "POLICY", title: "Policy Engine", href: "/product/policy-engine", tagline: "Governance written as versioned policy",
    features: [
      { name: "Deny overrides", note: "The first deny wins and the reason is recorded", href: "/product/policy-engine" },
      { name: "Inheritance", note: "Set once at the organization, tighten below", href: "/product/policy-engine" },
      { name: "Simulate first", note: "Replay a draft against recent requests", href: "/product/policy-engine" },
      { name: "Document processing", note: "Scan, extract and redact before a model sees a file", href: "/product/documents" },
    ],
  },
  {
    key: "budgets", label: "BUDGETS", title: "Cost and Budgets", href: "/product/cost-and-budgets", tagline: "Warn, throttle, then block",
    features: [
      { name: "Token or cost ceilings", note: "Whichever trips first enforces", href: "/product/cost-and-budgets" },
      { name: "A ladder, not a cliff", note: "Warn at one level, throttle at the next, block at the limit", href: "/product/cost-and-budgets" },
      { name: "Every level", note: "Organization down to a single user", href: "/product/cost-and-budgets" },
      { name: "Cost optimization", note: "Fewest tokens before the call", href: "/product/cost-optimization" },
    ],
  },
  {
    key: "models", label: "MODELS & DATA", title: "Models and data", href: "/product/mlops", tagline: "Run the AI you own, on your GPUs",
    features: [
      { name: "Model registry", note: "Versions, provenance and approvals", href: "/product/mlops/model-registry" },
      { name: "Model library", note: "Uploads scanned for code that runs on load", href: "/product/mlops/model-library" },
      { name: "RAG", note: "Knowledge bases your models can cite", href: "/product/mlops/rag" },
      { name: "Refinery", note: "Prepare and clean data for training", href: "/product/mlops/refinery" },
      { name: "Pipeline builder", note: "One versioned spec, two ways to author it", href: "/product/mlops/pipeline-builder" },
      { name: "Deployments", note: "Endpoints on your own GPUs", href: "/product/mlops/deployments" },
    ],
  },
  {
    key: "agents", label: "AGENT OS", title: "Agent OS", href: "/product/agent-os", tagline: "Run agents as a governed mesh",
    features: [
      { name: "Agent Networks", note: "Who can reach each agent, and what it may call", href: "/product/agent-os#networks" },
      { name: "Agent Mesh", note: "Agents working one case, with handoffs and limits", href: "/product/agent-os#mesh" },
      { name: "Constellation", note: "A live map of every agent and its rules", href: "/product/agent-os#constellation" },
      { name: "Approvals", note: "A person decides where it counts", href: "/product/agent-os#approvals" },
      { name: "Conductor", note: "Choose how each agent runs", href: "/product/agent-os#conductor" },
      { name: "Evals", note: "Test a change before it ships", href: "/product/agent-os#evals" },
    ],
  },
  {
    key: "audit", label: "AUDIT", title: "Observability and Audit", href: "/product/observability", tagline: "Spend, usage and an immutable trail",
    features: [
      { name: "Analytics Explorer", note: "Slice cost and tokens by tenant, model and time", href: "/product/observability" },
      { name: "Append-only audit", note: "Actor, action, before and after for every change", href: "/product/observability" },
      { name: "Alerts that reach people", note: "Slack, Teams, Discord, email and webhooks", href: "/product/observability" },
    ],
  },
];
