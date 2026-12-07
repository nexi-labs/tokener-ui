#!/usr/bin/env node
/**
 * The sample workspace draws its add-channel form from a copy of the channel kinds. The service's list is ChannelKinds.java. This reads that file and compares each kind
 * (id, label) and each setting (key, label, secret, required) with the copy, so the sample cannot offer a setting the service would refuse. Run from tokener-ui: node scripts/check-channel-kinds.cjs
 */
const fs = require("fs"), path = require("path");
const java = path.join(__dirname, "../../tokener-notification/src/main/java/io/tokener/notification/core/ChannelKinds.java");
const seed = path.join(__dirname, "../src/lib/notifications/channel-kinds.seed.json");
if (!fs.existsSync(java)) { console.log("channel kinds: service file not found here, skipped"); process.exit(0); }
const src = fs.readFileSync(java, "utf8");
const want = [];
for (const part of src.split("add(new ChannelKind(").slice(1)) {
  const head = part.match(/^"([A-Z_]+)",\s*"([^"]+)"/);
  if (!head) { console.error("channel kinds: could not read a kind from ChannelKinds.java"); process.exit(1); }
  const fields = [...part.matchAll(/new Field\("([A-Za-z]+)",\s*"([^"]+)",\s*(true|false),\s*(true|false)/g)].map((m) => `${m[1]}|${m[2]}|${m[3]}|${m[4]}`);
  if (head[1] !== "SMS") want.push(`${head[1]}|${head[2]}::${fields.join(";")}`);
}
const have = JSON.parse(fs.readFileSync(seed, "utf8")).map((k) => `${k.id}|${k.label}::${k.fields.map((f) => `${f.key}|${f.label}|${f.secret}|${f.required}`).join(";")}`);
const bad = [];
for (let i = 0; i < Math.max(want.length, have.length); i++) if (want[i] !== have[i]) bad.push(`#${i + 1}\n  service: ${want[i]}\n  console: ${have[i]}`);
if (bad.length) { console.error("channel kinds: the console copy differs from ChannelKinds.java\n" + bad.join("\n") + "\nRegenerate src/lib/notifications/channel-kinds.seed.json from GET /api/v1/notifications/channel-types."); process.exit(1); }
console.log(`channel kinds: identical, ${have.length} kinds`);
