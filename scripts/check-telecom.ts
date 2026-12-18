/**
 * Checks for Telecom Hub phase 1.
 * Run: npx tsx --tsconfig scripts/tsconfig.scripts.json scripts/check-telecom.ts
 */
import { CONNECTORS, DEFAULT_LIMITS, JOBS, TELECOM_HUB, decide, probe, rankSites, sampleCalls, samplePlacements, sampleServers, sampleSites, toolsOf, validatePlacement } from "../src/lib/telecom/hub";

let pass = 0; let fail = 0;
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.error("FAIL", m); } };
const eq = (a: unknown, b: unknown, m: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
const sites = sampleSites(); const job = (id: string) => JOBS.find((j) => j.id === id)!;

eq(TELECOM_HUB, "Telecom Hub", "product name");
ok(JOBS.filter((j) => j.phase === 1).every((j) => j.access === "read"), "phase 1 jobs are read-only");
ok(JOBS.every((j) => j.connectors.every((c) => CONNECTORS.some((x) => x.id === c))), "every job names real connectors");

// ---- placement recommendation
const triage = rankSites(job("alarm-triage"), sites);
eq(triage.best?.site.id, "site-central", "alarm triage lands in the central site");
ok(triage.fits.find((f) => f.site.id === "site-cloud")!.blockers.some((b) => b.includes("country")), "the cloud region is denied for customer data");
ok(triage.fits.find((f) => f.site.id === "site-south")!.blockers.some((b) => b.includes("graphics")), "a full site is denied with the reason");
ok(triage.fits.find((f) => f.site.id === "site-edge22")!.blockers.some((b) => b.includes("offline")), "an offline site is denied");
ok(triage.fits.find((f) => f.site.id === "site-edge14")!.blockers.some((b) => b.includes("edge cabinet")), "an edge cabinet is not suited to triage");
ok(triage.fits.find((f) => f.site.id === "site-core")!.notes.some((n) => n.includes("pulls")), "a site with no inbound is flagged, not denied");
ok(triage.reason.startsWith("Central data centre"), "the reason names the site");
ok(triage.fits[0].ok && !triage.fits[triage.fits.length - 1].ok, "usable sites are listed first");
const bill = rankSites(job("bill-explain"), sites); eq(bill.best?.site.id, "site-central", "bill help runs in the central site");
const none = rankSites(job("bill-explain"), sites.map((s) => ({ ...s, gpuFree: 0 }))); ok(!none.best && none.reason.startsWith("No site"), "no site gives a plain reason");

// ---- connection test
ok(probe(CONNECTORS[0], "vault://telecom/servicenow").ok, "a secret reference passes");
ok(!probe(CONNECTORS[0], "").ok, "an empty reference fails");
const pasted = probe(CONNECTORS[0], "sk-live-abc123"); ok(!pasted.ok && pasted.error.includes("Never paste"), "a pasted secret is denied");
const later = probe(CONNECTORS.find((c) => c.id === "ran-r1")!, "vault://x/y"); ok(!later.ok && later.error.includes("phase 3"), "a later phase connector says when");

// ---- placement validation
const all = ["tmf-alarms", "tmf-inventory", "servicenow", "tmf-billing"];
const base = { name: "triage-a", jobId: "alarm-triage", siteId: "site-central", limits: DEFAULT_LIMITS, connected: all };
eq(validatePlacement(base, sites, []), null, "a good placement passes");
ok(validatePlacement({ ...base, name: "Bad Name" }, sites, [])?.includes("lowercase"), "name rule");
ok(validatePlacement(base, sites, [{ ...samplePlacements()[0], name: "triage-a" }])?.includes("already exists"), "duplicate name");
ok(validatePlacement({ ...base, jobId: "config-check" }, sites, [])?.includes("phase 2"), "later phase job denied");
ok(validatePlacement({ ...base, limits: { ...DEFAULT_LIMITS, access: "change" } }, sites, [])?.includes("read-only"), "change access denied");
ok(validatePlacement({ ...base, limits: { ...DEFAULT_LIMITS, perMinute: 0 } }, sites, []) !== null, "rate limit range");
ok(validatePlacement({ ...base, limits: { ...DEFAULT_LIMITS, maxRecords: 5000 } }, sites, []) !== null, "record limit range");
ok(validatePlacement({ ...base, siteId: "site-cloud" }, sites, [])?.includes("country"), "data may not leave the country");
ok(validatePlacement({ ...base, connected: ["tmf-alarms"] }, sites, [])?.includes("Connect"), "every system must be connected");
ok(validatePlacement({ ...base, jobId: "none" }, sites, []) === "Pick a job.", "unknown job");

// ---- gateway
const servers = sampleServers(); const sv = (id: string) => servers.find((s) => s.id === id)!;
const p = samplePlacements()[0]; const alarms = sv("tmf-alarms");
eq(decide(p, alarms, toolsOf(alarms).find((t) => t.name === "list_alarms")!).decision, "allowed", "read call on a trusted server");
const cl = decide(p, alarms, toolsOf(alarms).find((t) => t.name === "clear_alarm")!); eq(cl.decision, "denied", "change call denied"); ok(cl.reason.includes("read-only"), "change reason");
const sms = sv("sms-gateway"); const smsD = decide(p, sms, toolsOf(sms)[0]); eq(smsD.decision, "denied", "untrusted server denied"); ok(smsD.reason.includes("catalogue"), "untrusted reason");
const off = decide(p, { ...alarms, trusted: false }, toolsOf(alarms)[0]); ok(off.decision === "denied" && off.reason.includes("not trusted"), "trust switched off");
const bill2 = decide(p, sv("tmf-billing"), toolsOf(sv("tmf-billing"))[0]); ok(bill2.decision === "denied" && bill2.reason.includes("not given"), "a server the agent was not given is denied");
ok(sampleCalls().every((c) => c.decision === "denied" ? c.kind === "change" || c.server.includes("SMS") : true), "sample log is consistent");
eq(sampleCalls().filter((c) => c.decision === "denied").length, 2, "two denied sample calls");

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
