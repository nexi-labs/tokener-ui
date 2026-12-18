/**
 * Telecom Hub, phase 1 ("Govern"): deploy read-only agents next to telecom systems, with every call to those systems going through the gateway.
 *
 * Pure logic and sample data. Nothing here talks to a network, a controller or a billing system: the sample shows how the screens behave, and the
 * service will provide the same shapes. The product name lives in one constant so it can be changed in one place.
 */
export const TELECOM_HUB = "Telecom Hub";

export type Tier = "central" | "regional" | "edge" | "onprem";
export type Domain = "ops" | "care" | "billing" | "transport" | "ran";
export type Phase = 1 | 2 | 3;
export type Kind = "read" | "change";

export const TIER_LABEL: Record<Tier, string> = { central: "Central data centre", regional: "Regional", edge: "Edge cabinet", onprem: "On premises" };
export const DOMAIN_LABEL: Record<Domain, string> = { ops: "Operations", care: "Customer care", billing: "Billing", transport: "IP and transport", ran: "Radio network" };

export type Site = { id: string; name: string; tier: Tier; region: string; domains: Domain[]; gpuTotal: number; gpuFree: number; inbound: boolean; inCountry: boolean; online: boolean; note: string };
export type ToolDef = { name: string; kind: Kind; summary: string };
export type Connector = { id: string; name: string; family: string; protocol: string; phase: Phase; summary: string; sample: string; tools: ToolDef[] };
export type Job = { id: string; name: string; summary: string; domain: Domain; phase: Phase; access: Kind; connectors: string[]; model: string; gpu: number; tiers: Tier[]; inCountry: boolean };
export type Limits = { access: Kind; perMinute: number; maxRecords: number };
export type Placement = { id: string; name: string; jobId: string; siteId: string; connectors: string[]; limits: Limits; createdAt: string; status: "live" | "retired"; agentId?: string };
export type Call = { id: string; at: string; agent: string; server: string; tool: string; kind: Kind; decision: "allowed" | "denied"; reason: string };
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const PHASES: { phase: Phase; name: string; summary: string; items: string[] }[] = [
  { phase: 1, name: "Govern", summary: "Read-only agents, with every call through the gateway.", items: ["Telecom workspace", "Gateway with trusted servers", "Ticketing and operations connectors", "Read-only alarm triage and billing help"] },
  { phase: 2, name: "Act safely", summary: "Agents may propose changes, a person approves them.", items: ["Change safety layer", "Network controller and billing change connectors", "Dry run on recorded alarms"] },
  { phase: 3, name: "Provision models", summary: "Models are provisioned across sites.", items: ["Model fleet by site", "Packaging for sites that are offline", "Edge and radio hosting", "Canary across sites"] },
];

export const CONNECTORS: Connector[] = [
  { id: "servicenow", name: "ServiceNow", family: "Ticketing", protocol: "REST", phase: 1, summary: "Incidents and trouble tickets.", sample: "INC0042117: Packet loss on link 7, priority 2, assigned to Transport NOC",
    tools: [{ name: "search_incidents", kind: "read", summary: "Find incidents by text, state or site" }, { name: "get_incident", kind: "read", summary: "Read one incident" }, { name: "update_incident", kind: "change", summary: "Change an incident" }] },
  { id: "tmf-alarms", name: "Alarm management", family: "Operations support", protocol: "TM Forum 642", phase: 1, summary: "Network alarms from the operations support system.", sample: "ALM-88213: Loss of signal on port ge-0/0/7, router CORE-R2, raised 4 min ago",
    tools: [{ name: "list_alarms", kind: "read", summary: "List open alarms" }, { name: "get_alarm", kind: "read", summary: "Read one alarm" }, { name: "acknowledge_alarm", kind: "change", summary: "Acknowledge an alarm" }, { name: "clear_alarm", kind: "change", summary: "Clear an alarm" }] },
  { id: "tmf-inventory", name: "Resource inventory", family: "Operations support", protocol: "TM Forum 639", phase: 1, summary: "What equipment exists and how it is connected.", sample: "CORE-R2: router, site Central, 12 links, firmware 21.4",
    tools: [{ name: "get_resource", kind: "read", summary: "Read one piece of equipment" }, { name: "list_links", kind: "read", summary: "List links on a device" }] },
  { id: "tmf-billing", name: "Billing", family: "Business support", protocol: "TM Forum 678", phase: 1, summary: "Customer bills and charges.", sample: "Bill 2026-11 for account 7781: 31.40 total, 4.90 roaming charge on 3 Nov",
    tools: [{ name: "get_bill", kind: "read", summary: "Read a bill" }, { name: "list_charges", kind: "read", summary: "List the charges on a bill" }, { name: "adjust_charge", kind: "change", summary: "Credit or adjust a charge" }] },
  { id: "controller", name: "Network controller", family: "Network controllers", protocol: "RESTCONF", phase: 2, summary: "Read and change device configuration.", sample: "", tools: [{ name: "get_config", kind: "read", summary: "Read a device configuration" }, { name: "push_config", kind: "change", summary: "Apply a configuration" }] },
  { id: "camara", name: "Network APIs", family: "Network APIs", protocol: "CAMARA over MCP", phase: 2, summary: "Quality on demand and device location.", sample: "", tools: [{ name: "get_quality", kind: "read", summary: "Read the quality of a session" }, { name: "set_quality", kind: "change", summary: "Raise the quality of a session" }] },
  { id: "ran-r1", name: "Radio network management", family: "RAN management", protocol: "R1 (Non-RT RIC)", phase: 3, summary: "Radio parameters through the radio intelligent controller.", sample: "", tools: [{ name: "get_cell_kpis", kind: "read", summary: "Read cell indicators" }, { name: "set_parameter", kind: "change", summary: "Change a radio parameter" }] },
];

export const JOBS: Job[] = [
  { id: "alarm-triage", name: "Alarm triage", summary: "Reads new alarms, groups the ones that share a cause, and says which one to look at first.", domain: "ops", phase: 1, access: "read", connectors: ["tmf-alarms", "tmf-inventory", "servicenow"], model: "Small reasoning model", gpu: 1, tiers: ["central", "regional", "onprem"], inCountry: true },
  { id: "ticket-draft", name: "Trouble-ticket drafting", summary: "Writes the ticket for a person to review, with the alarm, the equipment and what was tried.", domain: "ops", phase: 1, access: "read", connectors: ["tmf-alarms", "tmf-inventory", "servicenow"], model: "Small reasoning model", gpu: 1, tiers: ["central", "regional", "onprem"], inCountry: true },
  { id: "bill-explain", name: "Bill explanation", summary: "Explains a bill to a care agent in plain words, charge by charge.", domain: "billing", phase: 1, access: "read", connectors: ["tmf-billing"], model: "Small chat model", gpu: 1, tiers: ["central", "regional"], inCountry: true },
  { id: "config-check", name: "Configuration check", summary: "Compares a device against its intended configuration and lists the drift.", domain: "transport", phase: 2, access: "read", connectors: ["controller", "tmf-inventory"], model: "Small reasoning model", gpu: 1, tiers: ["central", "regional", "onprem"], inCountry: true },
  { id: "ran-tuning", name: "Radio parameter tuning", summary: "Suggests radio parameter changes from cell indicators, for a person to approve.", domain: "ran", phase: 3, access: "change", connectors: ["ran-r1"], model: "Compact model", gpu: 1, tiers: ["regional", "edge", "onprem"], inCountry: true },
];

export const sampleSites = (): Site[] => [
  { id: "site-central", name: "Central data centre", tier: "central", region: "Capital", domains: ["ops", "care", "billing", "transport"], gpuTotal: 32, gpuFree: 21, inbound: true, inCountry: true, online: true, note: "Main operations and billing systems are reachable from here." },
  { id: "site-north", name: "North regional", tier: "regional", region: "North", domains: ["ops", "transport", "ran"], gpuTotal: 8, gpuFree: 5, inbound: true, inCountry: true, online: true, note: "Close to the transport network for the north." },
  { id: "site-south", name: "South regional", tier: "regional", region: "South", domains: ["ops", "ran", "care"], gpuTotal: 8, gpuFree: 0, inbound: true, inCountry: true, online: true, note: "All GPUs are in use." },
  { id: "site-core", name: "Core exchange", tier: "onprem", region: "Capital", domains: ["ops", "transport"], gpuTotal: 4, gpuFree: 2, inbound: false, inCountry: true, online: true, note: "No inbound connections. The site pulls work outbound only." },
  { id: "site-edge14", name: "Edge cabinet 14", tier: "edge", region: "North", domains: ["ran"], gpuTotal: 2, gpuFree: 1, inbound: false, inCountry: true, online: true, note: "Radio site with one spare GPU." },
  { id: "site-edge22", name: "Edge cabinet 22", tier: "edge", region: "South", domains: ["ran"], gpuTotal: 2, gpuFree: 2, inbound: false, inCountry: true, online: false, note: "Offline since the last link check." },
  { id: "site-cloud", name: "Cloud region (abroad)", tier: "central", region: "Abroad", domains: ["ops", "care", "billing", "transport"], gpuTotal: 64, gpuFree: 60, inbound: true, inCountry: false, online: true, note: "Plenty of capacity, outside the country." },
];

export const DEFAULT_LIMITS: Limits = { access: "read", perMinute: 60, maxRecords: 50 };
export const SECRET_REF = /^(vault|secret|env):\/\/[A-Za-z0-9_./-]{2,}$/;

export type Fit = { site: Site; ok: boolean; blockers: string[]; notes: string[]; score: number };

/** How well each site suits a job. A site with a blocker cannot run it; the rest are ranked, and the first of them is the recommendation. */
export function rankSites(job: Job, sites: Site[]): { fits: Fit[]; best?: Fit; reason: string } {
  const fits: Fit[] = sites.map((site) => {
    const blockers: string[] = []; const notes: string[] = [];
    if (!site.online) blockers.push("The site is offline.");
    if (!job.tiers.includes(site.tier)) blockers.push(`${job.name} does not run on this kind of site (${TIER_LABEL[site.tier].toLowerCase()}).`);
    if (!site.domains.includes(job.domain)) blockers.push(`The site does not reach ${DOMAIN_LABEL[job.domain].toLowerCase()} systems.`);
    if (site.gpuFree < job.gpu) blockers.push(`It needs ${job.gpu} graphics GPU${job.gpu > 1 ? "s" : ""} and ${site.gpuFree} ${site.gpuFree === 1 ? "is" : "are"} free.`);
    if (job.inCountry && !site.inCountry) blockers.push("Customer data may not leave the country.");
    if (!site.inbound) notes.push("Inbound connections are not allowed, so the site pulls work outbound only.");
    if (site.gpuFree - job.gpu >= 0 && site.gpuTotal > 0) notes.push(`${site.gpuFree - job.gpu} of ${site.gpuTotal} GPUs would stay free.`);
    const score = blockers.length ? -1 : (site.gpuFree - job.gpu) / Math.max(site.gpuTotal, 1) * 50 + (site.domains.length === 1 ? 20 : 0) + (site.inbound ? 10 : 0) + (job.tiers.indexOf(site.tier) === 0 ? 15 : 0);
    return { site, ok: !blockers.length, blockers, notes, score };
  });
  const usable = fits.filter((f) => f.ok).sort((a, b) => b.score - a.score);
  const best = usable[0];
  const reason = best ? `${best.site.name}: it reaches ${DOMAIN_LABEL[job.domain].toLowerCase()} systems, has ${best.site.gpuFree} free GPU${best.site.gpuFree === 1 ? "" : "s"}${best.site.inCountry ? " and keeps data in the country" : ""}.` : "No site can run this job as things are. The reasons are listed against each site.";
  return { fits: fits.sort((a, b) => (b.ok ? 1 : 0) - (a.ok ? 1 : 0) || b.score - a.score), best, reason };
}

export type Probe = { ok: true; record: string } | { ok: false; error: string };

/** The connection test reads one harmless record. In the sample the record is fixed; it fails when the secret reference is not a reference. */
export function probe(connector: Connector, secretRef: string): Probe {
  if (connector.phase > 1) return { ok: false, error: `${connector.name} arrives in phase ${connector.phase}.` };
  if (!secretRef.trim()) return { ok: false, error: "Give the secret reference the connector should use." };
  if (!SECRET_REF.test(secretRef.trim())) return { ok: false, error: "That does not look like a secret reference. Use something like vault://telecom/servicenow. Never paste the secret itself." };
  return { ok: true, record: connector.sample };
}

export type PlaceInput = { name: string; jobId: string; siteId: string; limits: Limits; connected: string[] };

/** Checks a placement before it is created. Phase 1 places read-only jobs, with every system the job needs connected. */
export function validatePlacement(input: PlaceInput, sites: Site[], existing: Placement[]): string | null {
  const job = JOBS.find((j) => j.id === input.jobId); if (!job) return "Pick a job.";
  const site = sites.find((s) => s.id === input.siteId); if (!site) return "Pick where it runs.";
  if (!/^[a-z][a-z0-9-]{1,62}$/.test(input.name)) return "Use 2 to 63 lowercase letters, digits and hyphens for the name.";
  if (existing.some((p) => p.name === input.name && p.status === "live")) return `A placement named ${input.name} already exists.`;
  if (job.phase > 1) return `${job.name} arrives in phase ${job.phase}.`;
  if (input.limits.access !== "read") return "Agents are read-only in this phase. Changing systems arrives in phase 2.";
  if (!Number.isInteger(input.limits.perMinute) || input.limits.perMinute < 1 || input.limits.perMinute > 600) return "Calls per minute must be between 1 and 600.";
  if (!Number.isInteger(input.limits.maxRecords) || input.limits.maxRecords < 1 || input.limits.maxRecords > 1000) return "Records per call must be between 1 and 1000.";
  const fit = rankSites(job, sites).fits.find((f) => f.site.id === site.id);
  if (!fit?.ok) return fit?.blockers[0] ?? "This site cannot run the job.";
  const missing = job.connectors.filter((c) => !input.connected.includes(c));
  if (missing.length) return `Connect ${missing.map((m) => CONNECTORS.find((c) => c.id === m)?.name ?? m).join(", ")} first.`;
  return null;
}

export type Server = { id: string; name: string; trusted: boolean; catalogued: boolean; connectorId?: string };

export const sampleServers = (): Server[] => [
  ...CONNECTORS.filter((c) => c.phase === 1).map((c) => ({ id: c.id, name: c.name, trusted: true, catalogued: true, connectorId: c.id })),
  { id: "sms-gateway", name: "Bulk SMS gateway", trusted: false, catalogued: false },
];

export function toolsOf(server: Server): ToolDef[] {
  return server.connectorId ? CONNECTORS.find((c) => c.id === server.connectorId)?.tools ?? [] : [{ name: "send_sms", kind: "change", summary: "Send a text message" }];
}

/** The gateway's decision for one call. It checks the server first, then whether the call changes anything, then the agent's own limits. */
export function decide(p: Pick<Placement, "limits" | "connectors">, server: Server, tool: ToolDef): { decision: "allowed" | "denied"; reason: string } {
  if (!server.trusted) return { decision: "denied", reason: server.catalogued ? `${server.name} is not trusted right now.` : `${server.name} is not in the trusted catalogue.` };
  if (server.connectorId && !p.connectors.includes(server.connectorId)) return { decision: "denied", reason: `This agent was not given ${server.name}.` };
  if (tool.kind === "change" && p.limits.access === "read") return { decision: "denied", reason: "This agent is read-only. Changing systems arrives in phase 2." };
  return { decision: "allowed", reason: tool.kind === "read" ? "Read call on a trusted server." : "Change call." };
}

export const sampleCalls = (now = Date.now()): Call[] => {
  const t = (m: number) => new Date(now - m * 60_000).toISOString();
  return [
    { id: "call_1", at: t(3), agent: "alarm-triage-north", server: "Alarm management", tool: "list_alarms", kind: "read", decision: "allowed", reason: "Read call on a trusted server." },
    { id: "call_2", at: t(3), agent: "alarm-triage-north", server: "Resource inventory", tool: "get_resource", kind: "read", decision: "allowed", reason: "Read call on a trusted server." },
    { id: "call_3", at: t(2), agent: "alarm-triage-north", server: "Alarm management", tool: "clear_alarm", kind: "change", decision: "denied", reason: "This agent is read-only. Changing systems arrives in phase 2." },
    { id: "call_5", at: t(9), agent: "bill-help-care", server: "Bulk SMS gateway", tool: "send_sms", kind: "change", decision: "denied", reason: "Bulk SMS gateway is not in the trusted catalogue." },
    { id: "call_4", at: t(11), agent: "bill-help-care", server: "Billing", tool: "get_bill", kind: "read", decision: "allowed", reason: "Read call on a trusted server." },
  ];
};

export const samplePlacements = (now = Date.now()): Placement[] => [
  { id: "plc_1", name: "alarm-triage-north", jobId: "alarm-triage", siteId: "site-north", connectors: ["tmf-alarms", "tmf-inventory", "servicenow"], limits: DEFAULT_LIMITS, createdAt: new Date(now - 6 * 86_400_000).toISOString(), status: "live" },
  { id: "plc_2", name: "bill-help-care", jobId: "bill-explain", siteId: "site-central", connectors: ["tmf-billing"], limits: { access: "read", perMinute: 30, maxRecords: 20 }, createdAt: new Date(now - 3 * 86_400_000).toISOString(), status: "live" },
];

/** Gpu cards a set of placements holds at each site. */
export const gpuHeld = (placements: Placement[], siteId: string): number =>
  placements.filter((p) => p.status === "live" && p.siteId === siteId).reduce((n, p) => n + (JOBS.find((j) => j.id === p.jobId)?.gpu ?? 0), 0);
