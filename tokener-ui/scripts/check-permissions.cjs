#!/usr/bin/env node
/* The permissions a customer can put in a role are listed twice: in the console (src/lib/org/roles.ts) and in the service (AccessCatalogue.java, served at /access/permissions).
 * This fails when they differ. It reads the service's list from the running dev server, or from API_ORIGIN if set; without a server it only prints the console's count.
 * Run: node scripts/check-permissions.cjs   (API_ORIGIN=http://127.0.0.1:8092 ORG=org-demo) */
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../src/lib/org/roles.ts"), "utf8");
const block = src.slice(src.indexOf("export const RESOURCES"), src.indexOf("const ACTIONS"));
const ids = [...block.matchAll(/\{ id: "([a-z-]+)", label:/g)].map((m) => m[1]);
const actionsLine = src.split("\n").find((l) => l.startsWith("const ACTIONS"));
const acts = {}; for (const m of actionsLine.matchAll(/"?([a-z-]+)"?: \[([^\]]*)\]/g)) acts[m[1]] = [...m[2].matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const mine = ids.flatMap((r) => (acts[r] ?? ["read", "write"]).map((a) => `${r}:${a}`)).sort();
(async () => {
  const origin = process.env.API_ORIGIN || "http://127.0.0.1:8092", org = process.env.ORG || "org-demo";
  let theirs;
  try { const r = await fetch(`${origin}/api/v1/orgs/${org}/agentos/access/permissions`, { headers: { authorization: "Bearer dev.viewer.check@x.test" } }); theirs = (await r.json()).permissions.slice().sort(); }
  catch { console.log(`permissions: console lists ${mine.length}; service not reachable, not compared`); return; }
  const only = (a, b) => a.filter((x) => !b.includes(x));
  const a = only(mine, theirs), b = only(theirs, mine);
  if (a.length || b.length) { console.error(`permissions differ. Only in console: ${a.join(", ") || "none"}. Only in service: ${b.join(", ") || "none"}.`); process.exit(1); }
  console.log(`permissions: ${mine.length} in the console and in the service, identical`);
})();
