import type { DocSection } from "../types";

export const TELECOM: DocSection = {
  id: "telecom",
  title: "Telecom Hub",
  blurb: "Deploy AI agents next to telecom systems, read-only, with every call to those systems going through one gateway.",
  pages: [
    {
      slug: "overview",
      title: "Telecom Hub",
      summary: "Put an AI agent to work on alarms, tickets and bills without giving it the ability to change anything.",
      console: "/telecom",
      role: "viewer",
      blocks: [
        { t: "callout", tone: "sample", title: "Telecom Hub runs on sample data", text: "Phase 1 is a working sample. The sites, systems and calls are examples, nothing connects to a real network, controller or billing system, and a secret reference is only checked for its shape. The service provides the same screens against your own systems." },
        { t: "p", text: "Telecom Hub is a layer on top of tok∑ner's agent governance. It does not try to be a radio algorithm or a network controller. It answers the questions an operator asks before letting an agent near live systems: where does it run, what can it reach, what may it do, and what did it do." },
        { t: "flow", steps: [{ label: "Pick a job", sub: "Alarm triage, tickets, bills" }, { label: "Pick where it runs", sub: "Recommended with a reason" }, { label: "Connect systems", sub: "Secret reference, one test read" }, { label: "Set limits", sub: "Read-only" }, { label: "Deploy", sub: "Appears in Agent OS" }], caption: "The five steps in Deploy an agent." },
        { t: "h2", text: "The three phases" },
        { t: "table", head: ["Phase", "What it adds", "Status"], rows: [
          ["**1 Govern**", "A read-only agent, a gateway with a trusted-server catalogue, ticketing and operations connectors.", "Here, on sample data"],
          ["**2 Act safely**", "Agents propose changes and a person approves them. Network controller and billing change connectors. A dry run on recorded alarms.", "Later"],
          ["**3 Provision models**", "A fleet of models by site, packaging for sites that are offline, edge and radio hosting, a canary across sites.", "Later"],
        ] },
        { t: "p", text: "Jobs and systems that belong to a later phase are shown, marked with their phase, and cannot be deployed yet." },
      ],
    },
    {
      slug: "deploy-an-agent",
      title: "Deploy an agent",
      summary: "Choose a job, where it runs, which systems it reads and its limits, in five steps.",
      console: "/telecom/deploy",
      role: "developer",
      blocks: [
        { t: "steps", items: [
          { title: "Job", body: "Alarm triage, trouble-ticket drafting and bill explanation are available. Configuration check and radio parameter tuning are shown for later phases." },
          { title: "Where", body: "Each site is listed with the reasons it can or cannot run the job: whether it is online, whether it reaches the right systems, how many GPUs are free and whether customer data may leave the country. The best fit is recommended, with the reason in a sentence. A site that accepts no inbound connections is flagged, not denied: it pulls its work out." },
          { title: "Systems", body: "Each system the job needs is connected with a **secret reference** such as `vault://telecom/servicenow`. Never paste the secret. **Test** reads one harmless record to show the link works." },
          { title: "Limits", body: "Agents are read-only. Set how many calls per minute and how many records per call, up to 600 and 1000." },
          { title: "Deploy", body: "Name the agent and deploy it. It uses a GPU at its site and is registered in Agent OS as a governed, low-risk agent." },
        ] },
        { t: "callout", tone: "note", title: "Why read-only first", text: "An agent that can only read can be wrong without breaking anything. It earns the right to propose changes in phase 2, after it has run for a while where people can see it." },
      ],
    },
    {
      slug: "sites",
      title: "Sites",
      summary: "The places an agent can run, how much room each has and what it can reach.",
      console: "/telecom/sites",
      role: "viewer",
      blocks: [
        { t: "p", text: "A site has a kind (central data centre, regional, edge cabinet or on premises), the systems it reaches, graphics GPUs free and in use, whether anything may connect in, whether it is in the country, and whether it is online. Deploying an agent takes a card from its site, and retiring it gives the card back." },
      ],
    },
    {
      slug: "gateway",
      title: "Gateway",
      summary: "Every call an agent makes to a telecom system goes through the gateway, which allows or refuses it and writes it down.",
      console: "/telecom/gateway",
      role: "developer",
      blocks: [
        { t: "p", text: "A call is allowed only when all three hold:" },
        { t: "list", ordered: true, items: ["The server is in the trusted catalogue and is trusted right now.", "The agent was given that system when it was deployed.", "The call is within the agent's limits. A tool that changes something is denied for a read-only agent."] },
        { t: "p", text: "**Try a call** sends a call through the same decision and logs it, so you can see a change tool denied and an untrusted server turned away. **Stop trusting** a server and every agent loses it at once. The **call log** lists allowed and denied calls with the reason." },
        { t: "table", head: ["System", "Kind", "Standard", "Phase"], rows: [
          ["Ticketing (ServiceNow)", "Ticketing", "REST", "1"],
          ["Alarm management", "Operations support", "TM Forum 642", "1"],
          ["Resource inventory", "Operations support", "TM Forum 639", "1"],
          ["Billing", "Business support", "TM Forum 678", "1"],
          ["Network controller", "Network controllers", "RESTCONF", "2"],
          ["Network APIs", "Network APIs", "CAMARA over MCP", "2"],
          ["Radio network management", "RAN management", "R1 (Non-RT RIC)", "3"],
        ] },
      ],
    },
  ],
};
