/** Shape maths for the paint-splash blobs. Plain module (no "use client") so server components can use it too. */
export function rand(seed: number) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

const LOBES = 11;
/** One outline of the blob; every variant has the same number of points, so the shapes can morph into each other. */
export function blob(seed: number, variant: number, r: number): string {
  const rnd = rand(seed * 977 + variant * 7919);
  const pts = Array.from({ length: LOBES }, (_, i) => {
    const a = (i / LOBES) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    const rad = r * (0.7 + rnd() * 0.45 + (i % 3 === 0 ? 0.2 : 0));
    return [Math.cos(a) * rad, Math.sin(a) * rad] as const;
  });
  const at = (i: number) => pts[(i + LOBES) % LOBES];
  let d = `M${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`;
  for (let i = 0; i < LOBES; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}
