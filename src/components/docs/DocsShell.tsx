"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { DocsNav } from "./DocsNav";
import { DocsSearch } from "./DocsSearch";
import { SiteWaves } from "@/components/site/SiteWaves";
import { Wordmark } from "@/components/site/Wordmark";

const TOP = [["Guides", "/docs"], ["API reference", "/docs/developer/api-reference"], ["Product site", "/"]] as const;

export function DocsShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  return (
    <div className="min-h-screen bg-surface text-text-primary">
      <SiteWaves />
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-border">
        <div className="h-16 px-5 sm:px-8 lg:px-10 flex items-center gap-5 max-w-[1560px] mx-auto">
          <button type="button" aria-label="Open the documentation menu" onClick={() => setOpen(true)} className="lg:hidden h-9 w-9 -ml-2 grid place-items-center rounded-md hover:bg-surface-muted"><Menu size={18} /></button>
          <Link href="/docs" className="flex items-center gap-2.5 shrink-0" aria-label="tokener documentation">
            <Image src="/brand/logomark.svg" alt="" width={218} height={185} priority className="h-[26px] w-[31px] shrink-0 object-contain" />
            <Wordmark className="text-[26px]" />
            <span className="hidden sm:inline font-mono text-[10.5px] uppercase tracking-[0.14em] text-text-secondary border border-border-strong rounded px-1.5 py-1 ml-1">Docs</span>
          </Link>
          <nav aria-label="Documentation links" className="hidden lg:flex items-center gap-1 ml-4">
            {TOP.map(([l, h]) => <Link key={h} href={h} className="h-9 px-3 inline-flex items-center text-[14px] text-text-secondary hover:text-text-primary transition-colors">{l}</Link>)}
          </nav>
          <div className="flex-1 max-w-md ml-auto min-w-0"><DocsSearch /></div>
          <Link href="/dashboard" className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-accent-500 text-ink-900 text-[13.5px] font-semibold hover:bg-accent-300 shrink-0 transition-colors">Open the console<ArrowUpRight size={14} aria-hidden /></Link>
        </div>
      </header>
      <div className="relative z-10 max-w-[1560px] mx-auto lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
        <aside className="hidden lg:block sticky top-16 self-start h-[calc(100vh-4rem)] overflow-y-auto border-r border-border bg-white/80 backdrop-blur-sm px-4 py-6"><DocsNav /></aside>
        <div className="min-w-0">{children}</div>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50">
          <button type="button" aria-label="Close the menu" className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[300px] max-w-[85vw] bg-surface p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-3"><span className="text-sm font-semibold">Documentation</span><button type="button" aria-label="Close" onClick={() => setOpen(false)} className="h-9 w-9 grid place-items-center rounded-md hover:bg-surface-muted"><X size={18} /></button></div>
            <DocsNav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
