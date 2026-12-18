"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ListChecks, Lock, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Confirm, Modal, Notice } from "@/components/mlops/ui";
import { SupportPill } from "@/components/gateway/CatalogueBits";
import { useShell } from "@/components/shell/ShellContext";
import { ApiError } from "@/lib/api/client";
import { liveOrgId } from "@/lib/mlops/store";
import { toast } from "@/lib/mlops/toast";
import { catalogueApi, daysSince, stale, useCatalogue, type CatalogModel, type CatalogView, type Issue } from "@/lib/gateway/catalogue";

const TEMPLATE: CatalogModel = {
  id: "vendor-model-1", vendor: "Vendor", name: "Vendor Model 1", family: "Model", summary: "Say in a sentence what the model is for and what makes it different.",
  released: new Date().toISOString().slice(0, 10), status: "ga", openWeight: false, inputs: ["text"], outputs: ["text"], capabilities: ["chat", "tools"], contextTokens: 128000, maxOutputTokens: 8192,
  routes: [{ id: "vendor-api", label: "Vendor API (managed)", kind: "managed", api: "OpenAI Chat Completions", modelId: "vendor-model-1", endpoint: "https://api.vendor.example/v1",
    price: { inPerMillion: 1, outPerMillion: 3, currency: "USD", basis: "Standard tier, per million tokens" }, gateway: "supported", gatewayNote: "Register it as an OpenAI-compatible endpoint.", provider: "compatible" }],
  sources: [{ title: "Vendor model page", url: "https://vendor.example/model" }], verifiedOn: new Date().toISOString().slice(0, 10), note: "",
};

const ORIGIN: Record<CatalogView["origin"], string> = { shipped: "Ships with tok∑ner", changed: "Changed by you", added: "Added by you" };

function Editor({ start, onClose, onSaved, org }: { start: CatalogModel; onClose: () => void; onSaved: () => void; org: string }) {
  const [text, setText] = useState(() => JSON.stringify(start, (k, v) => (k === "updatedBy" || k === "updatedAt" ? undefined : v), 2));
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const parse = (): unknown | null => { try { setProblem(null); return JSON.parse(text); } catch (e) { setProblem(`This is not valid JSON: ${(e as Error).message}`); return null; } };
  const check = async () => { const b = parse(); if (!b) return; setBusy(true); try { setIssues(await catalogueApi.validate(org, b)); } catch (e) { setProblem(e instanceof ApiError ? e.message : "The check could not be run."); } finally { setBusy(false); } };
  const save = async () => {
    const b = parse() as CatalogModel | null; if (!b) return; setBusy(true); setProblem(null);
    try { await catalogueApi.save(org, b); toast(`${b.name} saved to the catalogue`); onSaved(); onClose(); }
    catch (e) { setProblem(e instanceof ApiError ? e.message : "That could not be saved."); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={start.id === TEMPLATE.id ? "Add a model" : `Edit ${start.name}`} wide
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="secondary" onClick={check} disabled={busy}>Check</Button><Button variant="primary" onClick={save} disabled={busy}>Save to the catalogue</Button></>}>
      <div className="space-y-3">
        <p className="text-[13px] text-text-secondary">Describe the model with the vendor's own facts. Every entry needs the pages its facts came from, and each route says whether the gateway can send requests there today.</p>
        <textarea aria-label="Catalogue entry" value={text} onChange={(e) => { setText(e.target.value); setIssues(null); }} rows={18} spellCheck={false}
          className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-xs font-mono leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500" />
        {problem && <Notice tone="bad" title="Not saved">{problem}</Notice>}
        {issues && (issues.length === 0 ? <Notice tone="ok" title="No problems found">The entry meets every rule.</Notice> : (
          <ul className="space-y-1.5 text-[13px]" aria-label="Findings">
            {issues.map((i, n) => <li key={n} className="flex gap-2"><Badge tone={i.level === "error" ? "down" : "degraded"}>{i.level}</Badge><span><code className="font-mono text-xs">{i.path}</code> {i.message}</span></li>)}
          </ul>
        ))}
      </div>
    </Modal>
  );
}

function Page() {
  const { role } = useShell();
  const { models, ready, live, error, reload } = useCatalogue(true);
  const q = useSearchParams();
  const org = live ? liveOrgId() : null;
  const [edit, setEdit] = useState<CatalogModel | null>(null);
  const [retire, setRetire] = useState<CatalogView | null>(null);
  const [revert, setRevert] = useState<CatalogView | null>(null);
  const wanted = q.get("edit");
  useEffect(() => { if (wanted && ready) { const v = models.find((x) => x.model.id === wanted); if (v) setEdit(v.model); } }, [wanted, ready, models]);

  if (role !== "operator") {
    return (<><PageHeader title="Model Catalogue" description="Platform operators keep this current." /><Card><EmptyState icon={Lock} title="Only platform operators can change this" description="Customers browse the catalogue under Models and Data." /></Card></>);
  }
  const act = async (fn: () => Promise<unknown>, done: string) => { try { await fn(); toast(done); reload(); } catch (e) { toast(e instanceof ApiError ? e.message : "That did not work.", "error"); } };
  return (
    <div className="space-y-5">
      <PageHeader title="Model Catalogue" description="Which vendor models customers can bring in, and what the gateway can do for each. A new model is an entry here, not a release."
        action={live ? <Button variant="primary" onClick={() => setEdit(TEMPLATE)}><Plus size={15} /> Add a model</Button> : undefined} />
      {!live && <Notice tone="info" title="Sample workspace">Sign in to a workspace to change the catalogue. This list shows the models that ship with tok∑ner.</Notice>}
      {error && <Notice tone="bad" title="The catalogue could not be loaded">{error}</Notice>}
      <Card>
        <CardHeader title="Models" subtitle="Customers see every model that is not retired." />
        {!ready ? <p className="px-5 pb-5 text-sm text-text-secondary">Loading.</p> : models.length === 0 ? <EmptyState icon={ListChecks} title="The catalogue is empty" description="Add a model to start." /> : (
          <Table>
            <Thead><tr><Th>Model</Th><Th>Status</Th><Th>Routes</Th><Th>Facts checked</Th><Th>Source</Th><Th><span className="sr-only">Actions</span></Th></tr></Thead>
            <tbody>
              {models.map((v) => {
                const m = v.model; const age = daysSince(m.verifiedOn);
                return (
                  <Tr key={m.id}>
                    <Td><Link href={`/models/catalogue/${m.id}`} className="font-medium hover:underline">{m.name}</Link><div className="text-xs text-text-tertiary">{m.vendor} · released {m.released}</div></Td>
                    <Td><Badge tone={m.status === "retired" ? "down" : m.status === "preview" ? "degraded" : "healthy"}>{m.status === "ga" ? "Available" : m.status}</Badge></Td>
                    <Td><div className="flex flex-wrap gap-1.5">{m.routes.map((r) => <span key={r.id} className="inline-flex items-center gap-1.5 text-xs text-text-secondary">{r.id}<SupportPill s={r.gateway} /></span>)}</div></Td>
                    <Td className="whitespace-nowrap">{m.verifiedOn} {stale(m) ? <Badge tone="degraded">{age} days ago</Badge> : null}</Td>
                    <Td className="text-xs text-text-secondary whitespace-nowrap">{ORIGIN[v.origin]}</Td>
                    <Td className="text-right whitespace-nowrap">
                      {live && <>
                        <Button variant="ghost" onClick={() => setEdit(m)}>Edit</Button>
                        {m.status !== "retired" && <Button variant="ghost" onClick={() => setRetire(v)}>Retire</Button>}
                        {v.origin !== "shipped" && <Button variant="ghost" onClick={() => setRevert(v)}>{v.origin === "added" ? "Remove" : "Revert"}</Button>}
                      </>}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <p className="text-xs text-text-tertiary max-w-3xl">Every change is in the platform organisation's audit trail. Prices here are vendors' list prices for customers' planning. What tok∑ner charges is set in the price catalogue.</p>
      {edit && org && <Editor key={edit.id} start={edit} org={org} onClose={() => setEdit(null)} onSaved={reload} />}
      <Confirm open={!!retire} onClose={() => setRetire(null)} title={`Retire ${retire?.model.name ?? ""}?`} confirmLabel="Retire" danger
        body={<p>It leaves the catalogue for every customer. Models they already connected keep working. You can bring it back by saving it with another status.</p>} onConfirm={() => retire && org && act(() => catalogueApi.retire(org, retire.model.id), `${retire.model.name} retired`)} />
      <Confirm open={!!revert} onClose={() => setRevert(null)} title={revert?.origin === "added" ? `Remove ${revert?.model.name ?? ""}?` : `Revert ${revert?.model.name ?? ""}?`} confirmLabel={revert?.origin === "added" ? "Remove" : "Revert"} danger={revert?.origin === "added"}
        body={<p>{revert?.origin === "added" ? "The entry is deleted." : "Your changes are dropped and the entry is as released with tok∑ner."}</p>} onConfirm={() => revert && org && act(() => catalogueApi.revert(org, revert.model.id), revert.origin === "added" ? "Removed" : "Reverted")} />
    </div>
  );
}

export default function ModelCataloguePage() { return <Suspense fallback={null}><Page /></Suspense>; }
