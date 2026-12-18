import { GpuBoard } from "./GpuBoard";
import { ProductArt, type ProductArtKind } from "./ProductArt";
import { RackScene } from "./RackScene";

export type HwArtKind = "gpu" | "rack" | ProductArtKind;

/** One panel of hardware art by name, for places that choose art by what a page is about (docs sections, console screens). Draw one per page. */
export function HwArt({ kind, className }: { kind: HwArtKind; className?: string }) {
  if (kind === "gpu") return <div className={className}><GpuBoard className="w-full h-auto" /></div>;
  if (kind === "rack") return <RackScene interactive={false} className={className} />;
  return <ProductArt kind={kind} className={className} />;
}

/** Docs section to art. Sections with no closer match use the GPU card. */
export const SECTION_ART: Record<string, HwArtKind> = {
  start: "rack", governance: "policy", agents: "agents", models: "providers", crucible: "observability", refinery: "documents",
  mlops: "gpu", observability: "observability", organization: "budgets", developer: "providers", platform: "gpu",
};
