"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { RACK_UNITS } from "./rackData";

/**
 * Hero art: one server rack in isometric projection. Its six units are the parts of the platform. Point at a unit and it slides out of the rack
 * while the rack recedes, its tray shows a small working picture of that part, and its features slide out beside it. Move away and the rack
 * closes again after three seconds. Shapes are written flat and one affine map per face does the projection.
 * It is an illustration of a generic machine, not a render of any real product.
 */
const K = 0.866;
const W = 180, D = 130, H = 290;
const CX = 215, CY = 330;
const UNIT_H = 39, GAP = 4.4, PAD = 12, PULL = 104;
const X0 = 10, X1 = W - 10, UW = X1 - X0;
const N = RACK_UNITS.length;
const unitTop = (i: number) => PAD + i * (UNIT_H + GAP);
const pt = (x: number, y: number, z: number): [number, number] => [CX + (x - y) * K, CY + (x + y) * 0.5 - z];
const FRONT = `matrix(${K} 0.5 0 1 ${CX - D * K} ${CY + D * 0.5 - H})`;
const SIDE = `matrix(${-K} 0.5 0 1 ${CX + W * K} ${CY + W * 0.5 - H})`;
const TOP = `matrix(${K} 0.5 ${-K} 0.5 ${CX} ${CY - H})`;
const INK = "#07191E", INK2 = "#0C2229", INK3 = "#123039", INK4 = "#1B434D", GREEN = "#02F5A1", AMBER = "#FFB347", LINE = "#0A8F6A";
const mono = { fontFamily: "var(--font-mono), monospace" } as const;
const HOLD_MS = 3000;
/** The unit that is out when the page loads, and the one the rack returns to when the pointer has been away. */
const REST = RACK_UNITS.findIndex((u) => u.key === "models");
const initial = () => Array.from({ length: N }, (_, i) => (i === REST ? 1 : 0));

function Led({ x, y, on, delay = 0, amber = false }: { x: number; y: number; on: boolean; delay?: number; amber?: boolean }) {
  return <rect x={x} y={y} width="3.6" height="3.6" rx=".6" fill={amber ? AMBER : GREEN} opacity={on ? 1 : 0.22} className={on ? "tok-blink tok-keep" : ""} style={{ animationDelay: `${delay}s`, animationDuration: `${1.1 + (delay % 1.3)}s` }} />;
}

function Faceplate({ label, i, w }: { label: string; i: number; w: number }) {
  return (
    <g>
      <rect width={w} height={UNIT_H} rx="3" fill={INK3} stroke={INK4} />
      <text x="9" y="17" fontSize="7.6" letterSpacing=".9" fill="#A9C1BC" style={mono}>{label}</text>
      {Array.from({ length: 12 }, (_, k) => <line key={k} x1={9 + k * 4.4} y1="25" x2={9 + k * 4.4} y2={UNIT_H - 7} stroke={INK4} />)}
      {[0, 1, 2, 3].map((k) => (
        <g key={k} transform={`translate(${w - 62 + k * 13} 8)`}>
          <rect width="9" height={UNIT_H - 16} rx="1.4" fill={INK2} stroke={INK4} />
          <Led x={2.7} y={UNIT_H - 24} on={(i + k) % 3 !== 1} delay={-(i * 0.9 + k * 0.45)} amber={(i + k) % 5 === 0} />
        </g>
      ))}
    </g>
  );
}

/* Trays: what is on top of each unit when it is out. Local coordinates are 160 wide and 104 deep. */
function Fan({ x, y, d }: { x: number; y: number; d: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="10.5" fill={INK} stroke={INK4} />
      <g className="tok-fan tok-keep" style={{ animationDuration: `${d}s` }} stroke={GREEN} strokeWidth="1.2" fill="none" strokeLinecap="round">
        {[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0 C-1.5 -4 -1 -7.5 2.5 -9" />)}
      </g>
    </g>
  );
}

function Tray({ kind }: { kind: (typeof RACK_UNITS)[number]["key"] }) {
  const base = <rect x="3" y="3" width="154" height="98" rx="2.5" fill={INK} stroke={INK4} />;
  if (kind === "models") {
    return (
      <g>{base}
        {[0, 1, 2, 3].map((c) => (
          <g key={c} transform={`translate(${8 + c * 37.5} 8)`}>
            <rect width="33" height="88" rx="2" fill={INK3} stroke={INK4} />
            <rect x="1.5" y="1.5" width="30" height="85" rx="1.5" fill="#0A2027" />
            <Fan x={16.5} y={26} d={0.9 + (c % 3) * 0.14} /><Fan x={16.5} y={62} d={1.05 + ((c + 1) % 3) * 0.14} />
            <rect x="3" y="80" width="27" height="1.6" fill={GREEN} opacity=".7" />
          </g>
        ))}
      </g>
    );
  }
  if (kind === "agents") {
    const nodes: [number, number][] = [[24, 24], [52, 18], [76, 36], [92, 62], [120, 52], [136, 80], [104, 84]];
    const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 6], [6, 5], [4, 6]];
    return (
      <g>{base}
        <rect x="8" y="8" width="88" height="50" rx="4" fill="#0C2D2A" stroke={GREEN} strokeOpacity=".45" strokeDasharray="3 3" />
        <rect x="70" y="44" width="84" height="52" rx="4" fill="#102A33" stroke="#6FA3B3" strokeOpacity=".5" strokeDasharray="3 3" />
        {links.map(([a, b], k) => <line key={k} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} stroke={INK4} strokeWidth="1.6" />)}
        {nodes.map(([x, y], k) => <rect key={k} x={x - 6} y={y - 6} width="12" height="12" rx="3" fill={INK3} stroke={GREEN} strokeWidth="1.2" />)}
        <circle r="2.6" fill={GREEN}><animateMotion dur="4s" repeatCount="indefinite" path="M24 24 L52 18 L76 36 L92 62 L120 52 L136 80" /></circle>
        <circle r="2.6" fill={GREEN}><animateMotion dur="3.2s" begin="-1.4s" repeatCount="indefinite" path="M104 84 L120 52 L92 62 L76 36" /></circle>
      </g>
    );
  }
  if (kind === "gateway") {
    const ys = [22, 52, 82];
    return (
      <g>{base}
        {ys.map((y, k) => (
          <g key={k}>
            <path d={`M8 ${y} L62 52`} stroke={INK4} strokeWidth="2" fill="none" /><path d={`M98 52 L140 ${y}`} stroke={INK4} strokeWidth="2" fill="none" />
            <rect x="140" y={y - 7} width="14" height="14" rx="2.5" fill={INK3} stroke={INK4} />
            <rect x="143" y={y - 1} width="8" height="1.6" fill={GREEN} opacity=".8" />
            <circle r="2.6" fill={GREEN}><animateMotion dur="3s" begin={`${k * -1}s`} repeatCount="indefinite" path={`M8 ${y} L62 52 L98 52 L140 ${ys[(k + 1) % 3]}`} /></circle>
          </g>
        ))}
        <rect x="62" y="34" width="36" height="36" rx="3" fill={INK3} stroke={GREEN} />
        <rect x="68" y="42" width="24" height="2" fill={INK4} /><rect x="68" y="49" width="16" height="2" fill={INK4} /><rect x="68" y="56" width="20" height="2" fill={INK4} />
      </g>
    );
  }
  if (kind === "policy") {
    return (
      <g>{base}
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k} transform={`translate(8 ${9 + k * 18})`}>
            <rect width="144" height="14" rx="2" fill={INK3} />
            <rect x="4" y="3" width="8" height="8" rx="1.6" fill={k === 2 ? AMBER : GREEN} />
            <rect x="18" y="4" width={58 + k * 11} height="2" fill={INK4} /><rect x="18" y="8.5" width="38" height="2" fill={INK4} />
          </g>
        ))}
        <rect x="0" y="4" width="3" height="96" fill={GREEN} opacity=".55">
          <animateTransform attributeName="transform" type="translate" values="8 0;150 0;8 0" dur="5s" repeatCount="indefinite" />
        </rect>
      </g>
    );
  }
  if (kind === "budgets") {
    const bars: [number, number, string][] = [[20, 58, GREEN], [30, 82, AMBER], [46, 100, AMBER], [10, 40, GREEN]];
    return (
      <g>{base}
        {bars.map(([a, b, c], k) => (
          <g key={k} transform={`translate(8 ${14 + k * 22})`}>
            <rect width="144" height="10" rx="2" fill={INK3} />
            <rect width="144" height="10" rx="2" fill={c} opacity=".9">
              <animate attributeName="width" values={`${a * 1.44};${b * 1.44};${a * 1.44}`} dur={`${5 + k * 0.7}s`} repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1" />
            </rect>
            <line x1="86" y1="-2" x2="86" y2="12" stroke="#6C8A86" /><line x1="115" y1="-2" x2="115" y2="12" stroke="#6C8A86" />
          </g>
        ))}
      </g>
    );
  }
  return (
    <g>{base}
      {[0, 1, 2, 3].map((k) => (
        <g key={k} transform={`translate(${8 + k * 40} 12)`}>
          <rect width="30" height="44" rx="2.5" fill={INK3} stroke={INK4} />
          <rect x="5" y="8" width="20" height="2" fill={INK4} /><rect x="5" y="15" width="14" height="2" fill={INK4} /><rect x="5" y="22" width="17" height="2" fill={INK4} />
          <rect x="5" y="34" width="20" height="3" fill={GREEN} opacity=".7" />
          {k < 3 && <line x1="30" y1="22" x2="40" y2="22" stroke={GREEN} strokeWidth="1.6" />}
        </g>
      ))}
      {[0, 1, 2].map((k) => (
        <g key={k} transform={`translate(8 ${66 + k * 11})`}>
          <rect width="6" height="6" rx="1" fill={GREEN} opacity=".8" className="tok-blink tok-keep" style={{ animationDelay: `${k * -0.7}s` }} />
          <rect x="12" y="2" width={90 + k * 18} height="2" fill={INK4} />
        </g>
      ))}
      <circle r="2.6" fill={GREEN}><animateMotion dur="3.4s" repeatCount="indefinite" path="M8 34 H152" /></circle>
    </g>
  );
}

/**
 * `auto` slides a random unit out every three seconds with no pointer needed (used on the sign-in panels, with `interactive={false}`, so no features are listed).
 * `tone="dark"` is for sitting straight on a dark panel: the floor and the rack edges are lit so the rack does not vanish into it.
 */
export function RackScene({ className, interactive = true, auto = false, tone = "light" }: { className?: string; interactive?: boolean; auto?: boolean; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  const [ps, setPs] = useState<number[]>(initial);
  const [active, setActive] = useState<number | null>(REST);
  const cur = useRef<number[]>(initial());
  const target = useRef<number | null>(REST);
  const intent = useRef<number | undefined>(undefined);
  const raf = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const tick = useCallback(() => {
    let busy = false;
    const next = cur.current.map((v, i) => {
      const t = target.current === i ? 1 : 0, d = t - v;
      if (Math.abs(d) < 0.002) return t;
      busy = true;
      return v + d * (d > 0 ? 0.11 : 0.2);
    });
    cur.current = next;
    setPs(next);
    if (busy) raf.current = requestAnimationFrame(tick);
  }, []);
  const go = useCallback((i: number | null) => { target.current = i; cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(tick); }, [tick]);
  /** Point at a unit. Switching from one unit to another waits a moment, so sweeping the pointer across the rack does not open every unit on the way. */
  const enter = useCallback((i: number) => {
    window.clearTimeout(timer.current);
    window.clearTimeout(intent.current);
    if (target.current === i) { setActive(i); return; }
    const commit = () => { setActive(i); go(i); };
    if (target.current === null) commit(); else intent.current = window.setTimeout(commit, 90);
  }, [go]);
  const holdThenClose = useCallback((ms: number) => {
    window.clearTimeout(timer.current);
    window.clearTimeout(intent.current);
    timer.current = window.setTimeout(() => { setActive(REST); go(REST); }, ms);
  }, [go]);
  useEffect(() => {
    if (!auto) return;
    const id = window.setInterval(() => {
      const options = RACK_UNITS.map((_, i) => i).filter((i) => i !== target.current);
      const i = options[Math.floor(Math.random() * options.length)];
      setActive(i); go(i);
    }, 3000);
    return () => window.clearInterval(id);
  }, [auto, go]);
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(intent.current); cancelAnimationFrame(raf.current); }, []);

  const g = Math.min(1, ps.reduce((a, b) => a + b, 0));
  const s = 1 - 0.05 * g;
  const push = `translate(${26 * g + 300 * (1 - s)} ${-8 * g + 300 * (1 - s)}) scale(${s})`;
  const floor = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7];
  const unit = active === null ? null : RACK_UNITS[active];

  return (
    <div className={className} onPointerEnter={interactive ? () => window.clearTimeout(timer.current) : undefined} onPointerLeave={interactive ? (e) => holdThenClose(e.pointerType === "mouse" ? HOLD_MS : HOLD_MS * 3) : undefined}>
      <div className="md:relative">
        <svg viewBox="0 0 700 560" className="w-full h-auto block" style={dark ? { filter: "brightness(1.45) drop-shadow(0 0 0.7px rgba(140,255,215,.75))" } : undefined} role="group" aria-label="A server rack whose units are the parts of the platform. Point at a unit to slide it out and see its features.">
          <defs>
            <linearGradient id="rk-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".10" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></linearGradient>
            <radialGradient id="rk-floor" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={dark ? GREEN : INK} stopOpacity={dark ? ".16" : ".16"} /><stop offset="1" stopColor={dark ? GREEN : INK} stopOpacity="0" /></radialGradient>
            <radialGradient id="rk-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={GREEN} stopOpacity=".09" /><stop offset="1" stopColor={GREEN} stopOpacity="0" /></radialGradient>
            <radialGradient id="fl-g" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
            <mask id="fl-m"><ellipse cx="300" cy="340" rx="290" ry="170" fill="url(#fl-g)" /></mask>
            <clipPath id="rk-clip"><rect x="0" y="0" width={W} height={H} /></clipPath>
          </defs>

          {dark && <ellipse cx="330" cy="290" rx="330" ry="260" fill="url(#rk-halo)" />}
          <ellipse cx={CX + 10 + 20 * g} cy={CY + 120} rx={215 + 25 * g} ry={92} fill="url(#rk-floor)" />
          <g stroke={dark ? GREEN : INK} strokeOpacity={dark ? ".16" : ".15"} fill="none" mask="url(#fl-m)" transform="translate(-10 0)">
            {floor.map((i) => {
              const a = pt(i * 60 - 60, -120, 0), b = pt(i * 60 - 60, 420, 0), c = pt(-120, i * 60 - 60, 0), d = pt(420, i * 60 - 60, 0);
              return <g key={i}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} /><line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} /></g>;
            })}
          </g>


            {/* hit areas on the docked units, in the rack's own place and drawn under it, so a unit keeps the pointer when the rack recedes */}
            {interactive && <g transform={FRONT}>
              {RACK_UNITS.map((u, i) => (
                <g key={u.key} role="button" tabIndex={0} aria-label={`${u.title}: show features`} style={{ cursor: "pointer", outline: "none" }}
                  onPointerEnter={() => enter(i)} onFocus={() => enter(i)} onBlur={() => holdThenClose(HOLD_MS)}
                  onClick={() => { enter(i); holdThenClose(HOLD_MS * 3); }}>
                  <rect x={X0} y={unitTop(i)} width={UW} height={UNIT_H} fill="transparent" />
                </g>
              ))}
          </g>}
          <g transform={push} style={{ pointerEvents: "none" }}>
            <g transform={SIDE}>
              <rect x="0" y="0" width={D} height={H} fill={INK2} />
              {Array.from({ length: 12 }, (_, i) => <line key={i} x1={14 + i * 8.5} y1="22" x2={14 + i * 8.5} y2={H - 22} stroke={INK4} strokeOpacity=".6" />)}
              <rect x="0" y="0" width={D} height={H} fill="url(#rk-shine)" />
            </g>

            <g transform={FRONT}>
              <rect x="0" y="0" width={W} height={H} fill={INK} />
              <g clipPath="url(#rk-clip)">
                {RACK_UNITS.map((u, i) => {
                  const others = Math.max(0, ...ps.filter((_, j) => j !== i));
                  return (
                    <g key={u.key} transform={`translate(${X0} ${unitTop(i)})`} opacity={1 - 0.5 * others}>
                      {ps[i] > 0.001 ? (
                        <g>
                          <rect width={UW} height={UNIT_H} rx="3" fill="#030E11" stroke={INK3} />
                          <line x1="2" y1="6" x2={UW - 2} y2="6" stroke={INK3} /><line x1="2" y1={UNIT_H - 6} x2={UW - 2} y2={UNIT_H - 6} stroke={INK3} />
                        </g>
                      ) : <Faceplate label={u.label} i={i} w={UW} />}
                    </g>
                  );
                })}
              </g>
              <rect x="0" y="0" width={W} height={H} fill="url(#rk-shine)" />
              <rect x="0" y="0" width={W} height={H} fill="none" stroke={INK4} />
            </g>

            <g transform={TOP}>
              <rect x="0" y="0" width={W} height={D} fill="#0F2A31" stroke={INK4} />
              <rect x="14" y="14" width={W - 28} height={D - 28} rx="3" fill={INK} stroke={INK4} />
              {Array.from({ length: 6 }, (_, i) => <line key={i} x1="26" y1={28 + i * 14} x2={W - 26} y2={28 + i * 14} stroke={INK4} />)}
            </g>

            {/* each unit that is out: its right side, its top with the tray, then its faceplate, nearest last */}
            {RACK_UNITS.map((u, i) => ({ u, i })).sort((a, b) => (a.i === active ? 2 : ps[a.i]) - (b.i === active ? 2 : ps[b.i])).map(({ u, i }) => {
              const p = ps[i];
              if (p < 0.001) return null;
              const pull = PULL * p, zTop = H - unitTop(i);
              const sx = pt(X1, D + pull / 2, zTop - UNIT_H / 2);
              return (
                <g key={u.key} onPointerEnter={() => enter(i)} style={{ pointerEvents: "auto" }}>
                  <g transform={`matrix(${-K} 0.5 0 1 ${CX + (X1 - D) * K} ${CY + (X1 + D) * 0.5 - zTop})`}>
                    <rect x="0" y="0" width={pull} height={UNIT_H} fill={INK2} stroke={INK4} />
                    <line x1="4" y1="12" x2={Math.max(4, pull - 4)} y2="12" stroke={INK4} /><line x1="4" y1="26" x2={Math.max(4, pull - 4)} y2="26" stroke={INK4} />
                  </g>
                  <g transform={`matrix(${K} 0.5 ${-K} 0.5 ${CX} ${CY - zTop})`}>
                    <clipPath id={`tray-${i}`}><rect x={X0} y={D} width={UW} height={pull} /></clipPath>
                    <rect x={X0} y={D} width={UW} height={pull} fill="#0F2A31" stroke={INK4} />
                    <g clipPath={`url(#tray-${i})`}><g transform={`translate(${X0} ${D - PULL + pull})`}><Tray kind={u.key} /></g></g>
                  </g>
                  <g transform={`matrix(${K} 0.5 0 1 ${CX - (D + pull) * K} ${CY + (D + pull) * 0.5 - zTop})`}>
                    <g transform={`translate(${X0} 0)`}>
                      <Faceplate label={u.label} i={i} w={UW} />
                      <rect x="-3" y="9" width="3" height="21" rx="1" fill={INK4} /><rect x={UW} y="9" width="3" height="21" rx="1" fill={INK4} />
                    </g>
                    <rect x={X0} y="0" width={UW} height={UNIT_H} rx="3" fill="url(#rk-shine)" />
                  </g>
                  {interactive && <path d={`M${sx[0]} ${sx[1]} H${415 - 26 * g}`} stroke={LINE} strokeWidth="1.2" fill="none" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} />}
                </g>
              );
            })}

          </g>
        </svg>

        {interactive && <div className="mt-4 md:mt-0 md:absolute md:right-0 md:top-[3%] md:w-[41%] min-h-[19rem] md:min-h-0" aria-live="polite">
          <div className="flex flex-wrap gap-1.5 mb-4">
            {RACK_UNITS.map((u, i) => (
              <button key={u.key} type="button" onPointerEnter={() => enter(i)} onFocus={() => enter(i)} onClick={() => { enter(i); holdThenClose(HOLD_MS * 3); }}
                className={"rounded-full border px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors " + (active === i ? "border-ink-800 bg-ink-800 text-text-inverse" : "border-border-strong bg-surface/90 text-text-secondary hover:border-ink-800 hover:text-text-primary")}>
                {u.label.toLowerCase().replace("&", "and")}
              </button>
            ))}
          </div>
          {unit === null ? (
            <div key="idle" className="tok-fade-in">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-tertiary">The rack</p>
              <ul className="mt-3 space-y-1.5">
                {RACK_UNITS.map((u, i) => (
                  <li key={u.key}>
                    <button type="button" onPointerEnter={() => enter(i)} onFocus={() => enter(i)} onClick={() => { enter(i); holdThenClose(HOLD_MS * 3); }}
                      className="w-full text-left rounded-lg border border-border bg-surface/90 px-3.5 py-2.5 hover:border-ink-800 transition-colors">
                      <span className="block text-[13.5px] font-semibold text-text-primary">{u.title}</span>
                      <span className="block text-xs text-text-secondary mt-0.5">{u.tagline}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div key={unit.key}>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent-700 tok-slide-in" style={{ animationDelay: "0ms" }}>{unit.title}</p>
              <p className="mt-1 text-sm text-text-secondary tok-slide-in" style={{ animationDelay: "40ms" }}>{unit.tagline}</p>
              <ul className="mt-3 space-y-1.5">
                {unit.features.map((f, k) => (
                  <li key={f.name} className="tok-slide-in" style={{ animationDelay: `${120 + k * 75}ms` }}>
                    <Link href={f.href} className="block rounded-lg border border-border bg-surface/95 px-3.5 py-2 hover:border-ink-800 hover:shadow-card transition-colors">
                      <span className="block text-[13.5px] font-semibold text-text-primary">{f.name}</span>
                      <span className="block text-xs text-text-secondary mt-0.5 leading-snug">{f.note}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={unit.href} className="tok-slide-in mt-3 inline-block text-sm font-semibold text-text-primary underline underline-offset-4 decoration-border-strong hover:decoration-accent-500" style={{ animationDelay: `${160 + unit.features.length * 75}ms` }}>
                Open {unit.title}
              </Link>
            </div>
          )}
        </div>}
      </div>
    </div>
  );
}
