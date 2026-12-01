"use client";

import clsx from "clsx";
import { useState } from "react";
import { SIGNAL_BY_ID } from "@/lib/agents/autoswitch";
import { RUNTIME_BY_ID } from "@/lib/agents/execution";
import { agentsDriver, refreshAgents, useAgentsCan } from "@/lib/agents/live/store";
import type { Agent } from "@/lib/agents/types";
import { toast } from "@/lib/mlops/toast";
import { clock, useRead, when } from "./hooks";

/** Readings a person can send to try the rules. Each is a few minutes of load, sent as readings dated back from now, so a rule that needs the load to hold has the time it needs. */
const TRIES = [
  { id: "quiet", label: "Quiet", blurb: "A few runs a minute and nothing waiting.", s: { rpm: 4, queue: 0, lagSec: 0, cpuPct: 8 } },
  { id: "busy", label: "Busy", blurb: "Heavy traffic: ninety runs a minute.", s: { rpm: 90, queue: 40, lagSec: 5, cpuPct: 70 } },
  { id: "backlog", label: "Backlog", blurb: "Events piling up and a stream falling behind.", s: { rpm: 30, queue: 400, lagSec: 180, cpuPct: 55 } },
] as const;

/** What the service sees for this agent, what its rules would do now, and what it has done. Read from the service every few seconds, so a move made by the background pass shows up here. */
export function LiveWatching({ a }: { a: Agent }) {
  const can = useAgentsCan();
  const sig = useRead(() => agentsDriver().signals(a.id, 60), [a.id], 4000);
  const ev = useRead(() => agentsDriver().evaluate(a.id), [a.id, a.version], 4000);
  const [busy, setBusy] = useState(false);
  const samples = sig.data?.samples ?? []; const last = samples[samples.length - 1]; const d = ev.data?.evaluation; const log = a.switching?.log ?? [];
  const max = Math.max(10, ...samples.map((x) => x.rpm)); const pts = samples.map((x, i) => `${(i / Math.max(1, samples.length - 1)) * 100},${100 - (x.rpm / max) * 92 - 4}`).join(" ");
  const tone = d?.kind === "switch" ? "text-[#067A4E]" : d?.kind === "blocked" ? "text-status-down" : "text-text-secondary";

  const send = async (t: (typeof TRIES)[number]) => {
    setBusy(true); const now = Date.now(); let failed = "";
    for (let k = 5; k >= 0; k--) { const r = await agentsDriver().postSignal(a.id, { t: now - k * 60_000, ...t.s }); if (!r.ok) { failed = r.error; break; } }
    setBusy(false);
    if (failed) { toast(failed, "error"); return; }
    toast(`Sent six minutes of ${t.label.toLowerCase()} load`, "success"); sig.reload(); ev.reload();
    setTimeout(() => { void refreshAgents(); }, 6000);
  };

  return (
    <div className="border-t border-border pt-4 space-y-4" aria-label="What the service sees">
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="text-xs font-semibold uppercase tracking-wide text-text-tertiary">What it sees now</div>
        <div className="text-[11px] text-text-tertiary">{last ? `Last reading ${clock(last.t)}` : "No readings yet"}. Read from the service every few seconds.</div></div>
      {last ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {([["rpm", last.rpm, 1], ["queue", last.queue, 0], ["lagSec", last.lagSec, 0], ["cpuPct", last.cpuPct, 0]] as const).map(([id, x, dp]) => (
            <div key={id} className="rounded-md border border-border px-3 py-2"><div className="text-[11px] text-text-tertiary">{SIGNAL_BY_ID[id].label}</div><div className="text-base font-semibold tabular-nums">{x.toFixed(dp)}<span className="text-[11px] font-normal text-text-tertiary"> {SIGNAL_BY_ID[id].unit}</span></div></div>))}
        </div>
      ) : <p className="text-[13px] text-text-secondary">Nothing has reported this agent&apos;s load yet. The rules wait for readings. Whatever watches the agent posts one about every minute to <code className="text-[11px]">/signals</code>, or send some below to try the rules.</p>}
      {samples.length > 1 && <div className="flex items-end gap-4"><svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-14 flex-1 rounded-md bg-surface-subtle" role="img" aria-label="Runs per minute, last hour"><polyline points={pts} fill="none" stroke="#12B58A" strokeWidth={1.6} vectorEffect="non-scaling-stroke" /></svg>
        <div className="text-[11px] text-text-tertiary w-28">Runs per minute, last hour. Top is {Math.round(max)}.</div></div>}
      <div className={clsx("rounded-md border border-border px-3 py-2.5 text-[13px]", tone)} role="status"><span className="font-medium">{d?.kind === "switch" ? "Will move" : d?.kind === "blocked" ? "Refused" : d?.kind === "hold" ? "Staying put" : d?.kind === "off" ? "Off" : "Watching"}. </span>{d?.reason ?? "Reading the service."}
        {d?.kind === "hold" && d.waitMin ? ` It can move again in about ${d.waitMin} min.` : ""}{d?.kind === "switch" && d.to ? ` Moves to ${RUNTIME_BY_ID[d.to].label.toLowerCase()} on the next pass.` : ""}</div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">Send test readings</div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Test readings">{TRIES.map((t) => <button key={t.id} type="button" disabled={busy || !can("edit") || a.state === "retired"} title={t.blurb} onClick={() => void send(t)}
          className="h-8 px-3 rounded-md border border-border-strong text-[13px] hover:bg-surface-muted disabled:opacity-50">{t.label}</button>)}</div>
        <p className="text-[11px] text-text-tertiary mt-1.5">Posts six readings, one for each of the last six minutes, as a monitor would. A rule moves the agent only after its load has held for the time the rule asks, and the background pass looks about once a minute.</p>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">Recent moves</div>
        {log.length === 0 ? <p className="text-[13px] text-text-secondary">No moves yet.</p> : (
          <ul className="divide-y divide-border rounded-lg border border-border">{log.slice(0, 6).map((e, i) => (
            <li key={i} className="px-3 py-2.5 text-[13px]"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{RUNTIME_BY_ID[e.from].label} <span className="text-text-tertiary">to</span> {RUNTIME_BY_ID[e.to].label}</span>
              <span className="text-[11px] text-text-tertiary tabular-nums">{when(e.at)} · {e.auto ? "by a rule" : "by a person"}</span></div>
              <div className="text-xs text-text-secondary mt-0.5">{e.auto ? e.reason : e.reason || "Moved by hand."}{e.inFlight ? ` ${e.inFlight} ${e.inFlight === 1 ? "run" : "runs"} ${e.strategy === "handoff" ? "carried across" : "drained"}.` : ""}</div></li>))}</ul>)}
      </div>
    </div>
  );
}
