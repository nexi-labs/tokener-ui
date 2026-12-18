import { SectionSplash, splashFor, type SplashSet, type SplashSide } from "@/components/site/SectionSplash";
import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";
import { Children, cloneElement, isValidElement } from "react";
import { ArrowRight } from "lucide-react";
import { GpuBoard } from "./hw/GpuBoard";
import { RackScene } from "./hw/RackScene";
import { InfraSkyline } from "./hw/InfraSkyline";
import { ProductArt, type ProductArtKind } from "./hw/ProductArt";

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={clsx("mx-auto w-full max-w-[1360px] px-5 sm:px-8 lg:px-12", className)}>{children}</div>;
}

export function Eyebrow({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p className={clsx("font-mono text-[11px] uppercase tracking-[0.16em] mb-4", dark ? "text-accent-500" : "text-accent-700")}>
      {children}
    </p>
  );
}

export function H2({ children, dark, className }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <h2 className={clsx("font-canela text-[2.1rem] sm:text-[2.8rem] leading-[1.1] font-light tracking-[-0.01em] max-w-3xl", dark ? "text-text-inverse" : "text-text-primary", className)}>
      {children}
    </h2>
  );
}

export function Lead({ children, dark, className }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return <p className={clsx("text-base sm:text-lg leading-relaxed max-w-2xl mt-4", dark ? "text-text-tertiary" : "text-text-secondary", className)}>{children}</p>;
}

type BtnVariant = "accent" | "ink" | "ghost-dark" | "outline";

export function LinkButton({
  href, children, variant = "accent", className, arrow,
}: { href: string; children: React.ReactNode; variant?: BtnVariant; className?: string; arrow?: boolean }) {
  return (
    <Link
      href={href}
      className={clsx(
        "tok-press inline-flex items-center justify-center gap-2 h-11 px-5 rounded-md text-sm font-semibold whitespace-nowrap",
        variant === "accent" && "bg-accent-500 text-ink-900 hover:bg-accent-300 shadow-[0_4px_0_0_#00A06A] [--press-edge:#00A06A]",
        variant === "ink" && "bg-ink-800 text-text-inverse hover:bg-ink-700 shadow-[0_4px_0_0_#000] [--press-edge:#000]",
        variant === "ghost-dark" && "border border-white/25 text-text-inverse hover:bg-white/10",
        variant === "outline" && "border border-border-strong bg-surface text-text-primary hover:bg-surface-muted shadow-[0_3px_0_0_var(--slab)]",
        className
      )}
    >
      {children}
      {arrow && <ArrowRight size={15} />}
    </Link>
  );
}

export function TextLink({ href, children, dark }: { href: string; children: React.ReactNode; dark?: boolean }) {
  return (
    <Link href={href} className={clsx("inline-flex items-center gap-1.5 text-sm font-semibold group", dark ? "text-accent-500" : "text-ink-800")}>
      <span className="border-b border-current/30 group-hover:border-current">{children}</span>
      <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** Real console screenshot inside a neutral browser frame. */
export function Screenshot({
  src, url, alt, priority, className, width = 2160, height = 1350,
}: { src: string; url: string; alt: string; priority?: boolean; className?: string; width?: number; height?: number }) {
  return (
    <figure className={clsx("rounded-xl overflow-hidden border border-border-strong bg-surface shadow-popover", className)}>
      <div className="flex items-center gap-3 h-9 px-3.5 bg-surface-muted border-b border-border">
        <div className="w-10 hidden sm:block" />
        <div className="flex-1 max-w-sm mx-auto h-5 rounded bg-surface text-[11px] text-text-tertiary font-mono flex items-center justify-center truncate px-2">
          {url}
        </div>
        <div className="w-10 hidden sm:block" />
      </div>
      <Image src={src} alt={alt} width={width} height={height} priority={priority} unoptimized className="w-full h-auto block" />
    </figure>
  );
}

type HeroArt = "gpu" | "rack" | "none" | ProductArtKind;
function pickArt(eyebrow: string, title: string): HeroArt {
  const t = `${eyebrow} ${title}`;
  if (/developer|connector|integration/i.test(eyebrow)) return "rack";
  if (/mlops|gpu|infrastructure|model/i.test(t)) return "gpu";
  if (/product/i.test(eyebrow)) return "rack";
  return "none";
}

export function PageHero({
  eyebrow, title, lead, children, art, splash,
}: { eyebrow: string; title: string; lead?: string; children?: React.ReactNode; art?: HeroArt; /** Every hero gets a splash picked from its title; pass your own, or `false` for none. */ splash?: { side?: SplashSide; set?: SplashSet; seed?: number } | false }) {
  const sp = splash === false ? null : splash ?? splashFor(title);
  const kind = art ?? pickArt(eyebrow, title);
  // Buttons written for the old dark hero ask for the ghost-dark look, which would vanish on white.
  const buttons = Children.map(children, (c) => (isValidElement<{ variant?: string }>(c) && c.props.variant === "ghost-dark" ? cloneElement(c, { variant: "outline" }) : c));
  return (
    <section className="bg-surface relative isolate overflow-hidden border-b border-border">
      {sp && <SectionSplash {...sp} />}
      <div aria-hidden className="absolute inset-x-0 bottom-0"><InfraSkyline tone="light" seed={11} labels={false} /></div>
      <Container className={clsx("relative pt-12 sm:pt-16 pb-40 sm:pb-48", kind !== "none" && "grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center")}>
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="font-canela text-[2.4rem] sm:text-[3.3rem] leading-[1.07] font-light tracking-[-0.015em] text-text-primary max-w-3xl">{title}</h1>
          {lead && <Lead>{lead}</Lead>}
          {buttons && <div className="mt-8 flex flex-wrap gap-3">{buttons}</div>}
        </div>
        {kind === "gpu" && <GpuBoard className="w-full h-auto max-w-[520px] mx-auto hidden md:block" />}
        {kind !== "gpu" && kind !== "rack" && kind !== "none" && <ProductArt kind={kind} className="w-full max-w-[520px] mx-auto hidden md:block" />}
        {kind === "rack" && <RackScene interactive={false} className="w-full h-auto max-w-[520px] mx-auto hidden md:block" />}
      </Container>
    </section>
  );
}

export function GridBackdrop() {
  // Faint grid plus a few "requests" that travel along its lines forever. Positions are fixed so server and client markup match.
  const lanes = [
    { top: 112, delay: 0, dur: 9, w: 120 },
    { top: 224, delay: -4, dur: 11, w: 90 },
    { top: 336, delay: -7, dur: 8, w: 140 },
    { top: 168, delay: -2.5, dur: 13, w: 100 },
  ];
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(#02F5A1 1px, transparent 1px), linear-gradient(90deg, #02F5A1 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "linear-gradient(to bottom, black, transparent 85%)",
          WebkitMaskImage: "linear-gradient(to bottom, black, transparent 85%)",
        }}
      />
      <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
        {lanes.map((l, i) => (
          <span key={i} className="tok-packet tok-keep absolute left-0 h-px" style={{ top: l.top, width: l.w, animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }} />
        ))}
      </div>
    </>
  );
}

export function CtaBand({
  title = "Put every AI request under control.",
  lead = "Start with the free Developer plan, or talk to us about a dedicated deployment.",
}: { title?: string; lead?: string }) {
  return (
    <section className="bg-ink-800 relative overflow-hidden">
      <Container className="relative pt-16 sm:pt-20 pb-44 sm:pb-52 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div>
          <h2 className="font-canela text-3xl sm:text-5xl font-light tracking-[-0.015em] text-text-inverse max-w-2xl leading-[1.08]">{title}</h2>
          <p className="text-text-tertiary mt-4 max-w-lg">{lead}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/signup" arrow>Get started free</LinkButton>
          <LinkButton href="/demo" variant="ghost-dark">Book a demo</LinkButton>
        </div>
      </Container>
      <div aria-hidden className="absolute inset-x-0 bottom-0"><InfraSkyline tone="dark" seed={5} /></div>
    </section>
  );
}
