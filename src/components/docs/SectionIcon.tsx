import { Activity, Bot, Brain, Building2, Code2, Cog, Droplets, FlaskConical, Rocket, Server, ShieldCheck, type LucideIcon } from "lucide-react";
import type { SectionOverview } from "@/lib/docs/overviews";

const MAP: Record<SectionOverview["icon"], LucideIcon> = { rocket: Rocket, shield: ShieldCheck, bot: Bot, brain: Brain, flask: FlaskConical, filter: Droplets, server: Server, activity: Activity, building: Building2, code: Code2, cog: Cog };

export function SectionIcon({ name, size = 18, className }: { name: SectionOverview["icon"]; size?: number; className?: string }) {
  const I = MAP[name];
  return <I size={size} strokeWidth={1.6} className={className} aria-hidden />;
}
