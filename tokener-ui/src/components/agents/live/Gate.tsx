"use client";

import { Loader2, ServerCrash } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { reloadAgents, useAgentsStatus } from "@/lib/agents/live/store";

/** Holds the connected Agent OS screens back until the registry has loaded, and says plainly when it could not. */
export function LiveGate({ children }: { children: React.ReactNode }) {
  const st = useAgentsStatus();
  if (st.phase === "error") return (
    <Card><EmptyState icon={ServerCrash} title="Agent OS could not be reached" description={st.error ?? "Try again in a moment."} action={<Button onClick={reloadAgents}>Try again</Button>} /></Card>
  );
  if (st.phase !== "ready") return (
    <><PageHeader title="Agent OS" description="Loading your agents." /><div className="py-16 grid place-items-center text-text-tertiary" role="status" aria-label="Loading"><Loader2 className="animate-spin" size={20} /></div></>
  );
  return <>{children}</>;
}

/** The note on a screen that is not connected to the service yet, in a signed-in workspace. */
export function NotConnected({ title, description, what }: { title: string; description: string; what: string }) {
  return (
    <><PageHeader title={title} description={description} />
      <Card><EmptyState icon={ServerCrash} title="Not connected to your workspace yet" description={`${what} The sample workspace shows how this screen will look.`} /></Card></>
  );
}
