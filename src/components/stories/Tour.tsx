"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/AuthProvider";
import { setTourDone, tourDone } from "@/lib/stories/stories";

/**
 * The product tour. The first time someone opens the console (after logging in or registering) the page is blurred and dimmed except for a sharp window around the part being
 * explained, with a note beside it. Steps whose part is not on screen (the sidebar on a phone, say) are skipped. It can be replayed from the Help menu. While it runs it sets
 * `data-tour` on the body so industry stories wait their turn.
 */
type Step = { target?: string; title: string; body: string };
const STEPS: Step[] = [
  { title: "Welcome to tokener", body: "A short tour of where things are. It takes about a minute and you can leave at any time." },
  { target: "org", title: "Your workspace", body: "Everything you see belongs to this organization. Budgets, keys and policies are kept apart from other organizations." },
  { target: "nav-governance", title: "Governance", body: "Policies, budgets and quotas: the rules every request and every agent must follow." },
  { target: "nav-agents", title: "Agent OS", body: "Register the agents your teams build, see what each can reach and what it costs, and approve risky actions." },
  { target: "nav-telecom", title: "Telecom Hub", body: "Deploy read-only agents next to telecom systems, with every call going through one gateway." },
  { target: "nav-models", title: "Models and Data", body: "Providers, models and the data behind them, with fallback when a provider is slow or down." },
  { target: "search", title: "Search", body: "Jump to any page, agent or setting. The shortcut is Command K, or Control K on Windows." },
  { target: "help", title: "Help", body: "Replay this tour, turn the industry examples on or off, and open the documentation from here." },
];
const PAD = 6, TIP_W = 330;
type Box = { x: number; y: number; w: number; h: number };

/** The part is on the page and not hidden or slid off the side (the sidebar on a phone). Scrolling inside the sidebar does not matter, so only the sides are checked. */
const exists = (sel: string): boolean => {
  const el = document.querySelector<HTMLElement>(`[data-tour="${sel}"]`); if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === "hidden") return false;
  const r = el.getBoundingClientRect(); return r.width >= 4 && r.height >= 4 && r.right > 0 && r.left < innerWidth;
};
/** Scrolls the part into view, then measures it. */
const measure = (sel: string): Box | null => {
  if (!exists(sel)) return null; const el = document.querySelector<HTMLElement>(`[data-tour="${sel}"]`)!;
  el.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };
};

export function Tour() {
  const { user } = useAuth(); const who = user?.email ?? "demo";
  const [on, setOn] = useState(false); const [i, setI] = useState(0); const [box, setBox] = useState<Box | null>(null); const [size, setSize] = useState({ w: TIP_W, h: 190 });
  const tip = useRef<HTMLDivElement>(null);

  // Claim the turn before the stories look, then open on a first visit
  useEffect(() => {
    const first = !tourDone(who); if (first) document.body.dataset.tour = "pending";
    const t = first ? window.setTimeout(() => { setI(0); setOn(true); document.body.dataset.tour = "1"; }, 700) : undefined;
    const replay = () => { setI(0); setOn(true); document.body.dataset.tour = "1"; };
    window.addEventListener("tok:tour", replay);
    return () => { if (t) clearTimeout(t); window.removeEventListener("tok:tour", replay); };
  }, [who]);

  const end = useCallback(() => { setOn(false); setTourDone(true, who); delete document.body.dataset.tour; }, [who]);
  const steps = STEPS; const go = useCallback((from: number, dir: 1 | -1) => {
    let n = from + dir; while (n >= 0 && n < steps.length && steps[n]!.target && !exists(steps[n]!.target!)) n += dir;
    if (n >= steps.length) { end(); return; } if (n >= 0) setI(n);
  }, [steps, end]);

  const place = useCallback(() => { const t = steps[i]?.target; setBox(t ? measure(t) : null); }, [steps, i]);
  useLayoutEffect(() => { if (!on) return; place(); const el = tip.current; if (el) setSize({ w: el.offsetWidth, h: el.offsetHeight }); }, [on, i, place]);
  useEffect(() => { if (!on) return; addEventListener("resize", place); return () => removeEventListener("resize", place); }, [on, place]);
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") end(); else if (e.key === "ArrowRight" || e.key === "Enter") go(i, 1); else if (e.key === "ArrowLeft") go(i, -1); };
    document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key);
  }, [on, i, go, end]);
  useEffect(() => { if (on) tip.current?.querySelector<HTMLElement>("button[data-next]")?.focus(); }, [on, i]);

  if (!on) return null;
  const step = steps[i]!; const W = innerWidth, H = innerHeight;
  const hole = box ? { x: Math.max(0, box.x - PAD), y: Math.max(0, box.y - PAD), w: box.w + PAD * 2, h: box.h + PAD * 2 } : null;
  const shade = "bg-[rgb(7_25_30/0.45)]"; const BLUR = { backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" } as const;
  let left = W / 2 - size.w / 2, top = H / 2 - size.h / 2;
  if (hole) {
    if (hole.x + hole.w + 16 + size.w < W) { left = hole.x + hole.w + 16; top = Math.min(Math.max(12, hole.y + hole.h / 2 - 40), H - size.h - 12); }
    else { left = Math.min(Math.max(12, hole.x + hole.w - size.w), W - size.w - 12); top = Math.min(hole.y + hole.h + 14, H - size.h - 12); }
  }
  const lastStep = !steps.slice(i + 1).some((s) => !s.target || exists(s.target));
  const idx = steps.filter((s) => !s.target || exists(s.target));
  const pos = Math.max(1, idx.indexOf(step) + 1);
  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Product tour" data-tour-overlay>
      {hole ? (<>
        <div className={`absolute left-0 top-0 right-0 ${shade}`} style={{ ...BLUR, height: hole.y }} />
        <div className={`absolute left-0 right-0 bottom-0 ${shade}`} style={{ ...BLUR, top: hole.y + hole.h }} />
        <div className={`absolute left-0 ${shade}`} style={{ ...BLUR, top: hole.y, height: hole.h, width: hole.x }} />
        <div className={`absolute right-0 ${shade}`} style={{ ...BLUR, top: hole.y, height: hole.h, left: hole.x + hole.w }} />
        <div className="absolute rounded-lg border-2 border-[#02F5A1] pointer-events-none" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }}><span className="absolute inset-0 rounded-lg border-2 border-[#02F5A1] animate-ping opacity-40" /></div>
        <div className="absolute" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
      </>) : <div className={`absolute inset-0 ${shade}`} style={BLUR} />}
      <div ref={tip} className="absolute rounded-xl border border-border-strong bg-surface p-4 shadow-[0_5px_0_0_var(--slab)]" style={{ left, top, width: Math.min(TIP_W, W - 24) }}>
        <div className="text-[11px] font-medium uppercase tracking-wide text-text-tertiary">Step {pos} of {idx.length}</div>
        <h3 className="mt-1 text-base font-semibold">{step.title}</h3>
        <p className="mt-1 text-sm text-text-secondary">{step.body}</p>
        <div className="mt-3 flex items-center gap-1" aria-hidden>{idx.map((s) => <span key={s.title} className={`h-1.5 rounded-full ${s === step ? "w-5 bg-emph" : "w-1.5 bg-border-strong"}`} />)}</div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button onClick={end} className="text-xs text-text-tertiary hover:text-text-primary">Skip tour</button>
          <div className="flex gap-2">{pos > 1 && <Button onClick={() => go(i, -1)}>Back</Button>}<Button variant="primary" data-next onClick={() => go(i, 1)}>{lastStep ? "Done" : "Next"}</Button></div>
        </div>
      </div>
    </div>
  );
}
