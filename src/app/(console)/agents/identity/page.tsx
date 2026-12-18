"use client";

import clsx from "clsx";
import Link from "next/link";
import { useMemo, useState } from "react";
import { KeyRound, RefreshCw, ShieldOff } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input, Select } from "@/components/ui/Form";
import { Kpi, Modal, Notice } from "@/components/mlops/ui";
import { useAgents } from "@/lib/agents/store";
import { identities, useDurable } from "@/lib/agents/durable-store";
import { CREDENTIAL_TTL_H, actionsFrom, byRequester, check, credState, hoursLeft, type CredState } from "@/lib/agents/identity";
import { ago } from "@/lib/agents/format";
import { toast } from "@/lib/mlops/toast";

const TONE: Record<CredState, "healthy" | "degraded" | "down" | "neutral"> = { active: "healthy", expiring: "degraded", expired: "down", revoked: "down", none: "neutral" };
const LABEL: Record<CredState, string> = { active: "Active", expiring: "Expires soon", expired: "Expired", revoked: "Revoked", none: "No credential" };
const left = (h: number) => (h <= 0 ? "expired" : h < 1 ? `${Math.round(h * 60)} min left` : `${Math.round(h)} h left`);

export default function IdentityPage() {
  const { agents, traces } = useAgents(); useDurable();
  const [sel, setSel] = useState(""); const [asking, setAsking] = useState(false);
  const list = agents.filter((a) => a.state !== "retired");
  const agent = list.find((a) => a.id === sel) ?? list[0];
  const ids = list.map((a) => ({ a, id: identities.of(a.id)! })); const now = Date.now();
  const actions = useMemo(() => actionsFrom(traces, agents), [traces, agents]);
  const who = useMemo(() => byRequester(actions), [actions]);
  const count = (s: CredState) => ids.filter((x) => credState(x.id, now) === s).length;
  const cur = agent ? identities.of(agent.id) : undefined;
  return (
    <>
      <div className="mb-6"><h1 className="text-xl font-semibold tracking-tight">Identity</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">Each agent has an identity of its own: a name, a short-lived credential and the list of tools it may call. It acts with those, never with a person&apos;s permissions, and the person it acted for is written beside every call.</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"><Kpi label="Agents with a credential" value={ids.filter((x) => x.id.credential).length} sub={`${list.length - ids.filter((x) => x.id.credential).length} without, they do not call through tok∑ner`} /><Kpi label="Expiring within 6 hours" value={count("expiring")} tone={count("expiring") ? "warn" : undefined} /><Kpi label="Revoked or expired" value={count("revoked") + count("expired")} tone={count("revoked") + count("expired") ? "bad" : undefined} /><Kpi label="Calls recorded" value={actions.length} sub={`${who.length} people and services acted through agents`} /></div>
      <Notice tone="info" title="The credentials here are a sample">The credentials are invented and rotating or revoking one changes the sample in this browser only. A real credential is issued by tok∑ner when an agent is registered as governed, and lasts {CREDENTIAL_TTL_H} hours.</Notice>
      {!agent || !cur ? <div className="mt-5"><EmptyState icon={KeyRound} title="No agents yet" description="Register an agent to give it an identity." /></div> : (
        <div className="grid lg:grid-cols-[320px_1fr] gap-5 items-start pt-5">
          <Card><ul className="divide-y divide-border">{ids.map(({ a, id }) => { const st = credState(id, now); return (
            <li key={a.id}><button onClick={() => setSel(a.id)} aria-current={agent.id === a.id} className={clsx("w-full text-left px-5 py-3.5 hover:bg-surface-subtle", agent.id === a.id && "bg-surface-subtle")}>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium truncate">{a.title}</span><Badge tone={TONE[st]}>{LABEL[st]}</Badge></div>
              <div className="text-xs text-text-tertiary mt-0.5 truncate">{id.subject}</div></button></li>); })}</ul></Card>
          <div className="space-y-5">
            <Credential key={agent.id + (cur.credential?.id ?? "")} agentId={agent.id} onRevoke={() => setAsking(true)} />
            <Scopes agentId={agent.id} />
            <Calls agentId={agent.id} actions={actions} />
            <Card><CardHeader title="Who agents act for" subtitle="Across every agent. A person is someone with an email address; a service or app is a system acting without one." /><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-text-tertiary border-b border-border"><th className="px-5 py-2.5 font-medium">For</th><th className="px-3 font-medium">Calls</th><th className="px-3 font-medium">Changing something</th><th className="px-3 font-medium">Agents</th></tr></thead><tbody className="divide-y divide-border">{who.map((w) => <tr key={w.who}><td className="px-5 py-2.5 font-medium">{w.who}</td><td className="px-3 tabular-nums">{w.calls}</td><td className="px-3 tabular-nums">{w.sensitive}</td><td className="px-3 text-text-secondary">{w.agents.map((i) => agents.find((a) => a.id === i)?.name ?? i).join(", ")}</td></tr>)}</tbody></table></div></Card>
          </div>
        </div>
      )}
      {asking && agent && <Revoke agentId={agent.id} title={agent.title} onClose={() => setAsking(false)} />}
    </>
  );
}

function Credential({ agentId, onRevoke }: { agentId: string; onRevoke: () => void }) {
  const { agents } = useAgents(); const a = agents.find((x) => x.id === agentId)!; const id = identities.of(agentId)!; const st = credState(id); const c = id.credential;
  return (
    <Card><CardHeader title={a.title} subtitle={id.subject} action={<Badge tone={TONE[st]}>{LABEL[st]}</Badge>} />
      <CardBody className="space-y-4">
        {!c ? <Notice tone="warn" title="This agent has no credential">{a.state === "retired" ? "It is retired." : a.control === "observed" ? "It reports what it did over OpenTelemetry but does not call through tok∑ner, so there is nothing to hold a credential for. Its identity is on record, and tok∑ner cannot enforce its scopes." : "It is registered by hand and tok∑ner does not see its calls."}</Notice> : (
          <>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm"><div><dt className="text-xs text-text-tertiary">Credential</dt><dd className="font-mono text-[13px]">{c.id}</dd></div><div><dt className="text-xs text-text-tertiary">Issued</dt><dd>{ago(c.issuedAt)}</dd></div><div><dt className="text-xs text-text-tertiary">Lasts until</dt><dd>{c.status === "revoked" ? "Revoked" : left(hoursLeft(c))}</dd></div><div><dt className="text-xs text-text-tertiary">Rotated</dt><dd>{c.rotations === 0 ? "Not yet" : `${c.rotations} ${c.rotations === 1 ? "time" : "times"}`}</dd></div></dl>
            {id.revokedReason && <Notice tone="bad" title="Revoked">{id.revokedReason}. Every call from this agent is refused until the credential is rotated.</Notice>}
            <div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => { const r = identities.rotate(agentId); r.ok ? toast("New credential issued. The old one stopped working", "success") : toast(r.error, "error"); }}><RefreshCw size={14} /> Rotate now</Button>{c.status !== "revoked" && <Button variant="secondary" onClick={onRevoke}><ShieldOff size={14} /> Revoke</Button>}</div>
          </>)}
      </CardBody></Card>
  );
}

function Scopes({ agentId }: { agentId: string }) {
  const { agents } = useAgents(); const a = agents.find((x) => x.id === agentId)!; const id = identities.of(agentId)!;
  const [tool, setTool] = useState(""); const [who, setWho] = useState("ada@acme.test");
  const options = [...id.scopes.map((s) => `${s.server}.${s.tool}`), "billing.delete_invoice"]; const pick = tool || options[0] || "";
  const [server, name] = [pick.split(".")[0], pick.split(".").slice(1).join(".")];
  const d = pick ? check(id, { server, tool: name, onBehalfOf: who }) : null;
  return (
    <Card><CardHeader title="What it may call" subtitle="The scopes come from the tools granted to the agent. A tool that changes something needs a person named on the call." />
      <CardBody className="space-y-4">
        {id.scopes.length === 0 ? <p className="text-sm text-text-secondary">{a.title} has no tools, so it can call nothing.</p> : (
          <div className="overflow-x-auto rounded-md border border-border"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-text-tertiary border-b border-border"><th className="px-4 py-2 font-medium">Tool</th><th className="px-3 font-medium">Changes something</th><th className="px-3 font-medium">A person approves</th><th className="px-3 font-medium">Person named</th></tr></thead><tbody className="divide-y divide-border">{id.scopes.map((s) => <tr key={s.server + s.tool}><td className="px-4 py-2.5 font-mono text-[13px]">{s.server}.{s.tool}</td><td className="px-3">{s.sensitive ? "Yes" : "No"}</td><td className="px-3">{s.approval ? "Yes" : "No"}</td><td className="px-3">{s.needsPerson ? "Required" : "Not needed"}</td></tr>)}</tbody></table></div>)}
        <div className="grid sm:grid-cols-[1fr_1fr] gap-3"><Field label="Try a call: tool"><Select aria-label="Tool" value={pick} onChange={(e) => setTool(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</Select></Field><Field label="On behalf of"><Select aria-label="On behalf of" value={who} onChange={(e) => setWho(e.target.value)}>{["ada@acme.test", "grace@acme.test", "service: helpdesk-sync", "app: storefront"].map((o) => <option key={o}>{o}</option>)}</Select></Field></div>
        {d && <Notice tone={d.allow ? "ok" : "bad"} title={d.allow ? "This call would be allowed" : "This call would be refused"}>{d.reason}</Notice>}
      </CardBody></Card>
  );
}

function Calls({ agentId, actions }: { agentId: string; actions: ReturnType<typeof actionsFrom> }) {
  const { agents } = useAgents(); const mine = actions.filter((x) => x.agentId === agentId).slice(0, 12);
  return (
    <Card><CardHeader title="Recent calls" subtitle="Each row names the agent that made the call and who it acted for. When the work came through other agents, the path is shown." />
      {mine.length === 0 ? <CardBody><p className="text-sm text-text-secondary">No tool calls recorded for this agent yet.</p></CardBody> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-text-tertiary border-b border-border"><th className="px-5 py-2.5 font-medium">When</th><th className="px-3 font-medium">Tool</th><th className="px-3 font-medium">Acted for</th><th className="px-3 font-medium">Path</th><th className="px-3 font-medium">Result</th><th className="px-3" /></tr></thead>
        <tbody className="divide-y divide-border">{mine.map((x) => <tr key={x.spanId}><td className="px-5 py-2.5 text-text-secondary">{ago(x.at)}</td><td className="px-3 font-mono text-[13px]">{x.server}.{x.tool}{x.sensitive && <span className="ml-1.5"><Badge tone="degraded">changes</Badge></span>}</td><td className="px-3">{x.onBehalfOf}</td><td className="px-3 text-text-secondary">{x.chain.map((i) => agents.find((a) => a.id === i)?.name ?? i).join(" > ")}</td><td className="px-3"><Badge tone={x.outcome === "ok" ? "healthy" : "down"}>{x.outcome === "ok" ? "Done" : "Failed"}</Badge></td><td className="px-3 text-right"><Link className="underline text-[13px]" href={`/agents/traces?trace=${x.traceId}`}>Trace</Link></td></tr>)}</tbody></table></div>}
    </Card>
  );
}

function Revoke({ agentId, title, onClose }: { agentId: string; title: string; onClose: () => void }) {
  const [why, setWhy] = useState(""); const [err, setErr] = useState("");
  return (
    <Modal open onClose={onClose} title={`Revoke the credential of ${title}?`} footer={<><Button variant="secondary" onClick={onClose}>Keep it</Button><Button variant="primary" onClick={() => { const r = identities.revoke(agentId, why); if (!r.ok) return setErr(r.error); toast("Credential revoked. Calls from this agent are refused", "success"); onClose(); }}>Revoke</Button></>}>
      <div className="space-y-4"><p className="text-sm text-text-secondary">Every call the agent makes is refused from the next one on, until you rotate the credential. The reason is kept with the record.</p><Field label="Reason"><Input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Key found in a log file" /></Field>{err && <Notice tone="bad">{err}</Notice>}</div>
    </Modal>
  );
}
