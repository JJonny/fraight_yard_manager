// Helpers that turn preset geometry (points along a track) into industry zones:
// ranges on graph segments, measured in px from each segment's `from` node.
import { dirOf, on, ahead, mul, sub } from './geometry.js';

const dot = (a, b) => a.x * b.x + a.y * b.y;

// Parts of straight segments that lie on line a→b (within `tol` px) and between a and b.
export function zoneAlong(graph, a, b, tol = 3) {
  const u = dirOf(a, b);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const nm = new Map(graph.nodes.map(n => [n.id, n]));
  const lineDist = (p) => Math.abs((p.x - a.x) * u.y - (p.y - a.y) * u.x);
  const out = [];
  for (const s of graph.segments) {
    const p = nm.get(s.from), q = nm.get(s.to);
    if (!p || !q || lineDist(p) > tol || lineDist(q) > tol) continue;
    const sp = dot(sub(p, a), u), sq = dot(sub(q, a), u);
    const lo = Math.max(0, Math.min(sp, sq)), hi = Math.min(L, Math.max(sp, sq));
    if (hi - lo < 0.5) continue;
    const sign = sq >= sp ? 1 : -1;
    const o1 = (lo - sp) * sign, o2 = (hi - sp) * sign;
    out.push({ segmentId: s.id, from: Math.min(o1, o2), to: Math.max(o1, o2) });
  }
  return out;
}

// Zone matching a building placed with scene.beside(Pp, Q, t, side, w, h): the stretch
// of track of length `w` centered at on(Pp, Q, t).
export function zoneBeside(graph, Pp, Q, t, w, tol = 3) {
  const d = dirOf(Pp, Q);
  const c = on(Pp, Q, t);
  return zoneAlong(graph, ahead(c, mul(d, -1), w / 2), ahead(c, d, w / 2), tol);
}

export function segmentsAlong(graph, a, b, tol = 3) {
  return zoneAlong(graph, a, b, tol).map(r => r.segmentId);
}
