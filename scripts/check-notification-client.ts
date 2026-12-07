/**
 * Runs the console notification client (liveNotifications, sampleNotifications) against a stubbed fetch and checks the request shapes the
 * notification routes expect: tenant queries, the email channel body (the address goes in config.to), the rule body, a direct send, history limit,
 * and DELETE as disable. No Java output is involved, because the notification module is Spring code that is not compiled here.
 * From the repository root: bash scripts/notification_client_check.sh
 */
import { liveNotifications, sampleNotifications, SAMPLE_KINDS, validateSettings, MASK, TRIGGERS } from "../src/lib/notifications/client";
import { registerAuthBridge } from "../src/lib/api/client";
const calls: { method: string; url: string; body: any }[] = [];
(globalThis as any).fetch = async (url: string, init: any) => {
  calls.push({ method: init?.method ?? "GET", url, body: init?.body ? JSON.parse(init.body) : undefined });
  if (init?.method === "DELETE" || url.endsWith("/send")) return new Response(null, { status: 204 });
  if (init?.method === "POST") return new Response(JSON.stringify({ id: "n-9" }), { status: 201, headers: { "content-type": "application/json" } });
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};
registerAuthBridge({ getToken: async () => "tok", onUnauthorized: () => {} });
let fail = 0; const ok = (c: boolean, n: string) => { if (!c) fail++; console.log(c ? "ok  " : "FAIL", n); };
(async () => {
  await liveNotifications.channels("t-1"); await liveNotifications.rules("t-1"); await liveNotifications.history("t-1", 50);
  ok(calls[0].url.includes("/api/v1/notifications/channels?tenantId=t-1") && calls[1].url.includes("/notifications/rules?tenantId=t-1"), "channels and rules ask for the tenant");
  ok(calls[2].url.includes("/notifications/history?") && calls[2].url.includes("tenantId=t-1") && calls[2].url.includes("limit=50"), "history asks for the tenant and a limit");
  const cid = await liveNotifications.createChannel("t-1", "EMAIL", "Finance", { to: "finance@acme.io" });
  ok(cid === "n-9" && calls[3].url.endsWith("/notifications/channels") && calls[3].body.channel === "EMAIL" && calls[3].body.config.to === "finance@acme.io" && calls[3].body.tenantId === "t-1", "email channel carries its address in config.to");
  await liveNotifications.createChannel("t-1", "SLACK", "Alerts", { webhookUrl: "https://hooks.slack.com/services/T/B/X" });
  ok(calls[4].body.channel === "SLACK" && calls[4].body.config.webhookUrl === "https://hooks.slack.com/services/T/B/X" && Object.keys(calls[4].body.config).length === 1, "a Slack channel sends its address as webhookUrl and nothing else");
  await liveNotifications.createChannel("t-1", "WEBHOOK", "Hook", { url: "https://example.org/h" });
  ok(calls[5].body.config.url === "https://example.org/h", "a webhook sends url")
  await liveNotifications.createRule("t-1", "BudgetBreachEvent", " action=BLOCK ", "c-1");
  ok(calls[6].url.endsWith("/notifications/rules") && calls[6].body.triggerEventType === "BudgetBreachEvent" && calls[6].body.conditionExpr === "action=BLOCK" && calls[6].body.channelId === "c-1", "rule body carries trigger, trimmed condition and channel");
  await liveNotifications.createRule("t-1", "BudgetBreachEvent", "  ", "c-1");
  ok(!("conditionExpr" in calls[7].body), "an empty condition is not sent");
  await liveNotifications.send("t-1", "c-1", "Test", "Hello");
  ok(calls[8].method === "POST" && calls[8].url.endsWith("/notifications/send") && calls[8].body.subject === "Test" && calls[8].body.body === "Hello" && calls[8].body.channelId === "c-1", "send body carries channel, subject and message");
  await liveNotifications.disableChannel("c-1");
  ok(calls[9].method === "DELETE" && calls[9].url.endsWith("/notifications/channels/c-1"), "disable is DELETE on the channel");
  ok(TRIGGERS.every((t) => t.value === "BudgetBreachEvent" || t.value === "refinery.alert.raised" || t.value.startsWith("provider.")), "triggers are events the platform publishes with a tenant id");
  const T1 = "00000000-0000-4000-8000-0000000000b1";
  const n0 = (await sampleNotifications.channels(T1)).length;
  await sampleNotifications.createChannel(T1, "EMAIL", "New", { to: "a@b.io" });
  ok((await sampleNotifications.channels(T1)).length === n0 + 1, "sample adds a channel");
  let bad = 0;
  for (const [type, cfg] of [["EMAIL", { to: "nope" }], ["WEBHOOK", { url: "http://example.org/h" }], ["TELEGRAM", { botToken: "bad", chatId: "1" }], ["WHATSAPP", { accessToken: "x".repeat(30), phoneNumberId: "123456", to: "12" }]] as const) {
    try { await sampleNotifications.createChannel(T1, type, "Bad", cfg as any); } catch { bad++; }
  }
  ok(bad === 4, "sample refuses what the server would: not an email, not https, a bot token and a phone number of the wrong shape");
  const h0 = (await sampleNotifications.history(T1, 50)).length;
  await sampleNotifications.send(T1, (await sampleNotifications.channels(T1))[0].id, "Hi", "x");
  ok((await sampleNotifications.history(T1, 50)).length === h0 + 1, "sample send appears in history");
  // the kinds, the credential choices and the update call
  const kinds = await liveNotifications.kinds();
  ok(calls[calls.length - 1].url.endsWith("/notifications/channel-types") && Array.isArray(kinds), "kinds are read from /channel-types");
  const n = calls.length;
  await liveNotifications.createChannel("t-1", "TELEGRAM", "Ops", { botToken: "vault:secret/notify/telegram#botToken", chatId: "-100123", vaultAddress: "https://vault.acme.io:8200", vaultToken: "hvs.abc" });
  ok(calls[n].body.config.botToken.startsWith("vault:") && calls[n].body.config.vaultAddress === "https://vault.acme.io:8200", "a Vault reference is sent as the setting with the Vault address and token");
  await liveNotifications.updateChannel("c-1", { name: "New name", config: { chatId: "-100456" } });
  ok(calls[n + 1].method === "PUT" && calls[n + 1].url.endsWith("/notifications/channels/c-1") && calls[n + 1].body.name === "New name" && !("botToken" in calls[n + 1].body.config), "an update is PUT and leaves out a credential it does not change");
  const tg = SAMPLE_KINDS.find((k) => k.id === "TELEGRAM")!;
  ok(Object.keys(validateSettings(tg, { botToken: "123456:ABCDEFGHIJKLMNOPQRSTUVWX", chatId: "@mychannel" })).length === 0, "a good Telegram setup passes");
  ok("botToken" in validateSettings(tg, { chatId: "-1" }) && !("botToken" in validateSettings(tg, { chatId: "-1" }, ["botToken"])), "a token is required unless one is already stored");
  const v = validateSettings(tg, { botToken: "vault:secret/notify/telegram#botToken", chatId: "-1" });
  ok("vaultAddress" in v && "vaultToken" in v, "a Vault reference needs the Vault address and a token");
  ok(Object.keys(validateSettings(tg, { botToken: "vault:secret/notify/telegram#botToken", chatId: "-1", vaultAddress: "https://v.example.com", vaultToken: "hvs.x" })).length === 0, "a Vault reference with its address and token passes");
  ok("botToken" in validateSettings(tg, { botToken: "vault:nonsense", chatId: "-1", vaultAddress: "https://v.example.com", vaultToken: "x" }), "a malformed Vault reference is refused");
  ok("vaultAddress" in validateSettings(tg, { botToken: "vault:secret/a#b", chatId: "-1", vaultAddress: "http://v.example.com", vaultToken: "x" }), "a Vault address must be https");
  // the sample shows what the service shows: a pasted credential as a mask, never the value
  const id2 = await sampleNotifications.createChannel(T1, "TELEGRAM", "Mask me", { botToken: "123456:ABCDEFGHIJKLMNOPQRSTUVWX", chatId: "-100123" });
  const shown = (await sampleNotifications.channels(T1)).find((c) => c.id === id2)!;
  ok(shown.settings?.botToken === MASK && shown.settings?.chatId === "-100123" && !JSON.stringify(shown).includes("ABCDEFGH"), "a pasted credential comes back as a mask");
  await sampleNotifications.updateChannel(id2, { name: "Renamed", config: { chatId: "-100999" } });
  const after = (await sampleNotifications.channels(T1)).find((c) => c.id === id2)!;
  ok(after.name === "Renamed" && after.settings?.chatId === "-100999" && after.settings?.botToken === MASK, "an update with the credential left blank keeps it");
  await sampleNotifications.updateChannel(id2, { config: { botToken: "vault:secret/notify/telegram#botToken", chatId: "-100999", vaultAddress: "https://v.example.com", vaultToken: "hvs.x" } });
  const vs = (await sampleNotifications.channels(T1)).find((c) => c.id === id2)!;
  ok(vs.readsFromVault === true && !!vs.settings?.botToken?.startsWith("vault:") && vs.settings?.vaultToken === MASK, "switching to Vault shows the reference and masks the Vault token");
  process.exit(fail ? 1 : 0);
})();
