"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import type { NodeStatus } from "@/components/studio/types";
import Image from "next/image";
import { AppWindow, MiniGraph, type MEdge, type MNode, type Scenario } from "./MiniGraph";

const ok = (id: string): { id: string; status: NodeStatus } => ({ id, status: "ok" });
const bad = (id: string): { id: string; status: NodeStatus } => ({ id, status: "error" });

/* ------------------------------------------------------------------ 1 gateway */

const GW_NODES: MNode[] = [
  { id: "auth", kind: "authenticate", col: 0, row: 1, sub: "API key, 2 ms" },
  { id: "policy", kind: "policy_gate", col: 1, row: 1, sub: "default-prod v4" },
  { id: "budget", kind: "budget_gate", col: 2, row: 1, sub: "recsys-monthly" },
  { id: "router", kind: "router", col: 3, row: 1, sub: "health-aware" },
  { id: "openai", kind: "provider_openai", col: 4, row: 0, sub: "gpt-5" },
  { id: "claude", kind: "provider_anthropic", col: 4, row: 1, sub: "claude-sonnet-5" },
  { id: "meter", kind: "meter", col: 4, row: 2, sub: "usage_events" },
  { id: "r403", kind: "reject", col: 1, row: 2, label: "Reject 403", sub: "model_denied" },
  { id: "r402", kind: "reject", col: 2, row: 2, label: "Reject 402", sub: "budget_exceeded" },
];
const GW_EDGES: MEdge[] = [
  { from: "auth", to: "policy" }, { from: "policy", to: "budget", type: "allow" },
  { from: "budget", to: "router", type: "allow" }, { from: "router", to: "openai" },
  { from: "router", to: "claude", type: "failover", label: "5xx" }, { from: "router", to: "meter", type: "async" },
  { from: "policy", to: "r403", type: "deny" }, { from: "budget", to: "r402", type: "deny" },
];
const GW_SCN: Scenario[] = [
  { label: "gpt-5 chat completion", outcome: "200 OK, 1,204 tokens metered", tone: "ok", steps: ["auth", "policy", "budget", "router", "openai", "meter"].map(ok) },
  { label: "gpt-5-preview from the intern sandbox", outcome: "403 model_denied, 0 tokens spent", tone: "error", steps: [ok("auth"), bad("policy"), bad("r403")] },
  { label: "recsys is over its monthly cap", outcome: "402 budget_exceeded", tone: "error", steps: [ok("auth"), ok("policy"), bad("budget"), bad("r402")] },
  { label: "OpenAI answers 503", outcome: "200 OK via Anthropic after failover", tone: "warn", steps: [ok("auth"), ok("policy"), ok("budget"), ok("router"), bad("openai"), ok("claude"), ok("meter")] },
];

export function GatewayVisual() {
  return (
    <AppWindow url="app.tokener.io/pipeline-studio">
      <MiniGraph nodes={GW_NODES} edges={GW_EDGES} scenarios={GW_SCN} />
    </AppWindow>
  );
}

/* ------------------------------------------------------------------ 2 policy */

const PL_NODES: MNode[] = [
  { id: "req", kind: "request", col: 0, row: 1.5, label: "Request", sub: "model, user, time" },
  { id: "allow", kind: "allow_model", col: 1, row: 0, sub: "gpt-5, claude-*" },
  { id: "deny", kind: "deny_model", col: 1, row: 1, sub: "*-preview" },
  { id: "hours", kind: "allow_hours", col: 1, row: 2, sub: "08:00-18:00" },
  { id: "tok", kind: "limit_tokens", col: 1, row: 3, sub: "100k / user / day" },
  { id: "policy", kind: "policy", col: 2, row: 1.5, label: "Policy", sub: "tenant:prod" },
];
const PL_EDGES: MEdge[] = [
  ...["allow", "deny", "hours", "tok"].map((r) => ({ from: "req", to: r })),
  { from: "allow", to: "policy", type: "allow" }, { from: "deny", to: "policy", type: "deny" },
  { from: "hours", to: "policy", type: "allow" }, { from: "tok", to: "policy", type: "limit" },
];
const PL_SCN: Scenario[] = [
  { label: "Four rules on the canvas", outcome: "Valid, compiled to Rego", tone: "ok", steps: ["req", "allow", "deny", "hours", "tok", "policy"].map(ok) },
];
const DSL: { id: string; text: string }[] = [
  { id: "policy", text: 'POLICY "default-prod" SCOPE tenant:prod' },
  { id: "allow", text: "  ALLOW MODEL gpt-5, claude-*" },
  { id: "deny", text: "  DENY MODEL *-preview" },
  { id: "hours", text: "  ALLOW HOURS 08:00-18:00" },
  { id: "tok", text: "  LIMIT TOKENS 100000 PER user PER day" },
];

export function PolicyVisual() {
  const [st, setSt] = useState<Record<string, NodeStatus>>({});
  const lines = ["policy", "allow", "deny", "hours", "tok"];
  return (
    <AppWindow url="app.tokener.io/policy-studio">
      <div className="grid grid-cols-[minmax(0,1fr)_292px] gap-4 items-start">
        <MiniGraph nodes={PL_NODES} edges={PL_EDGES} scenarios={PL_SCN} onStatus={setSt} />
        <div className="rounded-lg bg-ink-800 p-3.5 font-code text-[10.5px] leading-[1.75] text-text-inverse min-h-[170px] shadow-card">
          <div className="flex gap-3 text-[10px] text-text-tertiary mb-2 border-b border-white/10 pb-2">
            <span className="text-accent-300">Policy DSL</span><span>Rego</span><span>API</span>
          </div>
          {DSL.map((l) => {
            const on = lines.includes(l.id) && !!st[l.id] && st[l.id] !== "active";
            return (
              <div key={l.id} className={clsx("whitespace-pre transition-opacity duration-300", on ? "opacity-100" : "opacity-0")}>
                {l.text.split(/(ALLOW|DENY|POLICY|SCOPE|MODEL|HOURS|TIMEZONE|LIMIT|TOKENS|PER)/).map((t, i) =>
                  /^(ALLOW|DENY|POLICY|SCOPE|MODEL|HOURS|TIMEZONE|LIMIT|TOKENS|PER)$/.test(t) ? <span key={i} className="text-accent-300">{t}</span> : <span key={i}>{t}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppWindow>
  );
}

/* ------------------------------------------------------------------ 3 budget */

export function BudgetVisual() {
  const [pct, setPct] = useState(0);
  const hold = useRef(0);
  useEffect(() => {
    const t = setInterval(() => {
      setPct((p) => {
        if (p >= 103) {
          hold.current += 1;
          if (hold.current > 14) {
            hold.current = 0;
            return 0;
          }
          return p;
        }
        return p + 0.9;
      });
    }, 70);
    return () => clearInterval(t);
  }, []);

  const shown = Math.min(100, pct);
  const state = pct >= 100 ? "block" : pct >= 95 ? "throttle" : pct >= 80 ? "warn" : "ok";
  const tokens = Math.round((shown / 100) * 80_000_000);
  const spend = (shown / 100) * 50000;
  const color = state === "ok" ? "#00B876" : state === "warn" ? "#D98A15" : "#DC3B3B";
  const stages = [
    { at: 80, name: "Warn", note: "Slack and email", hit: pct >= 80 },
    { at: 95, name: "Throttle", note: "+250 ms per call", hit: pct >= 95 },
    { at: 100, name: "Block", note: "402 budget_exceeded", hit: pct >= 100 },
  ];
  return (
    <AppWindow url="app.tokener.io/budgets">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="text-[11px] font-code uppercase tracking-wider text-text-tertiary">Budget</div>
          <div className="text-[17px] font-semibold text-text-primary">recsys-monthly</div>
          <div className="text-xs text-text-tertiary font-code mt-0.5">project:recsys, resets on the 1st</div>
        </div>
        <div className="text-right">
          <div className="text-[26px] leading-none font-semibold tabular-nums text-text-primary">${spend.toLocaleString("en-US", { maximumFractionDigits: 0 })}</div>
          <div className="text-xs text-text-tertiary mt-1 tabular-nums">of $50,000, {tokens.toLocaleString("en-US")} tokens</div>
        </div>
      </div>

      <div className="relative mt-7 mb-9">
        <div className="h-4 rounded-full bg-surface-muted overflow-hidden border border-border">
          <div className="h-full rounded-full transition-[background-color] duration-300" style={{ width: `${shown}%`, background: color }} />
        </div>
        {[80, 95].map((m) => (
          <span key={m} className="absolute top-[-5px] h-[26px] w-px bg-text-tertiary/60" style={{ left: `${m}%` }}>
            <span className="absolute top-full mt-1 -translate-x-1/2 text-[10px] font-code text-text-tertiary">{m}%</span>
          </span>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {stages.map((s) => (
          <div key={s.name} className={clsx("rounded-lg border px-3 py-2.5 transition-colors duration-300", s.hit ? (s.name === "Warn" ? "border-status-degraded bg-[#FBF1DE]" : "border-status-down bg-[#FCE9E9]") : "border-border bg-surface")}>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-text-primary">{s.name}</span>
              <span className="text-[10.5px] font-code text-text-tertiary">{s.at}%</span>
            </div>
            <div className="text-[11.5px] text-text-secondary mt-1">{s.note}</div>
          </div>
        ))}
      </div>
    </AppWindow>
  );
}

/* ------------------------------------------------------------------- 4 trace */

const TR_NODES: MNode[] = [
  { id: "auth", kind: "authenticate", col: 0, row: 0.5, sub: "2 ms" },
  { id: "policy", kind: "policy_gate", col: 1, row: 0.5, sub: "allow, 3 ms" },
  { id: "router", kind: "router", col: 2, row: 0.5, sub: "chose openai" },
  { id: "openai", kind: "provider_openai", col: 3, row: 0, sub: "503, 3,000 ms" },
  { id: "claude", kind: "provider_anthropic", col: 3, row: 1, sub: "ok, 960 ms" },
  { id: "resp", kind: "response", col: 4, row: 0.5, sub: "200, 3,980 ms" },
];
const TR_EDGES: MEdge[] = [
  { from: "auth", to: "policy" }, { from: "policy", to: "router", type: "allow" }, { from: "router", to: "openai" },
  { from: "openai", to: "claude", type: "failover", label: "503" }, { from: "claude", to: "resp" },
];
const TR_SCN: Scenario[] = [
  { label: "req_01JF8Q8N3Y6P, advisor portal", outcome: "200 OK after failover", tone: "warn", steps: [ok("auth"), ok("policy"), ok("router"), bad("openai"), ok("claude"), ok("resp")] },
];
const WF: { id: string; label: string; start: number; ms: number }[] = [
  { id: "auth", label: "Authenticate", start: 0, ms: 2 },
  { id: "policy", label: "Policy gate", start: 2, ms: 3 },
  { id: "router", label: "Router", start: 5, ms: 1 },
  { id: "openai", label: "OpenAI", start: 6, ms: 3000 },
  { id: "claude", label: "Anthropic", start: 3008, ms: 960 },
  { id: "resp", label: "Response", start: 3968, ms: 12 },
];

export function TraceVisual() {
  const [st, setSt] = useState<Record<string, NodeStatus>>({});
  return (
    <AppWindow url="app.tokener.io/trace-studio?req=failover">
      <MiniGraph nodes={TR_NODES} edges={TR_EDGES} scenarios={TR_SCN} onStatus={setSt} />
      <div className="mt-1 rounded-lg border border-border bg-surface px-3.5 py-2.5">
        <div className="text-[10.5px] font-code uppercase tracking-wider text-text-tertiary mb-2">Waterfall, 3,980 ms</div>
        {WF.map((r) => {
          const s = st[r.id];
          const shown = !!s && s !== "active";
          return (
            <div key={r.id} className="grid grid-cols-[84px_1fr_58px] gap-2 items-center h-[18px]">
              <span className="text-[11.5px] text-text-secondary">{r.label}</span>
              <span className="relative h-2.5 rounded bg-surface-muted">
                <span
                  className="absolute top-0 bottom-0 rounded transition-all duration-500"
                  style={{ left: `${(r.start / 3980) * 100}%`, width: shown ? `${Math.max(0.9, (r.ms / 3980) * 100)}%` : "0%", background: s === "error" ? "#DC3B3B" : "#00B876" }}
                />
              </span>
              <span className={clsx("text-right font-code text-[11px] transition-opacity", shown ? "opacity-100" : "opacity-0", s === "error" ? "text-status-down" : "text-text-secondary")}>{r.ms.toLocaleString("en-US")} ms</span>
            </div>
          );
        })}
      </div>
    </AppWindow>
  );
}

/* ----------------------------------------------------------------- 5 routing */

const RT_NODES: MNode[] = [
  { id: "app", kind: "client_app", col: 0, row: 2, label: "Your app", sub: "base URL only" },
  { id: "gw", kind: "router", col: 1, row: 2, label: "tok∑ner", sub: "api.tokener.io" },
  { id: "openai", kind: "provider_openai", col: 2, row: 0, sub: "gpt-5" },
  { id: "claude", kind: "provider_anthropic", col: 2, row: 1, sub: "claude-sonnet-5" },
  { id: "gemini", kind: "provider_gemini", col: 2, row: 2, sub: "gemini-2-5-pro" },
  { id: "bedrock", kind: "provider_bedrock", col: 2, row: 3, sub: "eu-central-1" },
  { id: "ollama", kind: "provider_ollama", col: 2, row: 4, sub: "in your VPC" },
];
const RT_EDGES: MEdge[] = [
  { from: "app", to: "gw" },
  ...["openai", "claude", "gemini", "bedrock", "ollama"].map((p) => ({ from: "gw", to: p })),
];
const RT_ORDER: [string, string, string, number][] = [
  ["openai", "Chat, gpt-5", "$0.021", 21],
  ["claude", "Summarize, claude-sonnet-5", "$0.012", 12],
  ["gemini", "Document Q&A, gemini-2-5-pro", "$0.113", 113],
  ["bedrock", "Embeddings, in EU region", "$0.002", 2],
  ["ollama", "Classification, self-hosted", "$0.000", 0],
];
const RT_SCN: Scenario[] = RT_ORDER.map(([p, label, cost]) => ({ label, outcome: `200 OK, ${cost}`, tone: "ok" as const, steps: ["app", "gw", p].map(ok) }));
const RT_NAMES: Record<string, string> = { openai: "OpenAI", claude: "Anthropic", gemini: "Gemini", bedrock: "Bedrock", ollama: "Self-hosted" };

export function RoutingVisual() {
  const [spend, setSpend] = useState<Record<string, number>>({ openai: 3820, claude: 2410, gemini: 1760, bedrock: 540, ollama: 0 });
  const [last, setLast] = useState("");
  const onScn = (s: Scenario) => {
    const p = s.steps[s.steps.length - 1].id;
    const add = RT_ORDER.find((r) => r[0] === p)![3];
    setLast(p);
    setSpend((m) => ({ ...m, [p]: m[p] + add * 6 }));
  };
  const max = Math.max(...Object.values(spend), 1);
  return (
    <AppWindow url="app.tokener.io/providers">
      <div className="grid grid-cols-[minmax(0,1fr)_214px] gap-4 items-start">
        <MiniGraph nodes={RT_NODES} edges={RT_EDGES} scenarios={RT_SCN} onScenario={onScn} />
        <div className="rounded-lg border border-border bg-surface p-3.5">
          <div className="text-[10.5px] font-code uppercase tracking-wider text-text-tertiary mb-2.5">Spend today</div>
          {Object.entries(spend).map(([k, v]) => (
            <div key={k} className="mb-2.5 last:mb-0">
              <div className="flex justify-between text-[11.5px]">
                <span className={clsx(last === k ? "text-text-primary font-semibold" : "text-text-secondary")}>{RT_NAMES[k]}</span>
                <span className="font-code tabular-nums text-text-secondary">${(v / 10).toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="h-1.5 rounded bg-surface-muted mt-1 overflow-hidden">
                <div className="h-full rounded transition-all duration-700" style={{ width: `${(v / max) * 100}%`, background: last === k ? "#00B876" : "#9DB0B4" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppWindow>
  );
}

/* ------------------------------------------------------------------ console screenshots */

/** A real console screenshot in an app window. It drifts slowly and continuously so the slide never looks frozen. */
export function ShotVisual({ src, url, alt, focus = "50% 0%" }: { src: string; url: string; alt: string; focus?: string }) {
  return (
    <AppWindow url={url}>
      <div className="relative -m-5 overflow-hidden bg-surface" style={{ height: 262 }}>
        <Image src={src} alt={alt} width={2400} height={1500} unoptimized priority={false}
          className="tok-pan absolute left-0 top-0 w-full h-auto select-none" style={{ transformOrigin: focus }} draggable={false} />
      </div>
    </AppWindow>
  );
}
