"use client";

import { Badge } from "@/components/ui/Badge";
import { SUPPORT_LABEL, SUPPORT_TONE, isNew, tokens, price, type CatalogModel, type CatalogRoute } from "@/lib/gateway/catalogue";

export const SupportPill = ({ s }: { s: CatalogRoute["gateway"] }) => <Badge tone={SUPPORT_TONE[s]}>{SUPPORT_LABEL[s]}</Badge>;

export function ModelBadges({ m }: { m: CatalogModel }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {isNew(m) && <Badge tone="info">New</Badge>}
      {m.status === "preview" && <Badge tone="degraded">Preview</Badge>}
      {m.openWeight && <Badge tone="neutral">Open weight</Badge>}
      {m.status === "retired" && <Badge tone="down">Retired</Badge>}
    </div>
  );
}

/** The facts people compare first, in one line. */
export function KeyFacts({ m }: { m: CatalogModel }) {
  const io = `${m.inputs.join(", ")} in, ${m.outputs.join(", ")} out`;
  return <p className="text-xs text-text-secondary">Context {tokens(m.contextTokens)} · Output {tokens(m.maxOutputTokens)} · {io}</p>;
}

export function RouteLine({ r }: { r: CatalogRoute }) {
  return (
    <li className="flex items-start justify-between gap-3 text-[13px]">
      <div className="min-w-0">
        <div className="text-text-primary">{r.label}</div>
        <div className="text-xs text-text-tertiary">{price(r) ?? (r.kind === "self_hosted" ? "Your hardware, no per-token fee" : "Price is on the vendor's page")}</div>
      </div>
      <SupportPill s={r.gateway} />
    </li>
  );
}
