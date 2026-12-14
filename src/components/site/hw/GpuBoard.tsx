/**
 * A graphics card seen from above: a cooler shroud with three spinning fans, a memory and power edge, a PCIe connector, and callouts in the manner of
 * a datasheet. Generic, not a depiction of any real product.
 */
const INK = "#07191E", INK2 = "#0C2229", INK3 = "#123039", INK4 = "#1B434D", GREEN = "#02F5A1";

export function GpuBoard({ className }: { className?: string }) {
  const fans = [104, 232, 360];
  return (
    <svg viewBox="0 0 560 330" className={className} role="img" aria-label="A graphics card from above with three fans">
      <defs>
        <linearGradient id="gb-shroud" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12333B" /><stop offset="1" stopColor="#07191E" /></linearGradient>
      </defs>
      <ellipse cx="270" cy="300" rx="240" ry="14" fill={INK} opacity=".10" />
      {/* bracket, board and connectors */}
      <rect x="22" y="58" width="14" height="190" rx="3" fill="#C9D6D2" stroke="#9DB3AE" />
      <rect x="36" y="62" width="460" height="182" rx="12" fill={INK2} stroke={INK4} />
      <rect x="44" y="70" width="444" height="166" rx="9" fill="url(#gb-shroud)" stroke={INK4} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <rect key={i} x={86 + i * 24} y="244" width="12" height="16" fill="#D9B45B" />)}
      <rect x="470" y="90" width="26" height="70" rx="4" fill={INK3} stroke={INK4} />
      {[0, 1, 2, 3].map((i) => <rect key={i} x="476" y={98 + i * 15} width="14" height="8" rx="1.5" fill="#1F4A55" />)}
      {/* fans */}
      {fans.map((cx, i) => (
        <g key={cx} transform={`translate(${cx + 36} 153)`}>
          <circle r="54" fill={INK} stroke={INK4} />
          <circle r="49" fill="none" stroke={INK3} />
          <g className="tok-fan tok-keep" style={{ animationDuration: `${1.0 + i * 0.12}s` }} stroke={GREEN} strokeWidth="2.2" fill="none" strokeLinecap="round">
            {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0 C-5 -18 -3 -36 10 -45" />)}
          </g>
          <circle r="9" fill={INK2} stroke={GREEN} strokeWidth="1.5" />
        </g>
      ))}
      {/* light strip along the edge */}
      <rect x="60" y="78" width="400" height="3" rx="1.5" fill={GREEN} opacity=".85" className="tok-blink tok-keep" style={{ animationDuration: "3s" }} />
      {/* callouts */}
      <g fontSize="10" letterSpacing="1.2" fill="#5B7A76" style={{ fontFamily: "var(--font-mono), monospace" }} stroke="none">
        <path d="M232 99 V30 H300" fill="none" stroke="#9DB3AE" />
        <text x="306" y="34">COOLING</text>
        <path d="M483 90 V40 H520" fill="none" stroke="#9DB3AE" />
        <text x="440" y="28">POWER</text>
        <path d="M140 260 V300 H100" fill="none" stroke="#9DB3AE" />
        <text x="30" y="304">PCIE</text>
      </g>
    </svg>
  );
}
