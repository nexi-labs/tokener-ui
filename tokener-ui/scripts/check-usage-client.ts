/** Checks the usage statement client: the request shape, absent fields read as plain values, money rounded to the cent, singular and plural units, months, and grouping. Run with the same runner as check-pricing-client.ts. */
import { registerAuthBridge } from "../src/lib/api/client";
import { usageApi, closeApi, fixClose, closableMonths, fixStatement, dollars, unitFor, recentMonths, monthName, byProduct, chargedSummary, segmentPrice, emptyStatement, type Statement } from "../src/lib/billing/usage";

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error("FAIL", m); } else console.log("ok  ", m); };
const calls: string[] = [];
const wire = { orgId: "o", month: "2026-11", currency: "USD", generatedAt: "x", estimate: false, totalMicros: 5_000_000, lines: [
  { meterId: "agents.run", product: "Agent OS", name: "Agent runs", unit: "run", quantity: 150, totalMicros: 5_000_000, daily: [{ day: "2026-11-02", quantity: 150 }], segments: [{ version: 1, effectiveFrom: "2026-11-01T00:00:00Z", quantity: 150, freeUnits: 100, billableUnits: 50, totalMicros: 5_000_000, bands: [{ from: 0, units: 50, unitPriceMicros: 100_000, amountMicros: 5_000_000 }] }] },
  { meterId: "mlops.deploy", product: "MLOps", name: "Model deployments", unit: "deployment-month", quantity: 1, daily: [{ day: "2026-11-03", quantity: 1 }], segments: [] },
] };
(globalThis as any).fetch = async (url: string) => { calls.push(String(url)); return new Response(JSON.stringify(wire), { status: 200, headers: { "content-type": "application/json" } }); };
registerAuthBridge({ getToken: async () => "tok", onUnauthorized: () => {} });

(async () => {
  const s = await usageApi.statement("org a", "2026-11");
  ok(calls[0].includes("/api/v1/orgs/org%20a/agentos/usage/statement") && calls[0].includes("month=2026-11"), "the statement is asked for with the month");
  await usageApi.statement("org a");
  ok(!calls[1].includes("month="), "no month is sent when none is chosen");
  ok(s.lines[1].unpricedQuantity === 0 && s.lines[1].totalMicros === 0 && s.lines[1].segments.length === 0, "absent numbers read as zero");
  ok(s.lines[0].segments[0].bands[0].to === null, "a band with no ceiling reads as null");
  ok(s.unpricedMeters === 0, "an absent count of unpriced meters reads as zero");
  const bare = fixStatement({ ...wire, lines: [{ ...wire.lines[1], daily: undefined, segments: undefined }] } as unknown as Statement);
  ok(bare.lines[0].daily.length === 0 && bare.lines[0].segments.length === 0, "absent lists read as empty");

  ok(dollars(3_589_185_000) === "$3,589.19" && dollars(0) === "$0.00" && dollars(144_885_000) === "$144.89" && dollars(4_999) === "$0.00" && dollars(5_000) === "$0.01" && dollars(1_018_000_000) === "$1,018.00", "charges round to the cent");
  ok(unitFor(1, "run") === "run" && unitFor(2, "run") === "runs" && unitFor(1, "deployment-month") === "deployment-month" && unitFor(3, "deployment-month") === "deployment-months", "units are singular for one");
  ok(unitFor(404, "1,000 requests") === "1,000 requests" && unitFor(12, "GB-month") === "GB-months" && unitFor(5, "GB") === "GB" && unitFor(3, "GPU-hour") === "GPU-hours", "units that already count several or are abbreviations stay as they are");

  const m = recentMonths(new Date("2026-02-15T00:00:00Z"));
  ok(m.length === 6 && m[0] === "2026-02" && m[1] === "2026-01" && m[2] === "2025-12" && m[5] === "2025-09", "the months run back across a year end");
  ok(monthName("2026-12") === "December 2026", "a month has a name");
  const g = byProduct(s.lines);
  ok(g.length === 2 && g[0].product === "Agent OS" && g[0].totalMicros === 5_000_000 && g[1].totalMicros === 0, "lines group by product with their totals");
  ok(chargedSummary(s.lines[0].segments[0]) === "50 charged after 100 free" && chargedSummary({ ...s.lines[0].segments[0], freeUnits: 0 }) === "50 charged", "a segment says what was charged");
  ok(chargedSummary({ ...s.lines[0].segments[0], quantity: 30, freeUnits: 100, billableUnits: 0 }) === "0 charged after 30 free", "free units are not claimed beyond what was used");
  ok(segmentPrice(s.lines[0].segments[0], "run") === "$0.10 per run · 100 free", "a segment states its price");
  const cm = closableMonths(new Date("2026-12-05T00:00:00Z"));
  ok(cm.length === 6 && cm[0] === "2026-11" && cm[5] === "2026-06", "an operator can close the six months before this one");
  const fc = fixClose({ month: "2026-11", organisations: [{ orgId: "o", totalMicros: 5 } as any] } as any);
  ok(fc.closed === 0 && fc.alreadyClosed === 0 && fc.totalMicros === 0 && fc.organisations[0].alreadyClosed === false && fc.organisations[0].meters === 0, "absent counts and flags read as zero and false");
  ok(fixClose({ month: "2026-11" } as any).organisations.length === 0, "an absent list of organisations reads as empty");
  const bodies: string[] = [];
  (globalThis as any).fetch = async (url: string, init: any) => { calls.push(String(url)); bodies.push(String(init?.body ?? "")); return new Response(JSON.stringify(String(url).endsWith("close-all") ? { month: "2026-11", closed: 1, organisations: [{ orgId: "o", totalMicros: 7_000_000, alreadyClosed: false }] } : wire), { status: 200, headers: { "content-type": "application/json" } }); };
  const all = await closeApi.all("org-plt", "2026-11");
  ok(calls[calls.length - 1].endsWith("/api/v1/orgs/org-plt/agentos/platform/usage/close-all") && bodies[bodies.length - 1] === JSON.stringify({ month: "2026-11" }), "closing everyone posts the month");
  ok(all.closed === 1 && all.alreadyClosed === 0 && all.organisations[0].totalMicros === 7_000_000, "and reads the result");
  const one = await closeApi.one("org-plt", " org-x ", "2026-11");
  ok(calls[calls.length - 1].endsWith("/platform/usage/close") && bodies[bodies.length - 1] === JSON.stringify({ orgId: "org-x", month: "2026-11" }), "closing one posts the organisation, trimmed, and the month");
  ok(one.lines.length === 2, "and reads the kept statement");
  const e = emptyStatement("2026-12");
  ok(e.lines.length === 0 && e.estimate && e.totalMicros === 0, "the sample workspace has an empty statement");
  if (fail) { console.error(fail + " failed"); process.exit(1); } else console.log("all ok");
})();
