"use client";

import { useMemo, useState } from "react";
import { CircleDollarSign, Lock, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Field, Input } from "@/components/ui/Form";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Confirm, Kpi, Notice, Toaster } from "@/components/mlops/ui";
import { AddMeterModal, Calculator, HistoryModal, PriceEditor } from "@/components/pricing/PriceBits";
import { useShell } from "@/components/shell/ShellContext";
import { useAuth } from "@/lib/auth/AuthProvider";
import { ApiError } from "@/lib/api/client";
import { liveOrgId } from "@/lib/mlops/store";
import { toast } from "@/lib/mlops/toast";
import { describePrice, firstTierChange, pricingApi, usd, type PriceView } from "@/lib/pricing/pricing";
import { usePrices } from "@/lib/pricing/usePrices";

const day = (iso: string) => iso.slice(0, 10);

export default function PricingPage() {
  const { role } = useShell();
  const { user } = useAuth();
  const [on, setOn] = useState("");
  const { prices, ready, live, error, reload } = usePrices(on ? `${on}T00:00:00Z` : undefined);
  const org = live ? liveOrgId() : null;
  const [edit, setEdit] = useState<PriceView | null>(null);
  const [history, setHistory] = useState<PriceView | null>(null);
  const [publish, setPublish] = useState<PriceView | null>(null);
  const [discard, setDiscard] = useState<PriceView | null>(null);
  const [adding, setAdding] = useState(false);

  const groups = useMemo(() => {
    const by = new Map<string, PriceView[]>();
    for (const p of prices) by.set(p.meter.product, [...(by.get(p.meter.product) ?? []), p]);
    return [...by.entries()];
  }, [prices]);
  const drafts = prices.filter((p) => p.draft);
  const priced = prices.filter((p) => p.current).length;
  const soon = prices.filter((p) => p.upcoming).length;

  if (role !== "operator") {
    return (<><PageHeader title="Price Catalogue" description="Platform operators keep this current." /><Card><EmptyState icon={Lock} title="Only platform operators can see this" description="Prices are changed by the people who run the platform." /></Card></>);
  }
  const act = async (fn: () => Promise<unknown>, done: string) => { try { await fn(); toast(done); reload(); } catch (e) { toast(e instanceof ApiError ? e.message : "That did not work.", "error"); } };

  return (
    <div className="space-y-5">
      <Toaster />
      <PageHeader title="Price Catalogue" description="What the platform charges for. A price is data: one person drafts a change, another publishes it, and it takes effect on its date. Nothing is hard-coded in a product."
        action={live ? <Button variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> Add a meter</Button> : undefined} />
      {!live && <Notice tone="info" title="Sample workspace">Sign in to a workspace to see and change prices. These are the meters that ship with tok∑ner, with no price, because a sample number would look like a real one.</Notice>}
      {error && <Notice tone="bad" title="The price catalogue could not be loaded">{error}</Notice>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Meters" value={String(prices.length)} sub="Things the platform counts" />
        <Kpi label="With a price" value={String(priced)} sub={on ? `On ${on}` : "In force today"} />
        <Kpi label="Waiting for review" value={String(drafts.length)} sub={drafts.length ? "Drafts to publish or discard" : "No drafts"} />
        <Kpi label="Starting soon" value={String(soon)} sub="Published, not started" />
      </div>

      {drafts.length > 0 && (
        <Card>
          <CardHeader title="Waiting for review" subtitle="A draft is charged to nobody until a different administrator publishes it." />
          <div className="divide-y divide-border">
            {drafts.map((p) => {
              const d = p.draft!; const change = firstTierChange(p.current ?? p.upcoming, d);
              return (
                <div key={p.meter.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-text-primary">{p.meter.name} <span className="font-normal text-text-tertiary">· {p.meter.product}</span></div>
                    <div className="text-[13px] text-text-secondary mt-0.5">{describePrice(d, p.meter.unit)}</div>
                    <div className="text-xs text-text-tertiary mt-0.5">Drafted by {d.author}, takes effect {day(d.effectiveFrom)}{change !== null && <> · first tier {change >= 0 ? "up" : "down"} {Math.abs(change)}%</>}{d.note && <> · {d.note}</>}</div>
                  </div>
                  <div className="flex gap-2 shrink-0 items-center">
                    {p.needsSecondPerson && user?.email === d.author
                      ? <span className="text-xs text-text-tertiary max-w-[170px] text-right">You drafted this. A different administrator publishes it.</span>
                      : <Button variant="primary" onClick={() => setPublish(p)}>Publish</Button>}
                    <Button variant="secondary" onClick={() => setEdit(p)}>Edit</Button>
                    <Button variant="ghost" onClick={() => setDiscard(p)}>Discard</Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Prices" subtitle={on ? `As they are on ${on}.` : "As they are today."}
          action={<div className="w-44"><Field label="Show prices on"><Input type="date" value={on} onChange={(e) => setOn(e.target.value)} /></Field></div>} />
        {!ready ? <p className="px-5 pb-5 text-sm text-text-secondary">Loading.</p> : prices.length === 0 ? <EmptyState icon={CircleDollarSign} title="No meters" description="Add a meter to start." /> : (
          <Table>
            <Thead><tr><Th>Meter</Th><Th>Unit</Th><Th>Price</Th><Th>Next</Th><Th>Public</Th><Th><span className="sr-only">Actions</span></Th></tr></Thead>
            <tbody>
              {groups.map(([product, list]) => [
                <Tr key={`h-${product}`}><Td colSpan={6} className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-text-tertiary">{product}</Td></Tr>,
                ...list.map((p) => (
                  <Tr key={p.meter.id}>
                    <Td><div className="font-medium">{p.meter.name}</div><div className="text-xs text-text-tertiary font-mono">{p.meter.id}</div></Td>
                    <Td className="whitespace-nowrap text-text-secondary">{p.meter.unit}</Td>
                    <Td className="text-[13px] max-w-[340px]">{p.current ? <>{describePrice(p.current, p.meter.unit)}<div className="text-xs text-text-tertiary">v{p.current.number} from {day(p.current.effectiveFrom)}</div></> : <Badge tone="neutral">No price yet</Badge>}</Td>
                    <Td className="text-[13px] max-w-[260px]">
                      {p.upcoming ? <><span className="text-text-secondary">{usd(p.upcoming.tiers[0].unitPriceMicros)} from {day(p.upcoming.effectiveFrom)}</span></> : null}
                      {p.draft && <div><Badge tone="info">Draft by {p.draft.author.split("@")[0]}</Badge></div>}
                    </Td>
                    <Td className="text-[13px] whitespace-nowrap">
                      {p.meter.listed ? <Badge tone="healthy">Listed</Badge> : <span className="text-text-tertiary">Hidden</span>}
                      {live && org && <button type="button" className="ml-2 text-xs underline text-text-secondary hover:text-text-primary" onClick={() => act(() => pricingApi.setListed(org, p.meter.id, !p.meter.listed), p.meter.listed ? "Hidden from the pricing page" : "Shown on the pricing page")}>{p.meter.listed ? "Hide" : "Show"}</button>}
                      {p.meter.listed && !p.current && <div className="text-xs text-[#9A5F05]">No price in force, so not shown</div>}
                    </Td>
                    <Td className="text-right whitespace-nowrap">
                      {live && <Button variant="ghost" onClick={() => setEdit(p)}>{p.current || p.upcoming ? "Change price" : "Set a price"}</Button>}
                      <Button variant="ghost" onClick={() => setHistory(p)}>History</Button>
                    </Td>
                  </Tr>
                )),
              ])}
            </tbody>
          </Table>
        )}
      </Card>

      {live && org && (
        <Card>
          <CardHeader title="Price calculator" subtitle="What a quantity costs under a published price, today or on a date. It reads the price billing uses." />
          <Calculator org={org} prices={prices} />
        </Card>
      )}

      <p className="text-xs text-text-tertiary max-w-3xl">Every draft, publication and discard is in the platform organisation's audit trail. A published price is never edited or removed. Vendors' own list prices for models are in the Model Catalogue and are not what tok∑ner charges.</p>

      {edit && org && <PriceEditor key={edit.meter.id} org={org} view={edit} onClose={() => setEdit(null)} onSaved={reload} />}
      {history && <HistoryModal meter={history.meter} onClose={() => setHistory(null)} />}
      {adding && org && <AddMeterModal org={org} products={[...new Set(prices.map((p) => p.meter.product))]} onClose={() => setAdding(false)} onSaved={() => { toast("Meter added"); reload(); }} />}
      <Confirm open={!!publish} onClose={() => setPublish(null)} title={`Publish the new price of ${publish?.meter.name ?? ""}?`} confirmLabel="Publish"
        body={<p>{publish?.draft && <>From {day(publish.draft.effectiveFrom)}, {describePrice(publish.draft, publish.meter.unit)}. </>}A published price cannot be edited or removed. To change it again, draft a new price with a later date.</p>}
        onConfirm={() => publish && org && act(() => pricingApi.publish(org, publish.meter.id), `The price of ${publish.meter.name} is published`)} />
      <Confirm open={!!discard} onClose={() => setDiscard(null)} title={`Discard the draft of ${discard?.meter.name ?? ""}?`} confirmLabel="Discard" danger
        body={<p>The draft is dropped and kept in the history as discarded. The price in force does not change.</p>}
        onConfirm={() => discard && org && act(() => pricingApi.discard(org, discard.meter.id), "The draft is discarded")} />
    </div>
  );
}
