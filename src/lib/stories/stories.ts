/**
 * Industry stories: a short illustrated example of how tokener is used in a real setting, shown over the first page of a console section.
 * Pure data and helpers. The pictures are drawn in `components/stories/StoryScene.tsx`; a story only says which setting to draw and what happens in it.
 */
export type Setting = "tower" | "bank" | "factory" | "logistics" | "fintech";
export type Section = "governance" | "agents" | "telecom" | "models" | "infrastructure" | "observability" | "organization" | "developer";

export type Story = {
  id: string; section: Section; industry: string; setting: Setting; title: string; intro: string;
  /** What happens in the picture: the event in the setting, the agent that handles it, and the systems it reaches through tokener. */
  event: string; agent: string; targets: string[];
  steps: string[]; controls: string[];
};

/** The first page of each section of the console. Opening it shows a story. */
export const OVERVIEW: Record<string, Section> = {
  "/policy-studio": "governance", "/agents": "agents", "/telecom": "telecom", "/providers": "models",
  "/mlops": "infrastructure", "/analytics": "observability", "/tenants": "organization", "/api-keys": "developer",
};

export const STORIES: Story[] = [
  { id: "tel-alarm", section: "telecom", industry: "Telecoms", setting: "tower", title: "Alarm triage at a mast site", intro: "A mast loses signal. The agent that triages alarms reads it, finds the others with the same cause and drafts the ticket, and cannot touch the network.",
    event: "Loss of signal", agent: "Alarm triage", targets: ["Alarm system", "Equipment inventory", "Ticketing"],
    steps: ["The alarm reaches the agent through the gateway, not directly.", "It reads the alarm system and the inventory and groups the alarms that share a cause.", "It drafts one ticket for a person to review. Any call that would change a system is denied."], controls: ["Read-only", "Runs at the nearest site", "Every call logged"] },
  { id: "tel-care", section: "telecom", industry: "Telecoms", setting: "tower", title: "A care agent explains a bill", intro: "A customer in the coverage area asks why the bill is higher. The agent reads the bill and answers in plain words.",
    event: "Bill question", agent: "Bill explanation", targets: ["Billing", "Customer record", "Care desk"],
    steps: ["The question comes from the care desk with the customer's account.", "The agent reads the bill and its charges, never the card details.", "It writes the explanation for the care agent. Credits need a person."], controls: ["Read-only", "Personal data masked", "Credit needs approval"] },
  { id: "bank-loan", section: "agents", industry: "Banking", setting: "bank", title: "A loan-review agent a banker must approve", intro: "An agent summarises a loan file and recommends a decision. It cannot approve anything alone.",
    event: "Loan file", agent: "Loan reviewer", targets: ["Credit bureau", "Customer record", "Approvals"],
    steps: ["Each agent is registered with an owner, so someone is accountable.", "Its calls to the credit bureau and the customer record go through tokener, so budget and policy apply.", "The recommendation waits in Approvals until a banker decides."], controls: ["Named owner", "Budget cap", "Human approval"] },
  { id: "log-dispatch", section: "agents", industry: "Logistics", setting: "logistics", title: "A dispatch agent with a cost cap", intro: "An agent re-plans deliveries when a truck is late. It may spend only what its budget allows.",
    event: "Truck delayed", agent: "Dispatch planner", targets: ["Fleet tracking", "Maps and traffic", "Driver messaging"],
    steps: ["A late truck raises an event.", "The agent compares routes using tracking and traffic data.", "When it reaches its monthly budget tokener stops it and tells its owner."], controls: ["Monthly budget", "Per-call limits", "Trace of every run"] },
  { id: "bank-pii", section: "governance", industry: "Banking", setting: "bank", title: "Keep account numbers out of prompts", intro: "A branch assistant must never send account numbers to a model. A policy catches them before they leave.",
    event: "Prompt with account number", agent: "Policy check", targets: ["Model provider", "Audit log", "Compliance alert"],
    steps: ["Every request passes the policy before it reaches a model.", "The account number is masked, or the request is stopped, depending on the rule.", "The decision and the rule that made it are written to the audit log."], controls: ["Masking", "Block rules", "Audit trail"] },
  { id: "fin-risk", section: "governance", industry: "Fintech", setting: "fintech", title: "Stop a risky payment summary", intro: "A payments assistant summarises disputes for support staff. A policy keeps card data and internal notes out of its answers.",
    event: "Dispute summary", agent: "Policy check", targets: ["Model provider", "Support desk", "Audit log"],
    steps: ["The dispute text is checked against the document policy.", "Card numbers are removed before the model sees them.", "The support desk gets a summary with no card data in it."], controls: ["Document policy", "Masking", "Audit trail"] },
  { id: "mfg-vision", section: "models", industry: "Manufacturing", setting: "factory", title: "A vision model on the factory floor", intro: "Cameras on a line send images to a defect model. tokener chooses the provider by cost and speed, and falls back when one is slow.",
    event: "Camera image", agent: "Model router", targets: ["Primary provider", "Backup provider", "Quality log"],
    steps: ["Providers are registered once, with their prices and limits.", "Each request goes to the cheapest provider that is fast enough.", "If one slows down the router moves traffic to the next, and the log shows why."], controls: ["Provider fallback", "Cost per request", "Speed limits"] },
  { id: "bank-failover", section: "models", industry: "Banking", setting: "bank", title: "Keep answering when a provider is down", intro: "A provider has an outage during opening hours. The branch assistant keeps working.",
    event: "Provider outage", agent: "Model router", targets: ["Provider A (down)", "Provider B", "Audit log"],
    steps: ["Health checks notice the outage within seconds.", "Traffic moves to the approved backup provider.", "Policies and budgets apply to the backup exactly as before."], controls: ["Health checks", "Approved backups", "Same policies"] },
  { id: "mfg-drift", section: "infrastructure", industry: "Manufacturing", setting: "factory", title: "Retrain a defect model when it drifts", intro: "New packaging changes what a good part looks like. The pipeline notices the model getting worse and retrains it.",
    event: "Model drifting", agent: "Pipeline", targets: ["Dataset", "Training run", "Model registry"],
    steps: ["Monitoring sees accuracy fall on new images.", "A pipeline builds a fresh dataset and trains a new version.", "The new version must pass its checks before it is promoted."], controls: ["Drift alerts", "Promotion gates", "Versioned models"] },
  { id: "log-canary", section: "infrastructure", industry: "Logistics", setting: "logistics", title: "Roll out a route model depot by depot", intro: "A new route model goes to one depot first, then more, and is pulled back if deliveries get slower.",
    event: "New model version", agent: "Release", targets: ["Depot 1", "Depot 2", "All depots"],
    steps: ["The new version takes a small share of requests.", "Quality, cost and speed are compared with the old version.", "If any is worse than its limit the release rolls back by itself."], controls: ["Canary share", "Automatic rollback", "Hold and resume"] },
  { id: "fin-cost", section: "observability", industry: "Fintech", setting: "fintech", title: "See what each team's agents cost", intro: "Finance asks why the AI bill rose. Analytics shows cost by team, agent and model for the same day.",
    event: "Bill rose 18%", agent: "Analytics", targets: ["Cost by team", "Cost by model", "Anomaly alert"],
    steps: ["Every request is tagged with its team and agent.", "Analytics adds them up by model, team and day.", "A spike raises an alert before the month closes."], controls: ["Cost by team", "Anomaly alerts", "Exportable reports"] },
  { id: "tel-health", section: "observability", industry: "Telecoms", setting: "tower", title: "Know when a site's agent slows down", intro: "An agent at an edge site starts answering slowly. The traces show where the time goes.",
    event: "Slow answers", agent: "Traces", targets: ["Slow step", "Site capacity", "On-call alert"],
    steps: ["Each run is recorded as a trace with its steps and timings.", "The slow step is highlighted with the site that ran it.", "An alert goes to the on-call engineer with the trace attached."], controls: ["Run traces", "Latency alerts", "Per-site view"] },
  { id: "bank-branch", section: "organization", industry: "Banking", setting: "bank", title: "Each branch gets its own limits", intro: "Regional offices share the platform but not each other's data, budgets or keys.",
    event: "New branch", agent: "Workspace", targets: ["Branch budget", "Branch roles", "Branch keys"],
    steps: ["A workspace is created for the branch.", "Roles say who may see and change what inside it.", "Budgets and quotas stop one branch using another's allowance."], controls: ["Separate workspaces", "Roles", "Budgets and quotas"] },
  { id: "tel-region", section: "organization", industry: "Telecoms", setting: "tower", title: "A workspace for each region", intro: "The northern and southern regions run their own agents, each with its own people and spend.",
    event: "Region added", agent: "Workspace", targets: ["Regional roles", "Regional budget", "Shared policies"],
    steps: ["Each region has its own workspace and administrators.", "Company-wide policies apply to every region.", "Spend rolls up to one view for the head office."], controls: ["Shared policies", "Regional roles", "Roll-up of spend"] },
  { id: "fin-keys", section: "developer", industry: "Fintech", setting: "fintech", title: "One key per service, rotated on schedule", intro: "Each service that calls a model has its own key with its own limits, so a leaked key costs little.",
    event: "Key near expiry", agent: "Key manager", targets: ["Payments service", "Support service", "Audit log"],
    steps: ["A key is issued to one service with limits on what it may call.", "It is rotated before it expires, without downtime.", "A revoked key stops working at once and the attempt is logged."], controls: ["Scoped keys", "Rotation", "Instant revoke"] },
  { id: "mfg-sdk", section: "developer", industry: "Manufacturing", setting: "factory", title: "Add governance to a line controller in minutes", intro: "An engineer points the plant's existing code at tokener. Calls are governed without rewriting it.",
    event: "Existing code", agent: "SDK", targets: ["Policies", "Budgets", "Traces"],
    steps: ["Change one base address and add a key.", "Requests now pass through policy and budget checks.", "Every call shows up as a trace the engineer can open."], controls: ["Drop-in", "Policies apply", "Traces"] },
];

export const storiesFor = (s: Section): Story[] => STORIES.filter((x) => x.section === s);

/** A random story for the section, never the one shown last when there is a choice. */
export function pickStory(section: Section, last?: string, rnd: () => number = Math.random): Story | undefined {
  const all = storiesFor(section); const pool = all.length > 1 ? all.filter((s) => s.id !== last) : all;
  return pool.length ? pool[Math.floor(rnd() * pool.length)] : undefined;
}

/** Saved choices. Both can fail (private windows, blocked storage), so reads and writes never throw. */
const KEY = { stories: "tok.stories.off", tour: "tok.tour.done" };
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ } };
export const storiesOff = () => read(KEY.stories) === "1";
export const setStoriesOff = (off: boolean) => write(KEY.stories, off ? "1" : null);
/** `tok.tour.off` is for scripted runs (screenshots, tests): it skips the tour for everyone. */
export const tourDone = (who = "") => read(`${KEY.tour}:${who}`) === "1" || read("tok.tour.off") === "1";
export const setTourDone = (done: boolean, who = "") => write(`${KEY.tour}:${who}`, done ? "1" : null);
