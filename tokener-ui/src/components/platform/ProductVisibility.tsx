"use client";

import clsx from "clsx";
import { useState } from "react";
import { ChevronDown, Info, Lock } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal, Notice } from "@/components/mlops/ui";
import { CORE_AREAS, MODULES, affectedByOff, blockers, featureById, isOn, labelOf, nameOf, neededForOn, setAll, setOn, useModulesOff, visibilityIsShared, visibilityMeta, type Id } from "@/lib/modules";

function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={clsx("h-6 w-11 shrink-0 rounded-full flex items-center px-0.5 transition-colors disabled:opacity-50", on ? "bg-accent-500 justify-end" : "bg-surface-muted border border-border-strong justify-start")}
    >
      <span className="h-5 w-5 rounded-full bg-surface shadow-sm" />
    </button>
  );
}

type Ask = { id: Id; to: boolean };

export function ProductVisibility() {
  const off = useModulesOff();
  const [open, setOpen] = useState<Set<string>>(new Set(["agents"]));
  const [ask, setAsk] = useState<Ask | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const shared = visibilityIsShared(); const meta = visibilityMeta;
  const run = async (p: Promise<string | null>) => setProblem(await p);

  const want = (id: Id, to: boolean) => {
    // Switching off something nothing relies on, or on something that needs nothing, happens straight away.
    if (!to ? affectedByOff(off, id).length === 0 : neededForOn(off, id).length === 0) run(setOn(id, to));
    else setAsk({ id, to });
  };

  const unavailable = MODULES.flatMap((m) => [m.id as Id, ...m.features.map((x) => x.id)]).filter((id) => !off.has(id) && !isOn(off, id) && !off.has(id.split(".")[0]));
  const optional = MODULES.length;
  const modulesOn = MODULES.filter((m) => isOn(off, m.id)).length;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div className="max-w-3xl">
          <h2 className="text-base font-semibold text-text-primary">Product visibility</h2>
          <p className="text-sm text-text-secondary mt-0.5">
            Decide which products and features customers and visitors can see. Use it to keep what is not ready out of view. A switched-off page disappears from the sidebar and shows a short notice if someone opens its link. Nothing is deleted, and switching it back on restores it as it was.
          </p>
          <p className="text-xs text-text-tertiary mt-1.5" data-testid="visibility-scope">
            {shared ? <>This applies to every customer organization. {meta?.updatedAt ? <>Last changed by {meta.updatedBy} on {new Date(meta.updatedAt).toLocaleString()}.</> : "Nothing has been switched off yet."}</> : "In this sample workspace the choice is kept in this browser only."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => run(setAll(true))} disabled={off.size === 0}>Switch all on</Button>
          <Button onClick={() => run(setAll(false))} disabled={MODULES.every((m) => off.has(m.id))}>Switch all modules off</Button>
        </div>
      </div>
      {problem && <div className="mb-3"><Notice tone="bad" title="The change was not saved">{problem}</Notice></div>}

      <p className="text-sm text-text-secondary mb-3" data-testid="module-count">{modulesOn} of {optional} optional modules are working.</p>

      {unavailable.length > 0 && (
        <div className="mb-4" data-testid="module-warnings">
          <Notice tone="warn" title={`${unavailable.length} ${unavailable.length === 1 ? "feature is" : "features are"} on but cannot work`}>
            <ul className="mt-1 space-y-0.5">
              {unavailable.slice(0, 6).map((id) => <li key={id}>{labelOf(id)} needs {blockers(off, id).map(nameOf).join(", ")}.</li>)}
              {unavailable.length > 6 && <li>and {unavailable.length - 6} more.</li>}
            </ul>
          </Notice>
        </div>
      )}

      <div className="space-y-3">
        {MODULES.map((m) => {
          const working = isOn(off, m.id);
          const own = !off.has(m.id);
          const modBlock = own && !working ? blockers(off, m.id) : [];
          const on = m.features.filter((x) => isOn(off, x.id)).length;
          const isOpen = open.has(m.id) && m.features.length > 0;
          return (
            <Card key={m.id}>
              <div className="flex items-start gap-4 px-5 py-4" data-testid={`module-${m.id}`}>
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => m.features.length > 0 && setOpen((s) => { const n = new Set(s); n.has(m.id) ? n.delete(m.id) : n.add(m.id); return n; })}
                  aria-expanded={isOpen}
                  disabled={m.features.length === 0}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {m.features.length > 0 && <ChevronDown size={15} className={clsx("text-text-tertiary transition-transform", isOpen ? "rotate-0" : "-rotate-90")} />}
                    <h3 className="text-sm font-semibold text-text-primary">{m.name}</h3>
                    <Badge tone={working ? "healthy" : own ? "degraded" : "neutral"}>{working ? "On" : own ? "Unavailable" : "Off"}</Badge>
                    {m.features.length > 0 && <span className="text-xs text-text-tertiary">{on} of {m.features.length} features on</span>}
                  </div>
                  <p className="text-sm text-text-secondary mt-0.5 max-w-2xl">{m.summary}</p>
                  {(m.requires ?? []).length > 0 && <p className="text-xs text-text-tertiary mt-1">Needs {(m.requires ?? []).map(labelOf).join(", ")}.</p>}
                  {modBlock.length > 0 && <p className="text-xs text-status-degraded mt-1">Unavailable until {modBlock.map(labelOf).join(", ")} {modBlock.length > 1 ? "are" : "is"} on.</p>}
                </button>
                <Switch on={own} label={`${m.name} module`} onChange={(v) => want(m.id, v)} />
              </div>

              {isOpen && (
                <ul className="border-t border-border divide-y divide-border bg-surface-subtle/40">
                  {m.features.map((x) => {
                    const mine = !off.has(x.id);
                    const works = isOn(off, x.id);
                    const why = mine && !works ? blockers(off, x.id) : [];
                    return (
                      <li key={x.id} className="flex items-start gap-4 pl-12 pr-5 py-3" data-testid={`feature-${x.id}`}>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-text-primary">{x.name}</span>
                            {mine && !works && <Badge tone="degraded">Unavailable</Badge>}
                          </div>
                          <p className="text-xs text-text-secondary mt-0.5">{x.summary}</p>
                          {(x.requires ?? []).length > 0 && <p className="text-[11px] text-text-tertiary mt-1">Needs {(x.requires ?? []).map(labelOf).join(", ")}</p>}
                          {why.length > 0 && <p className="text-[11px] text-status-degraded mt-0.5">Cannot work: {why.map(labelOf).join(", ")} {why.length > 1 ? "are" : "is"} off.</p>}
                        </div>
                        <Switch on={mine} label={`${x.name} feature of ${m.name}`} onChange={(v) => want(x.id, v)} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <div className="px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><Lock size={15} className="text-text-tertiary" /> Always on</div>
          <p className="text-sm text-text-secondary mt-1">These are the core of the platform and cannot be switched off.</p>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-sm text-text-secondary">
            {CORE_AREAS.map((a) => <li key={a} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-text-tertiary" />{a}</li>)}
          </ul>
        </div>
      </Card>

      <div className="mt-6 flex items-start gap-2 text-xs text-text-tertiary max-w-3xl">
        <Info size={14} className="mt-0.5 shrink-0" />
        <p>
          This hides pages and navigation. It does not stop API calls, so it is not a security control and not an entitlement: what an organization may use follows its plan, and prices are set in the price catalogue.
          Which feature needs which is declared in the console; a warning appears before a switch that would leave something unable to work.
        </p>
      </div>

      <ImpactDialog ask={ask} off={off} onClose={() => setAsk(null)} />
    </>
  );
}

function ImpactDialog({ ask, off, onClose }: { ask: Ask | null; off: ReadonlySet<string>; onClose: () => void }) {
  if (!ask) return null;
  const { id, to } = ask;
  const name = featureById(id) ? labelOf(id) : nameOf(id);
  if (!to) {
    const hit = affectedByOff(off, id);
    const own = !id.includes(".") ? MODULES.find((m) => m.id === id)!.features.filter((x) => !off.has(x.id) && isOn(off, x.id)).length : 0;
    return (
      <Modal open wide onClose={onClose} title={`Switch off ${name}?`}
        footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => { void setOn(id, false).then((e) => e && alert(e)); onClose(); }}>Switch off anyway</Button></>}>
        <div className="space-y-3" data-testid="impact-off">
          {own > 0 && <p className="text-sm text-text-secondary">All {own} of its features stop working with it.</p>}
          <Notice tone="warn" title={`${hit.length} ${hit.length === 1 ? "feature depends" : "features depend"} on this`}>
            <ul className="mt-1 space-y-0.5">{hit.map((x) => <li key={x}>{labelOf(x)}</li>)}</ul>
          </Notice>
          <p className="text-sm text-text-secondary">They stay switched on but become unavailable, and come back by themselves when {name} is on again.</p>
        </div>
      </Modal>
    );
  }
  const need = neededForOn(off, id);
  return (
    <Modal open wide onClose={onClose} title={`Switch on ${name}?`}
      footer={<><Button onClick={onClose}>Cancel</Button><Button onClick={() => { void setOn(id, true).then((e) => e && alert(e)); onClose(); }}>Switch on only this</Button><Button variant="primary" onClick={() => { void setOn(id, true, true).then((e) => e && alert(e)); onClose(); }}>Switch on with what it needs</Button></>}>
      <div className="space-y-3" data-testid="impact-on">
        <Notice tone="warn" title={`${name} needs ${need.length} ${need.length === 1 ? "thing" : "things"} that ${need.length === 1 ? "is" : "are"} off`}>
          <ul className="mt-1 space-y-0.5">{need.map((x) => <li key={x}>{labelOf(x)}</li>)}</ul>
        </Notice>
        <p className="text-sm text-text-secondary">If you switch on only this, it stays unavailable until those are on.</p>
      </div>
    </Modal>
  );
}
