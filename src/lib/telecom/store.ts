"use client";

import { useSyncExternalStore } from "react";
import { agents as agentStore } from "@/lib/agents/store";
import { CONNECTORS, JOBS, SECRET_REF, decide, probe, sampleCalls, samplePlacements, sampleServers, sampleSites, toolsOf, validatePlacement, type Call, type PlaceInput, type Placement, type Probe, type Result, type Server, type Site } from "./hub";

/**
 * In memory store behind Telecom Hub in the sample workspace. It lives in this browser tab and starts again from the sample on reload or reset.
 * Connecting a system here only checks the shape of the secret reference and returns a fixed record; nothing leaves the browser.
 */
type State = { sites: Site[]; servers: Server[]; placements: Placement[]; calls: Call[]; connected: Record<string, string> };
let state: State | null = null; let seq = 100;
const listeners = new Set<() => void>();
const init = (): State => ({ sites: sampleSites(), servers: sampleServers(), placements: samplePlacements(), calls: sampleCalls(), connected: { "tmf-alarms": "vault://telecom/alarms", "tmf-inventory": "vault://telecom/inventory", servicenow: "vault://telecom/servicenow", "tmf-billing": "vault://telecom/billing" } });
const get = (): State => (state ??= init());
const set = (p: Partial<State>) => { state = { ...get(), ...p }; listeners.forEach((l) => l()); };
const nid = (p: string) => `${p}_${(++seq).toString(36)}`;
export const useTelecom = (): State => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, get, get);
export const resetTelecom = () => { state = init(); listeners.forEach((l) => l()); };
export const telecomNow = (): State => get();

export const telecom = {
  /** Tests a connector with its secret reference and, when the test passes, keeps the reference. */
  connect(connectorId: string, secretRef: string): Probe {
    const c = CONNECTORS.find((x) => x.id === connectorId); if (!c) return { ok: false, error: "Unknown connector." };
    const r = probe(c, secretRef); if (r.ok) set({ connected: { ...get().connected, [connectorId]: secretRef.trim() } });
    return r;
  },
  disconnect(connectorId: string): Result<null> {
    const using = get().placements.filter((p) => p.status === "live" && p.connectors.includes(connectorId));
    if (using.length) return { ok: false, error: `${using.map((p) => p.name).join(", ")} still use${using.length === 1 ? "s" : ""} this system. Retire ${using.length === 1 ? "it" : "them"} first.` };
    const { [connectorId]: _gone, ...rest } = get().connected; set({ connected: rest }); return { ok: true, value: null };
  },
  place(input: Omit<PlaceInput, "connected">): Result<Placement> {
    const s = get(); const err = validatePlacement({ ...input, connected: Object.keys(s.connected) }, s.sites, s.placements); if (err) return { ok: false, error: err };
    const job = JOBS.find((j) => j.id === input.jobId)!; const site = s.sites.find((x) => x.id === input.siteId)!;
    let agentId: string | undefined;
    const reg = agentStore.register({ name: input.name, title: job.name, description: job.summary, owner: "You", department: "Network operations", framework: "tokener", endpoint: `https://${site.id.replace("site-", "")}.sites.example/agents/${input.name}`, control: "governed", risk: "low" });
    if (reg.ok) agentId = reg.value.id;
    const p: Placement = { id: nid("plc"), name: input.name, jobId: job.id, siteId: site.id, connectors: job.connectors, limits: input.limits, createdAt: new Date().toISOString(), status: "live", agentId };
    set({ placements: [p, ...s.placements], sites: s.sites.map((x) => (x.id === site.id ? { ...x, gpuFree: x.gpuFree - job.gpu } : x)) });
    return { ok: true, value: p };
  },
  retire(id: string): Result<Placement> {
    const s = get(); const p = s.placements.find((x) => x.id === id && x.status === "live"); if (!p) return { ok: false, error: "Placement not found." };
    const job = JOBS.find((j) => j.id === p.jobId)!; const n = { ...p, status: "retired" as const };
    set({ placements: s.placements.map((x) => (x.id === id ? n : x)), sites: s.sites.map((x) => (x.id === p.siteId ? { ...x, gpuFree: Math.min(x.gpuTotal, x.gpuFree + job.gpu) } : x)) });
    return { ok: true, value: n };
  },
  trust(serverId: string, on: boolean): void { set({ servers: get().servers.map((x) => (x.id === serverId ? { ...x, trusted: on } : x)) }); },
  /** Sends a call through the gateway. Both allowed and denied calls are logged. */
  call(placementId: string, serverId: string, toolName: string): Result<Call> {
    const s = get(); const p = s.placements.find((x) => x.id === placementId && x.status === "live"); if (!p) return { ok: false, error: "Pick an agent that is deployed." };
    const server = s.servers.find((x) => x.id === serverId); if (!server) return { ok: false, error: "Pick a server." };
    const tool = toolsOf(server).find((t) => t.name === toolName); if (!tool) return { ok: false, error: "Pick a tool." };
    const d = decide(p, server, tool);
    const c: Call = { id: nid("call"), at: new Date().toISOString(), agent: p.name, server: server.name, tool: tool.name, kind: tool.kind, ...d };
    set({ calls: [c, ...s.calls] }); return { ok: true, value: c };
  },
};
export { SECRET_REF };
