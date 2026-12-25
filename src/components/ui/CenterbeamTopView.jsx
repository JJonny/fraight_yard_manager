import React from 'react';

// Top-down (plan) view of a 73 ft centerbeam flatcar, drawn in a 1000x224 box (~4.5:1).
// A steel deck with end bulkheads and a full-length center beam (its top chord is what
// you see from above). Lumber bundles in printed plastic wrap sit on both sides of the
// beam, held by tie-down straps running from the beam's top chord to winches on the
// deck edge. `load` (0..1) is how many bundle stacks are on the car.
const VB_W = 1000;
const VB_H = 224;

const BUNDLES = 6;                     // bundle stacks per side
const DECK = { x: 40, y: 22, w: 920, h: 180 };
const BULKHEAD = 26;                   // bulkhead depth along the car
const CHORD = 16;                      // center beam top chord width
const WRAPS = [                        // wrap color, print band color
  ['#f1ede2', '#2f6b3a'],
  ['#ece6d6', '#2f6b3a'],
  ['#f3efe6', '#8e2b22'],
];

export function CenterbeamTopViewShape({ w, h, body = '#5d4a3a', load = 1 }) {
  const sx = w / VB_W;
  const sy = h / VB_H;
  const transform = `scale(${sx},${sy}) translate(${-VB_W / 2},${-VB_H / 2})`;
  const fill = Math.max(0, Math.min(1, load ?? 1));
  const shown = Math.ceil(fill * BUNDLES - 1e-6);
  const cy = DECK.y + DECK.h / 2;
  const x0 = DECK.x + BULKHEAD, x1 = DECK.x + DECK.w - BULKHEAD;
  const bw = (x1 - x0) / BUNDLES;
  const sideH = DECK.h / 2 - CHORD / 2;
  return (
    <g transform={transform}>
      {/* couplers */}
      <path d="M40 102 L12 98 L10 126 L40 122 Z" fill="#3a3a3a" stroke="#111" strokeWidth={2} />
      <path d="M960 102 L988 98 L990 126 L960 122 Z" fill="#3a3a3a" stroke="#111" strokeWidth={2} />

      {/* steel deck with transverse cross-bearers */}
      <rect x={DECK.x} y={DECK.y} width={DECK.w} height={DECK.h} fill={body} stroke="#241a12" strokeWidth={3} />
      {Array.from({ length: 22 }).map((_, i) => {
        const x = x0 + ((i + 0.5) * (x1 - x0)) / 22;
        return <line key={i} x1={x} y1={DECK.y + 4} x2={x} y2={DECK.y + DECK.h - 4} stroke="#000" opacity={0.25} strokeWidth={4} />;
      })}
      {/* side sills */}
      <rect x={DECK.x} y={DECK.y} width={DECK.w} height="8" fill="#3d3027" />
      <rect x={DECK.x} y={DECK.y + DECK.h - 8} width={DECK.w} height="8" fill="#3d3027" />

      {/* shadow of the tall center beam on the deck */}
      <rect x={x0} y={cy + CHORD / 2} width={x1 - x0} height="14" fill="#000" opacity={0.3} />

      {/* lumber bundles in plastic wrap, both sides of the beam, with tie-down straps */}
      {Array.from({ length: shown }).map((_, i) => {
        const bx = x0 + i * bw + 4;
        const [wrap, band] = WRAPS[i % WRAPS.length];
        return [-1, 1].map(side => {
          const by = side < 0 ? DECK.y + 6 : cy + CHORD / 2 + 2;
          const bh = sideH - 8;
          const edge = side < 0 ? DECK.y + 2 : DECK.y + DECK.h - 2;
          return (
            <g key={`${i}${side}`}>
              <rect x={bx} y={by} width={bw - 8} height={bh} fill={wrap} stroke="#9c9586" strokeWidth={2} />
              {/* stacked tiers: the top tier sits nearer the beam, so it reads lighter */}
              <rect x={bx} y={side < 0 ? by + bh * 0.45 : by} width={bw - 8} height={bh * 0.55} fill="#fff" opacity={0.35} />
              {/* printed band along the bundle */}
              <rect x={bx + 10} y={by + bh / 2 - 7} width={bw - 28} height="14" fill={band} opacity={0.85} />
              {/* exposed board ends at the bundle ends */}
              <rect x={bx} y={by} width="7" height={bh} fill="#d8b47a" />
              <rect x={bx + bw - 15} y={by} width="7" height={bh} fill="#d8b47a" />
              {/* two tie-down straps from the top chord to winches on the deck edge */}
              {[0.28, 0.72].map(t => {
                const x = bx + (bw - 8) * t;
                return (
                  <g key={t}>
                    <line x1={x} y1={cy} x2={x} y2={edge} stroke="#e0a526" strokeWidth={4} />
                    <rect x={x - 6} y={side < 0 ? DECK.y - 6 : DECK.y + DECK.h - 2} width="12" height="8" fill="#222" />
                  </g>
                );
              })}
            </g>
          );
        });
      })}

      {/* center beam top chord, full length between the bulkheads */}
      <rect x={x0 - 4} y={cy - CHORD / 2} width={x1 - x0 + 8} height={CHORD} fill="#6b6f72" stroke="#2c2f31" strokeWidth={2} />
      <line x1={x0} y1={cy} x2={x1} y2={cy} stroke="#9aa0a4" strokeWidth={3} />
      {/* caps of the beam's vertical posts */}
      {Array.from({ length: 13 }).map((_, i) => (
        <rect key={i} x={x0 + (i * (x1 - x0)) / 12 - 5} y={cy - CHORD / 2 - 2} width="10" height={CHORD + 4}
              fill="#575b5e" stroke="#2c2f31" strokeWidth={1.5} />
      ))}

      {/* end bulkheads with their walkway gratings */}
      {[DECK.x, DECK.x + DECK.w - BULKHEAD].map(x => (
        <g key={x}>
          <rect x={x} y={DECK.y - 6} width={BULKHEAD} height={DECK.h + 12} fill="#6b6f72" stroke="#2c2f31" strokeWidth={2.5} />
          {Array.from({ length: 9 }).map((_, k) => (
            <line key={k} x1={x + 4} y1={DECK.y + 10 + k * 18} x2={x + BULKHEAD - 4} y2={DECK.y + 10 + k * 18}
                  stroke="#3e4245" strokeWidth={2} />
          ))}
        </g>
      ))}
    </g>
  );
}

/** Standalone <svg> wrapper, e.g. for the consist builder cards. */
export default function CenterbeamTopView({ width, height, body, load }) {
  return (
    <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
      <CenterbeamTopViewShape w={width} h={height} body={body} load={load} />
    </svg>
  );
}
