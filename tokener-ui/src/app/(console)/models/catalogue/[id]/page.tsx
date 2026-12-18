"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CheckCircle2, ExternalLink, Info, Server } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Kpi, Notice } from "@/components/mlops/ui";
import { Back, SampleTag } from "@/components/gateway/bits";
import { ModelBadges, SupportPill } from "@/components/gateway/CatalogueBits";
import { useShell } from "@/components/shell/ShellContext";
import { useProviders } from "@/lib/gateway/useProviders";
import { CAPABILITY_LABEL, daysSince, price, stale, tokens, useCatalogue, type CatalogModel, type CatalogRoute } from "@/lib/gateway/catalogue";

/** What a person does for a route, written from the route itself so a new catalogue entry needs no new page. */
function steps(r: CatalogRoute, m: CatalogModel): string[] {
  if (r.gateway !== "supported") return [];
  if (r.provider === "bedrock-key") return [
    "In the Amazon Bedrock console, create a long-term API key. A key is the quickest start. It is sent as a bearer token and stored only as a reference.",
    "Register Amazon Bedrock (API key) here and choose an AWS region. The model id is filled in for you.",
    `Send requests to ${r.modelId}. Add it to an alias such as fast-reasoning, ahead of your current model or as a small weighted share, to try it on real traffic.`,
  ];
  return [
    `Download the weights from ${r.endpoint?.replace("https://", "")} and accept the licence below.`,
    "Serve them with an inference engine that supports the model, on hardware you control. Amazon publishes no sizing in the pages checked, so confirm it before you order GPUs.",
    "Register the server here as an OpenAI-compatible endpoint. Requests then go to your servers and never leave your network.",
  ];
}

export default function CatalogueModelPage() {
  const { id } = useParams<{ id: string }>();
  const { models, ready } = useCatalogue();
  const { all } = useProviders();
  const { role } = useShell();
  const v = models.find((x) => x.model.id === id);
  if (!v) return ready ? <div className="p-8 text-sm text-text-secondary">This model is not in the catalogue. <Link className="underline" href="/models/catalogue">Back to the catalogue</Link></div> : null;
  const m = v.model;
  const age = daysSince(m.verifiedOn);
  return (
    <div className="space-y-5">
      <Back href="/models/catalogue" label="Model Catalogue" />
      <PageHeader title={m.name} description={`${m.vendor} · ${m.family}. ${m.summary}`}
        action={role === "operator" ? <Link href={`/platform/model-catalogue?edit=${m.id}`}><Button variant="secondary">Edit entry</Button></Link> : undefined} />
      <div className="flex items-center gap-3"><ModelBadges m={m} /><SampleTag /></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Context window" value={tokens(m.contextTokens)} sub="Tokens in one request" />
        <Kpi label="Longest answer" value={tokens(m.maxOutputTokens)} sub="Tokens out" />
        <Kpi label="Takes in" value={m.inputs.join(", ")} sub={`Produces ${m.outputs.join(", ")}`} />
        <Kpi label="Released" value={m.released} sub={m.status === "ga" ? "Generally available" : m.status === "preview" ? "Preview" : "Retired"} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {m.capabilities.map((c) => <span key={c} className="text-[11px] px-1.5 py-0.5 rounded bg-surface-muted text-text-secondary">{CAPABILITY_LABEL[c] ?? c}</span>)}
      </div>

      <section className="space-y-3" aria-label="Ways to use it">
        <h2 className="text-sm font-semibold text-text-primary">Ways to use it</h2>
        {m.routes.map((r) => {
          const connected = r.provider ? all.filter((p) => "specId" in p && p.specId === r.provider) : [];
          const href = r.provider ? `/providers/new?kind=${r.provider}${r.modelId ? `&model=${encodeURIComponent(r.modelId)}` : ""}` : "/providers/new";
          const how = steps(r, m);
          return (
            <Card key={r.id}>
              <CardHeader title={r.label} subtitle={`${r.kind === "managed" ? "Run by the vendor or a cloud" : "You run it"} · ${r.api}`} action={<SupportPill s={r.gateway} />} />
              <CardBody className="space-y-3">
                <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-[9rem_1fr]">
                  {r.modelId && (<><dt className="text-text-tertiary">Model id</dt><dd className="font-mono text-xs break-all">{r.modelId}</dd></>)}
                  <dt className="text-text-tertiary">Price</dt><dd>{price(r) ?? (r.kind === "self_hosted" ? "No per-token fee. You pay for the hardware." : "Not stated on the vendor's page. Check their pricing page.")}</dd>
                  {r.price?.basis && (<><dt className="text-text-tertiary">Price basis</dt><dd className="text-text-secondary">{r.price.basis}</dd></>)}
                  {r.regions && (<><dt className="text-text-tertiary">Where</dt><dd className="text-text-secondary">{r.regions}</dd></>)}
                </dl>
                {r.gatewayNote && <Notice tone={r.gateway === "supported" ? "info" : "warn"} title={r.gateway === "supported" ? "How the gateway reaches it" : "Why it is not available yet"}>{r.gatewayNote}</Notice>}
                {how.length > 0 && (
                  <ol className="list-decimal pl-5 space-y-1.5 text-[13px] text-text-secondary">{how.map((s, i) => <li key={i}>{s}</li>)}</ol>
                )}
                {r.gateway === "supported" && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {connected.length > 0 ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-status-healthy"><CheckCircle2 size={15} /> Connected as {connected[0].name}</span>
                        <Link href={`/providers/${connected[0].id}`}><Button variant="secondary">Open provider <ArrowRight size={14} /></Button></Link>
                      </>
                    ) : (
                      <Link href={href}><Button variant="primary">{r.kind === "managed" ? "Connect and test" : "Register your server"} <ArrowRight size={14} /></Button></Link>
                    )}
                    {r.kind === "self_hosted" && <Link href="/mlops/deployments/new"><Button variant="secondary"><Server size={14} /> Deploy on your GPUs</Button></Link>}
                  </div>
                )}
              </CardBody>
            </Card>
          );
        })}
      </section>

      {m.openWeight && m.license && (
        <Card>
          <CardHeader title="Licence" subtitle={m.license.name} action={m.license.url ? <a className="inline-flex items-center gap-1 text-xs underline" href={m.license.url} target="_blank" rel="noreferrer">Read it <ExternalLink size={12} /></a> : undefined} />
          <CardBody className="text-[13px] text-text-secondary">{m.license.terms}</CardBody>
        </Card>
      )}

      {m.note && <Notice tone="info" title="Worth knowing">{m.note}</Notice>}

      <Card>
        <CardHeader title="Where these facts come from" subtitle={`Last checked ${m.verifiedOn}${age > 0 ? `, ${age} day${age === 1 ? "" : "s"} ago` : ""}`} />
        <CardBody className="space-y-2">
          {stale(m) && <Notice tone="warn" title="These facts may be out of date">They were last checked more than 90 days ago. Confirm them with the vendor before you rely on them.</Notice>}
          <ul className="space-y-1.5 text-[13px]">
            {m.sources.map((s) => <li key={s.url}><a className="inline-flex items-center gap-1.5 underline" href={s.url} target="_blank" rel="noreferrer"><Info size={12} className="shrink-0" />{s.title}</a></li>)}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
