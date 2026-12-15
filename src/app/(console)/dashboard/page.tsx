import { SampleGate } from "@/components/gateway/SampleGate";
import { PageHeader } from "@/components/ui/PageHeader";
import { Overview } from "@/components/dashboard/Overview";
import { InfraSkyline } from "@/components/site/hw/InfraSkyline";
import { HeroField } from "@/components/site/HeroField";

const DESCRIPTION = "How the whole platform is doing: spend, the gateway, your agents, governance, models and data, with what needs you first.";

export default function DashboardPage() {
  return (
    <SampleGate title="Dashboard" description={DESCRIPTION}>
      {/* the site's own pattern: the dotted field that follows the pointer (and drifts by itself), over the skyline of racks and checkpoints */}
      <div className="tok-site relative mb-6 overflow-hidden rounded-xl border border-border bg-surface px-5 pt-5 pb-[136px]">
        <HeroField spots={[{ x: 0.9, y: 0.3, k: 0.8 }, { x: 0.72, y: 0.1, k: 0.45 }]} />
        <div aria-hidden className="absolute inset-x-0 bottom-0"><InfraSkyline tone="light" seed={8} /></div>
        <div className="relative [&>div]:!mb-0"><PageHeader title="Dashboard" description={DESCRIPTION} /></div>
      </div>
      <Overview />
    </SampleGate>
  );
}
