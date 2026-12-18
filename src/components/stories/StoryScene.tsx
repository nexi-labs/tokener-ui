import { Splash } from "@/components/agents/Splash";
import type { Setting, Story } from "@/lib/stories/stories";

/**
 * The picture for an industry story: a drawn setting on the left, the agent in the middle inside tokener's animated bubble, and the systems it reaches
 * on the right. Packets travel the dashed lines. All of it is drawn here as flat SVG with no glow or blur, and the colours come from the theme so it
 * reads in light and dark. The packets and signals use SMIL so they move without script. They are slow and small, and they keep moving
 * under reduced motion, like the splash, because they are what the picture is about.
 */
const INK = "rgb(var(--c-text-primary))", SOFT = "rgb(var(--c-text-tertiary))", LINE = "rgb(var(--c-border-strong))", FILL = "rgb(var(--c-surface-muted))", CARD = "rgb(var(--c-surface))", MINT = "#02F5A1", MINT_D = "#067A4E", WARN = "#E5484D";

const pt = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)] as const;
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => { const [x0, y0] = pt(cx, cy, r, a0), [x1, y1] = pt(cx, cy, r, a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 ${a1 > a0 ? 1 : 0} ${x1.toFixed(1)} ${y1.toFixed(1)}`; };

function Person({ x, y = 360, s = 1, tint = SOFT }: { x: number; y?: number; s?: number; tint?: string }) {
  return (<g transform={`translate(${x} ${y}) scale(${s})`}><circle cx={0} cy={-38} r={7} fill={tint} /><rect x={-8} y={-29} width={16} height={29} rx={7} fill={tint} /></g>);
}
const Packet = ({ path, dur, begin = 0, r = 4 }: { path: string; dur: number; begin?: number; r?: number }) => (
  <circle r={r} fill={MINT_D} stroke={CARD} strokeWidth={1.5}><animateMotion path={path} dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" /></circle>
);

/** Each setting draws itself in a box 380 wide and 400 high and says where its line to the agent starts. */
const SETTINGS: Record<Setting, { hot: [number, number]; draw: () => React.ReactNode }> = {
  tower: { hot: [236, 96], draw: () => (
    <g>
      <rect x={0} y={360} width={380} height={40} rx={20} fill={FILL} />
      {[40, 68, 92].map((r, i) => <path key={r} d={arc(190, 96, r, -50, 50)} fill="none" stroke={MINT_D} strokeWidth={2.5} strokeLinecap="round"><animate attributeName="opacity" values="0.15;1;0.15" dur="2.4s" begin={`${i * 0.4}s`} repeatCount="indefinite" /></path>)}
      {[40, 68, 92].map((r, i) => <path key={`l${r}`} d={arc(190, 96, r, 130, 230)} fill="none" stroke={MINT_D} strokeWidth={2.5} strokeLinecap="round"><animate attributeName="opacity" values="0.15;1;0.15" dur="2.4s" begin={`${i * 0.4}s`} repeatCount="indefinite" /></path>)}
      <path d="M172 360 190 90 208 360M178 310 202 310M181 260 199 260M184 215 196 215M186 170 194 170M172 360 202 310M208 360 178 310M178 310 199 260M202 310 181 260M181 260 196 215M199 260 184 215" fill="none" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      <rect x={176} y={78} width={9} height={26} rx={2} fill={INK} /><rect x={195} y={78} width={9} height={26} rx={2} fill={INK} /><circle cx={190} cy={66} r={9} fill={CARD} stroke={INK} strokeWidth={2.4} />
      <rect x={236} y={318} width={84} height={42} rx={4} fill={CARD} stroke={LINE} strokeWidth={2} /><rect x={246} y={330} width={20} height={30} fill={FILL} stroke={LINE} />
      {[0, 1, 2].map((i) => <circle key={i} cx={284 + i * 12} cy={332} r={3} fill={MINT_D}><animate attributeName="opacity" values="1;0.2;1" dur={`${1.2 + i * 0.5}s`} repeatCount="indefinite" /></circle>)}
      <Person x={44} /><Person x={92} s={0.9} /><Person x={336} s={0.95} /><Person x={150} y={362} s={0.8} />
      <circle cx={336} cy={318} r={13} fill="none" stroke={WARN} strokeWidth={2}><animate attributeName="r" values="9;22;9" dur="2s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.9;0;0.9" dur="2s" repeatCount="indefinite" /></circle>
      <path d="M44 322 188 100M92 326 186 102M336 320 194 102" stroke={LINE} strokeDasharray="3 6" strokeWidth={1.4} fill="none" />
    </g>) },
  bank: { hot: [318, 230], draw: () => (
    <g>
      <rect x={0} y={360} width={380} height={40} rx={20} fill={FILL} />
      <path d="M50 150 190 78 330 150Z" fill={CARD} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" /><circle cx={190} cy={124} r={10} fill="none" stroke={MINT_D} strokeWidth={2.4} />
      <rect x={60} y={150} width={260} height={14} fill={CARD} stroke={INK} strokeWidth={2.4} />
      {[84, 130, 176, 222, 268].map((x) => <rect key={x} x={x} y={164} width={22} height={150} fill={FILL} stroke={INK} strokeWidth={2} />)}
      <rect x={52} y={314} width={276} height={14} fill={CARD} stroke={INK} strokeWidth={2.4} /><rect x={40} y={328} width={300} height={16} fill={CARD} stroke={INK} strokeWidth={2.4} /><rect x={28} y={344} width={324} height={16} fill={CARD} stroke={INK} strokeWidth={2.4} />
      <Person x={150} y={314} s={0.9} /><Person x={232} y={314} s={0.9} />
      <g transform="translate(300 262)"><rect width={34} height={44} rx={4} fill={CARD} stroke={INK} strokeWidth={2} /><path d="M7 12H27M7 20H27M7 28H20" stroke={SOFT} strokeWidth={2} /><animateTransform attributeName="transform" type="translate" values="300 262;300 256;300 262" dur="3s" repeatCount="indefinite" /></g>
    </g>) },
  factory: { hot: [332, 244], draw: () => (
    <g>
      <rect x={0} y={360} width={380} height={40} rx={20} fill={FILL} />
      <path d="M30 220 30 150 90 190 90 150 150 190 150 150 210 190 210 360 30 360Z" fill={CARD} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      <rect x={224} y={90} width={28} height={270} fill={FILL} stroke={INK} strokeWidth={2.4} />
      {[0, 1, 2].map((i) => <circle key={i} cx={238} cy={78} r={10} fill={SOFT} fillOpacity={0.35}><animate attributeName="cy" values="78;20" dur="4s" begin={`${i * 1.3}s`} repeatCount="indefinite" /><animate attributeName="r" values="8;22" dur="4s" begin={`${i * 1.3}s`} repeatCount="indefinite" /><animate attributeName="opacity" values="0.8;0" dur="4s" begin={`${i * 1.3}s`} repeatCount="indefinite" /></circle>)}
      {[56, 104, 152].map((x) => <rect key={x} x={x} y={232} width={30} height={34} fill={FILL} stroke={LINE} strokeWidth={2} />)}
      <rect x={20} y={318} width={340} height={14} rx={7} fill={CARD} stroke={INK} strokeWidth={2.4} />
      {[0, 1].map((i) => <rect key={i} x={0} y={296} width={26} height={22} fill={FILL} stroke={INK} strokeWidth={2}><animateTransform attributeName="transform" type="translate" from={`${40 + i * 160} 0`} to={`${340 + i * 160 - 160} 0`} dur="6s" begin={`${-i * 3}s`} repeatCount="indefinite" /></rect>)}
      <path d="M300 318V250M300 250 276 232" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" /><rect x={262} y={222} width={26} height={16} rx={3} fill={MINT_D} /><path d="M270 238 250 296" stroke={MINT_D} strokeDasharray="3 5" strokeWidth={1.6}><animate attributeName="opacity" values="1;0.2;1" dur="1.6s" repeatCount="indefinite" /></path>
    </g>) },
  logistics: { hot: [334, 252], draw: () => (
    <g>
      <rect x={0} y={330} width={380} height={70} rx={24} fill={FILL} /><path d="M0 365H380" stroke={SOFT} strokeDasharray="14 12" strokeWidth={3} />
      <path d="M30 330V190L110 140 190 190V330Z" fill={CARD} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      {[52, 100, 148].map((x) => <rect key={x} x={x} y={252} width={32} height={78} fill={FILL} stroke={INK} strokeWidth={2} />)}
      <rect x={206} y={290} width={30} height={40} fill={CARD} stroke={INK} strokeWidth={2} /><rect x={240} y={306} width={30} height={24} fill={CARD} stroke={INK} strokeWidth={2} />
      <g><g transform="translate(0 330)"><rect x={0} y={-52} width={74} height={46} rx={3} fill={CARD} stroke={INK} strokeWidth={2.4} /><path d="M74 -40H100L116 -22V-6H74Z" fill={FILL} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" /><circle cx={20} cy={-4} r={9} fill={INK} /><circle cx={92} cy={-4} r={9} fill={INK} /></g>
        <animateTransform attributeName="transform" type="translate" values="196 20;236 20;196 20" dur="5s" repeatCount="indefinite" /></g>
      <g><path d="M326 96a14 14 0 1 1 28 0c0 14-14 32-14 32S326 110 326 96Z" fill={MINT_D} /><circle cx={340} cy={96} r={5} fill={CARD} /><animateTransform attributeName="transform" type="translate" values="0 0;0 -8;0 0" dur="1.6s" repeatCount="indefinite" /></g>
    </g>) },
  fintech: { hot: [262, 214], draw: () => (
    <g>
      <rect x={0} y={360} width={380} height={40} rx={20} fill={FILL} />
      <rect x={96} y={50} width={130} height={290} rx={20} fill={CARD} stroke={INK} strokeWidth={2.8} /><rect x={140} y={62} width={42} height={6} rx={3} fill={LINE} />
      <rect x={112} y={90} width={98} height={44} rx={8} fill={FILL} /><path d="M122 104H168M122 118H150" stroke={SOFT} strokeWidth={3} strokeLinecap="round" />
      <rect x={112} y={146} width={98} height={30} rx={8} fill={FILL} /><rect x={112} y={188} width={98} height={30} rx={8} fill={FILL} />
      <circle cx={161} cy={270} r={30} fill="none" stroke={MINT_D} strokeWidth={4} /><path d="M146 270 157 282 177 258" fill="none" stroke={MINT_D} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="60"><animate attributeName="stroke-dashoffset" values="60;0;0;60" keyTimes="0;0.4;0.85;1" dur="3.2s" repeatCount="indefinite" /></path>
      <g transform="rotate(-12 300 250)"><rect x={240} y={206} width={96} height={62} rx={9} fill={CARD} stroke={INK} strokeWidth={2.4} /><rect x={240} y={220} width={96} height={12} fill={INK} /><rect x={250} y={246} width={30} height={8} rx={3} fill={LINE} /><animateTransform attributeName="transform" type="rotate" values="-12 300 250;-6 300 250;-12 300 250" dur="4s" repeatCount="indefinite" /></g>
      {[0, 1, 2].map((i) => <circle key={i} cx={262 + i * 22} cy={340 - i * 6} r={12} fill={FILL} stroke={INK} strokeWidth={2}><animate attributeName="cy" values={`${340 - i * 6};${332 - i * 6};${340 - i * 6}`} dur={`${2 + i * 0.4}s`} repeatCount="indefinite" /></circle>)}
    </g>) },
};

const AX = 560, AY = 200;

export function StoryScene({ story }: { story: Story }) {
  const set = SETTINGS[story.setting]; const [hx, hy] = set.hot; const X0 = 10;
  const toAgent = `M${X0 + hx} ${hy} C ${X0 + hx + 90} ${hy}, ${AX - 150} ${AY}, ${AX - 72} ${AY}`;
  const rows = story.targets.length === 2 ? [130, 270] : [90, 200, 310];
  return (
    <svg viewBox="0 0 960 400" role="img" aria-label={`${story.title}: ${story.event} reaches the ${story.agent} agent, which reads ${story.targets.join(", ")} through tokener`} className="tok-story block w-full h-auto">
      <g transform={`translate(${X0} 0)`}>{set.draw()}</g>
      {/* what happens in the setting */}
      <g transform={`translate(${X0 + hx - 4} ${hy - 30})`}><rect x={-6} y={-16} width={story.event.length * 7.2 + 30} height={26} rx={13} fill={CARD} stroke={WARN} strokeWidth={1.6} /><circle cx={9} cy={-3} r={4} fill={WARN}><animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" /></circle><text x={20} y={1} fontSize={12.5} fontWeight={600} fill={INK}>{story.event}</text></g>
      {/* the line in, with a marker for tokener, where the policy and limits apply */}
      <path d={toAgent} fill="none" stroke={MINT_D} strokeWidth={2} strokeDasharray="6 7" strokeOpacity={0.7}><animate attributeName="stroke-dashoffset" from="0" to="-26" dur="1.6s" repeatCount="indefinite" /></path>
      <Packet path={toAgent} dur={3.6} /><Packet path={toAgent} dur={3.6} begin={1.8} />
      <g transform={`translate(${X0 + hx + (AX - 72 - X0 - hx) * 0.7 - 34} ${hy + (AY - hy) * 0.7 + 8})`}><rect width={68} height={22} rx={11} fill={INK} /><text x={34} y={15} textAnchor="middle" fontSize={11} fontWeight={600} fill="rgb(var(--c-on-emph))">tokener</text></g>
      {/* the agent, in the animated bubble */}
      <g transform={`translate(${AX} ${AY})`}>
        <Splash id={story.id} r={74} color={MINT} active slow={2.4} />
        <g><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="-360 0 0" dur="60s" repeatCount="indefinite" />
          <circle r={58} fill="none" stroke="#F5A524" strokeWidth={3} strokeDasharray="34 22" strokeLinecap="round" opacity={0.9} /><circle r={58} fill="none" stroke="#38B6F2" strokeWidth={3} strokeDasharray="14 42" strokeDashoffset={-30} strokeLinecap="round" opacity={0.9} /></g>
        <circle r={42} fill="#fff" stroke={MINT} strokeWidth={6} /><text y={13} textAnchor="middle" fontSize={40} fontWeight={700} fill="#0B1E22">∑</text>
        <text y={104} textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>{story.agent}</text>
      </g>
      {/* the systems it reaches */}
      {story.targets.map((t, i) => {
        const y = rows[i]!; const p = `M${AX + 72} ${AY} C ${AX + 130} ${AY}, ${700} ${y}, 742 ${y}`;
        return (<g key={t}>
          <path d={p} fill="none" stroke={LINE} strokeWidth={2} strokeDasharray="6 7"><animate attributeName="stroke-dashoffset" from="0" to="-26" dur="1.8s" repeatCount="indefinite" /></path>
          <Packet path={p} dur={3.2} begin={i * 0.7} r={3.5} />
          <g transform={`translate(742 ${y - 24})`}><rect width={200} height={48} rx={12} fill={CARD} stroke={LINE} strokeWidth={2} /><rect x={14} y={15} width={18} height={18} rx={5} fill={MINT_D} fillOpacity={0.9} /><text x={44} y={29} fontSize={14} fontWeight={600} fill={INK}>{t}</text></g>
        </g>);
      })}
    </svg>
  );
}
