import clsx from "clsx";

/**
 * Hardware and AI icons, drawn for the marketing site. 24 by 24, 1.5 px round strokes, currentColor, so they sit beside the Lucide icons
 * used elsewhere. ChipBadge puts any icon in an integrated-circuit package, which is the site's recurring motif.
 */
type P = { size?: number; className?: string };
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const Svg = ({ size = 24, className, children }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...S}>{children}</svg>
);

export const GpuIcon = (p: P) => (
  <Svg {...p}><rect x="2" y="6" width="20" height="11" rx="1.6" /><circle cx="9" cy="11.5" r="3.4" /><path d="M9 8.1v6.8M5.6 11.5h6.8" opacity=".5" /><rect x="15" y="8.6" width="4.2" height="2.2" rx=".4" /><rect x="15" y="12.2" width="4.2" height="2.2" rx=".4" /><path d="M5 17v2.2M8 17v2.2M11 17v2.2" /></Svg>
);
export const ChipIcon = (p: P) => (
  <Svg {...p}><rect x="6" y="6" width="12" height="12" rx="2" /><rect x="9.5" y="9.5" width="5" height="5" rx=".8" /><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3" /></Svg>
);
export const HbmIcon = (p: P) => (
  <Svg {...p}><path d="M3 8.5 12 4l9 4.5-9 4.5z" /><path d="M3 12.5 12 17l9-4.5" /><path d="M3 16.5 12 21l9-4.5" /></Svg>
);
export const ServerIcon = (p: P) => (
  <Svg {...p}><rect x="3" y="4" width="18" height="6.5" rx="1.4" /><rect x="3" y="13.5" width="18" height="6.5" rx="1.4" /><path d="M7 7.25h.01M7 16.75h.01M11 7.25h6M11 16.75h6" /></Svg>
);
export const RackIcon = (p: P) => (
  <Svg {...p}><rect x="5" y="2.5" width="14" height="19" rx="1.6" /><path d="M5 7.5h14M5 12h14M5 16.5h14" /><path d="M8 5h.01M8 9.75h.01M8 14.25h.01M8 19h.01M12 5h4M12 9.75h4M12 14.25h4" /></Svg>
);
export const NeuralIcon = (p: P) => (
  <Svg {...p}><circle cx="5" cy="6" r="1.8" /><circle cx="5" cy="12" r="1.8" /><circle cx="5" cy="18" r="1.8" /><circle cx="12" cy="9" r="1.8" /><circle cx="12" cy="15" r="1.8" /><circle cx="19" cy="12" r="1.8" /><path d="M6.7 6.5 10.4 8.6M6.7 11.5 10.4 9.4M6.7 12.5 10.4 14.6M6.7 17.5 10.4 15.4M13.6 9.7 17.4 11.3M13.6 14.3 17.4 12.7" /></Svg>
);
export const TensorIcon = (p: P) => (
  <Svg {...p}><path d="M12 3 20 7.5v9L12 21 4 16.5v-9z" /><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" /><path d="M8 5.25 16 9.75M16 5.25 8 9.75" opacity=".45" /></Svg>
);
export const AttentionIcon = (p: P) => (
  <Svg {...p}><circle cx="5" cy="6" r="1.5" /><circle cx="12" cy="6" r="1.5" /><circle cx="19" cy="6" r="1.5" /><circle cx="5" cy="18" r="1.5" /><circle cx="12" cy="18" r="1.5" /><circle cx="19" cy="18" r="1.5" /><path d="M5 7.5V16.5M12 7.5V16.5M19 7.5V16.5M6.2 7.2 10.8 16.8M13.2 7.2 17.8 16.8M17.8 7.2 6.2 16.8" opacity=".7" /></Svg>
);
export const VectorDbIcon = (p: P) => (
  <Svg {...p}><ellipse cx="12" cy="6" rx="7" ry="2.8" /><path d="M5 6v12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6" /><path d="M5 12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8" /><path d="M9 9.2h.01M12 10h.01M15 9.2h.01" /></Svg>
);
export const AgentIcon = (p: P) => (
  <Svg {...p}><rect x="4.5" y="8" width="15" height="11" rx="3.2" /><path d="M12 8V4.6M12 4.6h.01" /><circle cx="9" cy="13" r="1.3" /><circle cx="15" cy="13" r="1.3" /><path d="M9.5 16.6h5M2.5 12.5v2M21.5 12.5v2" /></Svg>
);
export const NvlinkIcon = (p: P) => (
  <Svg {...p}><rect x="2" y="7" width="7" height="10" rx="1.4" /><rect x="15" y="7" width="7" height="10" rx="1.4" /><path d="M9 10h6M9 14h6M12.2 8.2l1.6 1.8-1.6 1.8M11.8 12.2 10.2 14l1.6 1.8" /></Svg>
);
export const FanIcon = (p: P) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="1.6" /><path d="M12 10.4C12 6.5 10.2 5 8.6 5.6 7.4 6 7.4 8 9.2 9.4M13.6 12C17.5 12 19 10.2 18.4 8.6 18 7.4 16 7.4 14.6 9.2M12 13.6C12 17.5 13.8 19 15.4 18.4 16.6 18 16.6 16 14.8 14.6M10.4 12C6.5 12 5 13.8 5.6 15.4 6 16.6 8 16.6 9.4 14.8" /></Svg>
);
export const ClusterIcon = (p: P) => (
  <Svg {...p}><rect x="9" y="3" width="6" height="5" rx="1" /><rect x="3" y="16" width="6" height="5" rx="1" /><rect x="15" y="16" width="6" height="5" rx="1" /><path d="M12 8v4M6 16v-4h12v4" /></Svg>
);
export const ModelIcon = (p: P) => (
  <Svg {...p}><path d="M12 2.5 20 7v10l-8 4.5L4 17V7z" /><path d="M12 8.2l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z" /></Svg>
);
export const BoltIcon = (p: P) => (<Svg {...p}><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" /></Svg>);

export const HW_ICONS = { gpu: GpuIcon, chip: ChipIcon, hbm: HbmIcon, server: ServerIcon, rack: RackIcon, neural: NeuralIcon, tensor: TensorIcon, attention: AttentionIcon, vector: VectorDbIcon, agent: AgentIcon, nvlink: NvlinkIcon, fan: FanIcon, cluster: ClusterIcon, model: ModelIcon, bolt: BoltIcon };
export type HwName = keyof typeof HW_ICONS;

/** An icon sitting in an integrated-circuit package: pins on every side, a notch at pin one. */
export function ChipBadge({
  children, size = 48, tone = "ink", className,
}: { children: React.ReactNode; size?: number; tone?: "ink" | "light" | "accent"; className?: string }) {
  const body = tone === "ink" ? "#07191E" : tone === "accent" ? "#02F5A1" : "#FCFBF8";
  const pin = tone === "ink" ? "#1B434D" : tone === "accent" ? "#00B876" : "#8FA7A1";
  const stroke = tone === "light" ? "#8FA7A1" : "none";
  const pins = [11, 19, 27, 35];
  return (
    <span className={clsx("relative inline-flex items-center justify-center shrink-0", tone === "ink" ? "text-accent-500" : "text-ink-800", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size} height={size} className="absolute inset-0" aria-hidden>
        {pins.map((p) => (
          <g key={p} fill={pin}>
            <rect x={p - 1.2} y={0} width={2.4} height={6} rx={1} /><rect x={p - 1.2} y={42} width={2.4} height={6} rx={1} />
            <rect x={0} y={p - 1.2} width={6} height={2.4} rx={1} /><rect x={42} y={p - 1.2} width={6} height={2.4} rx={1} />
          </g>
        ))}
        <rect x="5" y="5" width="38" height="38" rx="9" fill={body} stroke={stroke} />
      </svg>
      <span className="relative" style={{ transform: "translate(1px,1px)" }}>{children}</span>
    </span>
  );
}
