/**
 * The notification client. Live: /api/v1/notifications/channel-types (GET, the kinds of channel and the settings each takes), /channels (GET with tenantId, POST, PUT to change,
 * DELETE which disables), /rules (GET with tenantId, POST), /send (POST, a direct send) and /history (GET with tenantId and limit). There is no route to remove or switch off a rule.
 * Sample: an in-memory store in the sample workspace, with a copy of the channel kinds.
 *
 * Credentials. A channel setting marked secret (a bot token, a webhook address, an API key) is entered one of two ways: pasted, or as a reference to the customer's own HashiCorp Vault
 * written vault:mount/path#field with the Vault address and a read token. A pasted credential is encrypted by the service, never returned (it comes back as a mask), and a blank
 * value on update keeps what is stored. A reference is returned as written, since it points at a secret and is not one. The console sends a credential once and never holds it again.
 */
import { ApiError, http } from "@/lib/api/client";
import seedKinds from "./channel-kinds.seed.json";

export type ChannelType = "EMAIL" | "SMS" | "SLACK" | "TEAMS" | "DISCORD" | "GOOGLE_CHAT" | "TELEGRAM" | "WHATSAPP" | "PAGERDUTY" | "WEBHOOK";
export type CreatableType = Exclude<ChannelType, "SMS">;
export type KindField = { key: string; label: string; secret: boolean; required: boolean; placeholder: string; help: string; pattern: string | null };
export type ChannelKind = { id: CreatableType; label: string; summary: string; help: string; fields: KindField[] };
export type Settings = Record<string, string>;
/** What a channel shows: plain settings as saved, a pasted credential as a mask, a Vault reference as written. */
export type Channel = { id: string; channel: ChannelType; name: string; enabled: boolean; settings?: Settings; readsFromVault?: boolean };
export type Rule = { id: string; triggerEventType: string; conditionExpr: string | null; channelId: string; enabled: boolean };
export type Delivery = { id: string; channelId: string; subject: string; status: "PENDING" | "SENT" | "FAILED" | "RETRYING"; attempts: number; lastError: string | null; createdAt: string; sentAt: string | null };

export const CHANNEL_LABEL: Record<ChannelType, string> = { EMAIL: "Email", SMS: "SMS", SLACK: "Slack", TEAMS: "Microsoft Teams", DISCORD: "Discord", GOOGLE_CHAT: "Google Chat", TELEGRAM: "Telegram", WHATSAPP: "WhatsApp", PAGERDUTY: "PagerDuty", WEBHOOK: "Webhook" };
export const MASK = "••••••••";
/** The settings that tell the service where to read Vault references from. */
export const VAULT_KEYS = { address: "vaultAddress", namespace: "vaultNamespace", token: "vaultToken" } as const;
const VAULT_REF = /^vault:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_./-]+)#([A-Za-z0-9_.-]+)$/;
export const isVaultRef = (v: string | undefined) => !!v && v.startsWith("vault:");
export const validVaultRef = (v: string) => VAULT_REF.test(v);

export const SAMPLE_KINDS = seedKinds as ChannelKind[];

/**
 * The same checks the service makes, so a form can say what is wrong before anything is sent, and the sample workspace refuses what the service would refuse.
 * `keeping` lists secret settings that already hold a value, which a blank entry leaves alone. Returns a message per setting key.
 */
export function validateSettings(kind: ChannelKind, cfg: Settings, keeping: string[] = []): Record<string, string> {
  const bad: Record<string, string> = {};
  let usesVault = false;
  for (const f of kind.fields) {
    const v = (cfg[f.key] ?? "").trim();
    if (!v) { if (f.required && !(f.secret && keeping.includes(f.key))) bad[f.key] = `${f.label} is required.`; continue; }
    if (v.length > 2048) { bad[f.key] = "Too long."; continue; }
    if (f.secret && isVaultRef(v)) {
      usesVault = true;
      if (!validVaultRef(v)) bad[f.key] = "A Vault reference looks like vault:secret/notify/telegram#botToken (mount, path, then #field).";
      continue;
    }
    if (f.pattern && !new RegExp(f.pattern).test(v)) bad[f.key] = `That does not look right for ${f.label.toLowerCase()}. ${f.help}`;
  }
  const addr = (cfg[VAULT_KEYS.address] ?? "").trim(), tok = (cfg[VAULT_KEYS.token] ?? "").trim(), ns = (cfg[VAULT_KEYS.namespace] ?? "").trim();
  if (usesVault) {
    if (!addr) bad[VAULT_KEYS.address] = "Give the address of your Vault, such as https://vault.example.com:8200.";
    if (!tok && !keeping.includes(VAULT_KEYS.token)) bad[VAULT_KEYS.token] = "Give a Vault token that can read the secret. A read-only token for one path is enough.";
  }
  if (addr && !/^https:\/\/[^\s/]+/.test(addr)) bad[VAULT_KEYS.address] = "The Vault address must be https.";
  if (ns && !/^[A-Za-z0-9_./-]{1,200}$/.test(ns)) bad[VAULT_KEYS.namespace] = "A namespace is letters, digits, dots, dashes, underscores and slashes.";
  return bad;
}

/** Events the platform publishes to the streams the notification service reads and that carry a tenant id, so a tenant rule can match them. */
export const TRIGGERS: { value: string; label: string }[] = [
  { value: "BudgetBreachEvent", label: "Budget breach" },
  { value: "provider.registered", label: "Provider registered" },
  { value: "provider.disabled", label: "Provider disabled" },
  { value: "provider.credential_rotated", label: "Provider credential rotated" },
  { value: "provider.health_changed", label: "Provider health changed" },
  { value: "refinery.alert.raised", label: "Refinery alert raised" },
];

export interface NotificationAdmin {
  mode: "live" | "sample";
  /** The kinds of channel that can be added, with the settings each takes. */
  kinds(): Promise<ChannelKind[]>;
  channels(tenantId: string): Promise<Channel[]>;
  /** Adds a channel. `config` holds each setting by key: a credential either pasted or written as a Vault reference. */
  createChannel(tenantId: string, type: CreatableType, name: string, config: Settings): Promise<string>;
  /** Changes a channel. A credential left blank keeps the stored one. */
  updateChannel(id: string, change: { name?: string; config?: Settings }): Promise<void>;
  disableChannel(id: string): Promise<void>;
  rules(tenantId: string): Promise<Rule[]>;
  createRule(tenantId: string, triggerEventType: string, conditionExpr: string, channelId: string): Promise<string>;
  send(tenantId: string, channelId: string, subject: string, body: string): Promise<void>;
  history(tenantId: string, limit: number): Promise<Delivery[]>;
}

const B = "/api/v1/notifications";
export const liveNotifications: NotificationAdmin = {
  mode: "live",
  kinds: () => http.get<ChannelKind[]>(`${B}/channel-types`),
  channels: (tenantId) => http.get<Channel[]>(`${B}/channels`, { tenantId }),
  createChannel: async (tenantId, type, name, config) => (await http.post<{ id: string }>(`${B}/channels`, { tenantId, channel: type, name, config })).id,
  updateChannel: async (id, change) => { await http.put(`${B}/channels/${id}`, change); },
  disableChannel: (id) => http.delete(`${B}/channels/${id}`),
  rules: (tenantId) => http.get<Rule[]>(`${B}/rules`, { tenantId }),
  createRule: async (tenantId, triggerEventType, conditionExpr, channelId) => (await http.post<{ id: string }>(`${B}/rules`, { tenantId, triggerEventType, ...(conditionExpr.trim() ? { conditionExpr: conditionExpr.trim() } : {}), channelId })).id,
  send: async (tenantId, channelId, subject, body) => { await http.post(`${B}/send`, { tenantId, channelId, subject, body }); },
  history: (tenantId, limit) => http.get<Delivery[]>(`${B}/history`, { tenantId, limit }),
};

const T1 = "00000000-0000-4000-8000-0000000000b1";
const T2 = "00000000-0000-4000-8000-0000000000b2";
const id = (k: string, n: number) => `00000000-0000-4000-8000-0000000${k}${String(n).padStart(4, "0")}`;
const ago = (h: number) => new Date(Date.UTC(2026, 9, 29, 9, 0) - h * 3_600_000).toISOString();
/** The sample channels that Agent OS agents use for approvals and alerts. They are the same channels the Notification Center lists. */
export const SAMPLE_TENANT = T1;
export const SAMPLE_CHANNEL = {
  financeEmail: id("d", 1), platformAlerts: id("d", 2), devNotices: id("d", 3), paymentsApprovals: id("d", 5), supportLeads: id("d", 6), legalReviewers: id("d", 7), codeOwners: id("d", 8), pricingManagers: id("d", 9), claimsDesk: id("d", 10), claimsAdjusters: id("d", 11),
} as const;
let channels: (Channel & { tenantId: string })[] = [
  { id: id("d", 1), tenantId: T1, channel: "EMAIL", name: "Finance team", enabled: true, settings: { to: "finance@acme.test" } },
  { id: id("d", 2), tenantId: T1, channel: "SLACK", name: "#platform-alerts", enabled: true, settings: { webhookUrl: MASK } },
  { id: id("d", 3), tenantId: T1, channel: "DISCORD", name: "#dev-notices", enabled: false },
  { id: id("d", 4), tenantId: T2, channel: "EMAIL", name: "Platform on-call", enabled: true },
  { id: id("d", 5), tenantId: T1, channel: "SLACK", name: "#payments-approvals", enabled: true },
  { id: id("d", 6), tenantId: T1, channel: "SLACK", name: "#support-leads", enabled: true },
  { id: id("d", 7), tenantId: T1, channel: "TEAMS", name: "Legal reviewers", enabled: true },
  { id: id("d", 8), tenantId: T1, channel: "SLACK", name: "#code-owners", enabled: true },
  { id: id("d", 9), tenantId: T1, channel: "EMAIL", name: "Pricing managers", enabled: true },
  { id: id("d", 10), tenantId: T1, channel: "SLACK", name: "#claims-desk", enabled: true },
  { id: id("d", 11), tenantId: T1, channel: "EMAIL", name: "Claims adjusters", enabled: true },
];
/** The channels of the sample organisation, read without a request. Agent OS screens in the sample workspace use it. */
export const sampleChannelList = (): Channel[] => channels.filter((c) => c.tenantId === T1).map(strip);
let rules: (Rule & { tenantId: string })[] = [
  { id: id("e", 1), tenantId: T1, triggerEventType: "BudgetBreachEvent", conditionExpr: "action=BLOCK", channelId: id("d", 1), enabled: true },
  { id: id("e", 2), tenantId: T1, triggerEventType: "provider.health_changed", conditionExpr: null, channelId: id("d", 2), enabled: true },
];
let sent: (Delivery & { tenantId: string })[] = [
  { id: id("f", 1), tenantId: T1, channelId: id("d", 1), subject: "BudgetBreachEvent", status: "SENT", attempts: 1, lastError: null, createdAt: ago(5), sentAt: ago(5) },
  { id: id("f", 2), tenantId: T1, channelId: id("d", 2), subject: "provider.health_changed", status: "FAILED", attempts: 3, lastError: "Slack returned 404 for the webhook address", createdAt: ago(30), sentAt: null },
  { id: id("f", 3), tenantId: T1, channelId: id("d", 1), subject: "Test message", status: "SENT", attempts: 1, lastError: null, createdAt: ago(52), sentAt: ago(52) },
];
/** What the service shows back: a pasted credential as a mask, plain settings and Vault references as entered. Blank entries are not kept. */
function sealSample(kind: ChannelKind, cfg: Settings): Settings {
  const out: Settings = {};
  for (const [k, raw] of Object.entries(cfg)) {
    const v = raw.trim(); if (!v) continue;
    const secret = k === VAULT_KEYS.token || !!kind.fields.find((f) => f.key === k)?.secret;
    out[k] = secret && !isVaultRef(v) ? MASK : v;
  }
  return out;
}
const strip = <T extends { tenantId: string }>({ tenantId: _t, ...rest }: T) => rest;

export const sampleNotifications: NotificationAdmin = {
  mode: "sample",
  channels: async (t) => channels.filter((c) => c.tenantId === t).map(strip),
  kinds: async () => SAMPLE_KINDS,
  createChannel: async (tenantId, type, name, config) => {
    const kind = SAMPLE_KINDS.find((k) => k.id === type);
    if (!kind) throw new ApiError(400, "validation_failed", `Unknown channel type ${type}.`);
    const bad = validateSettings(kind, config);
    if (Object.keys(bad).length) throw new ApiError(400, "validation_failed", Object.entries(bad).map(([k, v]) => `${k}: ${v}`).join(" "));
    const cid = id("d", 100 + channels.length);
    channels = [...channels, { id: cid, tenantId, channel: type, name, enabled: true, settings: sealSample(kind, config), readsFromVault: Object.values(config).some(isVaultRef) }];
    return cid;
  },
  updateChannel: async (cid, change) => {
    const c = channels.find((x) => x.id === cid);
    if (!c) throw new ApiError(404, "not_found", "No such channel.");
    const kind = SAMPLE_KINDS.find((k) => k.id === c.channel);
    let settings = c.settings;
    if (kind && change.config) {
      const keeping = Object.entries(c.settings ?? {}).filter(([k, v]) => (kind.fields.find((f) => f.key === k)?.secret || k === VAULT_KEYS.token) && v).map(([k]) => k);
      const bad = validateSettings(kind, change.config, keeping);
      if (Object.keys(bad).length) throw new ApiError(400, "validation_failed", Object.entries(bad).map(([k, v]) => `${k}: ${v}`).join(" "));
      const next: Settings = { ...(c.settings ?? {}) };
      for (const [k, v] of Object.entries(sealSample(kind, change.config))) next[k] = v;
      if (!Object.values(next).some(isVaultRef)) { delete next[VAULT_KEYS.address]; delete next[VAULT_KEYS.namespace]; delete next[VAULT_KEYS.token]; }
      settings = next;
    }
    channels = channels.map((x) => (x.id === cid ? { ...x, name: change.name?.trim() || x.name, settings, readsFromVault: Object.values(settings ?? {}).some(isVaultRef) } : x));
  },
  disableChannel: async (cid) => { channels = channels.map((c) => (c.id === cid ? { ...c, enabled: false } : c)); },
  rules: async (t) => rules.filter((r) => r.tenantId === t).map(strip),
  createRule: async (tenantId, triggerEventType, conditionExpr, channelId) => {
    const rid = id("e", 100 + rules.length);
    rules = [...rules, { id: rid, tenantId, triggerEventType, conditionExpr: conditionExpr.trim() || null, channelId, enabled: true }];
    return rid;
  },
  send: async (tenantId, channelId, subject) => { sent = [{ id: id("f", sent.length + 1), tenantId, channelId, subject, status: "SENT", attempts: 1, lastError: null, createdAt: new Date().toISOString(), sentAt: new Date().toISOString() }, ...sent]; },
  history: async (t, limit) => sent.filter((d) => d.tenantId === t).slice(0, limit).map(strip),
};
