"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/Form";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { agentsDriver } from "@/lib/agents/live/store";
import { useRead, when } from "./hooks";

const ACTIONS: [string, string][] = [
  ["agentos.agent.register", "Registered"], ["agentos.agent.edit", "Edited"], ["agentos.agent.suspend", "Suspended"], ["agentos.agent.resume", "Resumed"], ["agentos.agent.retire", "Retired"],
  ["agentos.runtime.switch", "Switched runtime"], ["agentos.runtime.autoswitch", "Switched by a rule"], ["agentos.runtime.undo", "Undid a switch"], ["agentos.runtime.save", "Saved runtime settings"], ["agentos.autoswitch.save", "Saved switching rules"],
];
export const ACTION_LABEL = Object.fromEntries(ACTIONS) as Record<string, string>;

/** What happened to an agent in a line a person can read. */
export function describe(action: string, d: Record<string, unknown>): string {
  const s = (k: string) => (d[k] == null ? "" : String(d[k]));
  switch (action) {
    case "agentos.agent.register": return `${s("control")} agent${s("runtime") && s("runtime") !== "none" ? `, starting on ${s("runtime")}` : ""}`;
    case "agentos.agent.suspend": case "agentos.agent.retire": return s("reason") || "No reason given";
    case "agentos.runtime.switch": case "agentos.runtime.autoswitch": return `${s("from")} to ${s("to")}${s("rule") ? `, rule "${s("rule")}"` : ""}${d.real === false ? ", nothing moved (simulation)" : ""}`;
    case "agentos.runtime.undo": return `${s("from")} back to ${s("to")}`;
    case "agentos.runtime.save": return `${s("runtime")}${Number(d.warnings) ? `, ${s("warnings")} warning(s)` : ""}`;
    case "agentos.autoswitch.save": return `${d.enabled ? "On" : "Off"}, ${s("rules")} rule(s)`;
    default: return "";
  }
}

/** The trail of changes to agents and how they run, newest first. Shown for the whole organisation, or for one agent when `agentId` is given. */
export function AuditTable({ agentId, size = 20 }: { agentId?: string; size?: number }) {
  const [page, setPage] = useState(1); const [action, setAction] = useState(""); const [q, setQ] = useState("");
  const r = useRead(() => agentsDriver().audit({ targetId: agentId, action: action || undefined, q: q || undefined, page, size }), [agentId, action, q, page, size]);
  const p = r.data?.page;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <Select className="!w-auto" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="What happened"><option value="">Any change</option>{ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <div className="w-60"><Input placeholder="Search who or what" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search the trail" /></div>
        {p && <span className="text-xs text-text-tertiary ml-auto">{p.totalElements} {p.totalElements === 1 ? "entry" : "entries"}</span>}
      </div>
      <Card>
        {r.error ? <EmptyState icon={ScrollText} title="Could not read the trail" description={r.error} /> : !p ? <div className="py-10 text-center text-sm text-text-tertiary">Loading</div> : p.content.length === 0 ? <EmptyState icon={ScrollText} title="Nothing here yet" description="Changes to agents and how they run are recorded here." /> : (
          <Table>
            <Thead><tr><Th>When</Th><Th>Who</Th><Th>What</Th>{!agentId && <Th>Agent</Th>}<Th>Detail</Th></tr></Thead>
            <tbody>{p.content.map((e) => (
              <Tr key={e.seq}>
                <Td className="text-xs text-text-secondary whitespace-nowrap">{when(e.at)}</Td>
                <Td className="text-[13px]">{e.actor === "system:autoswitch" ? <span className="text-text-secondary">A switching rule</span> : e.actor}</Td>
                <Td className="text-[13px] font-medium">{ACTION_LABEL[e.action] ?? e.action}</Td>
                {!agentId && <Td className="text-[13px]">{e.targetType === "agent" ? <Link href={`/agents/registry/${e.targetId}`} className="hover:underline">{String(e.detail.name ?? e.targetId)}</Link> : e.targetId}</Td>}
                <Td className="text-xs text-text-secondary">{describe(e.action, e.detail)}</Td>
              </Tr>))}</tbody>
          </Table>
        )}
      </Card>
      {p && p.totalPages > 1 && <div className="flex items-center justify-end gap-2 text-xs text-text-secondary"><Button disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Button>Page {p.page} of {p.totalPages}<Button disabled={page >= p.totalPages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight size={14} /></Button></div>}
    </div>
  );
}
