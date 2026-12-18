"use client";

import clsx from "clsx";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Lock, Plug, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Form";
import { Notice } from "@/components/mlops/ui";
import { CONNECTORS, DEFAULT_LIMITS, DOMAIN_LABEL, JOBS, TIER_LABEL, rankSites, type Kind, type Placement } from "@/lib/telecom/hub";
import { telecom, useTelecom } from "@/lib/telecom/store";
import { toast } from "@/lib/mlops/toast";

const STEPS = ["Job", "Where", "Systems", "Limits", "Deploy"];
const LATER = [{ n: "Rehearse", d: "Run it on recorded alarms before it sees live ones.", p: 2 }, { n: "Go live in steps", d: "Start on a few sites and widen.", p: 3 }];

export default function DeployPage() {
  const { sites, placements, connected } = useTelecom();
  const [step, setStep] = useState(0);
  const [jobId, setJobId] = useState(""); const [siteId, setSiteId] = useState(""); const [name, setName] = useState("");
  const [refs, setRefs] = useState<Record<string, string>>({}); const [seen, setSeen] = useState<Record<string, string>>({}); const [errs, setErrs] = useState<Record<string, string>>({});
  const [perMinute, setPerMinute] = useState(String(DEFAULT_LIMITS.perMinute)); const [maxRecords, setMaxRecords] = useState(String(DEFAULT_LIMITS.maxRecords));
  const [done, setDone] = useState<Placement | null>(null); const [err, setErr] = useState("");
  const job = JOBS.find((j) => j.id === jobId);
  const ranking = useMemo(() => (job ? rankSites(job, sites) : null), [job, sites]);
  const site = sites.find((s) => s.id === siteId);
  const missing = job ? job.connectors.filter((c) => !connected[c]) : [];
  const can = [!!job && job.phase === 1, !!site, !!job && missing.length === 0, true, true];
  const pick = (id: string) => { setJobId(id); const j = JOBS.find((x) => x.id === id)!; setSiteId(rankSites(j, sites).best?.site.id ?? ""); setName(`${id}-${(rankSites(j, sites).best?.site.id ?? "site").replace("site-", "")}`); setErr(""); };
  const test = (id: string) => { const r = telecom.connect(id, refs[id] ?? ""); if (r.ok) { setSeen({ ...seen, [id]: r.record }); setErrs({ ...errs, [id]: "" }); toast("Connected, one record read", "success"); } else setErrs({ ...errs, [id]: r.error }); };
  const place = () => {
    const r = telecom.place({ name, jobId, siteId, limits: { access: "read" as Kind, perMinute: Number(perMinute), maxRecords: Number(maxRecords) } });
    if (!r.ok) { setErr(r.error); return; } setDone(r.value); toast(`${name} is deployed`, "success");
  };
  const again = () => { setDone(null); setStep(0); setJobId(""); setSiteId(""); setName(""); setErr(""); };

  if (done) return (
    <Card className="max-w-2xl"><CardBody className="space-y-4">
      <div className="flex items-center gap-2 text-status-healthy"><Check size={18} /><h1 className="text-lg font-semibold text-text-primary">{done.name} is deployed</h1></div>
      <p className="text-sm text-text-secondary">It runs at {sites.find((s) => s.id === done.siteId)?.name}, read-only, and every call it makes goes through the gateway. It also appears in Agent OS, where its cost and access are tracked like any other agent.</p>
      <div className="flex flex-wrap gap-2"><Link href="/telecom/gateway"><Button variant="primary">Try a call at the gateway</Button></Link><Link href="/agents/registry"><Button>See it in Agent OS</Button></Link><Button variant="ghost" onClick={again}>Deploy another</Button></div>
    </CardBody></Card>);

  return (
    <>
      <div className="mb-5"><h1 className="text-xl font-semibold tracking-tight">Deploy an agent</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">Five short steps. The agent starts read-only: it can look at your systems and tell people what it found, and it cannot change anything.</p></div>
      <ol className="flex flex-wrap gap-1.5 mb-5" aria-label="Steps">{STEPS.map((s, i) => (
        <li key={s}><button onClick={() => (i <= step || can.slice(0, i).every(Boolean)) && setStep(i)} aria-current={i === step ? "step" : undefined}
          className={clsx("h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border", i === step ? "bg-emph text-on-emph border-transparent" : i < step ? "border-border-strong text-text-primary" : "border-border text-text-tertiary")}>
          {i < step ? <Check size={12} /> : <span>{i + 1}</span>} {s}</button></li>))}</ol>

      {step === 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{JOBS.map((j) => {
          const later = j.phase > 1; const on = jobId === j.id;
          return (<button key={j.id} disabled={later} onClick={() => pick(j.id)} aria-pressed={on} className={clsx("text-left rounded-lg border p-4 transition-colors", on ? "border-emph ring-1 ring-emph bg-surface" : "border-border bg-surface", later ? "opacity-60 cursor-not-allowed" : "hover:border-border-strong")}>
            <div className="flex items-start justify-between gap-2"><div className="text-sm font-semibold">{j.name}</div>{later ? <Badge>Phase {j.phase}</Badge> : <Badge tone="healthy">Read-only</Badge>}</div>
            <p className="text-xs text-text-secondary mt-1.5">{j.summary}</p>
            <div className="text-xs text-text-tertiary mt-2">{DOMAIN_LABEL[j.domain]}, uses {j.connectors.map((c) => CONNECTORS.find((x) => x.id === c)?.name).join(", ")}</div>
          </button>);
        })}</div>)}

      {step === 1 && job && ranking && (
        <div className="space-y-4">
          <Notice tone={ranking.best ? "ok" : "warn"} title={ranking.best ? "Recommended" : "Nowhere to run it"}>{ranking.reason}</Notice>
          <div className="grid md:grid-cols-2 gap-3">{ranking.fits.map((f) => (
            <button key={f.site.id} disabled={!f.ok} onClick={() => { setSiteId(f.site.id); setName(`${job.id}-${f.site.id.replace("site-", "")}`); }} aria-pressed={siteId === f.site.id}
              className={clsx("text-left rounded-lg border p-4", siteId === f.site.id ? "border-emph ring-1 ring-emph" : "border-border", f.ok ? "bg-surface hover:border-border-strong" : "bg-surface-subtle opacity-70 cursor-not-allowed")}>
              <div className="flex items-start justify-between gap-2"><div><div className="text-sm font-semibold">{f.site.name}</div><div className="text-xs text-text-tertiary">{TIER_LABEL[f.site.tier]}, {f.site.region}, {f.site.gpuFree} of {f.site.gpuTotal} GPUs free</div></div>
                {f.site.id === ranking.best?.site.id ? <Badge tone="healthy">Recommended</Badge> : f.ok ? <Badge tone="info">Eligible</Badge> : <Badge tone="down">Not eligible</Badge>}</div>
              <ul className="mt-2 space-y-1">{(f.ok ? f.notes : f.blockers).map((n) => <li key={n} className="text-xs text-text-secondary flex gap-1.5">{f.ok ? <Check size={12} className="mt-0.5 shrink-0 text-status-healthy" /> : <X size={12} className="mt-0.5 shrink-0 text-status-down" />}{n}</li>)}</ul>
            </button>))}</div>
        </div>)}

      {step === 2 && job && (
        <div className="space-y-4">
          <p className="text-sm text-text-secondary max-w-2xl">{job.name} needs these systems. Give each a secret reference, never the secret, and press Test. The test reads one harmless record to show the link works.</p>
          {job.connectors.map((id) => { const c = CONNECTORS.find((x) => x.id === id)!; const ok = !!connected[id]; return (
            <Card key={id}><CardBody className="space-y-3">
              <div className="flex items-start justify-between gap-2"><div><div className="text-sm font-semibold flex items-center gap-2"><Plug size={14} /> {c.name}</div><div className="text-xs text-text-tertiary">{c.family}, {c.protocol}</div></div>{ok ? <Badge tone="healthy">Connected</Badge> : <Badge tone="degraded">Not connected</Badge>}</div>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-end"><div className="flex-1"><Field label="Secret reference" hint="For example vault://telecom/servicenow"><Input value={refs[id] ?? connected[id] ?? ""} onChange={(e) => setRefs({ ...refs, [id]: e.target.value })} placeholder="vault://telecom/..." autoComplete="off" /></Field></div><Button onClick={() => test(id)}>Test</Button></div>
              {errs[id] && <p role="alert" className="text-xs text-status-down">{errs[id]}</p>}
              {(seen[id] || ok) && <p className="text-xs text-text-secondary rounded-md bg-surface-subtle px-3 py-2"><span className="text-text-tertiary">Read one record: </span>{seen[id] ?? c.sample}</p>}
              <p className="text-xs text-text-tertiary">Tools: {c.tools.map((t) => `${t.name} (${t.kind})`).join(", ")}</p>
            </CardBody></Card>); })}
        </div>)}

      {step === 3 && job && (
        <Card className="max-w-2xl"><CardHeader title="Limits" subtitle="What this agent may do." /><CardBody className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-border p-3"><Lock size={16} className="mt-0.5 text-text-secondary" /><div><div className="text-sm font-medium">Read-only</div><p className="text-xs text-text-secondary mt-0.5">The agent can read and explain. Any call that would change a system is denied at the gateway. Letting agents propose changes, with a person approving, arrives in phase 2.</p></div></div>
          <div className="grid sm:grid-cols-2 gap-4"><Field label="Calls per minute" hint="1 to 600"><Input inputMode="numeric" value={perMinute} onChange={(e) => setPerMinute(e.target.value)} /></Field><Field label="Records per call" hint="1 to 1000"><Input inputMode="numeric" value={maxRecords} onChange={(e) => setMaxRecords(e.target.value)} /></Field></div>
        </CardBody></Card>)}

      {step === 4 && job && site && (
        <Card className="max-w-2xl"><CardHeader title="Review and deploy" /><CardBody className="space-y-4">
          <Field label="Agent name" hint="Lowercase letters, digits and hyphens"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm"><dt className="text-text-tertiary">Job</dt><dd>{job.name}</dd><dt className="text-text-tertiary">Runs at</dt><dd>{site.name}</dd><dt className="text-text-tertiary">Model</dt><dd>{job.model}, {job.gpu} GPU</dd><dt className="text-text-tertiary">Systems</dt><dd>{job.connectors.map((c) => CONNECTORS.find((x) => x.id === c)?.name).join(", ")}</dd><dt className="text-text-tertiary">Access</dt><dd>Read-only, {perMinute} calls per minute, {maxRecords} records per call</dd></dl>
          {err && <Notice tone="bad" title="Not deployed">{err}</Notice>}
          <div className="rounded-lg border border-dashed border-border-strong p-3"><div className="text-xs font-medium text-text-secondary mb-1.5">Coming in later phases</div><ul className="space-y-1">{LATER.map((l) => <li key={l.n} className="text-xs text-text-tertiary"><span className="font-medium text-text-secondary">{l.n}</span> (phase {l.p}): {l.d}</li>)}</ul></div>
          <Button variant="primary" onClick={place}>Deploy agent</Button>
        </CardBody></Card>)}

      <div className="flex gap-2 mt-6">
        <Button disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
        {step < 4 && <Button variant="primary" disabled={!can[step]} onClick={() => setStep(step + 1)}>Next</Button>}
        {step === 0 && !job && <span className="self-center text-xs text-text-tertiary">Choose a job to continue.</span>}
        {step === 2 && missing.length > 0 && <span className="self-center text-xs text-text-tertiary">Connect {missing.length} more to continue.</span>}
      </div>
      <p className="sr-only">{placements.length} placements</p>
    </>
  );
}
