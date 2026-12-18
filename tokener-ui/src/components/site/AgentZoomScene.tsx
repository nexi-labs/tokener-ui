"use client";

import { useState } from "react";
import { BookOpen, ChevronLeft, Cloud, Eye, Hammer, Plug, ScrollText, ShieldCheck, Waypoints, Gauge } from "lucide-react";
import { siAmazons3, siLangchain, siN8n, siOpenai, siPydantic, siSalesforce, siSlack, siStripe, siZendesk } from "simple-icons";
import { Splash, spinSeconds } from "@/components/agents/Splash";

/**
 * The home page's big picture: the Constellation's zoom-in view as a small, live demo. One agent sits in the middle in a rotating splash,
 * the agents it works with are on the left, its knowledge and connections on the right, and the small circles it wears (governed, network,
 * mesh, origin) are pulled off it and orbit outside the splash. Click any agent, index or connection to bring it forward. Hover makes
 * whatever you point at a little larger. Everything is sample data. The movement is SMIL; the only script is the click.
 */

type Icon = { path: string; hex: string } | "rag";
type Agent = { kind: "agent"; id: string; title: string; sub: string; icon: Icon; color: string; badges: string[] };
type Res = { kind: "rag" | "connection" | "channel"; id: string; title: string; sub: string; icon: Icon; color: string };
type Node = Agent | Res;

const AGENTS: Agent[] = [
  { kind: "agent", id: "triage", title: "Support triage", sub: "Salesforce Agentforce", icon: siSalesforce, color: "#38B6F2", badges: ["governed", "inside", "mesh", "grade", "outside", "forge"] },
  { kind: "agent", id: "quality", title: "Data quality watcher", sub: "LangGraph", icon: siLangchain, color: "#2DD4BF", badges: ["governed", "inside", "mesh", "grade", "forge"] },
  { kind: "agent", id: "onboarding", title: "Onboarding guide", sub: "OpenAI Agents SDK", icon: siOpenai, color: "#8B93FF", badges: ["observed", "inside", "mesh", "outside"] },
  { kind: "agent", id: "claims", title: "Claims processor", sub: "n8n workflow", icon: siN8n, color: "#FF7A8E", badges: ["governed", "exposed", "grade", "outside", "forge"] },
  { kind: "agent", id: "legal", title: "Legal reviewer", sub: "Pydantic AI", icon: siPydantic, color: "#C084FC", badges: ["governed", "inside", "mesh", "forge"] },
];
const RES: Res[] = [
  { kind: "rag", id: "claims-kb", title: "Claims knowledge base", sub: "RAG index", icon: "rag", color: "#02F5A1" },
  { kind: "rag", id: "product-docs", title: "Product docs", sub: "RAG index", icon: "rag", color: "#86EFAC" },
  { kind: "connection", id: "crm", title: "Salesforce CRM", sub: "Connection", icon: siSalesforce, color: "#38B6F2" },
  { kind: "connection", id: "bucket", title: "Contracts bucket", sub: "Connection", icon: siAmazons3, color: "#7BC043" },
  { kind: "connection", id: "tickets", title: "Support tickets", sub: "Connection", icon: siZendesk, color: "#2DD4BF" },
  { kind: "connection", id: "billing", title: "Billing API", sub: "Connection", icon: siStripe, color: "#8B83FF" },
  { kind: "channel", id: "reviewers", title: "Legal reviewers", sub: "Slack channel", icon: siSlack, color: "#FF5C93" },
];
const NODE: Record<string, Node> = Object.fromEntries([...AGENTS, ...RES].map((n) => [n.id, n]));

/** Agents that hand work to each other, with the protocol and a daily volume. */
const LINKS: [string, string, string][] = [
  ["triage", "quality", "A2A, 88 a day"], ["triage", "onboarding", "A2A, 61 a day"], ["triage", "claims", "MCP, 34 a day"],
  ["claims", "quality", "A2A, 52 a day"], ["claims", "legal", "A2A, 17 a day"], ["onboarding", "legal", "A2A, 9 a day"],
];
/** What each agent uses, and how. */
const USES: Record<string, [string, string][]> = {
  triage: [["claims-kb", "reads"], ["crm", "reads and writes"], ["bucket", "started by"], ["tickets", "reads"], ["reviewers", "notifies"]],
  quality: [["bucket", "reads"], ["billing", "reads"], ["claims-kb", "reads"]],
  onboarding: [["product-docs", "reads"], ["tickets", "reads and writes"], ["crm", "reads"]],
  claims: [["claims-kb", "reads"], ["bucket", "started by"], ["reviewers", "notifies"], ["billing", "reads and writes"]],
  legal: [["claims-kb", "reads"], ["reviewers", "notifies"], ["bucket", "reads"]],
};

const BADGE: Record<string, { label: string; detail: string; color: string; icon: typeof ShieldCheck }> = {
  governed: { label: "Governed", detail: "Policy is enforced on every call this agent makes.", color: "#02F5A1", icon: ShieldCheck },
  observed: { label: "Observed", detail: "Its calls are recorded and measured, not blocked.", color: "#60A5FA", icon: Eye },
  inside: { label: "Not reachable from outside", detail: "Only agents in its network can call it.", color: "#9FB0C3", icon: Cloud },
  exposed: { label: "Reachable from outside", detail: "Callers need a signed token.", color: "#FF8A6B", icon: Cloud },
  mesh: { label: "Support mesh", detail: "Agents that hand work to each other.", color: "#A78BFA", icon: Waypoints },
  grade: { label: "Network security: grade A", detail: "Reachable only through the gateway.", color: "#8BD450", icon: ShieldCheck },
  outside: { label: "Connected from outside", detail: "Runs elsewhere, governed by tokener.", color: "#9FB0C3", icon: Plug },
  forge: { label: "Rules from Agent Forge", detail: "Its checks were written in Agent Forge.", color: "#F5A524", icon: Hammer },
  vault: { label: "Credentials stay in the vault", detail: "Agents never see the secret.", color: "#02F5A1", icon: ShieldCheck },
  record: { label: "Every call recorded", detail: "Who, what, which rule, how much.", color: "#2DD4BF", icon: ScrollText },
  limit: { label: "Rate limited", detail: "Calls are throttled before they reach it.", color: "#F5A524", icon: Gauge },
};

type Item = { node: Node; sub: string };
function around(id: string): { left: Item[]; right: Item[] } {
  const n = NODE[id];
  if (n.kind === "agent") {
    const left: Item[] = LINKS.filter(([a, b]) => a === id || b === id).map(([a, b, sub]) => ({ node: NODE[a === id ? b : a], sub }));
    const right: Item[] = (USES[id] ?? []).map(([r, how]) => ({ node: NODE[r], sub: `${NODE[r].sub}, ${how}` }));
    return { left, right };
  }
  const left: Item[] = AGENTS.flatMap((a) => (USES[a.id] ?? []).filter(([r]) => r === id).map(([, how]) => ({ node: a as Node, sub: `${a.sub}, ${how}` })));
  return { left, right: [] };
}

/** Little brand glyph in a white disc. */
function Glyph({ icon, x, y, r = 17 }: { icon: Icon; x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="#fff" />
      {icon === "rag" ? <BookOpen x={-9} y={-9} size={18} strokeWidth={2} color="#067A4E" />
        : <svg x={-r * 0.6} y={-r * 0.6} width={r * 1.2} height={r * 1.2} viewBox="0 0 24 24" aria-hidden><path d={icon.path} fill={`#${icon.hex}`} /></svg>}
    </g>
  );
}

const SLOW = 2.6; // how much calmer than the console the splash moves here

/** The node in the middle, its splash, and the small circles orbiting it. Centred on 0,0. */
function Core({ node, ro, splashR, scale = 1 }: { node: Node; ro: number; splashR: number; scale?: number }) {
  const R = 44 * scale; const spin = spinSeconds(node.id) * SLOW;
  const keys = node.kind === "agent" ? node.badges : node.kind === "rag" ? ["vault", "record", "limit"] : ["vault", "record", "limit"];
  const badges = keys.map((k) => ({ key: k, ...BADGE[k] }));
  const isAgent = node.kind === "agent"; const square = node.kind === "rag";
  const grow = "[transform-box:fill-box] origin-center transition-transform duration-300 ease-out hover:scale-[1.12]";
  return (
    <g className="tok-fade-in">
      <Splash id={node.id} r={splashR} color={node.color} active slow={SLOW} />
      {isAgent && (
        <g>
          <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="-360 0 0" dur="60s" repeatCount="indefinite" />
          <circle r={R + 17 * scale} fill="none" stroke="#F5A524" strokeWidth={3} strokeDasharray={`${34 * scale} ${22 * scale}`} strokeLinecap="round" opacity={0.9} />
          <circle r={R + 17 * scale} fill="none" stroke="#38B6F2" strokeWidth={3} strokeDasharray={`${14 * scale} ${42 * scale}`} strokeDashoffset={-30 * scale} strokeLinecap="round" opacity={0.9} />
        </g>
      )}
      <g className={grow}>
        {square
          ? <rect x={-(R + 6 * scale)} y={-(R + 6 * scale)} width={2 * (R + 6 * scale)} height={2 * (R + 6 * scale)} rx={22 * scale} fill="#fff" stroke={node.color} strokeWidth={6 * scale} />
          : <circle r={R + 6 * scale} fill="#fff" stroke={isAgent ? "#02F5A1" : node.color} strokeWidth={6 * scale} />}
        {node.icon === "rag"
          ? <BookOpen x={-22 * scale} y={-22 * scale} size={44 * scale} strokeWidth={1.8} color="#067A4E" />
          : <svg x={-22 * scale} y={-22 * scale} width={44 * scale} height={44 * scale} viewBox="0 0 24 24" aria-label={node.title}><path d={node.icon.path} fill={`#${node.icon.hex}`} /></svg>}
        <title>{`${node.title}, ${node.sub}`}</title>
      </g>
      <text y={R + 44 * scale + 14} textAnchor="middle" fontSize={14 * Math.max(scale, 0.9)} fontWeight={600} fill="#fff" stroke="#0A1418" strokeWidth={4} paintOrder="stroke" pointerEvents="none">{node.title}</text>

      {/* the small circles, pulled off the node: they turn with the splash, stay upright, bounce a little on their lines */}
      <g>
        <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur={`${spin}s`} repeatCount="indefinite" />
        {badges.map((b, i) => {
          const a = -Math.PI / 2 + (i / badges.length) * Math.PI * 2; const ux = Math.cos(a), uy = Math.sin(a);
          const x = ux * ro, y = uy * ro, sr = 18 * scale, bounce = 7 * scale, inner = R + 16 * scale;
          const begin = `${-(i * 0.43).toFixed(2)}s`; const k = { calcMode: "spline" as const, keyTimes: "0;0.5;1", keySplines: "0.45 0 0.55 1;0.45 0 0.55 1", dur: "2.8s", repeatCount: "indefinite", begin };
          const ex = x - ux * sr, ey = y - uy * sr; const Icon = b.icon;
          return (
            <g key={b.key}>
              <line x1={ux * inner} y1={uy * inner} x2={ex} y2={ey} stroke={b.color} strokeOpacity={0.6} strokeWidth={1.8} strokeLinecap="round" strokeDasharray="5 6">
                <animate attributeName="stroke-dashoffset" from="0" to="-22" dur="1.4s" repeatCount="indefinite" />
                <animate attributeName="x2" values={`${ex};${ex + ux * bounce};${ex}`} {...k} />
                <animate attributeName="y2" values={`${ey};${ey + uy * bounce};${ey}`} {...k} />
              </line>
              <g transform={`translate(${x} ${y})`}>
                <g>
                  <animateTransform attributeName="transform" type="translate" values={`0 0;${ux * bounce} ${uy * bounce};0 0`} {...k} />
                  <g>
                    <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="-360 0 0" dur={`${spin}s`} repeatCount="indefinite" />
                    <g className={grow}>
                      <title>{`${b.label}. ${b.detail}`}</title>
                      <circle r={sr} fill="#0E1C22" stroke={b.color} strokeWidth={2.2} />
                      <Icon x={-9 * scale} y={-9 * scale} size={18 * scale} strokeWidth={2.2} color={b.color} />
                    </g>
                  </g>
                </g>
              </g>
            </g>
          );
        })}
      </g>
    </g>
  );
}

const PILL_W = 262, PILL_H = 54;

function PillBox({ it, x, y, side, onGo }: { it: Item; x: number; y: number; side: "l" | "r"; onGo: (id: string) => void }) {
  const p = it.node; const go = () => onGo(p.id);
  return (
    <g transform={`translate(${x} ${y - PILL_H / 2})`}>
      <g role="button" tabIndex={0} aria-label={`Bring ${p.title} forward`} className="cursor-pointer outline-none [transform-box:fill-box] origin-center transition-transform duration-200 ease-out hover:scale-[1.08] focus-visible:scale-[1.08]"
        onClick={go} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}>
        <rect y={3} width={PILL_W} height={PILL_H} rx={PILL_H / 2} fill="#000" fillOpacity={0.45} />
        <rect width={PILL_W} height={PILL_H} rx={PILL_H / 2} fill="#10222A" stroke={p.color} strokeOpacity={0.85} strokeWidth={1.5} />
        <Glyph icon={p.icon} x={28} y={PILL_H / 2} />
        <text x={54} y={PILL_H / 2 - 3} fontSize={14.5} fontWeight={600} fill="#fff">{p.title}</text>
        <text x={54} y={PILL_H / 2 + 14} fontSize={11.5} fill="rgba(255,255,255,0.55)" className="font-mono">{it.sub.length > 34 ? it.sub.slice(0, 33) + "…" : it.sub}</text>
        {side === "r" && <title>{`${p.title}, ${it.sub}. Click to bring it forward`}</title>}
      </g>
    </g>
  );
}

const W = 1100, H = 500, CX = W / 2, CY = H / 2;

export function AgentZoomScene() {
  const [id, setId] = useState("triage");
  const [trail, setTrail] = useState<string[]>([]);
  const node = NODE[id];
  const { left, right } = around(id);
  const go = (next: string) => { if (next === id) return; setTrail((t) => [...t, id]); setId(next); };
  const back = () => { const t = trail[trail.length - 1]; if (!t) return; setTrail(trail.slice(0, -1)); setId(t); };

  const ys = (n: number) => Array.from({ length: n }, (_, i) => (H / (n + 1)) * (i + 1));
  const ly = ys(left.length), ry = ys(right.length);
  const lx = 24, rx = W - 24 - PILL_W;
  const inset = node.kind === "agent" ? 84 : 62; // where the links meet the node: outside an agent's policy ring, or at a square index or round connection
  const pathL = (y: number) => `M${lx + PILL_W} ${y} C ${lx + PILL_W + 120} ${y}, ${CX - 190} ${CY}, ${CX - inset} ${CY}`;
  const pathR = (y: number) => `M${CX + inset} ${CY} C ${CX + 190} ${CY}, ${rx - 120} ${y}, ${rx} ${y}`;
  // Work flows both ways between agents; an agent reads from knowledge (toward it) and notifies channels (away from it).
  const packets = (d: string, color: string, i: number, flows: ("to" | "from")[]) => flows.map((dir, j) => (
    <circle key={j} r={4.5} fill={color}>
      <animateMotion dur="4.2s" begin={`${-(i * 1.1 + j * 2.1).toFixed(1)}s`} repeatCount="indefinite" path={d} keyPoints={dir === "to" ? "0;1" : "1;0"} keyTimes="0;1" calcMode="linear" />
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.9;1" dur="4.2s" begin={`${-(i * 1.1 + j * 2.1).toFixed(1)}s`} repeatCount="indefinite" />
    </circle>
  ));
  const flowsL = (n: Node): ("to" | "from")[] => (n.kind === "agent" && node.kind === "agent" ? ["to", "from"] : ["to"]);
  const flowsR = (it: Item): ("to" | "from")[] => (/notifies|writes/.test(it.sub) ? (/reads/.test(it.sub) ? ["to", "from"] : ["from"]) : ["to"]);
  const Back = (
    <div className="flex min-h-[30px] items-center justify-between gap-4">
      <p className="font-mono text-[11.5px] text-white/45">Click an agent, a knowledge index or a connection to bring it forward</p>
      {trail.length > 0 && (
        <button type="button" onClick={back} className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1 text-[12px] font-medium text-white/80 transition hover:border-white/50 hover:text-white">
          <ChevronLeft size={14} /> Back to {NODE[trail[trail.length - 1]].title}
        </button>
      )}
    </div>
  );

  return (
    <section className="tok-keep bg-ink-800 py-12 sm:py-16" aria-label="One agent, zoomed in: the agents it works with, its knowledge and connections, and the rules around it">
      <div className="mx-auto w-full max-w-[1360px] px-5 sm:px-8 lg:px-12">
        {Back}

        {/* Wide screens: the full picture. */}
        <div className="relative mx-auto mt-2 hidden aspect-[2.2/1] w-full lg:block">
          <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${node.title} with the agents it works with on the left and its knowledge and connections on the right`}>
            <g key={id} className="tok-fade-in">
              {left.map((it, i) => <path key={it.node.id} d={pathL(ly[i])} fill="none" stroke={it.node.color} strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="4 7" strokeLinecap="round" />)}
              {right.map((it, i) => <path key={it.node.id} d={pathR(ry[i])} fill="none" stroke={it.node.color} strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="4 7" strokeLinecap="round" />)}
              {left.map((it, i) => <g key={it.node.id}>{packets(pathL(ly[i]), it.node.color, i, flowsL(it.node))}</g>)}
              {right.map((it, i) => <g key={it.node.id}>{packets(pathR(ry[i]), it.node.color, i, flowsR(it))}</g>)}
            </g>
            <g key={"core" + id} transform={`translate(${CX} ${CY})`}><Core node={node} ro={168} splashR={128} /></g>
            <g key={"pills" + id} className="tok-fade-in">
              {left.map((it, i) => <PillBox key={it.node.id} it={it} x={lx} y={ly[i]} side="l" onGo={go} />)}
              {right.map((it, i) => <PillBox key={it.node.id} it={it} x={rx} y={ry[i]} side="r" onGo={go} />)}
              {right.length === 0 && <text x={rx + PILL_W / 2} y={CY + 4} textAnchor="middle" fontSize={13} fill="rgba(255,255,255,0.5)">Used by {left.length} {left.length === 1 ? "agent" : "agents"}</text>}
            </g>
          </svg>
        </div>

        {/* Phones and tablets: the node with its orbit, then what is around it in two lists. */}
        <div className="pb-1 pt-2 lg:hidden">
          <svg viewBox="-215 -200 430 400" className="mx-auto w-full max-w-[460px]" role="img" aria-label={`${node.title} in its splash, with the small circles that describe it orbiting it`}>
            <g key={"c" + id}><Core node={node} ro={142} splashR={88} scale={0.9} /></g>
          </svg>
          <div className="mt-3 grid grid-cols-1 gap-6 min-[640px]:grid-cols-2">
            {[{ title: node.kind === "agent" ? "Agents it works with" : "Agents that use it", items: left }, { title: "Knowledge and connections", items: right }].filter((g) => g.items.length > 0).map((g) => (
              <div key={g.title}>
                <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/45">{g.title}</p>
                <ul className="space-y-2">{g.items.map((it) => (
                  <li key={it.node.id}>
                    <button type="button" onClick={() => go(it.node.id)} className="flex w-full items-center gap-3 rounded-full border bg-[#10222A] px-3 py-2 text-left transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]" style={{ borderColor: it.node.color + "99" }}>
                      <svg width={34} height={34} viewBox="-17 -17 34 34" className="shrink-0" aria-hidden><Glyph icon={it.node.icon} x={0} y={0} /></svg>
                      <span className="min-w-0"><span className="block truncate text-[14px] font-semibold text-white">{it.node.title}</span><span className="block truncate font-mono text-[11px] text-white/55">{it.sub}</span></span>
                    </button>
                  </li>))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
