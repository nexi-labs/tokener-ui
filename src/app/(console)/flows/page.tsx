import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { Pipeline } from "@/components/flow/Pipeline";
import { FailoverGraph } from "@/components/flow/FailoverGraph";
import { BurnFlow } from "@/components/flow/BurnFlow";
import {
  KeyRound, ShieldCheck, FileSearch, Calculator, Wallet, Route, Receipt,
  ScanLine, FileText, Eraser, Boxes, Database, ListChecks, Scale,
} from "lucide-react";

export default function FlowsPage() {
  return (
    <>
      <PageHeader
        title="Request Flows"
        description="How a single AI request is authenticated, governed, routed, metered, and billed. Every stage is configurable from this console."
      />

      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader title="Request lifecycle" subtitle="Data plane path, in order. A rejection at any gate returns a typed error and writes an audit event." />
          <CardBody>
            <Pipeline
              steps={[
                { title: "Authenticate", detail: "API key or service account JWT", icon: KeyRound, reject: "401 invalid_key" },
                { title: "Normalize files", detail: "Parse once into a CAD", icon: FileSearch, reject: "415 unsupported_type" },
                { title: "Estimate", detail: "Tokens and cost before the call", icon: Calculator },
                { title: "Policy", detail: "Allow, deny, or rewrite", icon: ShieldCheck, reject: "403 policy_denied" },
                { title: "Budget and quota", detail: "Reserve spend, check rate", icon: Wallet, reject: "429 budget_exceeded" },
                { title: "Route", detail: "Pick provider, fail over", icon: Route },
                { title: "Meter and bill", detail: "Event to Kafka, ledger", icon: Receipt, tone: "accent" },
              ]}
              dense
            />
          </CardBody>
        </Card>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <Card>
            <CardHeader title="Policy evaluation" subtitle="Rules run in priority order. First deny wins." />
            <CardBody>
              <Pipeline
                steps={[
                  { title: "Match scope", detail: "org, tenant, project, app", icon: Boxes },
                  { title: "Evaluate rules", detail: "model, region, content, size", icon: ListChecks, reject: "deny" },
                  { title: "Apply effect", detail: "allow, rewrite, redact", icon: Scale, tone: "accent" },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Document pipeline" subtitle="Each unique file is processed once, then cached by SHA-256." />
            <CardBody>
              <Pipeline
                steps={[
                  { title: "Scan", detail: "Type check, malware", icon: ScanLine, reject: "quarantine" },
                  { title: "Extract and OCR", detail: "Text, tables, pages", icon: FileText },
                  { title: "Redact PII", detail: "Mask before storage", icon: Eraser },
                  { title: "Embed", detail: "Chunk for retrieval", icon: Database, tone: "accent" },
                ]}
                dense
              />
            </CardBody>
          </Card>
        </div>

        <Card>
          <CardHeader title="Provider failover routing" subtitle="Requests walk the priority list. Open circuits are skipped until a probe succeeds." />
          <CardBody>
            <FailoverGraph />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Budget burn ladder" subtitle="Example: project recsys, monthly cost budget of $5,000." />
          <CardBody>
            <BurnFlow pct={68} warnAt={50} throttleAt={80} blockAt={100} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Where each stage is configured" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            {[
              ["Policy Builder", "/policies"],
              ["Document Policies", "/document-policies"],
              ["Budget Management", "/budgets"],
              ["Provider Registry", "/providers"],
            ].map(([label, href]) => (
              <a key={href} href={href} className="rounded-md border border-border px-3.5 py-3 hover:bg-surface-subtle transition-colors">
                <div className="font-medium text-text-primary">{label}</div>
                <div className="text-xs text-text-tertiary font-mono mt-0.5">{href}</div>
              </a>
            ))}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
