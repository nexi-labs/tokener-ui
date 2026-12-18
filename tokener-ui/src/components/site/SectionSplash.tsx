import { blob, rand } from "@/lib/agents/splash-shape";

/**
 * Big flat paint splashes that sit behind a section. They are anchored to a side of the section and
 * run off its edge, each one is a different colour, and each one slowly changes shape and turns about its
 * own centre. No blur and no glow: flat fills at low opacity so the text on top stays easy to read.
 *
 * Put it as the first child of a section that is `relative overflow-hidden isolate`.
 * Server rendered; the movement is SMIL inside the SVG, so there is no client code.
 */
export type SplashSide = "left" | "right" | "both";

export const SPLASH_SETS = {
  /** mint, blue, violet */
  cool: ["#02C98A", "#2F6BFF", "#8B5CF6"],
  /** amber, coral, pink */
  warm: ["#F59E0B", "#F2603E", "#EC4899"],
  /** cyan, teal, indigo */
  sea: ["#06A6C9", "#14B8A6", "#5B5BF0"],
  /** lime, mint, sky */
  fresh: ["#7CC616", "#02C98A", "#38A8F5"],
} as const;
export type SplashSet = keyof typeof SPLASH_SETS;

type Spec = { x: number; y: number; r: number; color: string; seed: number; spin: number; morph: number; dir: 1 | -1; op: number };

const W = 1440, H = 760;

/** Picks a colour set, side and shape from any string (a page title or path), so every page gets its own splash and reloads match. */
export function splashFor(key: string): { side: SplashSide; set: SplashSet; seed: number } {
  let h = 17;
  for (const ch of key) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const sets = Object.keys(SPLASH_SETS) as SplashSet[];
  const sides: SplashSide[] = ["right", "left", "both"];
  return { side: sides[h % 3], set: sets[(h >> 3) % sets.length], seed: 1 + ((h >> 6) % 60) };
}

function plan(side: SplashSide, colors: readonly string[], seed: number, tall: boolean): Spec[] {
  const rnd = rand(seed * 131 + 7);
  const c = (i: number) => colors[i % colors.length];
  const big = (x: number, y: number, i: number, dir: 1 | -1): Spec => ({ x, y, r: 400 + rnd() * 70, color: c(i), seed: seed + i * 17, spin: 110 + rnd() * 50, morph: 19 + rnd() * 6, dir, op: 0.17 });
  const mid = (x: number, y: number, i: number, dir: 1 | -1): Spec => ({ x, y, r: 230 + rnd() * 50, color: c(i), seed: seed + i * 17, spin: 80 + rnd() * 40, morph: 15 + rnd() * 5, dir, op: 0.15 });
  const small = (x: number, y: number, i: number, dir: 1 | -1): Spec => ({ x, y, r: 120 + rnd() * 30, color: c(i), seed: seed + i * 17, spin: 55 + rnd() * 25, morph: 12 + rnd() * 4, dir, op: 0.2 });
  const list = planSides(side, big, mid, small);
  // A tall section only gets paint near its top, so the shapes never get cut off by the edge of the layer.
  return tall ? list.map((p) => ({ ...p, y: p.y * 0.58, r: p.r * 0.95 })) : list;
}

type Maker = (x: number, y: number, i: number, dir: 1 | -1) => Spec;
function planSides(side: SplashSide, big: Maker, mid: Maker, small: Maker): Spec[] {
  if (side === "right") return [big(W - 40, 250, 0, 1), mid(W - 420, 640, 1, -1), small(W - 250, 60, 2, 1)];
  if (side === "left") return [big(40, 480, 0, -1), mid(430, 90, 1, 1), small(250, 720, 2, -1)];
  return [big(W - 20, 220, 0, 1), big(20, 560, 1, -1), small(W / 2 + 120, 740, 2, 1)];
}

export function SectionSplash({ side = "right", set = "cool", seed = 1, tall = false, strength = 1, className }: { side?: SplashSide; set?: SplashSet; seed?: number; /** 1 is the site look; lower is fainter (the docs use less) */ strength?: number; /** for a very tall section: paint only the top part */ tall?: boolean; className?: string }) {
  const specs = plan(side, SPLASH_SETS[set], seed, tall).map((p) => ({ ...p, op: p.op * strength }));
  return (
    <svg
      aria-hidden
      focusable="false"
      data-section-splash={side}
      className={"pointer-events-none absolute left-0 top-0 -z-10 w-full select-none " + (tall ? "h-[900px] max-h-full " : "h-full ") + (className ?? "")}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={side === "left" ? "xMinYMid slice" : side === "right" ? "xMaxYMid slice" : "xMidYMid slice"}
    >
      {specs.map((s, i) => {
        const shapes = [0, 1, 2].map((v) => blob(s.seed, v, s.r));
        const values = [shapes[0], shapes[1], shapes[2], shapes[0]].join(";");
        const drops = [0, 1, 2].map((k) => {
          const a = (k / 3) * Math.PI * 2 + s.seed;
          const d = s.r * (1.12 + k * 0.08);
          return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 10 + k * 7 };
        });
        return (
          <g key={i} transform={`translate(${s.x} ${s.y})`} fill={s.color}>
            <g>
              <animateTransform attributeName="transform" type="rotate" from="0" to={String(360 * s.dir)} dur={`${s.spin}s`} repeatCount="indefinite" />
              <path d={shapes[0]} opacity={s.op}>
                <animate attributeName="d" values={values} dur={`${s.morph}s`} repeatCount="indefinite" calcMode="spline" keyTimes="0;0.33;0.66;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1" />
              </path>
              {drops.map((d, k) => (
                <circle key={k} cx={d.x} cy={d.y} r={d.r} opacity={s.op + 0.04} />
              ))}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
