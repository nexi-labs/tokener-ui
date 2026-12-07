"use client";

import { useState } from "react";
import clsx from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProductVisibility } from "@/components/platform/ProductVisibility";
import { useShell } from "@/components/shell/ShellContext";
import { EmptyState } from "@/components/ui/EmptyState";
import { Lock } from "lucide-react";

const FLAGS = [
  { key: "flink-anomaly-detection", enabled: false, rollout: "0%", description: "ML-based anomaly detection " },
  { key: "visual-policy-builder", enabled: true, rollout: "100%", description: "Form-based Policy Builder UI" },
  { key: "byok-credentials", enabled: true, rollout: "35%", description: "Bring Your Own Key provider credentials" },
  { key: "multi-region-active-write", enabled: false, rollout: "0%", description: "Active-active write path " },
];

type Tab = "visibility" | "rollout";

export default function FeatureFlagsPage() {
  const { role } = useShell();
  const [tab, setTab] = useState<Tab>("visibility");
  if (role !== "operator") {
    return (
      <>
        <PageHeader title="Feature Flags" description="Platform operators control what is shown." />
        <Card><EmptyState icon={Lock} title="Only platform operators can change this" description="Which products and features are shown is decided by the people who run the platform." /></Card>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Feature Flags" description="Control what customers and visitors can see, and roll out work in progress." />
      <div className="flex gap-1 border-b border-border mb-5" role="tablist">
        {([["visibility", "Product visibility"], ["rollout", "Rollout flags"]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={clsx("px-3.5 py-2 text-sm font-medium -mb-px border-b-2", tab === id ? "border-accent-500 text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary")}>{label}</button>
        ))}
      </div>

      {tab === "visibility" && <ProductVisibility />}

      {tab === "rollout" && (
        <>
          <p className="text-sm text-text-secondary mb-3 max-w-3xl">Cluster-wide rollout controls for in-progress capabilities. <Badge tone="neutral">Sample</Badge> These four flags are examples and are not read from the platform yet.</p>
          <Card>
            <div className="divide-y divide-border">
              {FLAGS.map((f) => (
                <div key={f.key} className="flex items-center justify-between px-5 py-4">
                  <div>
                    <div className="font-mono text-sm font-medium text-text-primary">{f.key}</div>
                    <div className="text-xs text-text-tertiary mt-0.5">{f.description}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-text-tertiary tabular-nums">{f.rollout}</span>
                    <div className={`h-5 w-9 rounded-full flex items-center px-0.5 ${f.enabled ? "bg-accent-500 justify-end" : "bg-surface-muted justify-start"}`}><div className="h-4 w-4 rounded-full bg-surface shadow-sm" /></div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
