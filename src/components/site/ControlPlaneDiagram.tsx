"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Bot, Check, Cpu, Gauge, Network, ScrollText, ShieldCheck, X } from "lucide-react";

type Id = "gateway" | "policy" | "budgets" | "agents" | "mlops" | "audit";
type Node = { id: Id; icon: typeof Network; title: string; sub: string; side: "l" | "r"; y: number };

/** Left side is what a request meets on the way in, right side is what runs and is recorded. y is the vertical centre in percent of the card. */
const NODES: Node[] = [
  { id: "gateway", icon: Network, title: "AI Gateway", sub: "one endpoint, every provider", side: "l", y: 22 },
  { id: "policy", icon: ShieldCheck, title: "Policy Engine", sub: "rules checked before every call", side: "l", y: 50 },
  { id: "budgets", icon: Gauge, title: "Budgets", sub: "caps that act while spend happens", side: "l", y: 78 },
  { id: "agents", icon: Bot, title: "Agent OS", sub: "governed agents, humans in charge", side: "r", y: 22 },
  { id: "mlops", icon: Cpu, title: "MLOps", sub: "train and serve on your GPUs", side: "r", y: 50 },
  { id: "audit", icon: ScrollText, title: "Audit trail", sub: "who, what, which rule, when", side: "r", y: 78 },
];
const BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<Id, Node>;

type Status = "active" | "ok" | "blocked";
type Step = { node: Id; status: Status; text?: string; bar?: number; packet?: { from: "node" | "center"; bad?: boolean } };

/** One request's journey, told the way the rollout animation tells its story: a node wakes, a packet travels, a verdict lands and stays. */
const STORY: Step[] = [
  { node: "gateway", status: "active", text: "request in, key checked", packet: { from: "node" } },
  { node: "gateway", status: "ok", text: "routed to the cheapest fit" },
  { node: "policy", status: "active", text: "checking 6 rules", packet: { from: "center" } },
  { node: "policy", status: "blocked", text: "blocked: email in prompt", packet: { from: "node", bad: true } },
  { node: "policy", status: "ok", text: "redacted, then allowed", packet: { from: "center" } },
  { node: "budgets", status: "active", text: "$412 of $1,000 this month", bar: 41, packet: { from: "center" } },
  { node: "budgets", status: "ok", text: "$412 of $1,000, inside the cap", bar: 41 },
  { node: "mlops", status: "active", text: "serving on your H100 pool", packet: { from: "center" } },
  { node: "mlops", status: "ok", text: "answered in 840 ms" },
  { node: "agents", status: "active", text: "agent step needs approval", packet: { from: "center" } },
  { node: "agents", status: "ok", text: "approved by a person", packet: { from: "node" } },
  { node: "audit", status: "active", text: "writing the record", packet: { from: "center" } },
  { node: "audit", status: "ok", text: "who, model, cost and rule, recorded" },
];
const HOLD = 2600;      // everything lit, before it starts over
const STEP_MS = 1250;

// Link geometry in the card's own 1000 x 500 space. Percent positions of the dots use the same space, so dots sit exactly on the lines.
function curve(n: Node) {
  const y = n.y * 5, l = n.side === "l";
  return { x0: 500, y0: 250, x1: l ? 400 : 600, y1: 250, x2: l ? 370 : 630, y2: y, x3: l ? 296 : 736, y3: y };
}
function point(n: Node, t: number) {
  const c = curve(n), u = 1 - t;
  return {
    x: u * u * u * c.x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x3,
    y: u * u * u * c.y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y3,
  };
}

type View = { status: Status | "idle"; text?: string; bar?: number };

function Card({ n, v, className = "", style }: { n: Node; v: View; className?: string; style?: React.CSSProperties }) {
  const Icon = n.icon;
  const lit = v.status !== "idle";
  const colour = v.status === "blocked" ? "text-[#FF7A7A]" : v.status === "ok" ? "text-accent-500" : "text-accent-300";
  return (
    <div className={`flex items-start gap-3.5 ${className}`} style={style}>
      <span className="relative shrink-0">
        <span className={`h-11 w-11 rounded-lg border flex items-center justify-center transition-colors duration-500 ${lit ? "border-accent-500/70 bg-accent-500/10 text-accent-500" : "border-white/15 bg-white/[0.04] text-white/40"} ${v.status === "blocked" ? "!border-[#FF7A7A]/70 !bg-[#FF7A7A]/10 !text-[#FF7A7A]" : ""}`}>
          <Icon size={22} strokeWidth={1.5} />
        </span>
        {v.status === "active" && <span aria-hidden className="tok-spin absolute -inset-1.5 rounded-xl border border-dashed border-accent-500/80" />}
        {(v.status === "ok" || v.status === "blocked") && (
          <span className={`absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full flex items-center justify-center text-ink-900 ${v.status === "ok" ? "bg-accent-500" : "bg-[#FF7A7A]"}`}>
            {v.status === "ok" ? <Check size={10} strokeWidth={3.5} /> : <X size={10} strokeWidth={3.5} />}
          </span>
        )}
      </span>
      <span className="min-w-0 text-left">
        <span className={`block text-[15px] font-semibold leading-tight transition-colors duration-500 ${lit ? "text-text-inverse" : "text-text-inverse/75"}`}>{n.title}</span>
        <span className="block mt-1 font-mono text-[11.5px] leading-snug text-white/50">{n.sub}</span>
        {v.text && <span className={`block mt-1 font-mono text-[11.5px] leading-snug ${colour}`}>{v.text}</span>}
        {v.bar !== undefined && (
          <span className="mt-1.5 block h-1.5 w-32 rounded-full bg-white/10 overflow-hidden">
            <span className="block h-full rounded-full bg-accent-500 transition-[width] duration-700" style={{ width: `${v.bar}%` }} />
          </span>
        )}
      </span>
    </div>
  );
}

/** What the product is, as a loop: one request goes through the gateway, a rule, a budget, a GPU, an agent approval and into the audit trail. */
export function ControlPlaneDiagram() {
  const [step, setStep] = useState(-1); // -1 is the quiet start, STORY.length is the held finish
  const [moving, setMoving] = useState(false);
  const root = useRef<HTMLElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const visible = useRef(false);
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce.current) { setStep(STORY.length); return; }
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; });
    if (root.current) io.observe(root.current);
    const id = window.setInterval(() => {
      if (!visible.current) return;
      setStep((s) => (s >= STORY.length ? s : s + 1));
    }, STEP_MS);
    return () => { clearInterval(id); io.disconnect(); };
  }, []);

  // Hold the finished picture a little longer than a normal step, so the whole story can be read.
  useEffect(() => {
    if (step !== STORY.length || reduce.current) return;
    const id = window.setTimeout(() => setStep(-1), HOLD);
    return () => clearTimeout(id);
  }, [step]);

  // Packet travelling along the link for the current step.
  useEffect(() => {
    const cur = STORY[step];
    const el = dot.current;
    if (!cur?.packet || !el) { setMoving(false); return; }
    const n = BY_ID[cur.node];
    const fromNode = cur.packet.from === "node";
    const dur = 760;
    let raf = 0, start = 0;
    setMoving(true);
    const tick = (now: number) => {
      if (!start) start = now;
      const k = Math.min((now - start) / dur, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const p = point(n, fromNode ? 1 - e : e);
      el.style.left = `${p.x / 10}%`; el.style.top = `${p.y / 5}%`;
      el.style.opacity = k < 0.08 ? String(k / 0.08) : k > 0.92 ? String((1 - k) / 0.08) : "1";
      if (k < 1) raf = requestAnimationFrame(tick); else setMoving(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  // Latest verdict per node, up to the current step.
  const view: Record<Id, View> = { gateway: { status: "idle" }, policy: { status: "idle" }, budgets: { status: "idle" }, agents: { status: "idle" }, mlops: { status: "idle" }, audit: { status: "idle" } };
  for (let i = 0; i <= Math.min(step, STORY.length - 1); i++) { const s = STORY[i]; view[s.node] = { status: s.status, text: s.text, bar: s.bar }; }
  const cur = STORY[step];
  const bad = !!cur?.packet?.bad;
  const finished = step >= STORY.length;

  return (
    <figure ref={root} className="rounded-2xl bg-ink-800 border border-ink-600 shadow-[0_30px_80px_-30px_rgba(7,25,30,0.55)] overflow-hidden" aria-label="How tokener sits between your applications and your models, agents and infrastructure">
      <p className="px-6 sm:px-8 pt-6 text-left text-lg sm:text-xl font-semibold text-text-inverse tracking-tight">One request, one control plane: from the gateway to the audit trail</p>

      {/* Wide screens: nodes placed around the centre with links to it. */}
      <div className="hidden lg:block relative mx-auto mt-2 aspect-[2.2/1] w-full">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true">
          {NODES.map((n) => {
            const c = curve(n), v = view[n.id];
            const live = cur?.node === n.id;
            const d = `M${c.x0} ${c.y0} C ${c.x1} ${c.y1} ${c.x2} ${c.y2} ${c.x3} ${c.y3}`;
            return (
              <path key={n.id} d={d} fill="none" vectorEffect="non-scaling-stroke"
                stroke={v.status === "blocked" && live ? "rgba(255,122,122,0.8)" : live ? "rgba(2,245,161,0.9)" : v.status === "ok" ? "rgba(2,245,161,0.5)" : "rgba(2,245,161,0.22)"}
                strokeWidth={live ? 1.75 : 1.25} strokeDasharray={v.status === "idle" ? "3 7" : live ? "none" : "none"}
                className={v.status === "idle" ? "tok-dash" : ""} style={{ transition: "stroke 400ms" }} />
            );
          })}
        </svg>

        {/* Centre. The ring breathes while a step is running and goes solid when the whole story is told. */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center">
          <span className="relative">
            {step >= 0 && !finished && <span aria-hidden className="tok-ping absolute inset-0 rounded-full border border-accent-500/40" />}
            <span className={`h-[170px] w-[170px] xl:h-[200px] xl:w-[200px] rounded-full border bg-ink-700 flex items-center justify-center transition-all duration-700 ${finished ? "border-accent-500 shadow-[0_0_80px_-8px_rgba(2,245,161,0.55)]" : "border-accent-500/60 shadow-[0_0_60px_-10px_rgba(2,245,161,0.3)]"}`}>
              <Image src="/brand/logo-dark.svg" alt="tokener" width={593} height={186} className="w-[116px] xl:w-[136px] h-auto" />
            </span>
          </span>
          <span className="mt-4 font-mono text-[11.5px] text-white/55">policy, budgets, routing, audit</span>
        </div>

        {NODES.map((n) => (
          <Card key={n.id} n={n} v={view[n.id]} className="absolute -translate-y-1/2 w-[290px]" style={{ top: `${n.y}%`, [n.side === "l" ? "left" : "right"]: "3%" }} />
        ))}

        <span ref={dot} aria-hidden className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 ${bad ? "bg-[#FF7A7A] shadow-[0_0_14px_3px_rgba(255,122,122,0.7)]" : "bg-accent-500 shadow-[0_0_14px_3px_rgba(2,245,161,0.7)]"} ${moving ? "" : "invisible"}`} />
      </div>

      {/* Phones and tablets: the same six, with the same verdicts, in a column under the logo. */}
      <div className="lg:hidden px-6 pb-8 pt-4">
        <div className="mx-auto mb-7 w-fit">
          <Image src="/brand/logo-dark.svg" alt="tokener" width={593} height={186} className="w-[160px] h-auto" />
        </div>
        <div className="grid grid-cols-1 min-[640px]:grid-cols-2 gap-x-8 gap-y-7">
          {NODES.map((n) => <Card key={n.id} n={n} v={view[n.id]} />)}
        </div>
      </div>
      <div className="hidden lg:block h-6" />
    </figure>
  );
}
