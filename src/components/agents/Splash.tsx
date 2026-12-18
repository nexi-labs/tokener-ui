import { dull } from "@/lib/agents/brand";
import { blob, rand } from "@/lib/agents/splash-shape";

/**
 * A splash of colour behind a node, like a paint splat: an uneven blob with a few droplets around it. Each node's splash has its own shape,
 * worked out from its id, so no two look alike. There is no glow or blur: the edges stay crisp.
 */
/** Seconds the splash of this id takes for one turn while it is working; the connectors in the zoom view turn at the same pace. */
export const spinSeconds = (id: string) => 7 + (hashId(id) % 5);
export const hashId = (id: string) => { let h = 7; for (const ch of id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };

/**
 * The splash behind a node. While the node is working it swirls around it and keeps changing shape, whatever the system's reduced-motion setting says,
 * because it is the sign that the node is alive: slow and small, with no flashing. Not working, it is still and dull, the colour pulled toward grey.
 * It is drawn at the node's centre, so it moves with the node when dragged. There is no glow or blur: the edges stay crisp.
 */
/** `slow` stretches every duration (2 is half as fast); the console leaves it at 1, the marketing picture uses a calmer pace. */
export function Splash({ id, r, color, active, slow = 1 }: { id: string; r: number; color: string; active: boolean; slow?: number }) {
  const seed = hashId(id);
  const rnd = rand(seed);
  const a = blob(seed, 0, r), b = blob(seed, 1, r), c = blob(seed, 2, r);
  const drops = Array.from({ length: 6 }, () => { const ang = rnd() * Math.PI * 2; const dist = r * (1.04 + rnd() * 0.3); return { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, s: 2.5 + rnd() * 3.5 }; });
  // every node starts at its own angle and turns at its own pace, so a crowd of them does not move in step
  const phase = (seed % 360), spin = spinSeconds(id) * slow;
  if (!active) {
    const grey = dull(color);
    return (
      <g pointerEvents="none" aria-hidden data-splash="idle">
        <g transform={`rotate(${phase})`}><path d={a} fill={grey} fillOpacity={0.2} /></g>
        <g transform="scale(1.14)"><g transform={`rotate(${-phase})`}><path d={b} fill={grey} fillOpacity={0.09} /></g></g>
        <g transform={`rotate(${phase * 2})`}>{drops.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s} fill={grey} fillOpacity={0.3} />)}</g>
      </g>
    );
  }
  const swirl = (from: number, dur: number, dir: 1 | -1) => <animateTransform attributeName="transform" type="rotate" from={`${from} 0 0`} to={`${from + dir * 360} 0 0`} dur={`${dur}s`} repeatCount="indefinite" />;
  return (
    <g pointerEvents="none" aria-hidden data-splash="active">
      <g>
        {swirl(phase, spin, 1)}
        <path d={a} fill={color} fillOpacity={0.36}>
          <animate attributeName="d" dur={`${2.6 * slow}s`} repeatCount="indefinite" values={`${a};${b};${c};${a}`} />
        </path>
      </g>
      <g transform="scale(1.14)">
        <g>
          {swirl(-phase, spin * 1.7, -1)}
          <path d={b} fill={color} fillOpacity={0.14}>
            <animate attributeName="d" dur={`${3.4 * slow}s`} repeatCount="indefinite" values={`${b};${c};${a};${b}`} />
          </path>
        </g>
      </g>
      <g>
        {swirl(phase * 2, spin * 2.2, 1)}
        {drops.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.s} fill={color} fillOpacity={0.55}>
            <animate attributeName="r" dur={`${(1.1 + (i % 3) * 0.35) * slow}s`} begin={`${i * 0.17}s`} repeatCount="indefinite" values={`${d.s};${d.s * 1.7};${d.s}`} />
          </circle>
        ))}
      </g>
    </g>
  );
}
