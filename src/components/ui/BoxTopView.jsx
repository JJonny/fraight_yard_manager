import React from 'react';

// Top-down (plan) view of a boxcar roof, drawn in a 1000x210 box (~4.7:1).
// Light corrugated roof with many transverse panels and a central running board seam.
const VB_W = 1000;
const VB_H = 210;

const PANELS = 30;

export function BoxTopViewShape({ w, h, body = '#e4e4e0' }) {
  const sx = w / VB_W;
  const sy = h / VB_H;
  const transform = `scale(${sx},${sy}) translate(${-VB_W / 2},${-VB_H / 2})`;
  const rx = 30, ry = 14, rw = 940, rh = 182;
  const pw = rw / PANELS;
  return (
    <g transform={transform}>
      {/* couplers */}
      <path d="M30 96 L8 92 L6 118 L30 114 Z" fill="#3a3a3a" stroke="#111" strokeWidth={2} />
      <path d="M970 96 L992 92 L994 118 L970 114 Z" fill="#3a3a3a" stroke="#111" strokeWidth={2} />

      {/* side sill shadow */}
      <rect x={rx - 4} y={ry - 4} width={rw + 8} height={rh + 8} fill="#8f908c" stroke="#3d3f41" strokeWidth={2} />

      {/* roof */}
      <rect x={rx} y={ry} width={rw} height={rh} fill={body} stroke="#6f706c" strokeWidth={2} />

      {/* transverse roof panels: lit upper half, slightly shaded lower half */}
      {Array.from({ length: PANELS }).map((_, i) => {
        const x = rx + i * pw;
        return (
          <g key={i}>
            <rect x={x + 3} y={ry + 6} width={pw - 6} height={rh / 2 - 8} fill="#f4f4f1" />
            <rect x={x + 3} y={ry + rh / 2 + 2} width={pw - 6} height={rh / 2 - 8} fill="#d6d7d3" />
            <line x1={x} y1={ry} x2={x} y2={ry + rh} stroke="#a9aaa6" strokeWidth={2} />
          </g>
        );
      })}

      {/* central ridge seam */}
      <line x1={rx} y1={ry + rh / 2} x2={rx + rw} y2={ry + rh / 2} stroke="#9c9d99" strokeWidth={3} />

      {/* small door-track / ladder stubs along the sides */}
      {[0.06, 0.3, 0.5, 0.7, 0.94].map((t, i) => (
        <g key={i}>
          <rect x={rx + rw * t - 5} y={ry - 10} width="10" height="8" fill="#5c5d5a" />
          <rect x={rx + rw * t - 5} y={ry + rh + 2} width="10" height="8" fill="#5c5d5a" />
        </g>
      ))}

      {/* end walls */}
      <rect x={rx} y={ry} width="10" height={rh} fill="#b9bab6" />
      <rect x={rx + rw - 10} y={ry} width="10" height={rh} fill="#b9bab6" />
    </g>
  );
}

/** Standalone <svg> wrapper, e.g. for the consist builder cards. */
export default function BoxTopView({ width, height, body }) {
  return (
    <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
      <BoxTopViewShape w={width} h={height} body={body} />
    </svg>
  );
}
