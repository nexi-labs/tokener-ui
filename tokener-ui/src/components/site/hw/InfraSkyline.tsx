/**
 * A skyline of server stacks along a data rail, with a gateway gantry at intervals: the platform's own layout read as a yard.
 * Stacks are columns of rack-unit blocks, some with vents or a fan, grouped the way an estate is (compute, storage, models). Each
 * gantry is a checkpoint that every stack's traffic passes under, named for a control-plane feature. One packet runs the rail.
 * Greys only, with one thin green line per gantry, so it can sit behind text. Heights come from a fixed generator, so server and client match.
 */
const W = 1920, H = 180, GROUND = 156, UNIT = 17, GAP = 2, COL = 50;

function lcg(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

type Block = { x: number; y: number; w: number; kind: 0 | 1 | 2 };
function build(seed: number) {
  const r = lcg(seed);
  const blocks: Block[] = [];
  let x = 0;
  while (x < W) {
    const wide = r() < 0.18 ? 2 : 1;
    const w = wide * COL + (wide - 1) * 4;
    const n = 1 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const q = r();
      blocks.push({ x, y: GROUND - (k + 1) * (UNIT + GAP) + GAP, w, kind: q < 0.18 ? 1 : q < 0.28 ? 2 : 0 });
    }
    x += w + 4 + (r() < 0.25 ? COL * 0.5 : 0);
  }
  return blocks;
}
const GANTRIES = [{ x: 150, label: "GATEWAY" }, { x: 790, label: "POLICY" }, { x: 1230, label: "BUDGETS" }, { x: 1700, label: "AUDIT" }];

export function InfraSkyline({ tone = "light", seed = 7, labels = true, className = "" }: { tone?: "light" | "dark"; seed?: number; labels?: boolean; className?: string }) {
  const c = tone === "dark"
    ? { block: "#10242B", mark: "#1A3640", frame: "#1F3A45", text: "#3F6470", rail: "#1F3A45" }
    : { block: "#D8E3DF", mark: "#AFC2BC", frame: "#7F9A92", text: "#678079", rail: "#7F9A92" };
  const blocks = build(seed);
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className={`w-full pointer-events-none select-none ${className}`}>
      <g>
        {blocks.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={b.y} width={b.w} height={UNIT} fill={c.block} />
            {b.kind === 1 && [5, 8.5, 12].map((dy) => <line key={dy} x1={b.x + 8} y1={b.y + dy} x2={b.x + b.w - 8} y2={b.y + dy} stroke={c.mark} />)}
            {b.kind === 2 && <circle cx={b.x + b.w - 11} cy={b.y + UNIT / 2} r="5.2" fill="none" stroke={c.mark} strokeWidth="1.4" />}
          </g>
        ))}
      </g>
      {GANTRIES.map((g) => (
        <g key={g.label} fill="none" stroke={c.frame} strokeWidth="3">
          <path d={`M${g.x} ${GROUND} V34 M${g.x + 64} ${GROUND} V34`} />
          <path d={`M${g.x - 22} 34 H${g.x + 86}`} strokeWidth="5" />
          <path d={`M${g.x + 12} 34 V16 H${g.x + 52} V34`} strokeWidth="2" />
          <path d={`M${g.x} 118 H${g.x + 64}`} strokeWidth="2" />
          <path d={`M${g.x + 4} 40 H${g.x + 60}`} stroke="#02F5A1" strokeWidth="1.5" opacity={tone === "dark" ? 0.8 : 0.9} />
          {labels && <text x={g.x + 32} y="9" textAnchor="middle" fontSize="9" letterSpacing="1.6" fill={c.text} stroke="none" style={{ fontFamily: "var(--font-mono), monospace" }}>{g.label}</text>}
        </g>
      ))}
      <line x1="0" y1={GROUND + 3} x2={W} y2={GROUND + 3} stroke={c.rail} />
      <path d={`M0 ${GROUND + 13} H${W}`} stroke={c.rail} strokeWidth="2" strokeDasharray="14 9" fill="none" />
      <path d={`M0 ${GROUND + 13} H${W}`} stroke="#02F5A1" strokeWidth="2" fill="none" pathLength={1000} className="tok-rail tok-keep" />
    </svg>
  );
}
