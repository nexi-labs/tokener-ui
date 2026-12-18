"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpen, HelpCircle, Image as ImageIcon, Route } from "lucide-react";
import { setStoriesOff, storiesOff } from "@/lib/stories/stories";

/** The Help menu in the top bar: replay the product tour, turn the industry examples back on or off, and open the documentation. */
export function HelpMenu() {
  const [open, setOpen] = useState(false); const [off, setOff] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) setOff(storiesOff()); }, [open]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  const row = "w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left text-text-primary hover:bg-surface-muted";
  return (
    <div ref={ref} className="relative">
      <button aria-label="Help" aria-haspopup="menu" aria-expanded={open} data-tour="help" onClick={() => setOpen(!open)} className="h-9 w-9 rounded-md flex items-center justify-center text-text-secondary hover:bg-surface-muted transition-colors"><HelpCircle size={17} /></button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-50 w-64 rounded-lg border border-border-strong bg-surface py-1 shadow-[0_3px_0_0_var(--slab)]">
          <button role="menuitem" className={row} onClick={() => { setOpen(false); window.dispatchEvent(new Event("tok:tour")); }}><Route size={15} className="text-text-secondary" /> Take the product tour</button>
          <button role="menuitem" className={row} onClick={() => { setStoriesOff(!off); setOff(!off); }}><ImageIcon size={15} className="text-text-secondary" /> <span className="flex-1">Industry examples</span><span className="text-xs text-text-tertiary">{off ? "Off" : "On"}</span></button>
          <Link role="menuitem" href="/docs" className={row} onClick={() => setOpen(false)}><BookOpen size={15} className="text-text-secondary" /> Documentation</Link>
        </div>
      )}
    </div>
  );
}
