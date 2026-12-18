"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Mail, MessagesSquare, Webhook, Smartphone, Lock, KeyRound, Check } from "lucide-react";
import { siSlack, siDiscord, siTelegram, siWhatsapp, siPagerduty, siGooglechat, siVault } from "simple-icons";
import { Field, Input } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { SimpleIcon } from "@/components/icons/SimpleIcon";
import { Modal, Notice } from "@/components/mlops/ui";
import { ApiError } from "@/lib/api/client";
import { CHANNEL_LABEL, MASK, VAULT_KEYS, isVaultRef, validateSettings, type Channel, type ChannelKind, type ChannelType, type CreatableType, type KindField, type Settings, type NotificationAdmin } from "@/lib/notifications/client";

export function ChannelIcon({ type, size = 17 }: { type: ChannelType; size?: number }) {
  if (type === "SLACK") return <SimpleIcon icon={siSlack} size={size} monochrome={false} />;
  if (type === "DISCORD") return <SimpleIcon icon={siDiscord} size={size} monochrome={false} />;
  if (type === "TELEGRAM") return <SimpleIcon icon={siTelegram} size={size} monochrome={false} />;
  if (type === "WHATSAPP") return <SimpleIcon icon={siWhatsapp} size={size} monochrome={false} />;
  if (type === "PAGERDUTY") return <SimpleIcon icon={siPagerduty} size={size} monochrome={false} />;
  if (type === "GOOGLE_CHAT") return <SimpleIcon icon={siGooglechat} size={size} monochrome={false} />;
  // Microsoft has no entry in simple-icons, so a generic line icon stands in rather than a lookalike logo.
  const I = type === "EMAIL" ? Mail : type === "TEAMS" ? MessagesSquare : type === "SMS" ? Smartphone : Webhook;
  return <I size={size} className="text-text-secondary" />;
}

type Mode = "paste" | "vault";

/** A short line saying where each credential of a channel lives, for the channel card. */
export function credentialSummary(c: Channel, kinds: ChannelKind[]): { label: string; value: string; tone: "secret" | "vault" | "plain" }[] {
  const kind = kinds.find((k) => k.id === c.channel);
  if (!kind || !c.settings) return [];
  const out: { label: string; value: string; tone: "secret" | "vault" | "plain" }[] = [];
  for (const f of kind.fields) {
    const v = c.settings[f.key]; if (!v) continue;
    if (f.secret) out.push(isVaultRef(v) ? { label: f.label, value: v, tone: "vault" } : { label: f.label, value: "Encrypted", tone: "secret" });
    else out.push({ label: f.label, value: v, tone: "plain" });
  }
  return out;
}

/** Add a channel or change one. The fields come from the service's description of the kind, so a new kind needs no change here. */
export function ChannelModal({ api, tenantId, kinds, channel, onClose, onDone }: { api: NotificationAdmin; tenantId: string; kinds: ChannelKind[]; channel?: Channel; onClose: () => void; onDone: () => void }) {
  const editing = !!channel;
  const [kindId, setKindId] = useState<CreatableType | null>(channel ? (channel.channel as CreatableType) : null);
  const kind = kinds.find((k) => k.id === kindId) ?? null;
  const [name, setName] = useState(channel?.name ?? "");
  const [vals, setVals] = useState<Settings>({});
  const [modes, setModes] = useState<Record<string, Mode>>({});
  const [vault, setVault] = useState<Settings>({});
  const [touched, setTouched] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Start the form for the chosen kind. When editing, plain settings and Vault references are filled in; a pasted credential stays empty and is kept unless replaced.
  useEffect(() => {
    if (!kind) return;
    const s = channel?.settings ?? {}; const v: Settings = {}; const m: Record<string, Mode> = {};
    for (const f of kind.fields) {
      const stored = s[f.key] ?? "";
      if (f.secret) { m[f.key] = isVaultRef(stored) ? "vault" : "paste"; v[f.key] = isVaultRef(stored) ? stored : ""; }
      else v[f.key] = stored;
    }
    setVals(v); setModes(m);
    setVault({ [VAULT_KEYS.address]: s[VAULT_KEYS.address] ?? "", [VAULT_KEYS.namespace]: s[VAULT_KEYS.namespace] ?? "", [VAULT_KEYS.token]: "" });
    setTouched(false); setProblem(null);
  }, [kind, channel]);

  const storedPasted = (f: KindField) => editing && !!channel?.settings?.[f.key] && !isVaultRef(channel.settings[f.key]) && modes[f.key] === "paste";
  const usesVault = kind ? kind.fields.some((f) => f.secret && modes[f.key] === "vault") : false;
  const hadVaultToken = !!channel?.settings?.[VAULT_KEYS.token];

  /** What is sent: plain settings, each credential as pasted or as a Vault reference, and the Vault settings only when one is used. A pasted credential left blank is omitted so the stored one stays. */
  const config = useMemo(() => {
    const c: Settings = {};
    if (!kind) return c;
    for (const f of kind.fields) { const v = (vals[f.key] ?? "").trim(); if (v) c[f.key] = v; }
    if (usesVault) for (const k of Object.values(VAULT_KEYS)) { const v = (vault[k] ?? "").trim(); if (v) c[k] = v; }
    return c;
  }, [kind, vals, vault, usesVault]);
  const keeping = useMemo(() => {
    if (!kind) return [] as string[];
    const k = kind.fields.filter((f) => f.secret && storedPasted(f)).map((f) => f.key);
    if (usesVault && hadVaultToken) k.push(VAULT_KEYS.token);
    return k;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, modes, usesVault, hadVaultToken, channel]);
  const errors = useMemo(() => (kind ? validateSettings(kind, config, keeping) : {}), [kind, config, keeping]);
  const valid = !!kind && name.trim().length > 0 && Object.keys(errors).length === 0;

  const go = async () => {
    if (!kind) return;
    if (!valid) { setTouched(true); return; }
    setBusy(true); setProblem(null);
    try {
      if (editing) await api.updateChannel(channel!.id, { name: name.trim(), config });
      else await api.createChannel(tenantId, kind.id, name.trim(), config);
      onDone();
    } catch (e) { setProblem(e instanceof ApiError ? e.message : "The channel could not be saved."); setBusy(false); }
  };

  const err = (key: string) => (touched || (vals[key] ?? vault[key] ?? "").length > 0) && errors[key] ? errors[key] : null;
  const title = editing ? `Edit ${channel!.name}` : kind ? `Add ${kind.label} channel` : "Add channel";
  const footer = !kind
    ? <Button variant="ghost" onClick={onClose}>Cancel</Button>
    : <>{!editing && <Button variant="ghost" onClick={() => setKindId(null)}>Back</Button>}<Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={go} disabled={busy}>{busy ? "Saving" : editing ? "Save changes" : "Add channel"}</Button></>;

  return (
    <Modal open onClose={onClose} title={title} wide footer={footer}>
      {!kind ? (
        <div>
          <p className="text-sm text-text-secondary mb-3">Where should messages go?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {kinds.map((k) => (
              <button key={k.id} type="button" onClick={() => setKindId(k.id)} className="text-left rounded-md border border-border bg-surface hover:border-brand-500 hover:bg-surface-muted p-3 flex items-start gap-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                <div className="h-9 w-9 rounded-md bg-surface-muted flex items-center justify-center shrink-0"><ChannelIcon type={k.id} size={18} /></div>
                <div className="min-w-0"><div className="text-sm font-medium text-text-primary">{k.label}</div><div className="text-xs text-text-tertiary mt-0.5">{k.summary}</div></div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {problem && <Notice tone="bad" title="Could not save">{problem}</Notice>}
          {kind.help && <Notice tone="info" title={`Setting up ${kind.label}`}>{kind.help}</Notice>}
          <Field label="Name" hint="Shown in the Notification Center and when you pick where an event goes.">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind.id === "EMAIL" ? "Finance team" : kind.id === "TELEGRAM" ? "On-call group" : "#platform-alerts"} />
          </Field>
          {kind.fields.map((f) => {
            const mode = modes[f.key] ?? "paste"; const e = err(f.key);
            return (
              <div key={f.key}>
                <div className="flex items-end justify-between gap-3 mb-1">
                  <span className="text-[13px] font-medium text-text-primary">{f.label}{!f.required && <span className="text-text-tertiary font-normal"> (optional)</span>}</span>
                  {f.secret && <Mode value={mode} onChange={(m) => { setModes((x) => ({ ...x, [f.key]: m })); setVals((x) => ({ ...x, [f.key]: "" })); }} />}
                </div>
                <Input
                  type={f.secret && mode === "paste" ? "password" : "text"} autoComplete="off" spellCheck={false}
                  value={vals[f.key] ?? ""} onChange={(ev) => setVals((x) => ({ ...x, [f.key]: ev.target.value }))}
                  placeholder={f.secret && mode === "vault" ? "vault:secret/notify/telegram#botToken" : storedPasted(f) ? `${MASK}  saved, leave empty to keep it` : f.placeholder}
                  className={clsx(e && "border-status-down")} aria-invalid={!!e}
                />
                <p className={clsx("text-xs mt-1", e ? "text-status-down" : "text-text-tertiary")}>
                  {e ?? (f.secret && mode === "vault" ? "The reference to the secret in your Vault: vault:mount/path#field. tok∑ner reads it each time it sends and never stores the value." : f.help + (f.secret ? " It is encrypted when saved and never shown again." : ""))}
                </p>
              </div>
            );
          })}
          {usesVault && (
            <div className="rounded-md border border-border bg-surface-muted/60 p-3.5">
              <div className="flex items-center gap-2 mb-1"><SimpleIcon icon={siVault} size={15} /><span className="text-sm font-medium text-text-primary">Your HashiCorp Vault</span></div>
              <p className="text-xs text-text-tertiary mb-3">tok∑ner calls your Vault when it sends, using a token you give here. The token is encrypted when saved. A read-only token limited to that one path is enough. Your Vault must be reachable from the internet over https, and the secret must be in a KV version 2 store.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Field label="Vault address"><Input value={vault[VAULT_KEYS.address] ?? ""} onChange={(e) => setVault((x) => ({ ...x, [VAULT_KEYS.address]: e.target.value }))} placeholder="https://vault.example.com:8200" className={clsx(err(VAULT_KEYS.address) && "border-status-down")} /></Field>
                  {err(VAULT_KEYS.address) && <p className="text-xs text-status-down mt-1">{err(VAULT_KEYS.address)}</p>}
                </div>
                <div>
                  <Field label="Namespace (optional)" hint="Only for Vault Enterprise or HCP Vault."><Input value={vault[VAULT_KEYS.namespace] ?? ""} onChange={(e) => setVault((x) => ({ ...x, [VAULT_KEYS.namespace]: e.target.value }))} placeholder="admin" /></Field>
                  {err(VAULT_KEYS.namespace) && <p className="text-xs text-status-down mt-1">{err(VAULT_KEYS.namespace)}</p>}
                </div>
                <div>
                  <Field label="Vault token"><Input type="password" autoComplete="off" value={vault[VAULT_KEYS.token] ?? ""} onChange={(e) => setVault((x) => ({ ...x, [VAULT_KEYS.token]: e.target.value }))} placeholder={hadVaultToken ? `${MASK}  saved, leave empty to keep it` : "hvs...."} className={clsx(err(VAULT_KEYS.token) && "border-status-down")} /></Field>
                  {err(VAULT_KEYS.token) && <p className="text-xs text-status-down mt-1">{err(VAULT_KEYS.token)}</p>}
                </div>
              </div>
              <p className="text-xs text-text-tertiary mt-3">AWS Secrets Manager, Azure Key Vault and Google Secret Manager are not available yet. Until they are, paste the credential or use Vault.</p>
            </div>
          )}
          {touched && !valid && !problem && <Notice tone="warn" title="Check the highlighted settings">{!name.trim() ? "Give the channel a name. " : ""}{Object.keys(errors).length ? "Some settings need attention." : ""}</Notice>}
        </div>
      )}
    </Modal>
  );
}

function Mode({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  const opt = (m: Mode, label: string, I: typeof Lock) => (
    <button type="button" onClick={() => onChange(m)} aria-pressed={value === m} className={clsx("inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded transition-colors", value === m ? "bg-surface text-text-primary shadow-sm font-medium" : "text-text-tertiary hover:text-text-primary")}>
      {value === m && <Check size={11} />}<I size={11} />{label}
    </button>
  );
  return <div role="group" aria-label="How the credential is provided" className="inline-flex rounded-md bg-surface-muted p-0.5">{opt("paste", "Paste it", KeyRound)}{opt("vault", "From my Vault", Lock)}</div>;
}

export { CHANNEL_LABEL };
