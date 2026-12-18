"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Send, Bell, Pencil, Lock } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Table, Thead, Th, Tr, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Form";
import { EmptyState } from "@/components/ui/EmptyState";
import { ChannelIcon, ChannelModal, credentialSummary } from "@/components/notifications/ChannelForm";
import { Confirm, Loading, Modal, Notice, Toaster, relTime, fmtDate } from "@/components/mlops/ui";
import { toast } from "@/lib/mlops/toast";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useIamAdmin } from "@/lib/iam/useIamAdmin";
import { liveNotifications, sampleNotifications, TRIGGERS, CHANNEL_LABEL as TYPE_LABEL, type Channel, type ChannelKind, type Delivery, type Rule } from "@/lib/notifications/client";
import { liveTenants, sampleTenantAdmin, type TenantSummary } from "@/lib/tenants/admin";

const msg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);
const STATUS_TONE = { SENT: "healthy", PENDING: "info", RETRYING: "degraded", FAILED: "down" } as const;

export default function NotificationsPage() {
  const { orgId, sample } = useIamAdmin();
  const { status } = useAuth();
  const api = sample ? sampleNotifications : liveNotifications;
  const tenantApi = sample ? sampleTenantAdmin : liveTenants;
  const [tenants, setTenants] = useState<TenantSummary[] | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [history, setHistory] = useState<Delivery[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [kinds, setKinds] = useState<ChannelKind[]>([]);
  const [modal, setModal] = useState<"channel" | "rule" | null>(null);
  const [editing, setEditing] = useState<Channel | null>(null);
  const [testing, setTesting] = useState<Channel | null>(null);
  const [off, setOff] = useState<Channel | null>(null);

  useEffect(() => {
    if (status !== "session" && status !== "demo") return;
    api.kinds().then(setKinds).catch(() => setKinds([]));
  }, [api, status]);

  useEffect(() => {
    if (status !== "session" && status !== "demo") return;
    if (!orgId) { setTenants([]); return; }
    let live = true;
    tenantApi.list(orgId).then((t) => { if (live) { setTenants(t); setTenantId((c) => c || t[0]?.id || ""); } })
      .catch((e) => { if (live) { setProblem(msg(e, "Tenants could not be loaded.")); setTenants([]); } });
    return () => { live = false; };
  }, [tenantApi, orgId, status]);

  const load = useCallback(async () => {
    if (!tenantId) return;
    setProblem(null);
    try {
      const [c, r, h] = await Promise.all([api.channels(tenantId), api.rules(tenantId), api.history(tenantId, 50)]);
      setChannels(c); setRules(r); setHistory(h);
    } catch (e) {
      setProblem(e instanceof ApiError && e.status === 403 ? "Your role does not allow reading notifications for this tenant." : msg(e, "Notifications could not be loaded."));
      setChannels((c) => c ?? []);
    }
  }, [api, tenantId]);
  useEffect(() => { setChannels(null); void load(); }, [load]);

  const disable = async () => {
    if (!off) return;
    try { await api.disableChannel(off.id); toast("Channel disabled", "success"); setOff(null); await load(); }
    catch (e) { toast(msg(e, "The channel could not be disabled."), "error"); setOff(null); }
  };

  if (status === "loading") return <Loading />;
  const header = (
    <PageHeader
      title="Notification Center"
      description="Where platform events are delivered: channels, the rules that route events to them, and what was sent."
      action={<Button variant="primary" onClick={() => setModal("channel")} disabled={!tenantId || kinds.length === 0}><Plus size={15} /> Add channel</Button>}
    />
  );
  if (!orgId) return <>{header}<Notice tone="info" title="No organization selected">This account is not part of an organization, so there are no notifications to manage here.</Notice></>;
  const chName = (id: string) => channels?.find((c) => c.id === id)?.name ?? id.slice(0, 8);

  return (
    <>
      {header}
      <Toaster />
      {sample && <div className="mb-4"><Notice tone="info" title="Sample notifications">These are sample channels, rules and deliveries. Nothing here belongs to a real organization.</Notice></div>}
      {problem && <div className="mb-4"><Notice tone="bad" title="Could not load">{problem}</Notice></div>}
      <div className="mb-4"><Notice tone="info" title="How channel credentials are kept">A bot token, webhook address or API key is a credential. Paste it and tok∑ner encrypts it when it is saved and never shows it again, or point at a secret in your own HashiCorp Vault and tok∑ner reads it only at the moment it sends.</Notice></div>
      <div className="mb-5 max-w-sm">
        <Field label="Tenant"><Select value={tenantId} onChange={(e) => setTenantId(e.target.value)}>{(tenants ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
      </div>

      {channels === null ? <Loading /> : channels.length === 0 ? (
        <Card className="mb-5"><EmptyState icon={Bell} title="No channels in this tenant" description="Add a channel to receive platform events by email, Slack, Teams, Telegram, WhatsApp, PagerDuty or webhook." /></Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
          {channels.map((c) => (
            <Card key={c.id} className={`p-4 ${c.enabled ? "" : "opacity-70"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-md bg-surface-muted flex items-center justify-center shrink-0"><ChannelIcon type={c.channel} /></div>
                  <div className="min-w-0"><div className="text-sm font-medium text-text-primary truncate">{c.name}</div><div className="text-xs text-text-tertiary">{TYPE_LABEL[c.channel]}</div></div>
                </div>
                <Badge tone={c.enabled ? "healthy" : "neutral"}>{c.enabled ? "Active" : "Disabled"}</Badge>
              </div>
              {credentialSummary(c, kinds).length > 0 && (
                <dl className="mt-3 space-y-1 text-xs">
                  {credentialSummary(c, kinds).map((x) => (
                    <div key={x.label} className="flex items-baseline justify-between gap-3">
                      <dt className="text-text-tertiary shrink-0">{x.label}</dt>
                      <dd className="min-w-0 truncate text-right" title={x.tone === "secret" ? "Encrypted, never shown" : x.value}>
                        {x.tone === "secret" ? <span className="inline-flex items-center gap-1 text-text-secondary"><Lock size={11} />Encrypted</span>
                          : x.tone === "vault" ? <span className="font-mono text-text-secondary">Vault: {x.value.slice(6)}</span>
                          : <span className="font-mono text-text-secondary">{x.value}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {c.enabled && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setTesting(c)}><Send size={13} /> Send test</Button>
                  <Button variant="ghost" onClick={() => setEditing(c)}><Pencil size={13} /> Edit</Button>
                  <Button variant="ghost" onClick={() => setOff(c)}>Disable</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Card className="mb-5">
        <CardHeader title="Rule bindings" subtitle="An event of this type, when the condition holds, is sent to the channel." action={<Button variant="secondary" onClick={() => setModal("rule")} disabled={!channels?.some((c) => c.enabled)}><Plus size={14} /> Add rule</Button>} />
        {rules.length === 0 ? <EmptyState icon={Bell} title="No rules yet" description="Without a rule, no event is delivered. Add one to route budget breaches or provider changes to a channel." /> : (
          <div className="divide-y divide-border">
            {rules.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono text-text-primary">{r.triggerEventType}</span>
                  <span className="text-text-tertiary">when</span>
                  <span className="font-mono text-xs text-text-secondary">{r.conditionExpr || "always"}</span>
                </div>
                <span className="text-sm text-text-primary font-medium">to {chName(r.channelId)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Delivery history" subtitle="The 50 most recent deliveries, with attempts and the last error." />
        {history.length === 0 ? <EmptyState icon={Send} title="Nothing delivered yet" description="Deliveries appear here after a rule fires or a test is sent." /> : (
          <Table>
            <Thead><tr><Th>When</Th><Th>Subject</Th><Th>Channel</Th><Th>Status</Th><Th>Attempts</Th><Th>Last error</Th></tr></Thead>
            <tbody>
              {history.map((d) => (
                <Tr key={d.id}>
                  <Td className="text-text-secondary whitespace-nowrap"><span title={fmtDate(d.createdAt)}>{relTime(d.createdAt)}</span></Td>
                  <Td className="font-mono text-xs">{d.subject}</Td>
                  <Td>{chName(d.channelId)}</Td>
                  <Td><Badge tone={STATUS_TONE[d.status]}>{d.status.charAt(0) + d.status.slice(1).toLowerCase()}</Badge></Td>
                  <Td className="tabular-nums">{d.attempts}</Td>
                  <Td className="text-text-secondary text-xs max-w-[280px]"><span className="block truncate" title={d.lastError ?? ""}>{d.lastError ?? ""}</span></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {modal === "channel" && <ChannelModal api={api} tenantId={tenantId} kinds={kinds} onClose={() => setModal(null)} onDone={() => { setModal(null); toast("Channel added", "success"); void load(); }} />}
      {editing && <ChannelModal api={api} tenantId={tenantId} kinds={kinds} channel={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); toast("Channel saved", "success"); void load(); }} />}
      {modal === "rule" && <RuleModal api={api} tenantId={tenantId} channels={(channels ?? []).filter((c) => c.enabled)} onClose={() => setModal(null)} onDone={() => { setModal(null); toast("Rule added", "success"); void load(); }} />}
      {testing && <TestModal api={api} tenantId={tenantId} channel={testing} onClose={() => setTesting(null)} onDone={() => { setTesting(null); toast("Test finished. The result is in the delivery history.", "success"); void load(); }} />}
      <Confirm open={!!off} onClose={() => setOff(null)} onConfirm={disable} danger title="Disable this channel?" confirmLabel="Disable channel"
        body={<>Rules that point at {off?.name} stop delivering. A disabled channel cannot be switched back on; add a new one instead.</>} />
    </>
  );
}

type Api = typeof sampleNotifications;

function RuleModal({ api, tenantId, channels, onClose, onDone }: { api: Api; tenantId: string; channels: Channel[]; onClose: () => void; onDone: () => void }) {
  const [trigger, setTrigger] = useState(TRIGGERS[0].value); const [cond, setCond] = useState(""); const [channelId, setChannelId] = useState(channels[0]?.id ?? "");
  const [problem, setProblem] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const condOk = !cond.trim() || /^[^=\s][^=]*=.+$/.test(cond.trim());
  const go = async () => { setBusy(true); setProblem(null); try { await api.createRule(tenantId, trigger, cond, channelId); onDone(); } catch (e) { setProblem(msg(e, "The rule could not be added.")); setBusy(false); } };
  return (
    <Modal open onClose={onClose} title="Add rule" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={go} disabled={!channelId || !condOk || busy}>{busy ? "Adding" : "Add rule"}</Button></>}>
      <div className="flex flex-col gap-4">
        {problem && <Notice tone="bad" title="Could not continue">{problem}</Notice>}
        <Field label="Event"><Select value={trigger} onChange={(e) => setTrigger(e.target.value)}>{TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label} ({t.value})</option>)}</Select></Field>
        <Field label="Condition (optional)" hint={condOk ? "One field and a value, for example action=BLOCK. Leave empty to match every event of this type. A rule cannot be removed once added." : "Use field=value, for example action=BLOCK."}><Input value={cond} onChange={(e) => setCond(e.target.value)} placeholder="action=BLOCK" /></Field>
        <Field label="Send to"><Select value={channelId} onChange={(e) => setChannelId(e.target.value)}>{channels.map((c) => <option key={c.id} value={c.id}>{c.name} ({TYPE_LABEL[c.channel]})</option>)}</Select></Field>
      </div>
    </Modal>
  );
}

function TestModal({ api, tenantId, channel, onClose, onDone }: { api: Api; tenantId: string; channel: Channel; onClose: () => void; onDone: () => void }) {
  const [subject, setSubject] = useState("Test message"); const [body, setBody] = useState("This is a test from the Notification Center.");
  const [problem, setProblem] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Delivery | null>(null);
  const go = async () => {
    setBusy(true); setProblem(null);
    try {
      const since = Date.now() - 2000;
      await api.send(tenantId, channel.id, subject.trim(), body.trim());
      // the send is answered before the outcome is known to the caller, so the result is read from the delivery history
      const recent = await api.history(tenantId, 10);
      const mine = recent.find((d) => d.channelId === channel.id && Date.parse(d.createdAt) >= since) ?? recent.find((d) => d.channelId === channel.id) ?? null;
      setResult(mine); if (!mine) onDone();
    } catch (e) { setProblem(msg(e, "The test could not be sent.")); }
    setBusy(false);
  };
  const failed = result && (result.status === "FAILED" || result.status === "RETRYING");
  return (
    <Modal open onClose={result ? onDone : onClose} title={`Send a test to ${channel.name}`} footer={result
      ? <Button variant="primary" onClick={onDone}>Done</Button>
      : <><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={go} disabled={!subject.trim() || !body.trim() || busy}>{busy ? "Sending" : "Send test"}</Button></>}>
      <div className="flex flex-col gap-4">
        {problem && <Notice tone="bad" title="Could not continue">{problem}</Notice>}
        {result ? (
          failed
            ? <Notice tone="bad" title="The test did not arrive">{result.lastError || "The channel refused the message."} Check the credential and the destination, then try again. The attempt is in the delivery history.</Notice>
            : <Notice tone="ok" title={result.status === "SENT" ? "The test was sent" : "The test is on its way"}>Look in {TYPE_LABEL[channel.channel]} for “{result.subject}”.</Notice>
        ) : (
          <>
            <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
            <Field label="Message"><Input value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          </>
        )}
      </div>
    </Modal>
  );
}
