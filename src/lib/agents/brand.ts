import type { IconRef } from "@/components/studio/types";
import { ADAPTER_BY_ID } from "./adapters";

/** The splash behind an agent or a resource that has no logo colour of its own. */
export const DEFAULT_SPLASH = "#4F7FD1";
/** The grey an inactive splash is mixed toward. */
const IDLE_GREY = "#9AA3AE";

/** The brand colour of an icon, when it has one that reads well as a soft splash: near-black and near-white logos are left out. */
export function iconHex(icon: IconRef | undefined): string | null {
  if (!icon) return null;
  const raw = "si" in icon ? icon.si.hex : "cdn" in icon ? icon.hex : "svg" in icon ? icon.svg.hex : undefined;
  if (!raw) return null;
  const hex = raw.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum < 0.06 || lum > 0.85 ? null : `#${hex}`;
}

/** A colour pulled most of the way to grey, so a splash that is not in use looks switched off. */
export function dull(color: string, amount = 0.72): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = p(color); const g = p(IDLE_GREY);
  return `#${a.map((v, i) => Math.round(v + (g[i] - v) * amount).toString(16).padStart(2, "0")).join("")}`;
}

/** The splash colour of an agent: its framework logo's colour, or the default. */
export const agentSplash = (framework: string): string => iconHex(ADAPTER_BY_ID[framework]?.icon) ?? DEFAULT_SPLASH;
