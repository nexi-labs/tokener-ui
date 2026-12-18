"use client";

import { Badge } from "@/components/ui/Badge";
import { Card, CardBody } from "@/components/ui/Card";
import { Kpi } from "@/components/mlops/ui";
import { DOMAIN_LABEL, TIER_LABEL } from "@/lib/telecom/hub";
import { useTelecom } from "@/lib/telecom/store";

export default function SitesPage() {
  const { sites, placements } = useTelecom();
  const live = placements.filter((p) => p.status === "live");
  return (
    <>
      <div className="mb-6"><h1 className="text-xl font-semibold tracking-tight">Sites</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">The places an agent can run: how much room each has, which systems it reaches, and whether anything may connect in. Deploying an agent uses a GPU at its site.</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Kpi label="Sites" value={sites.length} /><Kpi label="Online" value={sites.filter((s) => s.online).length} />
        <Kpi label="GPUs in use" value={sites.reduce((n, s) => n + s.gpuTotal - s.gpuFree, 0)} /><Kpi label="Outbound only" value={sites.filter((s) => !s.inbound).length} sub="No inbound connections" />
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{sites.map((s) => {
        const used = s.gpuTotal - s.gpuFree; const here = live.filter((p) => p.siteId === s.id);
        return (
          <Card key={s.id}><CardBody className="space-y-3">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="text-sm font-semibold truncate">{s.name}</div><div className="text-xs text-text-tertiary">{TIER_LABEL[s.tier]}, {s.region}</div></div>
              <Badge tone={s.online ? "healthy" : "down"}>{s.online ? "Online" : "Offline"}</Badge></div>
            <div><div className="flex justify-between text-xs text-text-secondary mb-1"><span>GPUs</span><span>{used} of {s.gpuTotal} in use</span></div>
              <div className="h-2 rounded-full bg-surface-muted overflow-hidden" role="img" aria-label={`${used} of ${s.gpuTotal} cards in use`}><div className="h-full bg-emph" style={{ width: `${s.gpuTotal ? (used / s.gpuTotal) * 100 : 0}%` }} /></div></div>
            <div className="flex flex-wrap gap-1.5">{s.domains.map((d) => <Badge key={d}>{DOMAIN_LABEL[d]}</Badge>)}</div>
            <div className="flex flex-wrap gap-1.5">{s.inbound ? <Badge tone="info">Accepts inbound</Badge> : <Badge tone="degraded">Outbound only</Badge>}{s.inCountry ? <Badge>In country</Badge> : <Badge tone="degraded">Abroad</Badge>}</div>
            <p className="text-xs text-text-secondary">{s.note}</p>
            {here.length > 0 && <p className="text-xs text-text-tertiary">Running here: {here.map((p) => p.name).join(", ")}</p>}
          </CardBody></Card>);
      })}</div>
    </>
  );
}
