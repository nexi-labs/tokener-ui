"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { Modal, Notice } from "@/components/mlops/ui";
import { RUNTIMES, RUNTIME_BY_ID, type RuntimeKind } from "@/lib/agents/execution";
import { STRATEGIES, fmtSeconds, type Plan, type Strategy } from "@/lib/agents/switching";
import { agentsDriver } from "@/lib/agents/live/store";
import type { SwitchResult } from "@/lib/agents/live/types";
import type { Agent } from "@/lib/agents/types";
import { toast } from "@/lib/mlops/toast";

/** Moves an agent to another runtime. The plan on screen is the one the service works out from the agent and its last load readings, and the button carries out that plan. */
export function LiveSwitchDialog({ a, onClose }: { a: Agent; onClose: () => void }) {
  const from = a.execution!.runtime;
  const options = RUNTIMES.filter((r) => r.id !== from);
  const [to, setTo] = useState<RuntimeKind>(options.find((r) => r.id !== "external")!.id);
  const [strategy, setStrategy] = useState<Strategy>("drain");
  const [reason, setReason] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null); const [planErr, setPlanErr] = useState("");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState<SwitchResult | null>(null); const [err, setErr] = useState("");

  useEffect(() => {
    let live = true; setPlan(null); setPlanErr("");
    void agentsDriver().plan(a.id, to, strategy).then((r) => { if (!live) return; if (r.ok) setPlan(r.plan); else setPlanErr(r.error); });
    return () => { live = false; };
  }, [a.id, to, strategy]);
  // If the chosen way is not allowed for this target, fall back to the first that is.
  useEffect(() => { if (plan && !plan.allowed.includes(strategy)) setStrategy("drain"); }, [plan, strategy]);

  const go = async () => {
    setBusy(true); setErr("");
    const r = await agentsDriver().switchRuntime(a.id, to, strategy, reason.trim());
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setDone(r); toast(`${a.title} is now on ${RUNTIME_BY_ID[to].label.toLowerCase()}`, "success");
  };
  const blocked = !plan || plan.blockers.length > 0;

  return (
    <Modal open onClose={onClose} title={done ? `${a.title} has moved` : `Switch ${a.title} to another runtime`} wide
      footer={done ? <Button variant="primary" onClick={onClose}>Close</Button> : <><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={blocked || busy} onClick={go}>{busy ? "Switching" : "Switch now"} <ArrowRight size={14} /></Button></>}>
      {done ? (
        <div className="space-y-4">
          <Notice tone={done.real ? "ok" : "warn"} title={done.real ? "The switch is complete" : "The settings are saved, and no process moved"}>
            {done.detail || (done.real ? "New runs are on the new runtime." : "This deployment has no runtime driver, so the switch changed the saved settings and moved nothing.")}
          </Notice>
          <p className="text-[13px] text-text-secondary">The earlier settings are kept, so you can undo the switch from the Runtime tab until you change how the agent runs. The change is in the audit trail.</p>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-[13px] text-text-secondary">Move this agent from <strong className="text-text-primary">{RUNTIME_BY_ID[from].label}</strong> to another runtime while it keeps working. The service works out what will change before anything moves.</p>
          {err && <Notice tone="bad">{err}</Notice>}
          <section aria-label="Where to">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">Move it to</h3>
            <div className="grid sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Target runtime">
              {options.map((r) => { const off = r.id === "external"; return (
                <button key={r.id} type="button" role="radio" aria-checked={to === r.id} disabled={off} onClick={() => setTo(r.id)}
                  className={clsx("text-left rounded-lg border p-3 disabled:opacity-50 disabled:cursor-not-allowed", to === r.id ? "border-[#07191E] ring-1 ring-[#07191E] bg-surface-subtle" : "border-border hover:bg-surface-subtle")}>
                  <div className="text-[13px] font-semibold">{r.label}</div><div className="text-xs text-text-secondary mt-0.5 leading-snug">{off ? "tok∑ner cannot move an agent onto a platform it does not run." : r.best}</div>
                  {!off && <div className="text-[11px] text-text-tertiary mt-1.5">{r.billing}. Cold start: {r.coldStart.toLowerCase()}.</div>}</button>); })}
            </div>
          </section>
          <section aria-label="Runs already under way" className="grid md:grid-cols-[1fr_240px] gap-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">Runs already under way</h3>
              <div className="space-y-2" role="radiogroup" aria-label="What happens to them">
                {STRATEGIES.map((s) => { const ok = !plan || plan.allowed.includes(s.id); return (
                  <button key={s.id} type="button" role="radio" aria-checked={strategy === s.id} disabled={!ok} onClick={() => setStrategy(s.id)}
                    className={clsx("w-full text-left rounded-lg border px-3 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed", strategy === s.id ? "border-[#07191E] ring-1 ring-[#07191E] bg-surface-subtle" : "border-border hover:bg-surface-subtle")}>
                    <div className="flex items-center justify-between gap-2"><span className="text-[13px] font-semibold">{s.label}</span><span className={clsx("text-[11px]", s.id === "cutover" ? "text-status-down" : "text-text-tertiary")}>{ok ? `Loses: ${s.loses.split(".")[0].toLowerCase()}` : "Needs saved progress"}</span></div>
                    <div className="text-xs text-text-secondary mt-0.5 leading-snug">{s.blurb}</div></button>); })}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">In flight now</h3>
              <div className="rounded-md border border-border px-3 py-2"><div className="text-[11px] text-text-tertiary">Runs under way</div><div className="text-sm font-semibold tabular-nums">{plan ? plan.inFlight : "..."}</div></div>
              <p className="text-[11px] text-text-tertiary mt-1.5">Worked out from the agent&apos;s latest load reading and its typical run time. With no readings it is zero.</p>
            </div>
          </section>
          {planErr && <Notice tone="bad" title="The service could not plan this move">{planErr}</Notice>}
          {plan && plan.blockers.length > 0 && <Notice tone="bad" title="This switch cannot go ahead"><ul className="list-disc pl-4 space-y-0.5">{plan.blockers.map((b) => <li key={b}>{b}</li>)}</ul></Notice>}
          {plan && (
            <>
              <section aria-label="What changes">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">What changes</h3>
                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-[13px]"><thead className="bg-surface-subtle text-text-tertiary text-xs"><tr><th className="text-left font-medium px-3 py-2 w-32">Setting</th><th className="text-left font-medium px-3 py-2">Now</th><th className="text-left font-medium px-3 py-2">After</th></tr></thead>
                    <tbody>{plan.changes.map((c) => (
                      <tr key={c.label} className="border-t border-border"><td className="px-3 py-2 text-text-secondary">{c.label}</td><td className="px-3 py-2">{c.from}</td>
                        <td className={clsx("px-3 py-2 font-medium", c.from === c.to ? "text-text-tertiary font-normal" : c.tone === "warn" ? "text-[#8A5504]" : c.tone === "good" ? "text-[#067A4E]" : "")}>{c.from === c.to ? "Same" : c.to}</td></tr>))}</tbody></table>
                </div>
              </section>
              {plan.warnings.length > 0 && <Notice tone="warn" title="Before you agree"><ul className="list-disc pl-4 space-y-0.5">{plan.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Notice>}
              <section aria-label="The steps">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary mb-2">The steps</h3>
                <div className="grid sm:grid-cols-3 gap-2.5 mb-3">
                  <Stat k="Takes about" v={fmtSeconds(plan.totalSeconds)} /><Stat k="Runs cancelled" v={String(plan.cancelled)} bad={plan.cancelled > 0} /><Stat k="Time no run can start" v={plan.gapSeconds ? fmtSeconds(plan.gapSeconds) : "None"} bad={plan.gapSeconds > 0} />
                </div>
                <ol className="space-y-1.5">{plan.steps.map((s, i) => (
                  <li key={s.id} className="flex gap-3 rounded-md px-1 py-1"><span className="h-5 w-5 rounded-full border border-border-strong text-[11px] grid place-items-center shrink-0 text-text-secondary tabular-nums mt-0.5">{i + 1}</span>
                    <div className="min-w-0 flex-1"><div className="flex justify-between gap-3 text-[13px]"><span className="font-medium">{s.label}</span><span className="text-text-tertiary tabular-nums">{fmtSeconds(s.seconds)}</span></div><div className="text-xs text-text-secondary">{s.detail}</div></div></li>))}</ol>
                <p className="text-[11px] text-text-tertiary mt-2">Times are the service&apos;s estimates. Whether a process really moves depends on the runtime driver this deployment has; the result says which.</p>
              </section>
            </>
          )}
          <Field label="Why (optional)" hint="Goes in the history and the audit trail."><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Steady daytime load" /></Field>
        </div>
      )}
    </Modal>
  );
}
function Stat({ k, v, bad }: { k: string; v: string; bad?: boolean }) {
  return <div className="rounded-md border border-border px-3 py-2"><div className="text-[11px] text-text-tertiary">{k}</div><div className={clsx("text-sm font-semibold tabular-nums", bad && "text-status-down")}>{v}</div></div>;
}
