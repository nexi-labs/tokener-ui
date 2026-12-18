"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Gauge } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Field, Select } from "@/components/ui/Form";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Kpi, Notice } from "@/components/mlops/ui";
import { useShell } from "@/components/shell/ShellContext";
import { byProduct, chargedSummary, dollars, monthName, recentMonths, segmentPrice, unitFor, type Line } from "@/lib/billing/usage";
import { useUsage } from "@/lib/billing/useUsage";
import { num, usd } from "@/lib/pricing/pricing";

/** A row of bars, one per day with units. Each bar's height is its share of the busiest day, and each has its day and units as text for anyone who cannot see it. */
function Daily({ line }: { line: Line }) {
  const max = Math.max(1, ...line.daily.map((d) => d.quantity));
  return (
    <div>
      <div className="flex items-end gap-1 h-16" role="img" aria-label={`${line.name} by day: ${line.daily.map((d) => `${d.day} ${d.quantity}`).join(", ")}`}>
        {line.daily.map((d) => <div key={d.day} title={`${d.day}: ${num(d.quantity)} ${unitFor(d.quantity, line.unit)}`} className="flex-1 min-w-[3px] max-w-[40px] rounded-t bg-accent/70" style={{ height: `${Math.max(4, (d.quantity / max) * 100)}%` }} />)}
      </div>
      <div className="flex justify-between text-[11px] text-text-tertiary mt-1"><span>{line.daily[0]?.day}</span><span>{line.daily[line.daily.length - 1]?.day}</span></div>
    </div>
  );
}

export default function UsagePage() {
  const { role } = useShell();
  const months = recentMonths();
  const [month, setMonth] = useState(months[0]);
  const [open, setOpen] = useState<string | null>(null);
  const { statement, ready, live, error } = useUsage(month);
  const groups = byProduct(statement.lines);
  const priced = statement.lines.filter((l) => l.segments.length > 0).length;

  return (
    <div className="space-y-5">
      <PageHeader title="Platform Usage" description="What your organisation used of the platform in a month, and what it comes to under the price catalogue."
        action={<div className="w-48"><Field label="Month"><Select value={month} onChange={(e) => { setMonth(e.target.value); setOpen(null); }}>{months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</Select></Field></div>} />
      {!live && <Notice tone="info" title="Sample workspace">Sign in to a workspace to see its usage. The platform reports the units each organisation used, and they appear here priced.</Notice>}
      {error && <Notice tone="bad" title="The statement could not be loaded">{error}{/forbidden|permission/i.test(error) || role === "operator" ? "" : " Only an administrator of the organisation reads it."}</Notice>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label={statement.estimate ? "Estimated charge" : "Charge"} value={dollars(statement.totalMicros)} sub={statement.estimate ? "So far this month, before tax" : "For the closed month, before tax"} />
        <Kpi label="Meters used" value={String(statement.lines.length)} sub={`${priced} with a price`} />
        <Kpi label="Without a price" value={String(statement.unpricedMeters)} sub={statement.unpricedMeters ? "Counted, not charged" : "Everything is priced"} tone={statement.unpricedMeters ? "warn" : undefined} />
        <Kpi label="Month" value={statement.estimate ? "Open" : "Closed"} sub={statement.estimate ? "The figure can still grow" : "The figure is final"} />
      </div>

      <Card>
        <CardHeader title={monthName(month)} subtitle="Units are priced by the day they were used, with the price in force that day. Open a meter to see the bands and the days." />
        {!ready ? <p className="px-5 pb-5 text-sm text-text-secondary">Loading.</p> : statement.lines.length === 0 ? <EmptyState icon={Gauge} title="No usage this month" description="Nothing has been reported for this organisation in this month yet." /> : (
          <Table>
            <Thead><tr><Th><span className="sr-only">Open</span></Th><Th>Meter</Th><Th>Used</Th><Th>Prices</Th><Th className="text-right">Charge</Th></tr></Thead>
            <tbody>
              {groups.map((g) => [
                <Tr key={`h-${g.product}`}><Td colSpan={4} className="bg-surface-muted/60 text-xs font-semibold uppercase tracking-wide text-text-tertiary">{g.product}</Td><Td className="bg-surface-muted/60 text-right text-xs font-semibold text-text-tertiary">{dollars(g.totalMicros)}</Td></Tr>,
                ...g.lines.map((l) => {
                  const isOpen = open === l.meterId;
                  return (
                    <Fragment key={l.meterId}>
                      <Tr onClick={() => setOpen(isOpen ? null : l.meterId)} className="cursor-pointer">
                        <Td className="w-8 text-text-tertiary">{isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</Td>
                        <Td><div className="font-medium">{l.name}</div><div className="text-xs text-text-tertiary font-mono">{l.meterId}</div></Td>
                        <Td className="whitespace-nowrap">{num(l.quantity)} <span className="text-text-tertiary">{unitFor(l.quantity, l.unit)}</span></Td>
                        <Td className="text-[13px]">
                          {l.segments.length === 0 ? <Badge tone="degraded">No price yet</Badge> : <span className="text-text-secondary">{l.segments.length === 1 ? segmentPrice(l.segments[0], l.unit) : `${l.segments.length} prices this month`}</span>}
                          {l.unpricedQuantity > 0 && l.segments.length > 0 && <div className="text-xs text-[#9A5F05]">{num(l.unpricedQuantity)} {unitFor(l.unpricedQuantity, l.unit)} before the first price</div>}
                        </Td>
                        <Td className="text-right whitespace-nowrap font-medium">{l.segments.length === 0 ? <span className="text-text-tertiary">Not charged</span> : dollars(l.totalMicros)}</Td>
                      </Tr>
                      {isOpen && (
                        <tr><td colSpan={5} className="px-5 py-4 bg-surface-muted/40">
                          <div className="grid lg:grid-cols-2 gap-6">
                            <div className="space-y-3">
                              {l.segments.map((g2) => (
                                <div key={g2.version} className="text-[13px]">
                                  <div className="font-medium">Price v{g2.version} <span className="font-normal text-text-tertiary">from {g2.effectiveFrom.slice(0, 10)} · {num(g2.quantity)} {unitFor(g2.quantity, l.unit)} · {dollars(g2.totalMicros)}</span></div>
                                  <div className="text-text-secondary">{chargedSummary(g2)}</div>
                                  <ul className="mt-1 text-text-secondary">
                                    {g2.bands.map((b) => <li key={b.from}>{num(b.units)} at {usd(b.unitPriceMicros)} = {dollars(b.amountMicros)}</li>)}
                                  </ul>
                                </div>
                              ))}
                              {l.unpricedQuantity > 0 && <p className="text-[13px] text-text-secondary">{num(l.unpricedQuantity)} {unitFor(l.unpricedQuantity, l.unit)} were used on days when no price was in force, so they are counted and not charged.</p>}
                            </div>
                            <Daily line={l} />
                          </div>
                        </td></tr>
                      )}
                    </Fragment>
                  );
                }),
              ])}
            </tbody>
          </Table>
        )}
      </Card>

      <p className="text-xs text-text-tertiary max-w-3xl">{statement.estimate ? "This is an estimate until the month closes. " : ""}It is before tax and any reserved-capacity discount, which Billing applies to the invoice. Charges are rounded to the cent for display. Days are counted in UTC. Prices are the platform's current catalogue and are published ahead of the day they take effect.</p>
    </div>
  );
}
