"use client";

import clsx from "clsx";
import { Check, KeyRound, Pause, Play, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { NodeIcon } from "@/components/studio/icons";
import { CONNECTOR_GROUPS, type ConnectorGroupId } from "@/lib/connectors";

/**
 * The Connector Hub, drawn: the approved connectors a team can pick from, and the three things that happen when one is connected.
 * It cycles through a connector by itself until the visitor picks one or pauses it.
 */
const TABS: { id: ConnectorGroupId; label: string; names: string[]; secret: string; found: string }[] = [
  { id: "ai-providers", label: "Model providers", names: ["OpenAI", "Anthropic", "Google Gemini", "Amazon Bedrock", "Azure OpenAI", "Mistral AI"], secret: "vault://prod/model-provider-key", found: "14 models found" },
  { id: "identity", label: "Identity", names: ["Okta", "Auth0", "Keycloak", "Microsoft Entra ID"], secret: "vault://prod/idp-client-secret", found: "Sign-in and groups found" },
  { id: "observability", label: "Observability", names: ["OpenTelemetry", "Prometheus", "Datadog", "Splunk"], secret: "vault://prod/telemetry-token", found: "Export endpoint accepted a test span" },
  { id: "data", label: "Data and vectors", names: ["PostgreSQL", "Apache Kafka", "Milvus", "Amazon S3"], secret: "vault://prod/data-credentials", found: "3 collections found" },
  { id: "secrets", label: "Secrets", names: ["HashiCorp Vault", "AWS Secrets Manager", "Azure Key Vault", "1Password"], secret: "role: tokener-reader", found: "Read access to the agreed path confirmed" },
  { id: "cloud", label: "Infrastructure", names: ["Kubernetes", "Amazon Web Services", "Google Cloud", "Docker"], secret: "vault://prod/cluster-token", found: "Cluster reachable, 3 namespaces found" },
];
const STEPS = ["Choose", "Connect", "Test", "Use"];
const TICK = 1700;

export function ConnectorHubScene() {
  const [n, setN] = useState(0); const [paused, setPaused] = useState(false); const [tab, setTab] = useState(0); const [pick, setPick] = useState(0);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setN((x) => x + 1), TICK);
    return () => clearInterval(t);
  }, [paused]);
  // One connector takes four ticks (choose, connect, test, use). After the fourth the next connector is chosen.
  const step = paused ? 3 : n % 4;
  useEffect(() => {
    if (paused || n === 0 || n % 4 !== 0) return;
    setPick((p) => { const len = TABS[tab].names.length; if (p + 1 < len) return p + 1; setTab((x) => (x + 1) % TABS.length); return 0; });
  }, [n, paused, tab]);
  const group = CONNECTOR_GROUPS.find((g) => g.id === TABS[tab].id)!; const T = TABS[tab];
  const items = T.names.map((nm) => group.items.find((i) => i.name === nm)!).filter(Boolean);
  const cur = items[Math.min(pick, items.length - 1)];
  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 bg-surface-subtle">
        <div role="tablist" aria-label="Connector categories" className="flex gap-1 overflow-x-auto">
          {TABS.map((t, i) => (
            <button key={t.id} role="tab" aria-selected={i === tab} onClick={() => { setTab(i); setPick(0); setPaused(true); }}
              className={clsx("shrink-0 h-8 px-3 rounded-md text-[13px] font-medium transition-colors", i === tab ? "bg-ink-800 text-text-inverse" : "text-text-secondary hover:bg-surface-muted")}>{t.label}</button>
          ))}
        </div>
        <button onClick={() => setPaused((p) => !p)} aria-pressed={paused} className="inline-flex items-center gap-1.5 text-xs text-text-tertiary hover:text-text-primary">
          {paused ? <Play size={12} /> : <Pause size={12} />}{paused ? "Play" : "Pause"}
        </button>
      </div>
      <div className="grid lg:grid-cols-[1.15fr_1fr]">
        <div className="p-5 sm:p-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-tertiary mb-3">Approved by your platform team</p>
          <ul className="grid sm:grid-cols-2 gap-3">
            {items.map((it, i) => (
              <li key={it.name}>
                <button onClick={() => { setPick(i); setPaused(true); }} aria-pressed={i === pick}
                  className={clsx("w-full flex items-center gap-3 rounded-lg border px-3.5 h-14 text-left transition-colors", i === pick ? "border-ink-800 bg-surface-subtle" : "border-border hover:border-ink-500")}>
                  <span className="h-7 w-7 grid place-items-center shrink-0"><NodeIcon icon={it.icon} size={22} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-text-primary truncate">{it.name}</span><span className="block text-[11px] text-text-tertiary truncate">{it.note}</span></span>
                  <span className={clsx("text-[10px] font-medium rounded-full px-2 py-0.5 shrink-0", i === items.length - 1 && items.length > 4 ? "bg-status-degraded/10 text-status-degraded" : "bg-status-healthy/10 text-status-healthy")}>{i === items.length - 1 && items.length > 4 ? "Beta" : "Available"}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-text-tertiary leading-relaxed">A connector you cannot see here has not been approved yet. Ask for it, and your platform team decides.</p>
        </div>
        <div className="border-t lg:border-t-0 lg:border-l border-border p-5 sm:p-6 bg-surface-subtle">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-tertiary mb-3">Connect {cur.name}</p>
          <ol className="space-y-2.5">
            <Row on={step >= 0} now={step === 0} title="Choose" body={`${cur.name}, ${cur.role.charAt(0).toLowerCase()}${cur.role.slice(1)}`.replace(/\.$/, "")} />
            <Row on={step >= 1} now={step === 1} title="Connect with a reference" body={<span className="inline-flex items-center gap-1.5"><KeyRound size={13} className="text-text-tertiary" /><code className="font-mono text-[12px]">{T.secret}</code></span>} note="The secret stays in your vault. tokener keeps the reference, and never shows the value." />
            <Row on={step >= 2} now={step === 2} title="Test before it is saved" body={<span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-status-healthy" />Reachable. {T.found}.</span>} />
            <Row on={step >= 3} now={step === 3} title="Use it everywhere" body="The gateway, agents and pipelines pick it from the same list, under the same policy." />
          </ol>
          <div className="mt-5 flex gap-1.5" aria-hidden>{STEPS.map((s, i) => <span key={s} className={clsx("h-1 flex-1 rounded-full transition-colors duration-500", i <= step ? "bg-ink-800" : "bg-border")} />)}</div>
        </div>
      </div>
    </div>
  );
}

function Row({ on, now, title, body, note }: { on: boolean; now: boolean; title: string; body: React.ReactNode; note?: string }) {
  return (
    <li className={clsx("flex gap-3 rounded-lg border px-3.5 py-3 transition-all duration-500", now ? "border-ink-800 bg-surface" : on ? "border-border bg-surface" : "border-transparent opacity-45")}>
      <span className={clsx("mt-0.5 h-5 w-5 shrink-0 rounded-full grid place-items-center transition-colors duration-500", on ? "bg-ink-800 text-text-inverse" : "border border-border-strong text-transparent")}><Check size={12} strokeWidth={3} /></span>
      <div className="min-w-0"><p className="text-sm font-semibold text-text-primary">{title}</p><div className="text-[13px] text-text-secondary mt-0.5 leading-snug">{body}</div>{note && on && <p className="text-[11px] text-text-tertiary mt-1 leading-snug">{note}</p>}</div>
    </li>
  );
}
