/**
 * The price catalogue client. Live: GET /api/v1/orgs/{org}/agentos/platform/prices (optionally ?at=), POST the same path to add a meter, GET .../{meter}, PUT .../{meter},
 * POST .../{meter}:propose, :discard, :publish, and GET .../{meter}:quote?quantity=&at=. A price is data: finance proposes a draft, another administrator publishes it, it takes
 * effect on its date, and a published price is never edited. Money is held in millionths of a dollar so a fraction of a cent adds up exactly.
 * Sample workspace: the meters that ship with the service, with no prices, because a sample number would look like a real one.
 */
import { http } from "@/lib/api/client";
import seed from "./meters.seed.json";

export type Tier = { upTo: number | null; unitPriceMicros: number };
export type Version = { number: number; status: "draft" | "published" | "discarded"; effectiveFrom: string; freeUnits: number; tiers: Tier[]; note: string; author: string; createdAt: string; publishedBy: string; publishedAt: string | null };
export type Meter = { id: string; product: string; name: string; unit: string; description: string; createdAt: string; versions: Version[]; listed: boolean };
export type Issue = { path: string; level: "error" | "warning"; message: string };
export type PriceView = { meter: Meter; current: Version | null; upcoming: Version | null; draft: Version | null; origin: "shipped" | "added"; issues: Issue[]; needsSecondPerson: boolean };
export type Band = { from: number; to: number | null; units: number; unitPriceMicros: number; amountMicros: number };
export type Quote = { meterId: string; meterName: string; unit: string; quantity: number; version: number; effectiveFrom: string; freeUnits: number; billableUnits: number; bands: Band[]; totalMicros: number };
export type Propose = { effectiveFrom: string; freeUnits: number; tiers: Tier[]; note: string };

/** The service leaves out a field that is empty, so a tier with no ceiling arrives without `upTo`. Read it as null, and an absent version as null, so the rest of the console can test for them plainly. */
const fixVersion = (v: Version | null | undefined): Version | null => (v ? { ...v, tiers: v.tiers.map((t) => ({ upTo: t.upTo ?? null, unitPriceMicros: t.unitPriceMicros })), publishedAt: v.publishedAt ?? null } : null);
export const fixView = (v: PriceView): PriceView => ({ ...v, meter: { ...v.meter, listed: !!v.meter.listed, versions: v.meter.versions.map((x) => fixVersion(x) as Version) }, current: fixVersion(v.current), upcoming: fixVersion(v.upcoming), draft: fixVersion(v.draft), issues: v.issues ?? [], needsSecondPerson: !!v.needsSecondPerson });
export const fixQuote = (q: Quote): Quote => ({ ...q, bands: q.bands.map((b) => ({ ...b, to: b.to ?? null })) });

const base = (org: string) => `/api/v1/orgs/${encodeURIComponent(org)}/agentos/platform/prices`;
const m = (org: string, id: string) => `${base(org)}/${encodeURIComponent(id)}`;
export const pricingApi = {
  setListed: async (org: string, id: string, listed: boolean) => fixView(await http.post<PriceView>(`${m(org, id)}:list`, { listed })),
  list: async (org: string, at?: string) => (await http.get<PriceView[]>(base(org), at ? { at } : undefined)).map(fixView),
  get: async (org: string, id: string) => fixView(await http.get<PriceView>(m(org, id))),
  createMeter: async (org: string, b: { id: string; product: string; name: string; unit: string; description: string }) => fixView(await http.post<PriceView>(base(org), b)),
  describeMeter: async (org: string, id: string, b: { id: string; product: string; name: string; unit: string; description: string }) => fixView(await http.put<PriceView>(m(org, id), b)),
  propose: async (org: string, id: string, b: Propose) => fixView(await http.post<PriceView>(`${m(org, id)}:propose`, b)),
  discard: async (org: string, id: string) => fixView(await http.post<PriceView>(`${m(org, id)}:discard`, {})),
  publish: async (org: string, id: string) => fixView(await http.post<PriceView>(`${m(org, id)}:publish`, {})),
  quote: async (org: string, id: string, quantity: number, at?: string) => fixQuote(await http.get<Quote>(`${m(org, id)}:quote`, { quantity, at })),
};

export const shipped = (): PriceView[] => (seed as Omit<Meter, "createdAt" | "versions">[]).map((x) => ({ meter: { ...x, createdAt: "1970-01-01T00:00:00Z", versions: [], listed: false }, current: null, upcoming: null, draft: null, origin: "shipped" as const, issues: [], needsSecondPerson: true }));

// ---- money and quantities

/** Millionths of a dollar as dollars: at least two decimals, as many more as the price needs, never more than six. */
export function usd(micros: number): string {
  const s = (micros / 1_000_000).toFixed(6).replace(/0+$/, "");
  const [whole, frac = ""] = s.split(".");
  return `$${Number(whole).toLocaleString("en-US")}.${frac.padEnd(2, "0")}`;
}
/** Dollars typed by a person to millionths. Null when it is not a price with at most six decimals. */
export function microsFromUsd(text: string): number | null {
  const t = text.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{0,6})?$|^\.\d{1,6}$/.test(t)) return null;
  const [w = "0", f = ""] = t.split(".");
  return Number(w || "0") * 1_000_000 + Number(f.padEnd(6, "0") || "0");
}
/** A unit as a plural: "page" becomes "pages". Units that already count several ("1,000 requests") or are abbreviations ("GB") are left as they are. */
export const plural = (u: string) => (/^\d/.test(u) || /s$/.test(u) || /^[A-Z]{1,4}$/.test(u) ? u : `${u}s`);
export const num = (n: number) => n.toLocaleString("en-US");

/** The same graduated sum the service makes: the free allowance comes off first, then each tier prices only the units inside it. A draft is not quotable by the service, so this previews it. */
export function previewQuote(free: number, tiers: Tier[], quantity: number): { billable: number; bands: Band[]; totalMicros: number } {
  let left = Math.max(0, quantity - free); const billable = left; let lower = 0; let total = 0; const bands: Band[] = [];
  for (const t of tiers) {
    if (left <= 0) break;
    const room = t.upTo === null ? left : Math.min(left, t.upTo - lower);
    if (room > 0) { const amount = room * t.unitPriceMicros; total += amount; bands.push({ from: lower, to: t.upTo, units: room, unitPriceMicros: t.unitPriceMicros, amountMicros: amount }); left -= room; }
    if (t.upTo !== null) lower = t.upTo;
  }
  return { billable, bands, totalMicros: total };
}

/** One line saying what a version costs: "$0.02 a run, then $0.012 after 100,000; first 1,000 free". */
export function describePrice(v: Version, unit: string): string {
  const parts = v.tiers.map((t, i) => {
    const p = `${usd(t.unitPriceMicros)} per ${unit}`;
    return i === 0 ? p : `${usd(t.unitPriceMicros)} after ${num(v.tiers[i - 1].upTo ?? 0)}`;
  });
  return parts.join(", then ") + (v.freeUnits > 0 ? `; first ${num(v.freeUnits)} free` : "");
}

/** Checks a proposal the way the service will, so a form can say what is wrong before anything is sent. Returns a message or null. */
export function proposalProblem(free: number, tiers: Tier[]): string | null {
  if (!Number.isFinite(free) || free < 0) return "The free allowance is zero or more.";
  if (tiers.length === 0) return "A price needs at least one tier.";
  let prev = 0;
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i], last = i === tiers.length - 1;
    if (t.unitPriceMicros < 0 || t.unitPriceMicros > 1_000_000_000) return `Tier ${i + 1}: a price per unit is between $0 and $1,000.`;
    if (last) { if (t.upTo !== null) return "The last tier has no ceiling."; }
    else if (t.upTo === null) return `Tier ${i + 1}: only the last tier can be without a ceiling.`;
    else if (t.upTo <= prev) return `Tier ${i + 1}: each ceiling must be higher than the one before.`;
    else prev = t.upTo;
  }
  return null;
}

/** How the first tier moves from one version to another, in percent, for the review line. Null when there is nothing to compare. */
export function firstTierChange(from: Version | null, to: Version): number | null {
  const a = from?.tiers[0]?.unitPriceMicros, b = to.tiers[0]?.unitPriceMicros;
  return a && b !== undefined ? Math.round(((b - a) / a) * 100) : null;
}
