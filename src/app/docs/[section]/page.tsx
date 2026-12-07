import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SECTIONS } from "@/lib/docs/registry";
import { OVERVIEWS } from "@/lib/docs/overviews";
import { Blocks } from "@/components/docs/Blocks";
import { SectionIcon } from "@/components/docs/SectionIcon";

export const dynamicParams = false;
export function generateStaticParams() { return SECTIONS.map((s) => ({ section: s.id })); }

type P = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: P) {
  const { section } = await params; const s = SECTIONS.find((x) => x.id === section);
  return s ? { title: s.title, description: OVERVIEWS[s.id]?.tagline ?? s.blurb } : {};
}

export default async function SectionPage({ params }: P) {
  const { section } = await params;
  const s = SECTIONS.find((x) => x.id === section);
  if (!s) notFound();
  const o = OVERVIEWS[s.id];
  const idx = SECTIONS.findIndex((x) => x.id === s.id), next = SECTIONS[idx + 1];
  return (
    <div className="px-5 sm:px-8 lg:px-12 py-10 lg:py-14 max-w-[1100px]">
      <nav aria-label="Breadcrumb" className="text-xs text-text-tertiary mb-5"><Link href="/docs" className="hover:text-text-primary">Documentation</Link> <span aria-hidden>/</span> {s.title}</nav>
      <div className="flex items-start gap-4">
        {o && <span className="mt-2 h-12 w-12 shrink-0 rounded-xl bg-ink-800 text-accent-500 grid place-items-center"><SectionIcon name={o.icon} size={22} /></span>}
        <div>
          <h1 className="font-canela text-[2.4rem] sm:text-[3.2rem] leading-[1.05] font-light tracking-[-0.015em] text-text-primary">{s.title}</h1>
          <p className="text-lg leading-relaxed text-text-secondary mt-3 max-w-[60ch]">{o?.intro ?? s.blurb}</p>
        </div>
      </div>

      {o && <div className="mt-8"><Blocks blocks={o.blocks} /></div>}

      <h2 className="font-canela text-[1.9rem] font-light tracking-[-0.01em] text-text-primary mt-14 mb-4 pt-2 border-t border-border">In this section</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        {s.pages.map((p) => (
          <Link key={p.slug} href={`/docs/${s.id}/${p.slug}`} className="group rounded-xl border border-border bg-surface p-4 hover:border-accent-600/60 hover:bg-surface-subtle transition-colors">
            <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-text-primary">{p.title}</span><ArrowUpRight size={15} className="text-text-tertiary group-hover:text-accent-700 shrink-0" aria-hidden /></div>
            <p className="text-[13px] text-text-secondary mt-1 leading-relaxed line-clamp-3">{p.summary}</p>
          </Link>
        ))}
      </div>

      {o && o.related.length > 0 && (
        <>
          <h2 className="font-canela text-[1.9rem] font-light tracking-[-0.01em] text-text-primary mt-14 mb-4 pt-2 border-t border-border">Related</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {o.related.map((r) => (
              <Link key={r.href} href={r.href} className="group rounded-xl border border-border bg-surface p-4 hover:border-accent-600/60 transition-colors">
                <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-text-primary">{r.title}</span><ArrowRight size={15} className="text-text-tertiary group-hover:text-accent-700" aria-hidden /></div>
                <p className="text-[13px] text-text-secondary mt-1">{r.body}</p>
              </Link>
            ))}
          </div>
        </>
      )}
      {next && <p className="mt-12 text-sm text-text-secondary">Next area: <Link href={`/docs/${next.id}`} className="font-semibold text-text-primary hover:underline decoration-accent-600 underline-offset-[3px]">{next.title}</Link></p>}
    </div>
  );
}
