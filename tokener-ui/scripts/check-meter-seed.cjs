#!/usr/bin/env node
/** The sample workspace lists the meters that ship with the service, unpriced. The two files must be identical. Run from tokener-ui: node scripts/check-meter-seed.cjs */
const fs = require("fs"), path = require("path");
const a = path.join(__dirname, "../src/lib/pricing/meters.seed.json");
const b = path.join(__dirname, "../../tokener-agentos/src/main/resources/catalogue/meters.json");
if (!fs.existsSync(b)) { console.log("meter seed: service file not found here, skipped"); process.exit(0); }
if (fs.readFileSync(a, "utf8") !== fs.readFileSync(b, "utf8")) { console.error("meter seed: the console copy differs from the service file. Copy tokener-agentos/src/main/resources/catalogue/meters.json over src/lib/pricing/meters.seed.json."); process.exit(1); }
console.log(`meter seed: identical, ${JSON.parse(fs.readFileSync(a, "utf8")).length} meters`);
