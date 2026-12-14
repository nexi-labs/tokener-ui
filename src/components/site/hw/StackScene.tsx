"use client";

import { useState } from "react";
import { AgentIcon, AttentionIcon, ChipBadge, ChipIcon, ClusterIcon, FanIcon, GpuIcon, HbmIcon, ModelIcon, NeuralIcon, NvlinkIcon, RackIcon, ServerIcon, TensorIcon, VectorDbIcon } from "./icons";

/**
 * Where the control plane sits: six isometric slabs, exploded apart. Applications and agents on top, the tokener plane in the middle,
 * and under it the models, runtimes, GPUs and servers it governs. Hover or tab through the list and the matching slab lifts.
 * Slabs are drawn in flat coordinates under one affine map, so icons and text skew with the plane.
 */
const K = 0.866, S = 150, T = 10, GAP = 104, CX = 150, TOP = 12;
const slabMap = (i: number) => `matrix(${K} 0.5 ${-K} 0.5 ${CX} ${TOP + i * GAP})`;

type Layer = { key: string; title: string; body: string; icons: React.ComponentType<{ size?: number }>[]; plane?: boolean };
const LAYERS: Layer[] = [
  { key: "apps", title: "Applications and agents", body: "Your products, copilots and the agents you build, in any framework.", icons: [AgentIcon, NeuralIcon, AttentionIcon, ModelIcon] },
  { key: "plane", title: "The tokener control plane", body: "One identity, one policy layer, budgets, routing and an audit trail that every call and every agent passes through.", icons: [], plane: true },
  { key: "models", title: "Models and providers", body: "Hosted APIs and the models you run yourself, behind one endpoint.", icons: [ModelIcon, TensorIcon, VectorDbIcon, NeuralIcon] },
  { key: "runtimes", title: "Pipelines and serving", body: "Training pipelines, deployments, canary rollouts and automatic rollback.", icons: [ClusterIcon, NvlinkIcon, HbmIcon, ChipIcon] },
  { key: "gpus", title: "GPUs", body: "Clusters you connect, with use, cost and access visible per team.", icons: [GpuIcon, FanIcon, GpuIcon, NvlinkIcon] },
  { key: "servers", title: "Servers and clouds", body: "Your racks, your cloud account or ours. Agents call out, never in.", icons: [RackIcon, ServerIcon, ServerIcon, RackIcon] },
];

function Slab({ i, layer, active }: { i: number; layer: Layer; active: boolean }) {
  const plane = !!layer.plane;
  const y0 = TOP + i * GAP;
  const L: [number, number] = [CX - S * K, y0 + S / 2], B: [number, number] = [CX, y0 + S], R: [number, number] = [CX + S * K, y0 + S / 2];
  const sideL = plane ? "#00B876" : "#C4D3CF", sideR = plane ? "#008F5C" : "#A8BAB5";
  // Three cells, at the left, right and near corners: the far corner is the one the slab above covers.
  const cells = [[14, 86], [86, 14], [86, 86]];
  return (
    <g style={{ transform: `translateY(${active ? -12 : 0}px)`, transition: "transform .35s ease" }}>
      <polygon points={`${L} ${B} ${B[0]},${B[1] + T} ${L[0]},${L[1] + T}`} fill={sideL} />
      <polygon points={`${B} ${R} ${R[0]},${R[1] + T} ${B[0]},${B[1] + T}`} fill={sideR} />
      <g transform={slabMap(i)}>
        <rect x="0" y="0" width={S} height={S} rx="6" fill={plane ? "#E6FFF5" : "#FFFFFF"} stroke={plane ? "#02D98D" : active ? "#07191E" : "#9DB3AE"} strokeWidth={plane || active ? 1.8 : 1.2} />
        {plane ? (
          <g>
            <rect x="10" y="10" width={S - 20} height={S - 20} rx="4" fill="none" stroke="#02D98D" strokeDasharray="3 4" className="tok-dash tok-keep" />
            {[["GATEWAY", "", 14, 86], ["POLICY", "", 86, 14], ["AUDIT", "", 86, 86]].map(([a1, a2, x, y]) => (
              <g key={String(a1)} transform={`translate(${x} ${y})`}>
                <rect width="50" height="50" rx="8" fill="#07191E" />
                <text x="25" y="32" textAnchor="middle" fontSize="7.4" letterSpacing=".6" fill="#BDEFDD" style={{ fontFamily: "var(--font-mono), monospace" }}>{a1}{a2}</text>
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
  );
}

export function StackScene() {
  const [on, setOn] = useState(1);
  return (
    <div className="grid lg:grid-cols-[1fr_0.95fr] gap-8 lg:gap-14 items-center">
      <div className="relative">
        <svg viewBox="0 0 300 700" className="w-full h-auto max-w-[340px] mx-auto" role="img" aria-label="Six layers from applications down to servers, with the tokener control plane between applications and models">
          <defs>
            <linearGradient id="st-spine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#02F5A1" stopOpacity="0" /><stop offset=".5" stopColor="#02F5A1" /><stop offset="1" stopColor="#02F5A1" stopOpacity="0" /></linearGradient>
          </defs>
          <path id="st-axis" d={`M${CX} ${TOP + 30} V${TOP + 5 * GAP + S / 2 + 30}`} stroke="#9DB3AE" strokeDasharray="3 5" fill="none" className="tok-dash tok-keep" />
          {[0, 1, 2].map((k) => (
            <circle key={k} r="3.6" fill="#02F5A1"><animateMotion dur="4.8s" begin={`${k * -1.6}s`} repeatCount="indefinite"><mpath href="#st-axis" /></animateMotion></circle>
          ))}
          {[...LAYERS].map((l, i) => i).reverse().map((i) => <Slab key={LAYERS[i].key} i={i} layer={LAYERS[i]} active={on === i} />)}
        </svg>
      </div>
      <ol className="flex flex-col gap-1.5">
        {LAYERS.map((l, i) => (
          <li key={l.key}>
            <button type="button" onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)}
              className={`w-full text-left flex gap-4 rounded-xl border px-4 py-3.5 transition-colors ${on === i ? "border-ink-800 bg-surface shadow-card" : "border-transparent hover:bg-surface-subtle"}`}>
              <ChipBadge size={40} tone={l.plane ? "accent" : on === i ? "ink" : "light"}>
                {l.plane ? <ChipIcon size={18} /> : (() => { const I = l.icons[0]; return <I size={18} />; })()}
              </ChipBadge>
              <span>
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
