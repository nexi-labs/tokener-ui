"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import clsx from "clsx";
import { NAV, PRODUCTS } from "@/lib/site";
import { Wordmark } from "./Wordmark";

type Item = { label: string; href: string; desc: string; icon?: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }> };
type Group = { title?: string; items: Item[] };
type Menu = { id: string; label: string; groups: Group[]; foot?: { label: string; href: string }; width: string; wide?: boolean };

const NP = PRODUCTS.length;
const SOLUTION_ITEMS = NAV.solutions as Item[];

/** Five entries at most: four menus and Pricing. Every page the old header reached is still reachable from one of them or from the footer. */
const MENUS: Menu[] = [
  {
    id: "platform", label: "Platform", width: "w-[640px]",
    groups: [
      { title: "Govern every call", items: NAV.products.slice(0, NP) as Item[] },
      { title: "Run the work", items: NAV.products.slice(NP) as Item[] },
    ],
    foot: { label: "Connectors: every model, system and team around it", href: "/connectors" },
  },
  {
    id: "solutions", label: "Solutions", width: "w-[640px]", wide: true,
    groups: [{ title: "By industry", items: SOLUTION_ITEMS }],
    foot: { label: "See every use case, with animated diagrams", href: "/use-cases" },
  },
  { id: "developers", label: "Developers", width: "w-[360px]", groups: [{ items: NAV.developers as Item[] }] },
  { id: "resources", label: "Resources", width: "w-[360px]", groups: [{ items: NAV.resources as Item[] }] },
];

const WRAP = "mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12";

export function SiteHeader() {
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [mobileSection, setMobileSection] = useState<string | null>("platform");
  const wrap = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setMobile(false); } };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobile]);

  const close = () => { setOpen(null); setMobile(false); };
  const enter = (id: string) => { if (timer.current) clearTimeout(timer.current); setOpen(id); };
  const leave = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(null), 140); };

  return (
    <header className="sticky top-0 z-50 bg-surface/95 backdrop-blur border-b border-border" ref={wrap}>
      <div className={clsx(WRAP, "h-16 flex items-center gap-8")}>
        <Link href="/" onClick={close} className="shrink-0 flex items-center gap-2.5" aria-label="tokener home">
          <Image src="/brand/logomark.svg" alt="" width={218} height={185} priority className="h-[28px] w-[33px] shrink-0 object-contain" />
          <Wordmark className="text-[28px]" />
        </Link>

        <nav className="hidden lg:flex items-center justify-center gap-0.5 flex-1" aria-label="Main">
          {MENUS.map((m) => (
            <div key={m.id} className="relative" onMouseEnter={() => enter(m.id)} onMouseLeave={leave}>
              <button
                onClick={() => setOpen(open === m.id ? null : m.id)}
                aria-expanded={open === m.id}
                aria-haspopup="true"
                className={clsx(
                  "h-9 px-3 rounded-md text-[14px] inline-flex items-center gap-1 whitespace-nowrap transition-colors",
                  open === m.id ? "text-text-primary" : "text-text-secondary hover:text-text-primary"
                )}
              >
                {m.label}
                <ChevronDown size={14} className={clsx("transition-transform", open === m.id && "rotate-180")} />
              </button>
              {open === m.id && (
                <div className="absolute left-0 top-full pt-3 z-50">
                  <div className={clsx(m.width, "max-w-[calc(100vw-48px)] rounded-xl bg-surface border border-border shadow-popover overflow-hidden")}>
                    <div className={clsx("p-3 grid gap-x-2", m.groups.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                      {m.groups.map((g, gi) => (
                        <div key={gi}>
                          {g.title && <p className="px-3 pt-2 pb-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-text-tertiary">{g.title}</p>}
                          <div className={m.wide ? "grid grid-cols-2 gap-x-2" : ""}>
                          {g.items.map((it) => {
                            const Icon = it.icon;
                            return (
                              <Link key={it.href} href={it.href} onClick={close} className="flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-surface-subtle transition-colors">
                                {Icon && (
                                  <span className="mt-0.5 h-7 w-7 shrink-0 rounded-md bg-ink-800 text-accent-500 flex items-center justify-center">
                                    <Icon size={15} strokeWidth={1.75} />
                                  </span>
                                )}
                                <span className="min-w-0">
                                  <span className="block text-[13.5px] font-semibold text-text-primary leading-tight">{it.label}</span>
                                  {m.groups.length === 1 && !m.wide && <span className="block text-xs text-text-secondary mt-0.5 leading-snug">{it.desc}</span>}
                                </span>
                              </Link>
                            );
                          })}
                          </div>
                        </div>
                      ))}
                    </div>
                    {m.foot && (
                      <Link href={m.foot.href} onClick={close} className="block border-t border-border bg-surface-subtle px-6 py-3 text-[13px] font-semibold text-ink-800 hover:text-accent-700">
                        {m.foot.label} &rarr;
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          <Link href="/pricing" className="h-9 px-3 rounded-md text-[14px] inline-flex items-center whitespace-nowrap text-text-secondary hover:text-text-primary transition-colors">Pricing</Link>
        </nav>

        <div className="hidden lg:flex items-center gap-1 shrink-0 whitespace-nowrap">
          <Link href="/docs" className="h-9 px-3 inline-flex items-center text-[14px] text-text-secondary hover:text-text-primary transition-colors">Docs</Link>
          <Link href="/demo" className="ml-2 h-9 px-4 inline-flex items-center rounded-md text-[14px] font-semibold bg-accent-500 text-ink-900 hover:bg-accent-300 transition-colors">Book a demo</Link>
        </div>

        <button
          aria-label={mobile ? "Close menu" : "Open menu"}
          onClick={() => setMobile((v) => !v)}
          className="lg:hidden ml-auto h-10 w-10 -mr-2 rounded-md flex items-center justify-center text-text-primary hover:bg-surface-muted"
        >
          {mobile ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobile && (
        <div className="lg:hidden absolute inset-x-0 top-full h-[calc(100dvh-64px)] bg-surface overflow-y-auto px-5 pb-10 border-t border-border">
          <div className="py-2">
            {MENUS.map((m) => (
              <div key={m.id} className="border-b border-border">
                <button
                  onClick={() => setMobileSection(mobileSection === m.id ? null : m.id)}
                  className="w-full h-12 flex items-center justify-between text-text-primary text-[15px] font-medium"
                >
                  {m.label}
                  <ChevronDown size={16} className={clsx("transition-transform", mobileSection === m.id && "rotate-180")} />
                </button>
                {mobileSection === m.id && (
                  <div className="pb-3 flex flex-col">
                    {m.groups.flatMap((g) => g.items).map((it) => (
                      <Link key={it.href} href={it.href} onClick={close} className="py-2 text-sm text-text-secondary hover:text-text-primary">{it.label}</Link>
                    ))}
                    {m.foot && <Link href={m.foot.href} onClick={close} className="py-2 text-sm text-accent-700 font-semibold">{m.id === "platform" ? "Connectors" : "All use cases"}</Link>}
                  </div>
                )}
              </div>
            ))}
            {[["Pricing", "/pricing"], ["Docs", "/docs"]].map(([l, h]) => (
              <Link key={h} href={h} onClick={close} className="h-12 flex items-center border-b border-border text-text-primary text-[15px] font-medium">{l}</Link>
            ))}
          </div>
          <div className="flex flex-col gap-2.5 mt-5">
            <Link href="/demo" onClick={close} className="h-11 rounded-md bg-accent-500 text-ink-900 font-semibold text-sm flex items-center justify-center">Book a demo</Link>
            <Link href="/signup" onClick={close} className="h-11 rounded-md border border-border-strong text-text-primary text-sm flex items-center justify-center">Get started free</Link>
            <Link href="/login" onClick={close} className="h-11 rounded-md text-text-secondary text-sm flex items-center justify-center">Sign in</Link>
          </div>
        </div>
      )}
    </header>
  );
}
