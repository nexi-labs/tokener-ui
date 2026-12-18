/**
 * The organisation's usage statement. Live: GET /api/v1/orgs/{org}/agentos/usage/statement?month=2026-12. It lists the units the organisation used in a month, meter by meter, priced from
 * the price catalogue by the day each unit was used, with a day by day series. It is an estimate until the month closes, and it is before tax and any reserved-capacity discount;
 * invoices come from Billing. Money is in millionths of a dollar.
 * Sample workspace: no units, because nothing reports usage for a sample.
 */
import { http } from "@/lib/api/client";
import { usd as priceUsd, type Band } from "@/lib/pricing/pricing";

export type Segment = { version: number; effectiveFrom: string; quantity: number; freeUnits: number; billableUnits: number; bands: Band[]; totalMicros: number };
export type Day = { day: string; quantity: number };
export type Line = { meterId: string; product: string; name: string; unit: string; quantity: number; segments: Segment[]; unpricedQuantity: number; totalMicros: number; daily: Day[] };
export type Statement = { orgId: string; month: string; currency: string; generatedAt: string; estimate: boolean; lines: Line[]; totalMicros: number; unpricedMeters: number };

/** The service leaves out a number that is zero or a list that is empty, and a band with no ceiling has no `to`. Read them as plain values so the page can test for them simply. */
export const fixStatement = (s: Statement): Statement => ({
  ...s, lines: (s.lines ?? []).map((l) => ({ ...l, unpricedQuantity: l.unpricedQuantity ?? 0, totalMicros: l.totalMicros ?? 0, daily: l.daily ?? [], segments: (l.segments ?? []).map((g) => ({ ...g, freeUnits: g.freeUnits ?? 0, billableUnits: g.billableUnits ?? 0, totalMicros: g.totalMicros ?? 0, bands: (g.bands ?? []).map((b) => ({ ...b, to: b.to ?? null })) })) })),
  totalMicros: s.totalMicros ?? 0, unpricedMeters: s.unpricedMeters ?? 0,
});

export const usageApi = {
  statement: async (org: string, month?: string) => fixStatement(await http.get<Statement>(`/api/v1/orgs/${encodeURIComponent(org)}/agentos/usage/statement`, month ? { month } : undefined)),
};

/** The empty statement of a sample workspace. */
export const emptyStatement = (month: string): Statement => ({ orgId: "sample", month, currency: "USD", generatedAt: new Date(0).toISOString(), estimate: true, lines: [], totalMicros: 0, unpricedMeters: 0 });

/** The current month and the five before it, newest first, as 2026-12. */
export function recentMonths(now: Date = new Date(), count = 6): string[] {
  const out: string[] = []; let y = now.getUTCFullYear(); let m = now.getUTCMonth();
  for (let i = 0; i < count; i++) { out.push(`${y}-${String(m + 1).padStart(2, "0")}`); m -= 1; if (m < 0) { m = 11; y -= 1; } }
  return out;
}
export const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** The units a line has under a price, said once: "304 charged after 100 free". */
export const chargedSummary = (g: Segment) => (g.freeUnits > 0 ? `${g.billableUnits.toLocaleString("en-US")} charged after ${Math.min(g.freeUnits, g.quantity).toLocaleString("en-US")} free` : `${g.billableUnits.toLocaleString("en-US")} charged`);

/** Products in the order of their first line, each with its lines and what they come to. */
export function byProduct(lines: Line[]): { product: string; lines: Line[]; totalMicros: number }[] {
  const by = new Map<string, Line[]>();
  for (const l of lines) by.set(l.product, [...(by.get(l.product) ?? []), l]);
  return [...by.entries()].map(([product, ls]) => ({ product, lines: ls, totalMicros: ls.reduce((n, l) => n + l.totalMicros, 0) }));
}

/** A charge as dollars and cents. Prices can be fractions of a cent, so a sum is rounded to the cent for display. */
export const dollars = (micros: number) => `$${(Math.round(micros / 10_000) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** "1 run", "2 runs". Units that already count several ("1,000 requests") or are abbreviations ("GB") do not change. */
export const unitFor = (n: number, unit: string) => (n === 1 || /^\d/.test(unit) || /s$/.test(unit) || /^[A-Z]{1,4}$/.test(unit) ? unit : `${unit}s`);
/** What a segment charged per unit, said briefly: "$0.40 per 1,000 requests, then $0.25". */
export function segmentPrice(g: Segment, unit: string): string {
  const parts = g.bands.map((b, i) => (i === 0 ? `${priceUsd(b.unitPriceMicros)} per ${unit}` : `${priceUsd(b.unitPriceMicros)}`));
  return parts.join(", then ") + (g.freeUnits > 0 ? ` · ${g.freeUnits.toLocaleString("en-US")} free` : "");
}

/** Closing a month, for the platform's operators. */
export type ClosedOrg = { orgId: string; totalMicros: number; meters: number; unpricedMeters: number; alreadyClosed: boolean };
export type CloseResult = { month: string; closed: number; alreadyClosed: number; totalMicros: number; organisations: ClosedOrg[] };

/** Zero, false and an empty list are left out of the wire form. */
export const fixClose = (r: CloseResult): CloseResult => ({
  ...r, closed: r.closed ?? 0, alreadyClosed: r.alreadyClosed ?? 0, totalMicros: r.totalMicros ?? 0,
  organisations: (r.organisations ?? []).map((o) => ({ ...o, totalMicros: o.totalMicros ?? 0, meters: o.meters ?? 0, unpricedMeters: o.unpricedMeters ?? 0, alreadyClosed: !!o.alreadyClosed })),
});
const closeBase = (org: string) => `/api/v1/orgs/${encodeURIComponent(org)}/agentos/platform/usage`;
export const closeApi = {
  all: async (org: string, month: string) => fixClose(await http.post<CloseResult>(`${closeBase(org)}/close-all`, { month })),
  one: async (org: string, customer: string, month: string): Promise<Statement> => fixStatement(await http.post<Statement>(`${closeBase(org)}/close`, { orgId: customer.trim(), month })),
};

/** The months an operator can close: the six before this one, newest first. A month closes only after it has ended. */
export const closableMonths = (now: Date = new Date()): string[] => recentMonths(now, 7).slice(1);
