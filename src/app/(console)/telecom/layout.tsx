"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { SampleGate } from "@/components/gateway/SampleGate";
import { Toaster } from "@/components/mlops/ui";
import { resetAgents } from "@/lib/agents/store";
import { resetTelecom } from "@/lib/telecom/store";
import { TELECOM_HUB } from "@/lib/telecom/hub";
import { toast } from "@/lib/mlops/toast";

const TELECOM_TABS = [
  { label: "Overview", href: "/telecom" },
  { label: "Deploy an agent", href: "/telecom/deploy" },
  { label: "Sites", href: "/telecom/sites" },
  { label: "Gateway", href: "/telecom/gateway" },
];

export default function TelecomLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <SampleGate title={TELECOM_HUB} description="Deploy AI agents next to telecom systems, read-only, with every call to those systems going through one gateway.">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={`${TELECOM_HUB} sections`} className="flex flex-wrap gap-x-0.5 gap-y-1">
            {TELECOM_TABS.map((t) => {
              const on = pathname === t.href;
              return (
                <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
                  className={clsx("h-8 px-2.5 inline-flex items-center rounded-md text-[13px] font-medium whitespace-nowrap transition-colors", on ? "bg-emph text-on-emph" : "text-text-secondary hover:bg-surface-muted hover:text-text-primary")}>
                  {t.label}
                </Link>
              );
            })}
          </nav>
          <button onClick={() => { resetTelecom(); resetAgents(); toast("Sample data reset to the seeded state", "info"); }} className="h-8 px-2 inline-flex items-center gap-1.5 rounded-md hover:bg-surface-muted text-text-secondary text-xs">
            <RotateCcw size={13} /> Reset sample data
          </button>
        </div>
        {children}
      </div>
      <Toaster />
    </SampleGate>
  );
}
