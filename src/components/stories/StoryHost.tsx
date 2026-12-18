"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OVERVIEW, pickStory, setStoriesOff, storiesOff, type Story } from "@/lib/stories/stories";
import { StoryScene } from "./StoryScene";

/**
 * Opens an industry story over the first page of a console section: the page loads underneath and the story sits on top of it. The story is chosen at random
 * (never the one shown last when the section has more than one). Ticking "Do not show these again" turns them all off until they are turned back on
 * from the Help menu. It stays out of the way of the product tour.
 */
export function StoryHost() {
  const pathname = usePathname(); const [story, setStory] = useState<Story | null>(null); const [off, setOff] = useState(false);
  const last = useRef<string | undefined>(undefined); const shut = useRef<HTMLButtonElement>(null); const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = OVERVIEW[pathname]; if (!section) { setStory(null); return; }
    if (storiesOff() || document.body.dataset.tour) return;
    const s = pickStory(section, last.current); if (s) { last.current = s.id; setStory(s); setOff(false); }
  }, [pathname]);

  const close = useCallback(() => { if (off) setStoriesOff(true); setStory(null); }, [off]);
  const another = () => { const section = OVERVIEW[pathname]; const s = section && pickStory(section, last.current); if (s) { last.current = s.id; setStory(s); } };

  useEffect(() => {
    if (!story) return; const prev = document.activeElement as HTMLElement | null; shut.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && box.current) { const f = box.current.querySelectorAll<HTMLElement>("button, input, a[href]"); if (!f.length) return; const a = f[0]!, z = f[f.length - 1]!; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener("keydown", key); return () => { document.removeEventListener("keydown", key); prev?.focus?.(); };
  }, [story, close]);

  if (!story) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-[rgb(7_25_30/0.55)]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="story-title" data-story={story.id} className="relative w-full max-w-[1040px] max-h-[94vh] overflow-y-auto rounded-xl border border-border-strong bg-surface shadow-[0_6px_0_0_var(--slab)]">
        <button ref={shut} onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 h-8 w-8 rounded-md flex items-center justify-center text-text-secondary hover:bg-surface-muted"><X size={17} /></button>
        <div className="px-5 sm:px-7 pt-5 pb-1 pr-14">
          <div className="flex items-center gap-2 text-xs"><span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-text-secondary">{story.industry}</span><span className="text-text-tertiary">How it is used</span></div>
          <h2 id="story-title" className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight">{story.title}</h2>
          <p className="mt-1 text-sm text-text-secondary max-w-3xl">{story.intro}</p>
        </div>
        <div className="px-3 sm:px-5 overflow-x-auto"><div className="min-w-[640px]"><StoryScene key={story.id} story={story} /></div></div>
        <p className="sm:hidden px-5 pt-1 text-[11px] text-text-tertiary">Swipe the picture sideways to see the rest.</p>
        <div className="px-5 sm:px-7 pb-5 grid md:grid-cols-[1fr_auto] gap-5 items-start">
          <ol className="space-y-2">{story.steps.map((s, i) => (<li key={s} className="flex gap-3 text-sm text-text-secondary"><span className="mt-0.5 h-5 w-5 shrink-0 rounded-full bg-emph text-on-emph text-[11px] font-semibold flex items-center justify-center">{i + 1}</span>{s}</li>))}</ol>
          <ul className="flex md:flex-col flex-wrap gap-1.5 md:items-end">{story.controls.map((c) => (<li key={c} className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-text-secondary"><Check size={12} className="text-status-healthy" />{c}</li>))}</ul>
        </div>
        <div className="border-t border-border px-5 sm:px-7 py-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer select-none"><input type="checkbox" checked={off} onChange={(e) => setOff(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--c-emph))]" /> Do not show these again</label>
          <div className="flex gap-2"><Button onClick={another}><RefreshCw size={14} /> Another example</Button><Button variant="primary" onClick={close}>Got it</Button></div>
        </div>
      </div>
    </div>
  );
}
