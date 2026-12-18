/**
 * One animated hardware panel for each product page, in the same hand as the GPU card on the gateway page: a dark board seen from above, a few
 * moving parts that act out what the product does, and datasheet callouts. All generic and original. Each scene uses fixed SVG ids, so draw one per page.
 */
const INK = "#07191E", INK2 = "#0C2229", INK3 = "#123039", INK4 = "#1B434D", GREEN = "#02F5A1", AMBER = "#FFB347", RED = "#FF7A59";
const mono = { fontFamily: "var(--font-mono), monospace" } as const;
const CALL = "#9DB3AE";

export type ProductArtKind = "policy" | "budgets" | "optimize" | "documents" | "observability" | "providers" | "agents";

function Shell({ id, label, children, callouts }: { id: string; label: string; children: React.ReactNode; callouts: { t: string; d: string; x: number; y: number; anchor?: "start" | "end" }[] }) {
  return (
    <svg viewBox="0 0 560 330" className="w-full h-auto" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${id}-bd`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12333B" /><stop offset="1" stopColor="#07191E" /></linearGradient>
        <clipPath id={`${id}-in`}><rect x="40" y="56" width="480" height="212" rx="9" /></clipPath>
      </defs>
      <ellipse cx="280" cy="304" rx="236" ry="12" fill={INK} opacity=".10" />
      <rect x="30" y="46" width="500" height="232" rx="14" fill={INK2} stroke={INK4} />
      <rect x="38" y="54" width="484" height="216" rx="10" fill={`url(#${id}-bd)`} stroke={INK4} />
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={74 + i * 29} y="278" width="13" height="12" fill="#D9B45B" />)}
      <g clipPath={`url(#${id}-in)`}>{children}</g>
      <rect x="62" y="60" width="436" height="3" rx="1.5" fill={GREEN} opacity=".85" className="tok-blink tok-keep" style={{ animationDuration: "3s" }} />
      <g fontSize="10" letterSpacing="1.2" fill="#5B7A76" style={mono} stroke="none">
        {callouts.map((c, i) => (
          <g key={i}>
            <path d={c.d} fill="none" stroke={CALL} />
            <text x={c.x} y={c.y} textAnchor={c.anchor ?? "start"}>{c.t}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

function Pulse({ path, dur, begin = 0, color = GREEN, r = 3 }: { path: string; dur: number; begin?: number; color?: string; r?: number }) {
  return <circle r={r} fill={color}><animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" path={path} /></circle>;
}

/* ---------- Policy engine: requests meet a rule set, and leave as allowed or denied ---------- */
function PolicyArt() {
  return (
    <Shell id="pa" label="Requests passing through a rule set and leaving as allowed or denied" callouts={[
      { t: "RULES", d: "M270 76 V28 H318", x: 324, y: 32 },
      { t: "ALLOW", d: "M455 96 V30 H500", x: 506, y: 34 },
      { t: "DENY", d: "M455 254 V300 H500", x: 506, y: 304 },
    ]}>
      {[0, 1, 2].map((k) => (
        <g key={k} transform={`translate(60 ${88 + k * 60})`}>
          <rect width="76" height="38" rx="5" fill={INK3} stroke={INK4} />
          <rect x="9" y="9" width="40" height="3" fill={INK4} /><rect x="9" y="16" width="52" height="3" fill={INK4} /><rect x="9" y="23" width="30" height="3" fill={INK4} />
        </g>
      ))}
      <rect x="190" y="76" width="160" height="176" rx="8" fill={INK} stroke={INK4} />
      <text x="202" y="94" fontSize="9" letterSpacing="1.4" fill="#7FA09A" style={mono}>POLICY V14</text>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k} transform={`translate(202 ${104 + k * 28})`}>
          <rect width="136" height="22" rx="3" fill={INK3} />
          <rect x="6" y="6" width="10" height="10" rx="2" fill={k === 3 ? AMBER : GREEN} />
          <rect x="24" y="7" width={70 + k * 8} height="3" fill={INK4} /><rect x="24" y="13" width="44" height="3" fill={INK4} />
        </g>
      ))}
      <rect x="190" y="100" width="160" height="22" fill={GREEN} opacity=".16">
        <animateTransform attributeName="transform" type="translate" values="0 0;0 132;0 0" dur="6s" repeatCount="indefinite" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" />
      </rect>
      <rect x="410" y="86" width="86" height="42" rx="6" fill="#0B3A2F" stroke={GREEN} strokeOpacity=".7" />
      <text x="424" y="111" fontSize="10" letterSpacing="1.4" fill={GREEN} style={mono}>ALLOWED</text>
      <rect x="410" y="204" width="86" height="42" rx="6" fill="#3A2A12" stroke={AMBER} strokeOpacity=".7" />
      <text x="424" y="229" fontSize="10" letterSpacing="1.4" fill={AMBER} style={mono}>DENIED</text>
      <path d="M136 107 H190 M350 107 H410 M136 167 H190 M350 167 C380 167 384 225 410 225 M136 227 H190 M350 227 C380 227 384 110 410 110" stroke={INK4} strokeWidth="2" fill="none" />
      <Pulse path="M136 107 H190 H350 C380 107 390 107 410 107" dur={3.6} />
      <Pulse path="M136 167 H190 H350 C380 167 384 225 410 225" dur={3.6} begin={-1.2} color={AMBER} />
      <Pulse path="M136 227 H190 H350 C380 227 384 110 410 110" dur={3.6} begin={-2.4} />
    </Shell>
  );
}

/* ---------- Cost and budgets: a gauge with warn, throttle and block, and budgets at each level ---------- */
function BudgetsArt() {
  const cx = 170, cy = 226, r = 84;
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [cx + r * Math.cos(Math.PI * (1 - a)), cy - r * Math.sin(Math.PI * (1 - a))];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const bars: { l: string; a: number; b: number; c: string }[] = [
    { l: "ORGANIZATION", a: 34, b: 61, c: GREEN }, { l: "DEPARTMENT", a: 42, b: 84, c: AMBER },
    { l: "PROJECT", a: 56, b: 100, c: RED }, { l: "USER", a: 12, b: 38, c: GREEN },
  ];
  return (
    <Shell id="bg" label="A gauge with warn, throttle and block zones, and budget bars at four levels" callouts={[
      { t: "WARN", d: "M118 160 V112 H70", x: 64, y: 116, anchor: "end" },
      { t: "THROTTLE", d: "M170 142 V90 H220", x: 226, y: 94 },
      { t: "BLOCK", d: "M246 206 V300 H200", x: 194, y: 304, anchor: "end" },
    ]}>
      <path d={arc(0, 1)} stroke={INK} strokeWidth="22" fill="none" strokeLinecap="butt" />
      <path d={arc(0, 0.6)} stroke={GREEN} strokeWidth="14" fill="none" opacity=".9" />
      <path d={arc(0.62, 0.84)} stroke={AMBER} strokeWidth="14" fill="none" opacity=".9" />
      <path d={arc(0.86, 1)} stroke={RED} strokeWidth="14" fill="none" opacity=".9" />
      {Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI * (1 - i / 10);
        return <line key={i} x1={cx + (r - 20) * Math.cos(a)} y1={cy - (r - 20) * Math.sin(a)} x2={cx + (r - 27) * Math.cos(a)} y2={cy - (r - 27) * Math.sin(a)} stroke="#6C8A86" />;
      })}
      <g>
        <path d={`M${cx} ${cy} L${cx} ${cy - r + 16}`} stroke="#E8F2EF" strokeWidth="3" strokeLinecap="round" />
        <animateTransform attributeName="transform" type="rotate" values={`-74 ${cx} ${cy};20 ${cx} ${cy};62 ${cx} ${cy};-74 ${cx} ${cy}`} keyTimes="0;.45;.62;1" dur="9s" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1;.4 0 .2 1" />
      </g>
      <circle cx={cx} cy={cy} r="9" fill={INK2} stroke={GREEN} strokeWidth="1.5" />
      <text x={cx} y={cy + 30} textAnchor="middle" fontSize="9" letterSpacing="1.6" fill="#7FA09A" style={mono}>TOKENS THIS MONTH</text>
      {bars.map((b, k) => (
        <g key={k} transform={`translate(322 ${86 + k * 40})`}>
          <text y="-6" fontSize="8.5" letterSpacing="1.3" fill="#7FA09A" style={mono}>{b.l}</text>
          <rect width="176" height="12" rx="2.5" fill={INK} stroke={INK4} />
          <rect width="176" height="12" rx="2.5" fill={b.c} opacity=".9">
            <animate attributeName="width" values={`${b.a * 1.76};${b.b * 1.76};${b.a * 1.76}`} dur={`${6 + k * 0.8}s`} repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1" />
          </rect>
          <line x1={176 * 0.6} y1="-2" x2={176 * 0.6} y2="14" stroke="#6C8A86" /><line x1={176 * 0.85} y1="-2" x2={176 * 0.85} y2="14" stroke="#6C8A86" />
        </g>
      ))}
    </Shell>
  );
}

/* ---------- Cost optimization: a wide stream of tokens squeezed to a narrow one ---------- */
function OptimizeArt() {
  const rowsIn = [0, 1, 2, 3, 4];
  const rowBlocks = (row: number, count: number, size: number) =>
    Array.from({ length: count }, (_, i) => {
      const w = size * (1 + ((i * 7 + row * 3) % 3) * 0.55);
      return { w, k: i };
    });
  return (
    <Shell id="co" label="A wide stream of tokens passing through a converter and leaving as a narrower stream" callouts={[
      { t: "INPUT", d: "M120 84 V34 H70", x: 64, y: 38, anchor: "end" },
      { t: "CONVERT", d: "M280 76 V30 H330", x: 336, y: 34 },
      { t: "OUTPUT", d: "M450 112 V34 H500", x: 506, y: 38 },
    ]}>
      <g clipPath="url(#co-l)">
        <clipPath id="co-l"><rect x="52" y="76" width="176" height="176" /></clipPath>
        <g>
          <animateTransform attributeName="transform" type="translate" values="-30 0;0 0" dur="1.6s" repeatCount="indefinite" />
          {rowsIn.map((r) => {
            let x = 22;
            return (
              <g key={r} transform={`translate(0 ${90 + r * 31})`}>
                {rowBlocks(r, 12, 10).map((b) => { const el = <rect key={b.k} x={x} width={b.w} height="20" rx="3" fill={b.k % 5 === 2 ? "#2E6B63" : INK3} stroke={INK4} />; x += b.w + 4; return el; })}
              </g>
            );
          })}
        </g>
      </g>
      <polygon points="236,86 322,126 322,206 236,246" fill={INK} stroke={INK4} />
      <polygon points="248,104 310,134 310,198 248,228" fill={INK3} />
      {[0, 1, 2, 3].map((k) => (
        <line key={k} x1="252" y1={120 + k * 28} x2="306" y2={140 + k * 17} stroke={GREEN} strokeWidth="1.4" opacity=".7">
          <animate attributeName="opacity" values=".15;.9;.15" dur="1.6s" begin={`${k * 0.2}s`} repeatCount="indefinite" />
        </line>
      ))}
      <g clipPath="url(#co-r)">
        <clipPath id="co-r"><rect x="332" y="76" width="176" height="176" /></clipPath>
        <g>
          <animateTransform attributeName="transform" type="translate" values="-30 0;0 0" dur="1.6s" repeatCount="indefinite" />
          {[0, 1].map((r) => {
            let x = 316;
            return (
              <g key={r} transform={`translate(0 ${138 + r * 31})`}>
                {rowBlocks(r, 8, 15).map((b) => { const el = <rect key={b.k} x={x} width={b.w} height="20" rx="3" fill="#2E6B63" stroke={GREEN} strokeOpacity=".5" />; x += b.w + 4; return el; })}
              </g>
            );
          })}
        </g>
      </g>
      <g transform="translate(332 222)">
        <rect width="14" height="14" rx="3" fill="#0B3A2F" stroke={GREEN} />
        <path d="M3.5 7.5 L6 10 L10.5 4.5" stroke={GREEN} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text x="22" y="11" fontSize="9" letterSpacing="1.2" fill="#7FA09A" style={mono}>EVERY NUMBER KEPT</text>
      </g>
    </Shell>
  );
}

/* ---------- Document processing: a page is scanned, redacted and read into fields ---------- */
function DocumentsArt() {
  const widths = [100, 112, 84, 108, 96, 112, 76, 104, 90];
  const pii = new Set([1, 4, 6]);
  return (
    <Shell id="dc" label="A document being scanned, with personal details redacted and fields extracted" callouts={[
      { t: "SCAN", d: "M130 76 V30 H80", x: 74, y: 34, anchor: "end" },
      { t: "REDACT", d: "M250 112 V34 H300", x: 306, y: 38 },
      { t: "EXTRACT", d: "M440 96 V34 H490", x: 496, y: 38 },
    ]}>
      <g transform="translate(66 74)">
        <rect width="150" height="184" rx="4" fill="#E9EFED" stroke="#C6D3CF" />
        <rect x="14" y="14" width="46" height="6" fill="#9DB0AB" />
        {widths.map((w, k) => (
          <g key={k} transform={`translate(14 ${34 + k * 16})`}>
            <rect width={w} height="5" rx="1" fill="#B8C7C3" />
            {pii.has(k) && (
              <rect x="14" y="-3" width="0" height="11" rx="1.5" fill={INK}>
                <animate attributeName="width" values="0;0;56;56;0" keyTimes="0;.3;.4;.9;1" dur="6s" begin={`${[1, 4, 6].indexOf(k) * 0.5}s`} repeatCount="indefinite" />
              </rect>
            )}
          </g>
        ))}
        <rect x="-4" y="0" width="158" height="3" fill={GREEN}>
          <animate attributeName="y" values="4;178;4" dur="4.2s" repeatCount="indefinite" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" />
        </rect>
        <rect x="-4" y="0" width="158" height="22" fill={GREEN} opacity=".14">
          <animate attributeName="y" values="-18;156;-18" dur="4.2s" repeatCount="indefinite" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" />
        </rect>
      </g>
      {["SCAN", "REDACT", "PRICE"].map((t, k) => (
        <g key={t} transform={`translate(248 ${100 + k * 54})`}>
          <rect width="72" height="34" rx="5" fill={INK} stroke={INK4} />
          <text x="10" y="21" fontSize="9.5" letterSpacing="1.4" fill="#A9C1BC" style={mono}>{t}</text>
          <rect x="58" y="14" width="6" height="6" rx="1.2" fill={GREEN} className="tok-blink tok-keep" style={{ animationDelay: `${k * -0.6}s` }} />
          {k < 2 && <line x1="36" y1="34" x2="36" y2="54" stroke={GREEN} strokeWidth="1.5" strokeDasharray="3 3" className="tok-dash tok-keep" />}
        </g>
      ))}
      <path d="M216 117 H248 M320 117 H350" stroke={INK4} strokeWidth="2" fill="none" />
      <Pulse path="M216 117 H248 M320 117 H350" dur={2.2} />
      <g transform="translate(362 96)">
        <rect width="134" height="148" rx="6" fill={INK} stroke={INK4} />
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k} transform={`translate(10 ${12 + k * 26})`}>
            <rect width="9" height="9" rx="2" fill={GREEN} opacity=".85" />
            <rect x="16" y="0" width={34 + (k % 3) * 8} height="4" fill="#6C8A86" />
            <rect x="16" y="9" width="0" height="5" rx="1" fill="#E8F2EF">
              <animate attributeName="width" values="0;0;88;88;0" keyTimes="0;.25;.4;.9;1" dur="6s" begin={`${k * 0.45}s`} repeatCount="indefinite" />
            </rect>
          </g>
        ))}
      </g>
    </Shell>
  );
}

/* ---------- Observability and audit: live charts above an append-only ledger ---------- */
function ObservabilityArt() {
  const pts = (seed: number) => Array.from({ length: 41 }, (_, i) => {
    const t = (i / 20) * 2 * Math.PI;
    return `${i === 0 ? "M" : "L"}${(i * 13.7).toFixed(1)} ${(34 + Math.sin(t * 2 + seed) * 13 + Math.sin(t * 3 + seed * 2) * 7).toFixed(1)}`;
  }).join(" ");
  const rows = Array.from({ length: 8 }, (_, i) => i % 4);
  return (
    <Shell id="ob" label="Live charts above a scrolling audit ledger" callouts={[
      { t: "ANALYTICS", d: "M190 74 V30 H240", x: 246, y: 34 },
      { t: "ALERTS", d: "M452 80 V30 H500", x: 506, y: 34 },
      { t: "AUDIT TRAIL", d: "M80 258 V304 H120", x: 126, y: 308 },
    ]}>
      <rect x="56" y="72" width="280" height="84" rx="6" fill={INK} stroke={INK4} />
      {[0, 1, 2].map((k) => <line key={k} x1="56" y1={92 + k * 22} x2="336" y2={92 + k * 22} stroke={INK3} />)}
      <clipPath id="ob-ch"><rect x="58" y="74" width="276" height="80" /></clipPath>
      <g clipPath="url(#ob-ch)">
        <g transform="translate(58 82)">
          <animateTransform attributeName="transform" type="translate" values="58 82;-216 82" dur="9s" repeatCount="indefinite" />
          <path d={pts(0)} stroke={GREEN} strokeWidth="2" fill="none" />
        </g>
        <g transform="translate(58 82)">
          <animateTransform attributeName="transform" type="translate" values="58 100;-216 100" dur="13s" repeatCount="indefinite" />
          <path d={pts(2)} stroke={AMBER} strokeWidth="1.6" fill="none" opacity=".85" />
        </g>
      </g>
      <rect x="352" y="72" width="144" height="84" rx="6" fill={INK} stroke={INK4} />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <rect key={k} x={366 + k * 21} y="140" width="13" height="0" rx="2" fill={k === 4 ? AMBER : GREEN} opacity=".9">
          <animate attributeName="height" values={`${14 + k * 6};${50 - k * 4};${14 + k * 6}`} dur={`${3 + k * 0.5}s`} repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1" />
          <animate attributeName="y" values={`${140 - (14 + k * 6)};${140 - (50 - k * 4)};${140 - (14 + k * 6)}`} dur={`${3 + k * 0.5}s`} repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1" />
        </rect>
      ))}
      <rect x="56" y="170" width="440" height="82" rx="6" fill={INK} stroke={INK4} />
      <clipPath id="ob-lg"><rect x="58" y="172" width="436" height="78" /></clipPath>
      <g clipPath="url(#ob-lg)">
        <g>
          <animateTransform attributeName="transform" type="translate" values="0 0;0 -76" dur="7s" repeatCount="indefinite" />
          {rows.map((k, i) => (
            <g key={i} transform={`translate(66 ${180 + i * 19})`}>
              <rect width="7" height="7" rx="1.4" fill={k === 2 ? AMBER : GREEN} />
              <rect x="16" y="1" width={60 + k * 14} height="4" fill="#6C8A86" /><rect x="190" y="1" width={90 + (k % 2) * 40} height="4" fill={INK4} />
              <rect x="360" y="-3" width="56" height="12" rx="3" fill={INK3} stroke={INK4} /><rect x="366" y="1" width="30" height="3" fill="#6C8A86" />
            </g>
          ))}
        </g>
      </g>
    </Shell>
  );
}

/* ---------- Provider registry: traffic reroutes when a provider degrades ---------- */
function ProvidersArt() {
  const provs = [
    { y: 74, t: "PROVIDER A", r: "EU" }, { y: 124, t: "PROVIDER B", r: "US" }, { y: 174, t: "PROVIDER C", r: "EU" }, { y: 224, t: "SELF-HOSTED", r: "ON-PREM" },
  ];
  const hubX = 190, hubY = 160;
  const path = (y: number) => `M${hubX + 38} ${hubY} C 300 ${hubY} 320 ${y + 17} 396 ${y + 17}`;
  return (
    <Shell id="pr" label="A gateway routing traffic to four providers, rerouting when one degrades" callouts={[
      { t: "HEALTH CHECK", d: "M440 72 V32 H400", x: 394, y: 36, anchor: "end" },
      { t: "FAILOVER", d: "M300 206 V300 H340", x: 346, y: 304 },
      { t: "REGION", d: "M500 224 V300 H470", x: 464, y: 304, anchor: "end" },
    ]}>
      <path d={`M62 ${hubY} H${hubX - 38}`} stroke={INK4} strokeWidth="2" fill="none" />
      <Pulse path={`M62 ${hubY} H${hubX - 38}`} dur={1.8} />
      <Pulse path={`M62 ${hubY} H${hubX - 38}`} dur={1.8} begin={-0.9} />
      <rect x={hubX - 38} y={hubY - 38} width="76" height="76" rx="8" fill={INK3} stroke={GREEN} />
      <text x={hubX} y={hubY - 6} textAnchor="middle" fontSize="9" letterSpacing="1.4" fill="#A9C1BC" style={mono}>GATEWAY</text>
      {[0, 1, 2].map((k) => <rect key={k} x={hubX - 22 + k * 16} y={hubY + 8} width="12" height="4" fill={INK4} />)}
      {provs.map((p, i) => <path key={i} d={path(p.y)} stroke={INK4} strokeWidth="2" fill="none" />)}
      {/* provider A degrades for a few seconds; its traffic moves to B */}
      <path d={path(provs[0].y)} stroke={AMBER} strokeWidth="2" strokeDasharray="4 5" fill="none" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.38;.42;.7;.74;1" dur="10s" repeatCount="indefinite" />
      </path>
      <g opacity="1">
        <animate attributeName="opacity" values="1;1;0;0;1;1" keyTimes="0;.38;.42;.7;.74;1" dur="10s" repeatCount="indefinite" />
        <Pulse path={path(provs[0].y)} dur={2} /><Pulse path={path(provs[0].y)} dur={2} begin={-1} />
      </g>
      <g opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.38;.42;.7;.74;1" dur="10s" repeatCount="indefinite" />
        <Pulse path={path(provs[1].y)} dur={2} color={AMBER} /><Pulse path={path(provs[1].y)} dur={2} begin={-1} color={AMBER} />
      </g>
      <Pulse path={path(provs[2].y)} dur={2.6} begin={-0.7} /><Pulse path={path(provs[3].y)} dur={3.1} begin={-1.5} />
      {provs.map((p, i) => (
        <g key={i} transform={`translate(396 ${p.y})`}>
          <rect width="116" height="34" rx="5" fill={INK} stroke={INK4} />
          {i === 0 && (
            <rect width="116" height="34" rx="5" fill="none" stroke={AMBER} strokeWidth="1.4" opacity="0">
              <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.38;.42;.7;.74;1" dur="10s" repeatCount="indefinite" />
            </rect>
          )}
          <text x="10" y="15" fontSize="8.5" letterSpacing="1.2" fill="#A9C1BC" style={mono}>{p.t}</text>
          <text x="10" y="27" fontSize="7.5" letterSpacing="1" fill="#5B7A76" style={mono}>{p.r}</text>
          <rect x="98" y="12" width="9" height="9" rx="2" fill={i === 0 ? GREEN : GREEN}>
            {i === 0 && <animate attributeName="fill" values={`${GREEN};${GREEN};${AMBER};${AMBER};${GREEN};${GREEN}`} keyTimes="0;.38;.42;.7;.74;1" dur="10s" repeatCount="indefinite" calcMode="discrete" />}
          </rect>
        </g>
      ))}
    </Shell>
  );
}

/* ---------- Agent OS: networks of agents, a mesh working a case, and a person deciding ---------- */
function AgentsArt() {
  const A: Record<string, [number, number]> = {
    a: [90, 108], b: [150, 88], c: [200, 128], d: [118, 164],
    e: [330, 164], f: [396, 130], g: [458, 176], h: [380, 220], p: [266, 150],
  };
  const links: [string, string][] = [["a", "b"], ["b", "c"], ["a", "d"], ["d", "c"], ["e", "f"], ["f", "g"], ["e", "h"], ["h", "g"], ["e", "g"]];
  return (
    <Shell id="ag" label="Agents grouped in networks, working a case together with a person approving one step" callouts={[
      { t: "NETWORK", d: "M110 74 V34 H70", x: 64, y: 38, anchor: "end" },
      { t: "MESH", d: "M420 112 V34 H470", x: 476, y: 38 },
      { t: "APPROVAL", d: "M266 184 V300 H306", x: 312, y: 304 },
    ]}>
      <rect x="64" y="70" width="170" height="130" rx="8" fill="#0C2D2A" stroke={GREEN} strokeOpacity=".45" strokeDasharray="4 4" />
      <rect x="306" y="104" width="190" height="136" rx="8" fill="#102A33" stroke="#6FA3B3" strokeOpacity=".55" strokeDasharray="4 4" />
      <path d="M234 128 L306 150" stroke={INK4} strokeWidth="2" strokeDasharray="3 4" fill="none" />
      {links.map(([a, b], k) => <line key={k} x1={A[a][0]} y1={A[a][1]} x2={A[b][0]} y2={A[b][1]} stroke={INK4} strokeWidth="2" />)}
      {Object.entries(A).filter(([k]) => k !== "p").map(([k, [x, y]], i) => (
        <g key={k} transform={`translate(${x - 12} ${y - 12})`}>
          <rect width="24" height="24" rx="6" fill={INK3} stroke={GREEN} strokeWidth="1.3" />
          <rect x="7" y="8" width="10" height="2.4" fill="#6C8A86" /><rect x="7" y="13" width="6" height="2.4" fill="#6C8A86" />
          <g transform="translate(17 -4)"><rect width="11" height="11" rx="2.5" fill={i % 4 === 3 ? AMBER : GREEN} /><text x="5.5" y="8.6" textAnchor="middle" fontSize="8" fontWeight="700" fill={INK} style={mono}>{["A", "A", "B", "A", "A", "B", "A", "C"][i]}</text></g>
        </g>
      ))}
      {/* the person in the loop */}
      <g transform={`translate(${A.p[0]} ${A.p[1]})`}>
        <circle r="17" fill={INK} stroke={AMBER} strokeWidth="1.5" className="tok-blink tok-keep" style={{ animationDuration: "2.6s" }} />
        <circle cy="-4" r="4.2" fill={AMBER} /><path d="M-8 9 C-8 2 8 2 8 9 Z" fill={AMBER} />
      </g>
      <Pulse path="M90 108 L150 88 L200 128 L234 128 L266 150" dur={4.4} />
      <Pulse path="M266 150 L330 164 L396 130 L458 176" dur={4.4} begin={-2.2} />
      <Pulse path="M330 164 L380 220 L458 176" dur={3.4} begin={-1} color="#9FD3E4" />
      <Pulse path="M118 164 L200 128 L150 88" dur={3.6} begin={-2} />
    </Shell>
  );
}

export function ProductArt({ kind, className }: { kind: ProductArtKind; className?: string }) {
  return (
    <div className={className}>
      {kind === "policy" && <PolicyArt />}
      {kind === "budgets" && <BudgetsArt />}
      {kind === "optimize" && <OptimizeArt />}
      {kind === "documents" && <DocumentsArt />}
      {kind === "observability" && <ObservabilityArt />}
      {kind === "providers" && <ProvidersArt />}
      {kind === "agents" && <AgentsArt />}
    </div>
  );
}
