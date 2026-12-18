"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { AGENT_PAGES, agentTabs } from "@/lib/nav";
import { SampleGate } from "@/components/gateway/SampleGate";
import { Toaster } from "@/components/mlops/ui";
import { resetAgents } from "@/lib/agents/store";
import { resetDurable } from "@/lib/agents/durable-store";
import { loadSim } from "@/lib/agents/loadsim";
import { AutoSwitchDriver } from "@/components/agents/AutoSwitchDriver";
import { toast } from "@/lib/mlops/toast";
import { useAuth } from "@/lib/auth/AuthProvider";
import { LiveGate, NotConnected } from "@/components/agents/live/Gate";

const TITLE = "Agent OS";
const DESCRIPTION = "Register, build, connect and govern AI agents: who owns each one, what it can reach, what it costs and what it did.";

/** The pages the Agent OS service backs in a signed-in workspace. The rest read the sample store only, so a signed-in workspace says they are not connected rather than showing invented figures. */
const LIVE_HREFS = ["/agents", "/agents/registry", "/agents/networks", "/agents/mesh", "/agents/constellation", "/agents/approvals", "/agents/context", "/agents/traces", "/agents/conductor", "/agents/evals", "/agents/forge", "/agents/audit"];

/** Agent OS reads the agent registry from the service in a signed-in workspace and the sample store in the demo. */
export default function AgentsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(); const { status } = useAuth();
  if (status === "session") return <LiveAgents pathname={pathname}>{children}</LiveAgents>;
  const active = [...AGENT_PAGES].sort((a, b) => b.href.length - a.href.length).find((p) => pathname === p.href || pathname.startsWith(p.href + "/"));
  return (
    <SampleGate title={TITLE} description={DESCRIPTION}>
      <div className="space-y-6">
        <AutoSwitchDriver />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Agent OS sections" className="flex flex-wrap gap-x-0.5 gap-y-1">
            {agentTabs(active?.href).map((p) => {
              const on = active?.href === p.href;
              return (
                <Link key={p.href} href={p.href} aria-current={on ? "page" : undefined}
                  className={clsx("h-8 px-2.5 inline-flex items-center rounded-md text-[13px] font-medium whitespace-nowrap transition-colors", on ? "bg-emph text-on-emph" : "text-text-secondary hover:bg-surface-muted hover:text-text-primary")}>
                  {p.label}
                </Link>
              );
            })}
          </nav>
          <button onClick={() => { resetAgents(); resetDurable(); loadSim.reset(); toast("Sample data reset to the seeded state", "info"); }} className="h-8 px-2 inline-flex items-center gap-1.5 rounded-md hover:bg-surface-muted text-text-secondary text-xs">
            <RotateCcw size={13} /> Reset sample data
          </button>
        </div>
        {children}
      </div>
      <Toaster />
    </SampleGate>
  );
}

function LiveAgents({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const here = [...AGENT_PAGES].sort((a, b) => b.href.length - a.href.length).find((p) => pathname === p.href || pathname.startsWith(p.href + "/"));
  const audit = pathname === "/agents/audit";
  const connected = pathname === "/agents" || pathname.startsWith("/agents/registry") || pathname === "/agents/networks" || pathname.startsWith("/agents/mesh") || pathname === "/agents/constellation" || pathname === "/agents/approvals" || pathname === "/agents/context" || pathname.startsWith("/agents/traces") || pathname === "/agents/conductor" || audit || pathname === "/agents/evals" || pathname.startsWith("/agents/forge");
  return (
    <>
      <div className="space-y-6">
        <nav aria-label="Agent OS sections" className="flex flex-wrap gap-x-0.5 gap-y-1">
          {agentTabs(here?.href).map((p) => {
            const on = here?.href === p.href; const backed = LIVE_HREFS.includes(p.href);
            return (
              <Link key={p.href} href={p.href} aria-current={on ? "page" : undefined}
                className={clsx("h-8 px-2.5 inline-flex items-center rounded-md text-[13px] font-medium whitespace-nowrap transition-colors", on ? "bg-emph text-on-emph" : backed ? "text-text-secondary hover:bg-surface-muted hover:text-text-primary" : "text-text-tertiary hover:bg-surface-muted")}>
                {p.label}
              </Link>
            );
          })}
        </nav>
        {connected ? <LiveGate>{children}</LiveGate> : <NotConnected title={here?.label ?? "Agent OS"} description={DESCRIPTION} what="This screen does not read from the Agent OS service yet, so it shows nothing rather than example figures." />}
      </div>
      <Toaster />
    </>
  );
}
