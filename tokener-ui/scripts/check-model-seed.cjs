#!/usr/bin/env node
/**
 * The sample workspace shows a copy of the model catalogue that ships with the service. The two must be the same file, or the sample would show models the service does not know,
 * or miss ones it does. Run from tokener-ui: node scripts/check-model-seed.cjs
 */
const fs = require("fs"), path = require("path");
const a = path.join(__dirname, "../src/lib/gateway/model-catalogue.seed.json");
const b = path.join(__dirname, "../../tokener-agentos/src/main/resources/catalogue/models.json");
if (!fs.existsSync(b)) { console.log("model catalogue seed: service file not found here, skipped"); process.exit(0); }
const same = fs.readFileSync(a, "utf8") === fs.readFileSync(b, "utf8");
const n = JSON.parse(fs.readFileSync(a, "utf8")).length;
if (!same) { console.error("model catalogue seed: the console copy differs from the service file. Copy tokener-agentos/src/main/resources/catalogue/models.json over src/lib/gateway/model-catalogue.seed.json."); process.exit(1); }
console.log(`model catalogue seed: identical, ${n} models`);
