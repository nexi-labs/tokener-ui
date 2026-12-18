/** Checks the price catalogue client: money in millionths, the graduated sum matching the service, the request shapes, and how absent fields are read. Run from tokener-ui with the same runner as the other client checks. */
import { registerAuthBridge } from "../src/lib/api/client";
import { usd, microsFromUsd, previewQuote, proposalProblem, describePrice, firstTierChange, plural, fixView, pricingApi, type Version, type PriceView } from "../src/lib/pricing/pricing";

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error("FAIL", m); } else console.log("ok  ", m); };

const calls: { method: string; url: string; body?: any }[] = [];
(globalThis as any).fetch = async (url: string, init?: any) => {
  calls.push({ method: init?.method ?? "GET", url: String(url), body: init?.body ? JSON.parse(init.body) : undefined }); 
  const view = { meter: { id: "x", product: "P", name: "N", unit: "run", description: "", createdAt: "x", versions: [] } };
  const body = (init?.method ?? "GET") === "GET" && String(url).split("?")[0].endsWith("/prices") ? [] : String(url).includes(":quote") ? { bands: [] } : view;
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }); };
registerAuthBridge({ getToken: async () => "tok", onUnauthorized: () => {} });

ok(usd(20_000) === "$0.02" && usd(12_000) === "$0.012" && usd(1_500_000) === "$1.50" && usd(2_000_000_000) === "$2,000.00" && usd(1) === "$0.000001" && usd(0) === "$0.00", "money prints with at least two decimals and as many more as it needs");
ok(microsFromUsd("0.02") === 20_000 && microsFromUsd("$1.5") === 1_500_000 && microsFromUsd(".5") === 500_000 && microsFromUsd("0.000001") === 1 && microsFromUsd("2") === 2_000_000, "dollars typed become millionths exactly");
ok(microsFromUsd("") === null && microsFromUsd("abc") === null && microsFromUsd("0.0000001") === null && microsFromUsd("-1") === null && microsFromUsd("1.2.3") === null, "a price with a letter, a sign or more than six decimals is refused");

const v1 = previewQuote(1_000, [{ upTo: 10_000, unitPriceMicros: 20_000 }, { upTo: null, unitPriceMicros: 10_000 }], 25_000);
ok(v1.billable === 24_000 && v1.bands.length === 2 && v1.bands[0].amountMicros === 200_000_000 && v1.bands[1].amountMicros === 140_000_000 && v1.totalMicros === 340_000_000, "the preview matches the service: 25,000 units is $340");
const v2 = previewQuote(1_000, [{ upTo: 10_000, unitPriceMicros: 40_000 }, { upTo: null, unitPriceMicros: 20_000 }], 25_000);
ok(v2.totalMicros === 680_000_000, "and the higher price is $680");
ok(previewQuote(1_000, [{ upTo: null, unitPriceMicros: 5 }], 500).totalMicros === 0, "inside the free allowance nothing is charged");

ok(proposalProblem(0, []) !== null && proposalProblem(0, [{ upTo: 5, unitPriceMicros: 1 }]) !== null, "a price needs a tier and the last one must be open");
ok(proposalProblem(0, [{ upTo: 100, unitPriceMicros: 1 }, { upTo: 50, unitPriceMicros: 1 }, { upTo: null, unitPriceMicros: 1 }]) !== null, "ceilings must rise");
ok(proposalProblem(0, [{ upTo: null, unitPriceMicros: -1 }]) !== null && proposalProblem(-1, [{ upTo: null, unitPriceMicros: 1 }]) !== null, "a negative price or allowance is refused");
ok(proposalProblem(10, [{ upTo: 100, unitPriceMicros: 5 }, { upTo: null, unitPriceMicros: 3 }]) === null, "a good price passes");

ok(plural("page") === "pages" && plural("1,000 requests") === "1,000 requests" && plural("GB") === "GB" && plural("GPU-hour") === "GPU-hours" && plural("queries") === "queries", "units are made plural only when they are not already");

// the service leaves out empty fields
const raw = { meter: { id: "a.b", product: "P", name: "N", unit: "run", description: "", createdAt: "x", versions: [{ number: 1, status: "published", effectiveFrom: "2026-01-01T00:00:00Z", freeUnits: 1000, tiers: [{ upTo: 100, unitPriceMicros: 20_000 }, { unitPriceMicros: 12_000 }], note: "", author: "a", createdAt: "x", publishedBy: "b" }] }, origin: "shipped", issues: undefined } as unknown as PriceView;
const fixed = fixView(raw);
ok(fixed.meter.versions[0].tiers[1].upTo === null && fixed.current === null && fixed.draft === null && fixed.issues.length === 0, "a tier with no ceiling reads as null and an absent version as null");
const cur = fixed.meter.versions[0] as Version;
ok(describePrice(cur, "run") === "$0.02 per run, then $0.012 after 100; first 1,000 free", "a price is described in one line");
ok(firstTierChange(cur, { ...cur, tiers: [{ upTo: 100, unitPriceMicros: 25_000 }, { upTo: null, unitPriceMicros: 1 }] }) === 25 && firstTierChange(null, cur) === null, "the change in the first tier is a percentage");

(async () => {
  const org = "org-plt";
  await pricingApi.list(org); await pricingApi.list(org, "2027-01-01T00:00:00Z");
  ok(calls[0].url.endsWith("/api/v1/orgs/org-plt/agentos/platform/prices") && calls[1].url.includes("at=2027-01-01T00%3A00%3A00Z"), "the list is read, optionally at a moment");
  await pricingApi.propose(org, "agents.run", { effectiveFrom: "2027-01-01T00:00:00Z", freeUnits: 0, tiers: [{ upTo: null, unitPriceMicros: 5 }], note: "" });
  ok(calls[2].method === "POST" && calls[2].url.endsWith("/prices/agents.run:propose") && calls[2].body.tiers[0].unitPriceMicros === 5, "a proposal is posted to :propose");
  await pricingApi.publish(org, "agents.run"); await pricingApi.discard(org, "agents.run");
  ok(calls[3].url.endsWith("/prices/agents.run:publish") && calls[4].url.endsWith("/prices/agents.run:discard"), "publish and discard are posted");
  await pricingApi.quote(org, "agents.run", 100, "2027-01-01T00:00:00Z").catch(() => {});
  ok(calls[5].method === "GET" && calls[5].url.includes("/prices/agents.run:quote") && calls[5].url.includes("quantity=100"), "a quote is read with the quantity");
  await pricingApi.createMeter(org, { id: "acme.credits", product: "Acme", name: "Credits", unit: "credit", description: "" });
  ok(calls[6].method === "POST" && calls[6].url.endsWith("/platform/prices"), "a meter is added with a post");
  process.exit(fail ? 1 : 0);
})();
