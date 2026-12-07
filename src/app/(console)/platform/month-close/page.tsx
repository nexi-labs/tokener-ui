"use client";

import { useState } from "react";
import { CalendarCheck, Lock } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Field, Input, Select } from "@/components/ui/Form";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { Confirm, Kpi, Notice, Toaster } from "@/components/mlops/ui";
import { useShell } from "@/components/shell/ShellContext";
import { ApiError } from "@/lib/api/client";
import { liveOrgId, useMlopsStatus } from "@/lib/mlops/store";
import { toast } from "@/lib/mlops/toast";
import { closableMonths, closeApi, dollars, monthName, type CloseResult } from "@/lib/billing/usage";

export default function MonthClosePage() {
  const { role } = useShell();
  const { mode } = useMlopsStatus();
  const live = mode === "live"; const org = live ? liveOrgId() : null;
  const months = closableMonths();
  const [month, setMonth] = useState(months[0]);
  const [result, setResult] = useState<CloseResult | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [customer, setCustomer] = useState(""); const [busy, setBusy] = useState(false);

  if (role !== "operator") {
    return (<><PageHeader title="Month Close" description="Platform operators close finished months." /><Card><EmptyState icon={Lock} title="Only platform operators can see this" description="Closing a month fixes what every organisation is invoiced for it." /></Card></>);
  }
  const run = async (fn: () => Promise<unknown>, done: string) => { setBusy(true); try { await fn(); toast(done); } catch (e) { toast(e instanceof ApiError ? e.message : "That did not work.", "error"); } finally { setBusy(false); } };

  return (
    <div className="space-y-5">
      <Toaster />
      <PageHeader title="Month Close" description="Closing a finished month prices each organisation's usage once and keeps it as it was. Billing invoices from the kept figure, and units reported for that month are refused afterwards." />
      {!live && <Notice tone="info" title="Sample workspace">Sign in to a workspace to close a month. Nothing is reported for a sample, so there is nothing to close.</Notice>}
      <Notice tone="warn" title="Closing is final">Check that the month's prices and usage are complete first. A closed month cannot be reopened. Billing will not invoice a month that is not closed.</Notice>

      <Card>
        <CardHeader title="Close a month for every organisation" subtitle="Organisations with usage in the month are closed. Ones already closed are listed and left alone, so this is safe to repeat." />
        <div className="px-5 pb-5 flex flex-wrap items-end gap-3">
          <div className="w-56"><Field label="Month"><Select value={month} onChange={(e) => { setMonth(e.target.value); setResult(null); }}>{months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</Select></Field></div>
          <Button variant="primary" disabled={!live || busy} onClick={() => setConfirm(true)}><CalendarCheck size={15} /> Close {monthName(month)}</Button>
        </div>
      </Card>

      {result && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Closed now" value={String(result.closed)} sub="Organisations" />
            <Kpi label="Already closed" value={String(result.alreadyClosed)} sub="Left as they were" />
            <Kpi label="Total charges" value={dollars(result.totalMicros)} sub={monthName(result.month)} />
            <Kpi label="With unpriced units" value={String(result.organisations.filter((o) => o.unpricedMeters > 0).length)} sub="Counted, not charged" tone={result.organisations.some((o) => o.unpricedMeters > 0) ? "warn" : undefined} />
          </div>
          <Card>
            <CardHeader title={`${monthName(result.month)}`} subtitle="What each organisation will be invoiced for the platform's own meters." />
            {result.organisations.length === 0 ? <EmptyState icon={CalendarCheck} title="No organisation used the platform this month" description="To invoice one with no usage, close it by name below." /> : (
              <Table>
                <Thead><tr><Th>Organisation</Th><Th>Meters</Th><Th>Unpriced</Th><Th className="text-right">Charges</Th><Th>Status</Th></tr></Thead>
                <tbody>
                  {result.organisations.map((o) => (
                    <Tr key={o.orgId}>
                      <Td className="font-mono text-[13px]">{o.orgId}</Td><Td>{o.meters}</Td>
                      <Td>{o.unpricedMeters > 0 ? <Badge tone="degraded">{o.unpricedMeters} without a price</Badge> : <span className="text-text-tertiary">None</span>}</Td>
                      <Td className="text-right font-medium">{dollars(o.totalMicros)}</Td>
                      <Td>{o.alreadyClosed ? <Badge tone="neutral">Already closed</Badge> : <Badge tone="healthy">Closed now</Badge>}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      )}

      <Card>
        <CardHeader title="Close one organisation by name" subtitle="For an organisation with no usage in the month, so billing can invoice it with no platform charges." />
        <div className="px-5 pb-5 flex flex-wrap items-end gap-3">
          <div className="w-72"><Field label="Organisation id"><Input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="org-acme" /></Field></div>
          <Button variant="secondary" disabled={!live || busy || !customer.trim() || !org} onClick={() => org && run(async () => { const s = await closeApi.one(org, customer, month); setResult({ month, closed: 1, alreadyClosed: 0, totalMicros: s.totalMicros, organisations: [{ orgId: customer.trim(), totalMicros: s.totalMicros, meters: s.lines.length, unpricedMeters: s.unpricedMeters, alreadyClosed: false }] }); return s; }, `Closed ${monthName(month)} for ${customer.trim()}`)}>Close {monthName(month)}</Button>
        </div>
      </Card>

      <Confirm open={confirm} onClose={() => setConfirm(false)} title={`Close ${monthName(month)} for every organisation?`} confirmLabel="Close the month" phrase={month}
        body={<p className="text-sm text-text-secondary">Each organisation with usage is priced once and kept as it was. This cannot be undone. Type <span className="font-mono">{month}</span> to confirm.</p>}
        onConfirm={() => org && run(async () => { const r = await closeApi.all(org, month); setResult(r); }, `Closed ${monthName(month)}`)} />
    </div>
  );
}
