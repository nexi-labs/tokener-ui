"use client";

import { useId, useState } from "react";
import { AgentIcon, AttentionIcon, ChipBadge, ChipIcon, ClusterIcon, FanIcon, GpuIcon, HbmIcon, ModelIcon, NeuralIcon, NvlinkIcon, RackIcon, ServerIcon, TensorIcon, VectorDbIcon } from "./icons";

/**
 * Where the control plane sits: six isometric slabs, exploded apart. Applications and agents on top, the tokener plane in the middle,
 * and under it the models, runtimes, GPUs and servers it governs. Hover, tab through or tap either the list or a slab and the matching slab lifts and its row is marked.
 * Slabs are drawn in flat coordinates under one affine map, so icons and text skew with the plane.
 */
const K = 0.866, S = 150, T = 10, GAP = 104, CX = 150, TOP = 12;
const slabMap = (i: number) => `matrix(${K} 0.5 ${-K} 0.5 ${CX} ${TOP + i * GAP})`;

type Icon = React.ComponentType<{ size?: number }>;
/** `plane` is the mint slab; `ink` is the dark one. Both show three labels on their cells instead of icons. */
export type Layer = { key: string; title: string; body: string; icons: Icon[]; plane?: boolean; tone?: "plane" | "ink"; cells?: [string, string, string]; badge?: Icon; tag?: string };
const LAYERS: Layer[] = [
  { key: "apps", title: "Applications and agents", body: "Your products, copilots and the agents you build, in any framework.", icons: [AgentIcon, NeuralIcon, AttentionIcon, ModelIcon] },
  { key: "plane", title: "The tokener control plane", body: "One identity, one policy layer, budgets, routing and an audit trail that every call and every agent passes through.", icons: [], plane: true, cells: ["GATEWAY", "POLICY", "AUDIT"] },
  { key: "models", title: "Models and providers", body: "Hosted APIs and the models you run yourself, behind one endpoint.", icons: [ModelIcon, TensorIcon, VectorDbIcon, NeuralIcon] },
  { key: "runtimes", title: "Pipelines and serving", body: "Training pipelines, deployments, canary rollouts and automatic rollback.", icons: [ClusterIcon, NvlinkIcon, HbmIcon, ChipIcon] },
  { key: "gpus", title: "GPUs", body: "Clusters you connect, with use, cost and access visible per team.", icons: [GpuIcon, FanIcon, GpuIcon, NvlinkIcon] },
  { key: "servers", title: "Servers and clouds", body: "Your racks, your cloud account or ours. Agents call out, never in.", icons: [RackIcon, ServerIcon, ServerIcon, RackIcon] },
];

function Slab({ i, layer, active, onPick }: { i: number; layer: Layer; active: boolean; onPick: () => void }) {
  const ink = layer.tone === "ink"; const plane = !!layer.plane || layer.tone === "plane" || ink;
  const labels = layer.cells ?? ["GATEWAY", "POLICY", "AUDIT"];
  const y0 = TOP + i * GAP;
  const L: [number, number] = [CX - S * K, y0 + S / 2], B: [number, number] = [CX, y0 + S], R: [number, number] = [CX + S * K, y0 + S / 2];
  const sideL = ink ? "#1B434D" : plane ? "#00B876" : "#C4D3CF", sideR = ink ? "#0E2A31" : plane ? "#008F5C" : "#A8BAB5";
  // Three cells, at the left, right and near corners: the far corner is the one the slab above covers.
  const cells = [[14, 86], [86, 14], [86, 86]];
  return (
    // The outer group does not move, so the pointer does not flicker between "on" and "off" at the slab's edge while it lifts.
    <g className="cursor-pointer outline-none" role="button" tabIndex={0} aria-label={layer.title} aria-pressed={active} onMouseEnter={onPick} onFocus={onPick} onClick={onPick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } }}>
    <g style={{ transform: `translateY(${active ? -12 : 0}px)`, transition: "transform .35s ease" }}>
      <polygon points={`${L} ${B} ${B[0]},${B[1] + T} ${L[0]},${L[1] + T}`} fill={sideL} />
      <polygon points={`${B} ${R} ${R[0]},${R[1] + T} ${B[0]},${B[1] + T}`} fill={sideR} />
      <g transform={slabMap(i)}>
        <rect x="0" y="0" width={S} height={S} rx="6" fill={ink ? "#10333B" : plane ? "#E6FFF5" : "#FFFFFF"} stroke={plane ? "#02D98D" : active ? "#07191E" : "#9DB3AE"} strokeWidth={plane || active ? 1.8 : 1.2} />
        {plane ? (
          <g>
            <rect x="10" y="10" width={S - 20} height={S - 20} rx="4" fill="none" stroke="#02D98D" strokeDasharray="3 4" className="tok-dash tok-keep" />
            {[[labels[0], 14, 86], [labels[1], 86, 14], [labels[2], 86, 86]].map(([a1, x, y]) => (
              <g key={String(a1)} transform={`translate(${x} ${y})`}>
                <rect width="50" height="50" rx="8" fill={ink ? "#07191E" : "#07191E"} stroke={ink ? "#02D98D" : "none"} strokeWidth={ink ? 1 : 0} />
                <text x="25" y="32" textAnchor="middle" fontSize={String(a1).length > 7 ? 6.2 : 7.4} letterSpacing=".6" fill="#BDEFDD" style={{ fontFamily: "var(--font-mono), monospace" }}>{a1}</text>
              </g>
            ))}
          </g>
        ) : (
          cells.map(([x, y], k) => {
            const I = layer.icons[k];
            return (
              <g key={k} transform={`translate(${x} ${y})`}>
                <rect width="50" height="50" rx="9" fill={active ? "#07191E" : "#F2F6F5"} stroke={active ? "#1B434D" : "#C9D6D2"} />
                <g transform="translate(11 11)" color={active ? "#02F5A1" : "#1B434D"}><I size={28} /></g>
              </g>
            );
          })
        )}
      </g>
    </g>
    <polygon points={`${CX},${y0} ${R} ${R[0]},${R[1] + T} ${B[0]},${B[1] + T} ${L[0]},${L[1] + T} ${L}`} fill="transparent" />
    </g>
  );
}

export function StackScene() {
  return <LayeredScene layers={LAYERS} label="Six layers from applications down to servers, with the tokener control plane between applications and models" initial={1} />;
}

/** The same exploded slabs for any ordered set of layers. Hovering, focusing or tapping a slab or its row lifts the slab and marks the row. */
export function LayeredScene({ layers, label, initial = 0 }: { layers: Layer[]; label: string; initial?: number }) {
  const [on, setOn] = useState(initial);
  const uid = useId().replace(/:/g, "");
  return (
    <div className="grid lg:grid-cols-[1fr_0.95fr] gap-8 lg:gap-14 items-center">
      <div className="relative">
        <svg viewBox="0 0 300 700" className="w-full h-auto max-w-[340px] mx-auto" role="img" aria-label={label}>
          <defs>
            <linearGradient id="st-spine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#02F5A1" stopOpacity="0" /><stop offset=".5" stopColor="#02F5A1" /><stop offset="1" stopColor="#02F5A1" stopOpacity="0" /></linearGradient>
          </defs>
          <path id={`${uid}-axis`} d={`M${CX} ${TOP + 30} V${TOP + 5 * GAP + S / 2 + 30}`} stroke="#9DB3AE" strokeDasharray="3 5" fill="none" className="tok-dash tok-keep" />
          {[0, 1, 2].map((k) => (
            <circle key={k} r="3.6" fill="#02F5A1"><animateMotion dur="4.8s" begin={`${k * -1.6}s`} repeatCount="indefinite"><mpath href={`#${uid}-axis`} /></animateMotion></circle>
          ))}
          {[...layers].map((l, i) => i).reverse().map((i) => <Slab key={layers[i].key} i={i} layer={layers[i]} active={on === i} onPick={() => setOn(i)} />)}
        </svg>
      </div>
      <ol className="flex flex-col gap-1.5">
        {layers.map((l, i) => (
          <li key={l.key}>
            <button type="button" onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)}
              className={`w-full text-left flex gap-4 rounded-xl border px-4 py-3.5 transition-colors ${on === i ? "border-ink-800 bg-surface shadow-card" : "border-transparent hover:bg-surface-subtle"}`}>
              <ChipBadge size={40} tone={l.plane || l.tone ? "accent" : on === i ? "ink" : "light"}>
                {(() => { const I = l.badge ?? (l.plane ? ChipIcon : l.icons[0]); return <I size={18} />; })()}
              </ChipBadge>
              <span>
                {l.tag && <span className="block font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent-700 mb-0.5">{l.tag}</span>}
                <span className="block text-[15px] font-semibold text-text-primary">{l.title}</span>
                <span className="block text-sm text-text-secondary mt-0.5 leading-relaxed">{l.body}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * From source to trained model: the Refinery connects, cleans and shapes data into a versioned dataset, and Crucible trains on an exact version of it.
 * Mint slabs are the Refinery, the dark slab is Crucible.
 */
const DATA_LAYERS: Layer[] = [
  { key: "sources", title: "Your data, where it already is", body: "Databases and warehouses, S3 and MinIO, Kafka streams, and documents such as PDF, Word and email. Nothing has to move first.", icons: [ServerIcon, VectorDbIcon, ClusterIcon, RackIcon] },
  { key: "connect", tag: "Refinery", title: "Connect, in batch or as a stream", body: "Read tables and files, or follow a change stream, on runners you control. Runners connect outbound only and secrets stay in your manager.", icons: [], tone: "plane", cells: ["BATCH", "STREAM", "RUNNER"], badge: ClusterIcon },
  { key: "clean", tag: "Refinery", title: "Clean", body: "Fix types, mask personal data, remove duplicates and join tables. Every rejected row is counted and the reason is kept.", icons: [], tone: "plane", cells: ["TYPES", "MASK", "DEDUPE"], badge: TensorIcon },
  { key: "features", tag: "Refinery", title: "Engineer features and vectors", body: "Ratios, windows, encodings and scaling for tabular data, embeddings for text. The result is a versioned dataset in Parquet or JSON Lines.", icons: [], tone: "plane", cells: ["FEATURES", "VECTORS", "VERSION"], badge: VectorDbIcon },
  { key: "train", tag: "Crucible", title: "Train on an exact version", body: "Expose the dataset to Crucible and pin a version in every run. Jobs queue on your GPUs, runs are tracked, and a policy can retrain when the data changes.", icons: [], tone: "ink", cells: ["PIN DATA", "GPU JOBS", "TRACK"], badge: GpuIcon },
  { key: "model", title: "A model you can trace back", body: "Evaluate, register and deploy it. Lineage runs from the model to the run, the dataset version, the recipe and the source.", icons: [ModelIcon, NeuralIcon, ModelIcon, NeuralIcon] },
];

export function DataToModelScene() {
  return <LayeredScene layers={DATA_LAYERS} label="Six layers from your data sources, through the Refinery's connect, clean and feature steps, to Crucible training and the finished model" initial={3} />;
}
