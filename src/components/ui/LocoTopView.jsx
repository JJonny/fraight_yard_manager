import React from 'react';

// Top-down (plan) view of the BNSF SD40, drawn as vector shapes in a 1000x210 box.
// The cab end faces +x (travel direction); pass `flip={false}` to mirror it.
const VB_W = 1000;
const VB_H = 210;

const FAN_BLADES = 12;

function Fan({ cx, cy, r }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#d9dadb" stroke="#4a4c4e" strokeWidth={2} />
      {Array.from({ length: FAN_BLADES }).map((_, i) => {
        const a = (i * 360) / FAN_BLADES;
        return (
          <path key={i}
                d={`M0 0 L${r * 0.95} -${r * 0.28} L${r * 0.95} ${r * 0.05} Z`}
                transform={`translate(${cx},${cy}) rotate(${a})`}
                fill="#8d8f91" stroke="#4a4c4e" strokeWidth={1} />
        );
      })}
      <circle cx={cx} cy={cy} r={r * 0.14} fill="#4a4c4e" />
    </g>
  );
}

/**
 * Renders inside an existing <svg>, centred on (0,0) and scaled to w x h.
 * `stripe` is the livery colour (BNSF orange) used for the cab chevron and steps.
 */
export function LocoTopViewShape({ w, h, stripe = '#ff6c0b', flip = true }) {
  const sx = w / VB_W;
  const sy = h / VB_H;
  const mirror = flip ? -1 : 1;
  const transform = `scale(${mirror * sx},${sy}) translate(${-VB_W / 2},${-VB_H / 2})`;
  return (
    <g transform={transform}>
      {/* couplers */}
      <path d="M100 118 L80 112 L76 126 L100 130 Z" fill="#9a4b35" stroke="#222" strokeWidth={2} />
      <path d="M900 118 L920 112 L924 126 L900 130 Z" fill="#9a4b35" stroke="#222" strokeWidth={2} />

      {/* hull */}
      <path d="M104 66 L250 60 L890 60 L902 72 L902 172 L890 184 L250 190 L104 184 Z"
            fill="#8b8d8f" stroke="#3d3f41" strokeWidth={2} />

      {/* short hood / nose details */}
      <rect x="125" y="72" width="115" height="100" fill="#7d7f81" stroke="#4a4c4e" strokeWidth={1.5} />
      <rect x="190" y="68" width="30" height="8" fill="#6a6c6e" />

      {/* cab roof */}
      <path d="M252 56 L318 56 L322 196 L252 196 Z" fill="#55575a" stroke="#2f3133" strokeWidth={2} />
      <rect x="250" y="95" width="38" height="38" fill="#6a6c6f" stroke="#2f3133" strokeWidth={2} />
      <rect x="258" y="103" width="22" height="22" fill="#4b4d50" stroke="#2f3133" strokeWidth={1} />

      {/* mid hood */}
      <path d="M322 90 L420 80 L420 172 L322 172 Z" fill="#6d6f72" stroke="#3d3f41" strokeWidth={1.5} />
      <rect x="360" y="98" width="30" height="28" fill="#4b4d50" stroke="#2f3133" strokeWidth={1} />
      <rect x="360" y="132" width="28" height="30" fill="#3a3c3e" stroke="#2f3133" strokeWidth={1} />

      {/* equipment section */}
      <rect x="420" y="78" width="70" height="94" fill="#77797c" stroke="#3d3f41" strokeWidth={1.5} />
      <rect x="440" y="96" width="30" height="40" fill="#5d5f62" stroke="#2f3133" strokeWidth={1} />

      {/* radiator fans */}
      <rect x="486" y="74" width="106" height="100" fill="#6d6f72" stroke="#3d3f41" strokeWidth={1.5} />
      <Fan cx={510} cy={122} r={27} />
      <Fan cx={564} cy={122} r={27} />

      {/* dynamic brake / walkway section */}
      <rect x="592" y="80" width="100" height="90" fill="#7a7c7f" stroke="#3d3f41" strokeWidth={1.5} />
      <rect x="610" y="108" width="14" height="26" fill="#5d5f62" stroke="#2f3133" strokeWidth={1} />

      {/* long hood grating */}
      <rect x="695" y="80" width="190" height="90" fill="#6a6c6f" stroke="#2f3133" strokeWidth={1.5} />
      {Array.from({ length: 18 }).map((_, i) => (
        <line key={`v${i}`} x1={705 + i * 10} y1={82} x2={705 + i * 10} y2={168} stroke="#4b4d50" strokeWidth={1} />
      ))}
      {Array.from({ length: 8 }).map((_, i) => (
        <line key={`h${i}`} x1={697} y1={90 + i * 10} x2={883} y2={90 + i * 10} stroke="#4b4d50" strokeWidth={1} />
      ))}
      <line x1="790" y1="80" x2="790" y2="170" stroke="#2f3133" strokeWidth={3} />
      <line x1="695" y1="125" x2="885" y2="125" stroke="#2f3133" strokeWidth={3} />

      {/* livery: bold orange cab chevron, nose and edge bands */}
      <path d="M250 96 L176 96 L160 114 L160 130 L190 158 L250 158"
            fill="none" stroke={stripe} strokeWidth={26} strokeLinejoin="round" />
      <rect x="104" y="66" width="52" height="118" fill={stripe} stroke="#3d3f41" strokeWidth={2} />
      <rect x="252" y="60" width="650" height="16" fill={stripe} opacity="0.95" />
      <rect x="252" y="174" width="650" height="16" fill={stripe} opacity="0.95" />
      <rect x="318" y="150" width="20" height="26" fill={stripe} />
      <rect x="352" y="156" width="64" height="16" fill={stripe} />
    </g>
  );
}

/** Standalone <svg> wrapper, e.g. for the consist builder cards. */
export default function LocoTopView({ width, height, stripe, flip }) {
  return (
    <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>
      <LocoTopViewShape w={width} h={height} stripe={stripe} flip={flip} />
    </svg>
  );
}
