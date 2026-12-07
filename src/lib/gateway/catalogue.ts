"use client";

/**
 * The model catalogue: the models the platform can bring in, with each way to reach one and what the gateway can do for that way today. A signed-in workspace reads it from the service
 * (Agent OS routes under /platform/models), where the platform's operators keep it current. The sample workspace shows the entries that ship with the product, from a copy of the same file
 * that scripts/check-model-seed.cjs keeps identical to the service's. Prices are the vendor's list prices, not what tok∑ner charges.
 */
import { useCallback, useEffect, useState } from "react";
import { http } from "@/lib/api/client";
import { liveOrgId, useMlopsStatus } from "@/lib/mlops/store";
import seed from "./model-catalogue.seed.json";

export type Support = "supported" | "needs_adapter" | "planned";
export type RouteKind = "managed" | "self_hosted";
export type CatalogRoute = {
  id: string; label: string; kind: RouteKind; api: string; modelId?: string; endpoint?: string;
  price?: { inPerMillion: number; outPerMillion: number; currency: string; basis: string };
  gateway: Support; gatewayNote?: string; regions?: string; provider?: string;
};
export type CatalogModel = {
  id: string; vendor: string; name: string; family: string; summary: string; released: string; status: "preview" | "ga" | "retired"; openWeight: boolean;
  license?: { name: string; url?: string; terms?: string }; inputs: string[]; outputs: string[]; capabilities: string[]; contextTokens?: number; maxOutputTokens?: number;
  routes: CatalogRoute[]; sources: { title: string; url: string }[]; verifiedOn: string; note?: string; updatedBy?: string; updatedAt?: string;
};
export type Issue = { path: string; message: string; level: "error" | "warning" };
export type CatalogView = { model: CatalogModel; origin: "shipped" | "changed" | "added"; issues: Issue[] };

export const SUPPORT_LABEL: Record<Support, string> = { supported: "Works today", needs_adapter: "Needs an adapter", planned: "Planned" };
export const SUPPORT_TONE: Record<Support, "healthy" | "degraded" | "neutral"> = { supported: "healthy", needs_adapter: "degraded", planned: "neutral" };
export const CAPABILITY_LABEL: Record<string, string> = { chat: "Chat", tools: "Tool use", reasoning: "Reasoning", vision: "Vision", speech: "Speech", embeddings: "Embeddings", structured: "Structured output", coding: "Coding", agents: "Agents", search: "Web search", caching: "Prompt caching" };

export const tokens = (n?: number) => (n == null ? "not stated" : n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(2)}M` : `${Math.round(n / 1000)}K`);
export const daysSince = (iso: string, now = new Date()) => Math.floor((now.getTime() - new Date(`${iso}T00:00:00Z`).getTime()) / 86_400_000);
/** A model is called new for 60 days after its release. */
export const isNew = (m: CatalogModel) => daysSince(m.released) <= 60 && daysSince(m.released) >= -1;
export const stale = (m: CatalogModel) => daysSince(m.verifiedOn) > 90;
export const price = (r: CatalogRoute) => (r.price ? `${r.price.currency === "USD" ? "$" : `${r.price.currency} `}${r.price.inPerMillion.toFixed(2)} in, ${r.price.currency === "USD" ? "$" : ""}${r.price.outPerMillion.toFixed(2)} out per 1M tokens` : null);

const shipped = (): CatalogView[] => (seed as unknown as CatalogModel[]).map((m) => ({ model: m, origin: "shipped" as const, issues: [] })).sort((a, b) => b.model.released.localeCompare(a.model.released));

const base = (org: string) => `/api/v1/orgs/${encodeURIComponent(org)}/agentos/platform/models`;
export const catalogueApi = {
  list: (org: string, includeRetired = false) => http.get<CatalogView[]>(base(org), includeRetired ? { includeRetired: true } : undefined),
  validate: (org: string, m: unknown) => http.post<Issue[]>(`${base(org)}:validate`, m),
  save: (org: string, m: CatalogModel) => http.put<CatalogView>(`${base(org)}/${encodeURIComponent(m.id)}`, m),
  retire: (org: string, id: string) => http.post<CatalogView>(`${base(org)}/${encodeURIComponent(id)}:retire`, {}),
  revert: (org: string, id: string) => http.delete(`${base(org)}/${encodeURIComponent(id)}`),
};

/** The catalogue to show. Sample workspace: what ships. Signed in: what the service holds, retired models included only when asked for (operators). */
export function useCatalogue(includeRetired = false): { models: CatalogView[]; ready: boolean; live: boolean; error: string | null; reload: () => void } {
  const { mode } = useMlopsStatus();
  const live = mode === "live";
  const org = live ? liveOrgId() : null;
  const [models, setModels] = useState<CatalogView[]>(live ? [] : shipped());
  const [ready, setReady] = useState(!live);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    if (!live || !org) { setModels(shipped()); setReady(true); setError(null); return; }
    let off = false; setReady(false);
    catalogueApi.list(org, includeRetired).then((l) => { if (!off) { setModels(l); setError(null); setReady(true); } })
      .catch((e: Error) => { if (!off) { setError(e.message); setReady(true); } });
    return () => { off = true; };
  }, [live, org, includeRetired, tick]);
  return { models, ready, live, error, reload };
}
