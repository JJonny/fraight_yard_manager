// Reusable industry track layouts and industry definitions for preset maps.
import { P, add, mul, perp, on, ahead } from './geometry.js';
import { zoneBeside, segmentsAlong } from './industry_geometry.js';

const YARD_LEN = 760;     // switch to switch along the coal yard
const LOAD_LEN = 140;     // loading track (5 cars), centered in the yard
const TAIL_LEN = 140;     // headshunt past the far ladder, for running around
const STUB_GAP = 30;      // half gap between the two stub tracks on lane 2

// Coal loader yard:
//
//   lane 2:   ┌── empties stub ──┐  gap  ┌── loads stub ──┐
//   lane 1:   ├──────────── bypass ─────────────────────────┤
//   lane 0: W0 ─ empties ─ X1 ═ loading ═ X2 ─ loads ─ E0 ─ tail
//
// `S` is the switch on the existing track the lead leaves from (heading `sDir`), `via` are
// corner points of the lead, `W0p` is where the yard starts and `ang` its heading.
// Lanes lie to `side` of lane 0. Returns the key points for the industry and scenery.
export function coalYard(b, S, sDir, via, W0p, ang, { prefix = 'cy', side = -1 } = {}) {
  const { c, sw, node, route, ladder } = b;
  const d = { x: Math.cos(ang), y: Math.sin(ang) };
  const back = mul(d, -1);
  const W0 = sw(`${prefix}_w0`, W0p);
  const E0 = sw(`${prefix}_e0`, ahead(W0p, d, YARD_LEN));
  const mid = YARD_LEN / 2;
  const X1 = node(`${prefix}_x1`, ahead(W0p, d, mid - LOAD_LEN / 2));
  const X2 = node(`${prefix}_x2`, ahead(W0p, d, mid + LOAD_LEN / 2));

  // Lead: leaves S tangent to the through track, then turns onto the yard heading.
  const K = ahead(W0p, d, -180);
  route(S, c(ahead(S, sDir, 50)), ...via.map(p => c(p, 400)), c(K, 300), W0);

  const west = ladder(`${prefix}_wl`, W0, d, side, 2, { tail: 20 });
  const east = ladder(`${prefix}_el`, E0, back, -side, 2, { tail: 20 });
  route(W0, X1, X2, E0);                                   // lane 0
  route(west.T[1], east.T[1]);                             // lane 1: bypass
  route(west.T[2], west.line(2, mid - STUB_GAP));           // lane 2: empties stub
  route(east.T[2], east.line(2, mid - STUB_GAP));           // lane 2: loads stub
  route(E0, ahead(E0, d, TAIL_LEN));                       // headshunt

  return { W0: P(W0.x, W0.y), E0: P(E0.x, E0.y), X1, X2, d, side, ang };
}

// Tipple over the loading track, silos and a coal pile on the far side from the lanes.
export function coalYardScene(s, k, label = 'COAL') {
  const mid = on(k.X1, k.X2, 0.5);
  const away = perp(k.d, -k.side);
  // Keep the label upright: a rectangle rotated by 180° looks the same.
  let deg = (k.ang * 180) / Math.PI;
  while (deg > 90) deg -= 180;
  while (deg <= -90) deg += 180;
  s.L.high.push(
    `<g transform="translate(${mid.x.toFixed(1)} ${mid.y.toFixed(1)}) rotate(${deg.toFixed(1)})">` +
    `<rect x="-26" y="-16" width="52" height="32" fill="#000" opacity="0.25" transform="translate(4 5)"/>` +
    `<rect x="-26" y="-16" width="52" height="32" fill="#3e3e3e" stroke="#1f1f1f" stroke-width="1.5" opacity="0.9"/>` +
    `<line x1="-26" y1="0" x2="26" y2="0" stroke="#000" opacity="0.3"/>` +
    `<text x="0" y="-19" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#22282b" text-anchor="middle" opacity="0.75">${label}</text>` +
    '</g>');
  const silo = add(mid, mul(away, 58));
  s.silos(silo.x, silo.y, 2, 18, k.ang, '#5b5b5b');
  // Conveyor from silos to the tipple.
  const c0 = add(mid, mul(away, 16)), c1 = add(mid, mul(away, 40));
  s.L.low.push(`<line x1="${c0.x}" y1="${c0.y}" x2="${c1.x}" y2="${c1.y}" stroke="#555" stroke-width="6"/>`);
  const pile = add(ahead(mid, k.d, 150), mul(away, 52));
  s.pile(pile.x, pile.y, 34, '#2b2b2b', 'coal');
}

export function coalIndustry(graph, id, label, k) {
  return {
    id, type: 'coal', label, accepts: ['hopper'],
    point: on(k.X1, k.X2, 0.5),
    slowTrack: segmentsAlong(graph, k.X1, k.X2),
  };
}

// Warehouse whose building was placed with scene.beside(a, b, t, side, w, h).
export function warehouseIndustry(graph, id, label, a, b, t, w) {
  return {
    id, type: 'warehouse', label, accepts: ['box', 'refrigerator'],
    zone: zoneBeside(graph, a, b, t, w, 1),
  };
}

