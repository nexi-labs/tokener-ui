/** Checks the public pricing client: absent fields, how a price reads, grouping by product, and what the page gets when the service cannot be reached. */
import { fixPublic, priceText, byProduct, fetchPublicPrices, type PublicPrice } from "../src/lib/pricing/public";

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error("FAIL", m); } else console.log("ok  ", m); };
const p = (o: Partial<PublicPrice>): PublicPrice => ({ meterId: "agents.run", product: "Agent OS", name: "Agent runs", unit: "run", description: "", currency: "USD", effectiveFrom: "2026-11-01T00:00:00Z", freeUnits: 0, tiers: [{ upTo: null, unitPriceMicros: 20_000 }], ...o });

(async () => {
  const bare = fixPublic({ meterId: "x", product: "P", name: "N", unit: "u", currency: "USD", effectiveFrom: "2026-11-01T00:00:00Z", tiers: [{ unitPriceMicros: 5 } as never] } as never);
  ok(bare.freeUnits === 0 && bare.description === "" && bare.tiers[0].upTo === null, "absent free units, description and ceiling read as plain values");
  ok(fixPublic({ ...p({}), tiers: undefined } as never).tiers.length === 0, "an absent list of tiers reads as empty");
  ok(priceText(p({})) === "$0.02 per run", "a flat price reads in dollars per unit");
  ok(priceText(p({ freeUnits: 100 })) === "$0.02 per run; first 100 free", "a free allowance is said");
  ok(priceText(p({ unit: "1,000 requests", freeUnits: 1000, tiers: [{ upTo: 1_000_000, unitPriceMicros: 400_000 }, { upTo: null, unitPriceMicros: 250_000 }] })) === "$0.40 per 1,000 requests, then $0.25 after 1,000,000; first 1,000 free", "tiers read in order");
  ok(priceText(p({ tiers: [{ upTo: null, unitPriceMicros: 1_500 }] })) === "$0.0015 per run", "a fraction of a cent keeps its digits");
  const g = byProduct([p({}), p({ meterId: "agents.eval", name: "Eval cases", unit: "case" }), p({ meterId: "rag.query", product: "Retrieval", name: "Queries" })]);
  ok(g.length === 2 && g[0].product === "Agent OS" && g[0].prices.length === 2 && g[1].product === "Retrieval", "meters group by product in order");

  const real = globalThis.fetch;
  (globalThis as any).fetch = async () => new Response(JSON.stringify([{ meterId: "a", product: "P", name: "N", unit: "u", currency: "USD", effectiveFrom: "2026-11-01T00:00:00Z", tiers: [{ unitPriceMicros: 5 }] }]), { status: 200 });
  const got = await fetchPublicPrices("http://x/");
  ok(!!got && got.length === 1 && got[0].freeUnits === 0, "a good answer is read and fixed");
  (globalThis as any).fetch = async () => new Response("no", { status: 502 });
  ok((await fetchPublicPrices("http://x")) === null, "a failing service gives null, not an empty list");
  (globalThis as any).fetch = async () => { throw new Error("down"); };
  ok((await fetchPublicPrices("http://x")) === null, "an unreachable service gives null");
  (globalThis as any).fetch = async () => new Response(JSON.stringify({ not: "a list" }), { status: 200 });
  ok((await fetchPublicPrices("http://x")) === null, "an answer that is not a list gives null");
  (globalThis as any).fetch = async () => new Response("[]", { status: 200 });
  const none = await fetchPublicPrices("http://x");
  ok(Array.isArray(none) && none.length === 0, "an empty list is kept apart from a failure, so the page can say 'being finalised'");
  (globalThis as any).fetch = real;
  if (fail) { console.error(fail + " failed"); process.exit(1); } else console.log("all ok");
})();
