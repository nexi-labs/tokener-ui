/**
 * The prices shown on the public pricing page. Live: GET /api/v1/public/pricing, which needs no sign in and returns the meters the platform lists that have a published price in force
 * now. The marketing page reads it on the server and keeps it for five minutes; when it cannot be read, or nothing is listed, the page says so and shows no number. Nothing here is a
 * price written in the code.
 */
import { describePrice, type Tier } from "@/lib/pricing/pricing";

export type PublicPrice = { meterId: string; product: string; name: string; unit: string; description: string; currency: string; effectiveFrom: string; freeUnits: number; tiers: Tier[] };

/** Zero and an empty ceiling are left out of the wire form. */
export const fixPublic = (p: PublicPrice): PublicPrice => ({ ...p, description: p.description ?? "", freeUnits: p.freeUnits ?? 0, tiers: (p.tiers ?? []).map((t) => ({ ...t, upTo: t.upTo ?? null })) });

/** A price in words: "$0.02 per run, then $0.01 after 1,000; first 100 free". */
export const priceText = (p: PublicPrice) => describePrice({ freeUnits: p.freeUnits, tiers: p.tiers } as never, p.unit);

/** The products in the order of their first meter, each with its prices. */
export function byProduct(prices: PublicPrice[]): { product: string; prices: PublicPrice[] }[] {
  const by = new Map<string, PublicPrice[]>();
  for (const p of prices) by.set(p.product, [...(by.get(p.product) ?? []), p]);
  return [...by.entries()].map(([product, ps]) => ({ product, prices: ps }));
}

/** Server side. Returns the prices, or null when they could not be read, so the page can tell "none yet" from "could not load". */
export async function fetchPublicPrices(origin = (process.env.TOKENER_API_ORIGIN || "http://localhost:8080").replace(/\/+$/, "")): Promise<PublicPrice[] | null> {
  try {
    const res = await fetch(`${origin}/api/v1/public/pricing`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const body = (await res.json()) as PublicPrice[];
    return Array.isArray(body) ? body.map(fixPublic) : null;
  } catch { return null; }
}
