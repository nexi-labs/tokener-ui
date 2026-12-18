import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SECTIONS } from "@/lib/docs/registry";
import { DocsSearch } from "@/components/docs/DocsSearch";
import { InfraSkyline } from "@/components/site/hw/InfraSkyline";
import { HeroField } from "@/components/site/HeroField";
import { RackScene } from "@/components/site/hw/RackScene";
import { ChipBadge, HW_ICONS, type HwName } from "@/components/site/hw/icons";

const SECTION_ICON: Record<string, HwName> = {
  start: "rack", governance: "chip", agents: "agent", models: "model", crucible: "tensor", refinery: "hbm",
  mlops: "gpu", observability: "attention", organization: "cluster", developer: "server", platform: "bolt",
};

export const metadata = { title: "Documentation" };

const START: [string, string, string][] = [
  ["Make your first request", "Send a call through the gateway and see it in the ledger.", "/docs/start/first-request"],
  ["Take the console tour", "Where everything is, and what each role can do.", "/docs/start/console-tour"],
  ["Learn the concepts", "Organizations, tenants, policies, budgets and the ledger in one page.", "/docs/start/concepts"],
];

export default function DocsHome() {
  const pages = SECTIONS.reduce((n, s) => n + s.pages.length, 0);
  return (
    <div className="px-4 sm:px-8 lg:px-12 py-10 lg:py-14 max-w-[1180px]">
      <div className="relative grid lg:grid-cols-[1fr_0.9fr] gap-8 items-center">
        <HeroField spots={[{ x: 0.8, y: 0.35, k: 0.7 }, { x: 0.5, y: 0.04, k: 0.4 }]} />
        <div className="relative">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-700 mb-4">Documentation</p>
        <h1 className="text-[2.4rem] sm:text-[3rem] leading-[1.06] font-semibold tracking-[-0.03em] text-text-primary max-w-[18ch]">How to use every part of tok∑ner</h1>
        <p className="text-lg leading-relaxed text-text-secondary mt-4 max-w-[58ch]">{pages} guides, each with screenshots of the console, diagrams of how the feature works and, where it helps, something to try. The screenshots use a sample workspace and the sample user James Doe.</p>
        <div className="mt-7 max-w-xl"><DocsSearch large /></div>
        </div>
        <RackScene interactive={false} className="relative hidden lg:block w-full max-w-[470px] mx-auto" />
      </div>
      <div aria-hidden className="relative mt-10 h-[104px] overflow-hidden rounded-xl border border-border bg-surface-subtle">
        <div className="absolute inset-x-0 bottom-0"><InfraSkyline tone="light" seed={2} /></div>
      </div>

      <h2 className="text-sm font-semibold text-text-primary mt-12 mb-3">Start here</h2>
      <div className="grid sm:grid-cols-3 gap-3">
        {START.map(([t, b, h]) => (
          <Link key={h} href={h} className="group rounded-xl border border-border p-4 hover:border-accent-600/60 hover:bg-surface-subtle transition-colors">
            <div className="text-sm font-semibold text-text-primary flex items-center justify-between gap-2">{t}<ArrowRight size={15} className="text-text-tertiary group-hover:text-accent-700 transition-transform group-hover:translate-x-0.5" aria-hidden /></div>
            <p className="text-[13px] text-text-secondary mt-1 leading-relaxed">{b}</p>
          </Link>
        ))}
      </div>

      <h2 className="text-sm font-semibold text-text-primary mt-12 mb-3">Browse by area</h2>
      <div className="grid md:grid-cols-2 gap-4">
        {SECTIONS.map((s) => (
          <section key={s.id} className="rounded-xl border border-border p-5">
            <div className="flex items-center gap-3">
              {(() => { const Icon = HW_ICONS[SECTION_ICON[s.id] ?? "server"]; return <ChipBadge size={40} tone="light"><Icon size={18} /></ChipBadge>; })()}
              <h3 className="text-base font-semibold text-text-primary">{s.title}</h3>
            </div>
            <p className="text-[13px] text-text-secondary mt-1 leading-relaxed">{s.blurb}</p>
            <ul className="list-none m-0 p-0 mt-3 space-y-1">
              {s.pages.slice(0, 6).map((p) => <li key={p.slug}><Link href={`/docs/${s.id}/${p.slug}`} className="text-[13px] text-ink-800 hover:underline decoration-accent-600 underline-offset-[3px]">{p.title}</Link></li>)}
              {s.pages.length > 6 && <li><Link href={`/docs/${s.id}/${s.pages[0].slug}`} className="text-[13px] text-text-tertiary hover:text-text-primary">and {s.pages.length - 6} more</Link></li>}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
