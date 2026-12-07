import { Check } from "lucide-react";
import clsx from "clsx";
import { Container, PageHero, Eyebrow, H2, LinkButton, CtaBand } from "@/components/site/ui";
import { TIERS, COMPARE, FAQS } from "@/lib/site";
import { byProduct, fetchPublicPrices, priceText } from "@/lib/pricing/public";

export const metadata = { title: "Pricing | tok∑ner" };

export default async function PricingPage() {
  const listed = await fetchPublicPrices();
  return (
    <>
      <PageHero eyebrow="Pricing" title="Start free. Pay for what you use." lead="Free credit to start, no card. Then pay for usage, not seats." />
      <section className="py-16 sm:py-20 -mt-1">
        <Container className="grid lg:grid-cols-3 gap-5 items-stretch">
          {TIERS.map((t) => (
            <div key={t.name} className={clsx("rounded-2xl border p-8 flex flex-col bg-surface", t.featured ? "border-ink-800 border-2 shadow-popover" : "border-border")}>
              {t.featured && <span className="self-start text-[11px] font-mono uppercase tracking-wider bg-accent-500 text-ink-900 rounded px-2 py-0.5 mb-3">Most teams</span>}
              <h2 className="text-lg font-semibold text-text-primary">{t.name}</h2>
              <p className="text-sm text-text-secondary mt-1 min-h-[40px]">{t.blurb}</p>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight text-text-primary">{t.price}</span>
                <span className="text-sm text-text-tertiary">{t.unit}</span>
              </div>
              <div className="mt-6"><LinkButton href={t.cta.href} variant={t.featured ? "ink" : "outline"} className="w-full">{t.cta.label}</LinkButton></div>
              <ul className="mt-7 flex flex-col gap-3">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-text-primary">
                    <Check size={16} className="text-accent-700 mt-0.5 shrink-0" />{f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Container>
      </section>

      <section className="pb-16">
        <Container>
          <Eyebrow>Usage prices</Eyebrow>
          <H2 className="text-[1.6rem] sm:text-[2rem] mb-3">What each thing costs.</H2>
          <p className="text-sm text-text-secondary max-w-2xl mb-8">These are the prices in force today, read from our price catalogue. A price is published by one person and approved by another, and takes effect on its date. Prices are in US dollars.</p>
          {listed === null && <p className="rounded-xl border border-border px-5 py-4 text-sm text-text-secondary bg-surface">Prices could not be loaded just now. <a className="underline" href="/contact">Ask us</a> and we will send the current list.</p>}
          {listed !== null && listed.length === 0 && <p className="rounded-xl border border-border px-5 py-4 text-sm text-text-secondary bg-surface">Usage prices are being finalised. <a className="underline" href="/contact">Ask us</a> for the current list.</p>}
          {listed !== null && listed.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-sm min-w-[640px]">
                <thead className="bg-surface-subtle text-left"><tr><th className="px-5 py-3 font-medium text-text-tertiary">Meter</th><th className="px-5 py-3 font-medium text-text-tertiary">Price</th><th className="px-5 py-3 font-medium text-text-tertiary">Since</th></tr></thead>
                <tbody>
                  {byProduct(listed).map((g) => [
                    <tr key={`h-${g.product}`} className="border-t border-border bg-surface-subtle/60"><td colSpan={3} className="px-5 py-2 text-xs font-semibold uppercase tracking-wide text-text-tertiary">{g.product}</td></tr>,
                    ...g.prices.map((p) => (
                      <tr key={p.meterId} className="border-t border-border align-top">
                        <td className="px-5 py-3.5"><div className="font-medium text-text-primary">{p.name}</div>{p.description && <div className="text-xs text-text-tertiary mt-0.5 max-w-md">{p.description}</div>}</td>
                        <td className="px-5 py-3.5 text-text-primary">{priceText(p)}</td>
                        <td className="px-5 py-3.5 text-text-secondary whitespace-nowrap">{p.effectiveFrom.slice(0, 10)}</td>
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>
            </div>
          )}
        </Container>
      </section>

      <section className="pb-20">
        <Container>
          <H2 className="text-[1.6rem] sm:text-[2rem] mb-8">Compare plans</H2>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-surface-subtle text-left">
                <tr>
                  <th className="px-5 py-3 font-medium text-text-tertiary">Feature</th>
                  <th className="px-5 py-3 font-semibold">Free start</th>
                  <th className="px-5 py-3 font-semibold">Pay as you go</th>
                  <th className="px-5 py-3 font-semibold">Commitment</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.feature} className="border-t border-border">
                    <td className="px-5 py-3.5 text-text-secondary">{r.feature}</td>
                    <td className="px-5 py-3.5">{r.dev}</td>
                    <td className="px-5 py-3.5">{r.team}</td>
                    <td className="px-5 py-3.5">{r.ent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Container>
      </section>

      <section className="py-16 bg-surface-subtle border-y border-border">
        <Container>
          <Eyebrow>FAQ</Eyebrow>
          <H2 className="text-[1.6rem] sm:text-[2rem] mb-8">Questions we hear most.</H2>
          <div className="grid md:grid-cols-2 gap-x-12 gap-y-7">
            {FAQS.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold text-text-primary">{f.q}</h3>
                <p className="text-sm text-text-secondary mt-2 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
