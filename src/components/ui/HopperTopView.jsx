import React from 'react';

// Top-down (plan) view of an open-top coal hopper (Conrail-style, 3 bays),
// drawn in a 1000x200 box (~5:1, a 53 ft car that is ~10.5 ft wide).
// `load` (0..1) controls how much coal heap is visible in the open top.
const VB_W = 1000;
const VB_H = 200;

const BAYS = 3;
const RIBS = 11;

export function HopperTopViewShape({ w, h, body = '#8a3b26', load = 1 }) {
  const sx = w / VB_W;
  const sy = h / VB_H;
  const transform = `scale(${sx},${sy}) translate(${-VB_W / 2},${-VB_H / 2})`;
  const coal = Math.max(0, Math.min(1, load ?? 1));
  // Inner open-top area.
  const ix = 80, iy = 34, iw = 840, ih = 132;
  return (
    <g transform={transform}>
      {/* couplers */}
      <path d="M40 92 L14 88 L12 112 L40 108 Z" fill="#3a3a3a" stroke="#111" strokeWidth={2} />
      <path d="M960 92 L986 88 L988 112 L960 108 Z" fill="#3a3a3a" stroke="#111" strokeWidth={2} />

      {/* end platforms / sills */}
      <rect x="38" y="44" width="46" height="112" fill="#5b2618" stroke="#222" strokeWidth={2} />
      <rect x="916" y="44" width="46" height="112" fill="#5b2618" stroke="#222" strokeWidth={2} />
      {/* end ladders/grab irons */}
      {[0, 1, 2].map(k => (
        <g key={k}>
          <line x1={46 + k * 14} y1="50" x2={46 + k * 14} y2="150" stroke="#2b120b" strokeWidth={3} />
          <line x1={926 + k * 14} y1="50" x2={926 + k * 14} y2="150" stroke="#2b120b" strokeWidth={3} />
        </g>
      ))}

      {/* body: top chords of the side walls and end walls */}
      <rect x="70" y="20" width="860" height="160" rx="6" fill={body} stroke="#2b120b" strokeWidth={3} />

      {/* side posts (ribs) seen from above as small bumps on the top chord */}
      {Array.from({ length: RIBS }).map((_, i) => {
        const x = 100 + i * (800 / (RIBS - 1));
        return (
          <g key={i}>
            <rect x={x - 6} y="14" width="12" height="10" fill={body} stroke="#2b120b" strokeWidth={1.5} />
            <rect x={x - 6} y="176" width="12" height="10" fill={body} stroke="#2b120b" strokeWidth={1.5} />
          </g>
        );
      })}

      {/* open top: interior of the hopper (empty = slope sheets visible) */}
      <rect x={ix} y={iy} width={iw} height={ih} fill="#4a1f14" stroke="#2b120b" strokeWidth={2} />
      {Array.from({ length: BAYS }).map((_, b) => {
        const bw = iw / BAYS;
        const bx = ix + b * bw;
        const cx = bx + bw / 2;
        return (
          <g key={b}>
            {/* slope sheets converge into the bay outlet */}
            <path d={`M${bx} ${iy} L${cx - 30} ${iy + ih / 2 - 14} L${cx + 30} ${iy + ih / 2 - 14} L${bx + bw} ${iy}`}
                  fill="none" stroke="#2b120b" strokeWidth={2} />
            <path d={`M${bx} ${iy + ih} L${cx - 30} ${iy + ih / 2 + 14} L${cx + 30} ${iy + ih / 2 + 14} L${bx + bw} ${iy + ih}`}
                  fill="none" stroke="#2b120b" strokeWidth={2} />
            <rect x={cx - 30} y={iy + ih / 2 - 14} width="60" height="28" fill="#1e0c07" />
          </g>
        );
      })}
      {/* cross braces between bays */}
      {Array.from({ length: BAYS - 1 }).map((_, b) => {
        const x = ix + ((b + 1) * iw) / BAYS;
        return <rect key={b} x={x - 5} y={iy} width="10" height={ih} fill={body} stroke="#2b120b" strokeWidth={1.5} />;
      })}

      {/* coal heap: a mound per bay, grows with load */}
      {coal > 0 && Array.from({ length: BAYS }).map((_, b) => {
        const bw = iw / BAYS;
        const cx = ix + b * bw + bw / 2;
        const rx = (bw / 2 - 4) * (0.55 + 0.45 * coal);
        const ry = (ih / 2 - 4) * (0.55 + 0.45 * coal);
        return (
          <g key={`c${b}`}>
            <ellipse cx={cx} cy={iy + ih / 2} rx={rx} ry={ry} fill="#1b1b1d" />
            <ellipse cx={cx - rx * 0.15} cy={iy + ih / 2 - ry * 0.15} rx={rx * 0.6} ry={ry * 0.55} fill="#2c2c2f" />
            <ellipse cx={cx - rx * 0.25} cy={iy + ih / 2 - ry * 0.25} rx={rx * 0.25} ry={ry * 0.22} fill="#3d3d41" />
          </g>
        );
      })}
    </g>
  );
}

/** Standalone <svg> wrapper, e.g. for the consist builder cards. */
export default function HopperTopView({ width, height, body, load }) {
  return (
    <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
      <HopperTopViewShape w={width} h={height} body={body} load={load} />
    </svg>
  );
}
