"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/mlops/ui";
import { KeyFacts, ModelBadges, RouteLine } from "@/components/gateway/CatalogueBits";
import { isNew, useCatalogue, type CatalogModel } from "@/lib/gateway/catalogue";
import { SampleTag } from "@/components/gateway/bits";

const FILTERS: { id: string; label: string; test: (m: CatalogModel) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "new", label: "New", test: isNew },
  { id: "open", label: "Open weight", test: (m) => m.openWeight },
  { id: "coding", label: "Coding and agents", test: (m) => m.capabilities.includes("coding") || m.capabilities.includes("agents") },
  { id: "voice", label: "Voice", test: (m) => m.capabilities.includes("speech") },
  { id: "works", label: "Works today", test: (m) => m.routes.some((r) => r.gateway === "supported") },
];

export default function ModelCatalogue() {
  const { models, ready, error } = useCatalogue();
  const [f, setF] = useState("all");
  const list = useMemo(() => models.filter((v) => (FILTERS.find((x) => x.id === f) ?? FILTERS[0]).test(v.model)), [models, f]);
  return (
    <div className="space-y-5">
      <PageHeader title="Model Catalogue" description="Models you can bring into this workspace, with every way to reach each one and what tok∑ner can do for it today. Prices are the vendors' list prices." />
      <SampleTag />
      {error && <Notice tone="bad" title="The catalogue could not be loaded">{error}</Notice>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter models">
        {FILTERS.map((x) => (
          <button key={x.id} onClick={() => setF(x.id)} aria-pressed={f === x.id}
            className={clsx("rounded-full border px-3 py-1 text-[13px]", f === x.id ? "border-text-primary bg-surface-muted text-text-primary font-medium" : "border-border text-text-secondary hover:text-text-primary")}>{x.label}</button>
        ))}
      </div>
      {!ready ? <p className="text-sm text-text-secondary">Loading the catalogue.</p> : list.length === 0 ? (
        <Card><EmptyState icon={Sparkles} title="No models match" description="Try another filter." /></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2" data-testid="catalogue-grid">
          {list.map(({ model: m }) => (
            <Card key={m.id}>
              <CardBody className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-text-tertiary">{m.vendor} · {m.family}</div>
                    <Link href={`/models/catalogue/${m.id}`} className="text-base font-semibold text-text-primary hover:underline">{m.name}</Link>
                  </div>
                  <ModelBadges m={m} />
                </div>
                <p className="text-sm text-text-secondary">{m.summary}</p>
                <KeyFacts m={m} />
                <ul className="space-y-2 border-t border-border pt-3">{m.routes.map((r) => <RouteLine key={r.id} r={r} />)}</ul>
                <Link href={`/models/catalogue/${m.id}`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-text-primary hover:underline">How to use it <ArrowRight size={14} /></Link>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
      <p className="text-xs text-text-tertiary max-w-3xl">Each entry names the pages its facts came from and the date they were last checked. The platform team keeps the catalogue current, so a new vendor model can appear here without a new release of tok∑ner.</p>
    </div>
  );
}
