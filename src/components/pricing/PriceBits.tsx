"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Modal, Notice } from "@/components/mlops/ui";
import { ApiError } from "@/lib/api/client";
import { describePrice, firstTierChange, microsFromUsd, num, plural, previewQuote, pricingApi, proposalProblem, usd, type Issue, type Meter, type PriceView, type Quote, type Tier, type Version } from "@/lib/pricing/pricing";

const day = (iso: string) => iso.slice(0, 10);
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const msg = (e: unknown, f: string) => (e instanceof ApiError ? e.message : f);

export function StatusBadge({ v }: { v: Version }) {
  return <Badge tone={v.status === "published" ? "healthy" : v.status === "draft" ? "info" : "neutral"}>{v.status === "published" ? "Published" : v.status === "draft" ? "Draft" : "Discarded"}</Badge>;
}

type Row = { upTo: string; price: string };

/** Propose a price: a date, a free allowance and graduated tiers, with what it would cost at a quantity beside what is charged today. Nothing is charged until another administrator publishes it. */
export function PriceEditor({ org, view, onClose, onSaved }: { org: string; view: PriceView; onClose: () => void; onSaved: () => void }) {
  const m = view.meter; const start = view.draft ?? view.upcoming ?? view.current;
  const [date, setDate] = useState(view.draft ? day(view.draft.effectiveFrom) : tomorrow());
  const [free, setFree] = useState(String(start?.freeUnits ?? 0));
  const [rows, setRows] = useState<Row[]>(start ? start.tiers.map((t) => ({ upTo: t.upTo === null ? "" : String(t.upTo), price: (t.unitPriceMicros / 1_000_000).toString() })) : [{ upTo: "", price: "" }]);
  const [note, setNote] = useState(view.draft?.note ?? "");
  const [qty, setQty] = useState("25000");
  const [problem, setProblem] = useState<string | null>(null); const [warnings, setWarnings] = useState<Issue[] | null>(null); const [busy, setBusy] = useState(false);

  const parsed = useMemo(() => {
    const tiers: Tier[] = []; let bad: string | null = null;
    rows.forEach((r, i) => {
      const last = i === rows.length - 1; const micros = microsFromUsd(r.price);
      if (micros === null) bad = bad ?? `Tier ${i + 1}: enter the price in dollars, with at most six decimals.`;
      const up = last ? null : Number(r.upTo.replace(/,/g, ""));
      if (!last && (!/^\d[\d,]*$/.test(r.upTo.trim()) || !Number.isSafeInteger(up))) bad = bad ?? `Tier ${i + 1}: enter the number of ${plural(m.unit)} this tier covers up to.`;
      tiers.push({ upTo: last ? null : (up as number), unitPriceMicros: micros ?? 0 });
    });
    const f = Number(free.replace(/,/g, ""));
    if (!/^\d[\d,]*$/.test(free.trim()) || !Number.isSafeInteger(f)) bad = bad ?? "The free allowance is a whole number, zero or more.";
    return { tiers, free: Number.isSafeInteger(f) ? f : 0, bad: bad ?? proposalProblem(Number.isSafeInteger(f) ? f : 0, tiers) };
  }, [rows, free, m.unit]);

  const q = Number(qty.replace(/,/g, ""));
  const qOk = /^\d[\d,]*$/.test(qty.trim()) && Number.isSafeInteger(q);
  const now = qOk && !parsed.bad ? previewQuote(parsed.free, parsed.tiers, q).totalMicros : null;
  const today = view.current && qOk ? previewQuote(view.current.freeUnits, view.current.tiers, q).totalMicros : null;

  const setRow = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const save = async () => {
    if (parsed.bad) { setProblem(parsed.bad); return; }
    setBusy(true); setProblem(null);
    try {
      const res = await pricingApi.propose(org, m.id, { effectiveFrom: `${date}T00:00:00Z`, freeUnits: parsed.free, tiers: parsed.tiers, note: note.trim() });
      if (res.issues.length) { setWarnings(res.issues); setBusy(false); } else { onSaved(); onClose(); }
    } catch (e) { setProblem(msg(e, "The price could not be saved.")); setBusy(false); }
  };

  if (warnings) return (
    <Modal open onClose={() => { onSaved(); onClose(); }} title="Draft saved" footer={<Button variant="primary" onClick={() => { onSaved(); onClose(); }}>Done</Button>}>
      <div className="space-y-3">
        <Notice tone="ok" title="The draft is saved">Nothing is charged yet. Another administrator reviews it and publishes it.</Notice>
        <Notice tone="warn" title="Check before it is published">{warnings.map((w) => w.message).join(" ")}</Notice>
      </div>
    </Modal>
  );

  return (
    <Modal open onClose={onClose} title={`${view.draft ? "Edit the draft price" : "Change the price"} of ${m.name}`} wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save} disabled={busy || !!parsed.bad}>{busy ? "Saving" : "Save as draft"}</Button></>}>
      <div className="space-y-4">
        {problem && <Notice tone="bad" title="Not saved">{problem}</Notice>}
        {view.current && <p className="text-[13px] text-text-secondary">Charged today: <span className="text-text-primary">{describePrice(view.current, m.unit)}</span></p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Takes effect on" hint="At 00:00 UTC on this day. A published price starts then and an earlier price stays in force until it."><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label={`Free allowance (${plural(m.unit)})`} hint="Counted first, before any tier. Zero for none."><Input inputMode="numeric" value={free} onChange={(e) => setFree(e.target.value)} /></Field>
        </div>
        <div>
          <div className="text-[13px] font-medium text-text-primary mb-1.5">Price tiers</div>
          <div className="rounded-md border border-border divide-y divide-border">
            {rows.map((r, i) => {
              const last = i === rows.length - 1;
              return (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-3 items-end p-3">
                  <Field label={i === 0 ? `Up to (${plural(m.unit)})` : `Then up to (${plural(m.unit)})`}>
                    {last ? <Input value="and above" disabled aria-label="The last tier has no ceiling" /> : <Input inputMode="numeric" value={r.upTo} onChange={(e) => setRow(i, { upTo: e.target.value })} placeholder="100,000" />}
                  </Field>
                  <Field label={`Price per ${m.unit} (USD)`}><Input inputMode="decimal" value={r.price} onChange={(e) => setRow(i, { price: e.target.value })} placeholder="0.02" /></Field>
                  <Button variant="ghost" aria-label={`Remove tier ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((x) => x.length === 1 ? x : x.filter((_, n) => n !== i).map((y, n, arr) => (n === arr.length - 1 ? { ...y, upTo: "" } : y)))}><Trash2 size={14} /></Button>
                </div>
              );
            })}
          </div>
          <Button variant="ghost" className="mt-2" onClick={() => setRows((x) => [...x.slice(0, -1), { upTo: "", price: x[x.length - 1].price }, { upTo: "", price: "" }])} disabled={rows.length >= 10}><Plus size={14} /> Add a tier</Button>
        </div>
        <div className="rounded-md bg-surface-muted/70 p-3.5">
          <div className="flex flex-wrap items-end gap-4">
            <Field label={"What would this quantity cost?"}><Input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} className="w-40" /></Field>
            <div className="text-sm pb-2">
              {now === null ? <span className="text-text-tertiary">{parsed.bad ? "Fix the tiers to see a cost." : "Enter a whole number."}</span> : (
                <span>
                  <span className="text-text-tertiary">With this price </span><span className="font-semibold text-text-primary tabular-nums">{usd(now)}</span>
                  {today !== null && <><span className="text-text-tertiary"> · today </span><span className="tabular-nums">{usd(today)}</span>{today > 0 && <span className={clsx("ml-2 text-xs", now > today ? "text-status-degraded" : "text-status-healthy")}>{now >= today ? "+" : ""}{Math.round(((now - today) / today) * 100)}%</span>}</>}
                </span>
              )}
            </div>
          </div>
        </div>
        <Field label="Why (optional)" hint="Shown to the person who reviews it, and kept in the history."><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Repricing for the new quarter" maxLength={300} /></Field>
        {parsed.bad && <p className="text-xs text-status-down">{parsed.bad}</p>}
      </div>
    </Modal>
  );
}

/** Every version a meter has had, newest first, with who drafted and published each. */
export function HistoryModal({ meter, onClose }: { meter: Meter; onClose: () => void }) {
  const list = [...meter.versions].sort((a, b) => b.number - a.number);
  return (
    <Modal open onClose={onClose} title={`Price history of ${meter.name}`} wide footer={<Button variant="primary" onClick={onClose}>Close</Button>}>
      {list.length === 0 ? <p className="text-sm text-text-secondary">No price has been proposed for this meter yet.</p> : (
        <Table>
          <Thead><tr><Th>Version</Th><Th>Status</Th><Th>Takes effect</Th><Th>Price</Th><Th>Drafted by</Th><Th>Published by</Th></tr></Thead>
          <tbody>
            {list.map((v) => (
              <Tr key={v.number}>
                <Td>v{v.number}</Td><Td><StatusBadge v={v} /></Td><Td className="whitespace-nowrap">{day(v.effectiveFrom)}</Td>
                <Td className="text-xs min-w-[260px]">{describePrice(v, meter.unit)}{v.note && <div className="text-text-tertiary mt-0.5">{v.note}</div>}</Td>
                <Td className="text-xs whitespace-nowrap">{v.author.split("@")[0]}</Td><Td className="text-xs whitespace-nowrap">{v.publishedBy ? v.publishedBy.split("@")[0] : ""}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      <p className="mt-3 text-xs text-text-tertiary">A published price is never edited or removed, so what was charged on any day can be explained.</p>
    </Modal>
  );
}

export function AddMeterModal({ org, onClose, onSaved, products }: { org: string; onClose: () => void; onSaved: () => void; products: string[] }) {
  const [id, setId] = useState(""); const [product, setProduct] = useState(products[0] ?? ""); const [name, setName] = useState(""); const [unit, setUnit] = useState(""); const [description, setDescription] = useState("");
  const [problem, setProblem] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const idOk = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/.test(id);
  const go = async () => { setBusy(true); setProblem(null); try { await pricingApi.createMeter(org, { id, product: product.trim(), name: name.trim(), unit: unit.trim(), description: description.trim() }); onSaved(); onClose(); } catch (e) { setProblem(msg(e, "The meter could not be added.")); setBusy(false); } };
  return (
    <Modal open onClose={onClose} title="Add a meter" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={go} disabled={busy || !idOk || !product.trim() || !name.trim() || !unit.trim()}>{busy ? "Adding" : "Add meter"}</Button></>}>
      <div className="space-y-4">
        {problem && <Notice tone="bad" title="Not added">{problem}</Notice>}
        <Field label="Meter id" hint={id && !idOk ? "Lowercase words joined by dots, such as agents.run." : "What billing refers to. It cannot change later."}><Input value={id} onChange={(e) => setId(e.target.value)} placeholder="product.thing" /></Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Product"><Input list="price-products" value={product} onChange={(e) => setProduct(e.target.value)} /><datalist id="price-products">{products.map((p) => <option key={p} value={p} />)}</datalist></Field>
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Agent runs" /></Field>
        </div>
        <Field label="Unit" hint="What one unit is, such as run, page or GPU-hour. It is locked once a price is published."><Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="run" maxLength={40} /></Field>
        <Field label="Description (optional)"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/** What a quantity costs under a published price, at today or any date, band by band. Read from the service, so it is the price billing will use. */
export function Calculator({ org, prices }: { org: string; prices: PriceView[] }) {
  const priced = prices.filter((p) => p.current || p.upcoming);
  const [id, setId] = useState(priced[0]?.meter.id ?? ""); const [qty, setQty] = useState("25000"); const [at, setAt] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null); const [problem, setProblem] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const sel = id || priced[0]?.meter.id || "";
  const meter = prices.find((p) => p.meter.id === sel)?.meter;
  const go = async () => {
    setBusy(true); setProblem(null); setQuote(null);
    try { setQuote(await pricingApi.quote(org, sel, Number(qty.replace(/,/g, "")), at ? `${at}T00:00:00Z` : undefined)); }
    catch (e) { setProblem(msg(e, "That could not be priced.")); } finally { setBusy(false); }
  };
  if (priced.length === 0) return <p className="px-5 pb-5 text-sm text-text-secondary">No meter has a published price yet.</p>;
  return (
    <div className="px-5 pb-5 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <Field label="Meter"><Select value={sel} onChange={(e) => { setId(e.target.value); setQuote(null); }}>{priced.map((p) => <option key={p.meter.id} value={p.meter.id}>{p.meter.name}</option>)}</Select></Field>
        <Field label={`Quantity (${plural(meter?.unit ?? "unit")})`}><Input inputMode="numeric" value={qty} onChange={(e) => { setQty(e.target.value); setQuote(null); }} /></Field>
        <Field label="On (optional)" hint="Leave empty for today."><Input type="date" value={at} onChange={(e) => { setAt(e.target.value); setQuote(null); }} /></Field>
        <Button variant="primary" onClick={go} disabled={busy || !/^\d[\d,]*$/.test(qty.trim())}>{busy ? "Working out" : "Work it out"}</Button>
      </div>
      {problem && <Notice tone="warn" title="No price">{problem}</Notice>}
      {quote && (
        <div className="rounded-md border border-border">
          <Table>
            <Thead><tr><Th>Band</Th><Th className="text-right">{plural(meter?.unit ?? "unit")}</Th><Th className="text-right">Price each</Th><Th className="text-right">Amount</Th></tr></Thead>
            <tbody>
              {quote.freeUnits > 0 && <Tr><Td className="text-text-secondary">Free allowance</Td><Td className="text-right tabular-nums">{num(Math.min(quote.quantity, quote.freeUnits))}</Td><Td className="text-right text-text-tertiary">free</Td><Td className="text-right tabular-nums">$0.00</Td></Tr>}
              {quote.bands.map((b, i) => <Tr key={i}><Td className="text-text-secondary">{num(b.from)} to {b.to === null ? "and above" : num(b.to)}</Td><Td className="text-right tabular-nums">{num(b.units)}</Td><Td className="text-right tabular-nums">{usd(b.unitPriceMicros)}</Td><Td className="text-right tabular-nums">{usd(b.amountMicros)}</Td></Tr>)}
              <Tr><Td className="font-medium">Total</Td><Td colSpan={2}>{""}</Td><Td className="text-right font-semibold tabular-nums">{usd(quote.totalMicros)}</Td></Tr>
            </tbody>
          </Table>
          <p className="px-4 py-2 text-xs text-text-tertiary border-t border-border">Version {quote.version}, in force from {day(quote.effectiveFrom)}.</p>
        </div>
      )}
    </div>
  );
}

export { firstTierChange };
