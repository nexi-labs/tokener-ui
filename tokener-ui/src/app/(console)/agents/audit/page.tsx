"use client";

import { ScrollText } from "lucide-react";
import { AuditTable } from "@/components/agents/live/Audit";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAgentsLive } from "@/lib/agents/live/store";

/** The trail of changes to agents and how they run. It exists only in a signed-in workspace: the sample workspace records nothing. */
export default function AgentAudit() {
  const live = useAgentsLive();
  return (
    <div>
      <PageHeader title="Audit trail" description="Every change to an agent and to how it runs: who made it, what changed and why. Entries cannot be edited." />
      {live ? <AuditTable /> : <Card><EmptyState icon={ScrollText} title="Only in a signed-in workspace" description="The sample workspace records nothing, so there is no trail to show. In your own workspace every registration, switch and suspension is written here." /></Card>}
    </div>
  );
}
