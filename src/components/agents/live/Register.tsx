"use client";

import Link from "next/link";
import { useState } from "react";
import { Modal, Notice } from "@/components/mlops/ui";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Form";
import { ADAPTERS } from "@/lib/agents/adapters";
import { RUNTIMES, type RuntimeKind } from "@/lib/agents/execution";
import { agentsDriver } from "@/lib/agents/live/store";
import { CONTROL_HELP, CONTROL_LABEL, type ControlLevel } from "@/lib/agents/types";
import { toast } from "@/lib/mlops/toast";
import { useAuth } from "@/lib/auth/AuthProvider";

const LEVELS: ControlLevel[] = ["governed", "observed", "inventory"];
const START = RUNTIMES.filter((r) => r.id !== "external");

/** Registers an agent with the service. A governed agent also gets a runtime to start on. */
export function LiveRegisterAgent({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: (id: string) => void }) {
  const { user } = useAuth();
  const [f, setF] = useState({ name: "", title: "", description: "", owner: "", department: "", framework: "langgraph", control: "governed" as ControlLevel, runtime: "serverless" as RuntimeKind, models: "", version: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const groups = [["Frameworks", ADAPTERS.filter((a) => a.kind === "framework")], ["Hosted platforms", ADAPTERS.filter((a) => a.kind === "platform")], ["Open protocols", ADAPTERS.filter((a) => a.kind === "protocol")]] as const;
  const submit = async () => {
    setBusy(true); setErr("");
    const r = await agentsDriver().register({
      name: f.name.trim(), title: f.title.trim(), description: f.description.trim(), owner: f.owner.trim() || user?.email, department: f.department.trim(), framework: f.framework, control: f.control, version: f.version.trim() || undefined,
      models: f.models.split(",").map((m) => m.trim()).filter(Boolean), runtime: f.control === "governed" ? f.runtime : undefined,
    });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    toast(`${r.agent.title} is registered`, "success"); setErr(""); setF((x) => ({ ...x, name: "", title: "", description: "", models: "", version: "" })); onClose(); onDone?.(r.agent.id);
  };
  return (
    <Modal open={open} onClose={onClose} title="Register an agent" wide
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit} disabled={busy}>{busy ? "Registering" : "Register agent"}</Button></>}>
      <div className="space-y-4">
        <p className="text-text-secondary">Adds the agent to your organisation&apos;s registry. To build a new one that tok∑ner can fully control, use <Link href="/agents/forge" className="underline">Agent Forge</Link>.</p>
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Name" hint="Lowercase letters, digits and hyphens. It becomes the agent address."><Input value={f.name} onChange={(e) => set("name", e.target.value.toLowerCase())} placeholder="claims-intake" /></Field>
          <Field label="Display name"><Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Claims intake" /></Field>
        </div>
        <Field label="What it is for"><Input value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Collects claim details and checks them for completeness." /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Owner" hint="Who answers for this agent. Defaults to you."><Input value={f.owner} onChange={(e) => set("owner", e.target.value)} placeholder={user?.email ?? "owner@example.com"} /></Field>
          <Field label="Department"><Input value={f.department} onChange={(e) => set("department", e.target.value)} placeholder="Lending" /></Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Built with">
            <Select value={f.framework} onChange={(e) => set("framework", e.target.value)}>
              {groups.map(([g, list]) => <optgroup key={g} label={g}>{list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
            </Select>
          </Field>
          <Field label="Models it uses" hint="Separated by commas."><Input value={f.models} onChange={(e) => set("models", e.target.value)} placeholder="claude-sonnet, gpt-4o" /></Field>
        </div>
        <fieldset>
          <legend className="text-[13px] font-medium mb-2">How much can tok∑ner do with it</legend>
          <div className="space-y-2">
            {LEVELS.map((l) => (
              <label key={l} className={`flex items-start gap-3 rounded-md border px-3 py-2.5 cursor-pointer ${f.control === l ? "border-emph bg-surface-subtle" : "border-border hover:bg-surface-subtle"}`}>
                <input type="radio" name="control" checked={f.control === l} onChange={() => set("control", l)} className="mt-1" />
                <span><span className="block text-sm font-medium">{CONTROL_LABEL[l]}</span><span className="block text-xs text-text-secondary mt-0.5">{CONTROL_HELP[l]}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {f.control === "governed" && (
          <Field label="Starts on" hint="The runtime it begins on. It can be moved later, by you or by its own rules.">
            <Select value={f.runtime} onChange={(e) => set("runtime", e.target.value as RuntimeKind)}>{START.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select>
          </Field>
        )}
        <p className="text-xs text-text-tertiary">The service does not store an address, a risk class or a network setup yet, so this form does not ask for them.</p>
      </div>
    </Modal>
  );
}
