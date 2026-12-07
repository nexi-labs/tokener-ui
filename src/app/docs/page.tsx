import Link from "next/link";
import { ArrowRight, ArrowUpRight, Compass, Layers, Rocket } from "lucide-react";
import { ALL, SECTIONS } from "@/lib/docs/registry";
import { OVERVIEWS } from "@/lib/docs/overviews";
import { DocsSearch } from "@/components/docs/DocsSearch";
import { SectionIcon } from "@/components/docs/SectionIcon";
import { Blocks } from "@/components/docs/Blocks";

export const metadata = { title: "Documentation" };

const START = [
  { icon: Rocket, title: "Make your first request", body: "Create a key, call the gateway with the client you already use, and find the call in the console.", href: "/docs/start/first-request" },
  { icon: Layers, title: "Learn the concepts", body: "Organizations, tenants, policies, budgets and the ledger in one page.", href: "/docs/start/concepts" },
  { icon: Compass, title: "Take the console tour", body: "Where everything is, and what each role can do.", href: "/docs/start/console-tour" },
] as const;

const POPULAR: [string, string][] = [
  ["/docs/governance/budgets", "Put a ceiling on spend"], ["/docs/governance/policy-studio", "Build a policy on a canvas"], ["/docs/agents/approvals", "Make an agent ask a person"],
  ["/docs/observability/request-trace", "Follow one request stage by stage"], ["/docs/models/providers", "Connect a model provider"], ["/docs/developer/api-reference", "Read the API reference"],
];

const CODE = `curl $OPENAI_BASE_URL/chat/completions \\
  -H "Authorization: Bearer $TOKENER_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"chat-default","messages":[{"role":"user","content":"Hello"}]}'`;

export default function DocsHome() {
  const titleOf = (href: string) => ALL.find((x) => x.href === href)?.page.title;
  return (
    <div className="px-5 sm:px-8 lg:px-12 py-12 lg:py-16 max-w-[1180px]">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-700 mb-4">Documentation</p>
      <h1 className="font-canela text-[2.8rem] sm:text-[4rem] leading-[1.02] font-light tracking-[-0.02em] text-text-primary max-w-[16ch]">Run AI under control</h1>
      <p className="text-lg leading-relaxed text-text-secondary mt-5 max-w-[60ch]">Guides for every part of tok∑ner, with diagrams of how each feature works, screenshots of the console and things to try. The screenshots use a sample workspace.</p>
      <div className="mt-8 max-w-xl"><DocsSearch large /></div>

      <div className="mt-12 grid md:grid-cols-3 gap-3">
        {START.map((s) => (
          <Link key={s.href} href={s.href} className="group rounded-xl border border-border bg-surface p-5 hover:border-accent-600/60 hover:bg-surface-subtle transition-colors">
            <span className="h-9 w-9 rounded-lg bg-ink-800 text-accent-500 grid place-items-center"><s.icon size={17} strokeWidth={1.6} aria-hidden /></span>
            <div className="mt-4 text-[15px] font-semibold text-text-primary flex items-center justify-between gap-2">{s.title}<ArrowRight size={15} className="text-text-tertiary group-hover:text-accent-700 transition-transform group-hover:translate-x-0.5" aria-hidden /></div>
            <p className="text-[13px] text-text-secondary mt-1.5 leading-relaxed">{s.body}</p>
          </Link>
        ))}
      </div>

      <h2 className="font-canela text-[2rem] font-light tracking-[-0.01em] text-text-primary mt-16 mb-2">Where tok∑ner sits</h2>
      <p className="text-[15px] text-text-secondary max-w-[62ch]">Everything that calls AI on one side, everything that provides it on the other, and one control plane in the middle. Hover a card to follow its link.</p>
      <Blocks blocks={OVERVIEWS.start.blocks.filter((b) => b.t === "hub")} />

      <h2 className="font-canela text-[2rem] font-light tracking-[-0.01em] text-text-primary mt-16 mb-5">Products and guides</h2>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {SECTIONS.map((s) => {
          const o = OVERVIEWS[s.id];
          return (
            <section key={s.id} className="group rounded-xl border border-border bg-surface p-5 flex flex-col hover:border-accent-600/60 transition-colors">
              <div className="flex items-start gap-3">
                {o && <span className="h-10 w-10 shrink-0 rounded-lg bg-ink-800 text-accent-500 grid place-items-center"><SectionIcon name={o.icon} size={19} /></span>}
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-text-primary leading-snug"><Link href={`/docs/${s.id}`} className="hover:underline decoration-accent-600 underline-offset-[3px]">{s.title}</Link></h3>
                  <p className="text-[13px] text-text-secondary mt-1 leading-relaxed">{o?.tagline ?? s.blurb}</p>
                </div>
              </div>
              <ul className="list-none m-0 p-0 mt-4 space-y-1.5 flex-1">
                {s.pages.slice(0, 4).map((p) => <li key={p.slug}><Link href={`/docs/${s.id}/${p.slug}`} className="text-[13px] text-ink-800 hover:underline decoration-accent-600 underline-offset-[3px]">{p.title}</Link></li>)}
              </ul>
              <Link href={`/docs/${s.id}`} className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent-700 hover:text-ink-800">{s.pages.length} guides and an overview<ArrowRight size={13} aria-hidden /></Link>
            </section>
          );
        })}
      </div>

      <div className="mt-16 grid lg:grid-cols-2 gap-5 items-start">
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="font-canela text-[1.7rem] font-light tracking-[-0.01em] text-text-primary">Popular guides</h2>
          <ul className="list-none m-0 p-0 mt-4 divide-y divide-border">
            {POPULAR.map(([h, label]) => (
              <li key={h}><Link href={h} className="group flex items-center justify-between gap-3 py-2.5 text-[14px] text-text-primary hover:text-accent-700"><span>{label}<span className="block text-xs text-text-tertiary">{titleOf(h)}</span></span><ArrowUpRight size={15} className="text-text-tertiary group-hover:text-accent-700 shrink-0" aria-hidden /></Link></li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-ink-800 border border-ink-600 p-6 text-text-inverse">
          <h2 className="font-canela text-[1.7rem] font-light tracking-[-0.01em]">Nothing else changes</h2>
          <p className="text-[14px] text-white/65 mt-2 leading-relaxed">Point the client you already use at the gateway and send a request. The model name is an alias that the registry maps to a provider.</p>
          <pre className="mt-4 rounded-lg bg-black/30 border border-white/10 px-4 py-3.5 overflow-x-auto text-[12.5px] leading-relaxed font-code"><code>{CODE}</code></pre>
          <Link href="/docs/start/first-request" className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent-500 hover:text-accent-300">Follow the full guide<ArrowRight size={13} aria-hidden /></Link>
        </div>
      </div>
    </div>
  );
}
