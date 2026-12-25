// Geometry toolkit for hand-laid preset rail graphs.
//
// - Routes are polylines; interior corners become circular arcs sampled into
//   5..15 nodes, so curves look smooth.
// - Switches are declared only by node type 'switch'. build() works out the
//   trunk, default (straight) and diverging branches from the geometry.
// - ladder() / diverge() lay realistic yard ladders, crossovers and parallel
//   tracks with tight (~26px) track centers.

export const TRACK_SPACING = 26;
const FROG_ANGLE = 0.32; // ~18 deg ladder angle
const TURNOUT_LEN = 45;  // switch point → start of the ladder/parallel offset

// ---------------------------------------------------------------------------
// Vector helpers (plain {x, y} objects)
// ---------------------------------------------------------------------------
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
export const len = (a) => Math.hypot(a.x, a.y);
export const unit = (a) => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
export const dirOf = (from, to) => unit(sub(to, from));
// Perpendicular to direction d: side +1 = right of travel (screen coords), -1 = left.
export const perp = (d, side = 1) => ({ x: -d.y * side, y: d.x * side });
export const on = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const ahead = (p, d, dist) => ({ x: p.x + d.x * dist, y: p.y + d.y * dist });
export const rotate = (d, ang) => ({ x: d.x * Math.cos(ang) - d.y * Math.sin(ang), y: d.x * Math.sin(ang) + d.y * Math.cos(ang) });
export const P = (x, y) => ({ x, y });

// ---------------------------------------------------------------------------
// Corner rounding
// ---------------------------------------------------------------------------
// pts: [{x, y, id?, type?, r?}]. Endpoints are kept. Interior points are rounded
// with radius r (default 1000 = "as round as the legs allow"). The tangent length
// is clamped to the whole neighboring leg when the neighbor is an endpoint, and to
// half of it when the neighbor is another corner. So the corner right after a switch
// starts its arc exactly at the switch, tangent to the through track.
export function expandRoute(pts) {
  const out = [{ ...pts[0] }];
  for (let i = 1; i < pts.length - 1; i++) {
    const A = pts[i - 1], B = pts[i], C = pts[i + 1];
    const u1 = dirOf(A, B), u2 = dirOf(B, C);
    const cross = u1.x * u2.y - u1.y * u2.x;
    const theta = Math.acos(Math.max(-1, Math.min(1, u1.x * u2.x + u1.y * u2.y)));
    if (theta < 1e-3) { out.push({ ...B }); continue; }
    const limPrev = len(sub(B, A)) * (i - 1 === 0 ? 1 : 0.5);
    const limNext = len(sub(C, B)) * (i + 1 === pts.length - 1 ? 1 : 0.5);
    const half = Math.tan(theta / 2);
    const t = Math.min((B.r ?? 1000) * half, limPrev, limNext);
    const R = t / half;
    const sgn = Math.sign(cross);
    const P1 = ahead(B, u1, -t);
    const center = add(P1, mul(perp(u1, sgn), R));
    const a0 = Math.atan2(P1.y - center.y, P1.x - center.x);
    const n = Math.max(5, Math.min(15, Math.round((R * theta) / 14)));
    for (let k = 0; k <= n; k++) {
      const a = a0 + sgn * theta * (k / n);
      out.push({ x: center.x + Math.cos(a) * R, y: center.y + Math.sin(a) * R });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  const res = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const prev = res[res.length - 1], cur = out[i];
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) < 1) {
      if (cur.id && !prev.id) res[res.length - 1] = cur;
      continue;
    }
    res.push(cur);
  }
  return res;
}

// ---------------------------------------------------------------------------
// Graph builder
// ---------------------------------------------------------------------------
export function createBuilder() {
  const nodes = [];
  const segments = [];
  const entryPoints = [];
  const known = new Map();
  let auto = 0;

  const c = (p, r = 1000) => ({ x: p.x, y: p.y, r });
  const node = (id, p, type = 'node') => ({ id, x: p.x, y: p.y, type });
  const sw = (id, p) => node(id, p, 'switch');
  const entry = (id, label, p) => {
    entryPoints.push({ id: `ep_${id}`, label, nodeId: id });
    return node(id, p, 'entry');
  };

  const addNode = (p) => {
    const id = p.id || `p${auto++}`;
    if (!known.has(id)) {
      const n = { id, x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000, type: p.type || 'node' };
      known.set(id, n);
      nodes.push(n);
    }
    return id;
  };

  // Lays a smooth route through the given points. Returns the first/last node ids.
  const route = (...pts) => {
    const ids = expandRoute(pts).map(addNode);
    for (let i = 0; i < ids.length - 1; i++) {
      segments.push({ id: `s${segments.length}_${ids[i]}_${ids[i + 1]}`, from: ids[i], to: ids[i + 1] });
    }
    return ids;
  };

  // A track that leaves switch S (heading `dir`) and settles onto a parallel line
  // offset by `spacing` to `side`. It then runs `length` further, or ends at `end`
  // (a node object placed on that parallel line). Returns the end point.
  const diverge = (S, dir, side, { spacing = TRACK_SPACING, alpha = FROG_ANGLE, d = TURNOUT_LEN, length = 200, end = null } = {}) => {
    const A = ahead(S, dir, d);
    const B = add(ahead(A, dir, spacing / Math.tan(alpha)), mul(perp(dir, side), spacing));
    const E = end || ahead(B, dir, length);
    route(S, c(A), c(B), E);
    return E;
  };

  // Crossover between two parallel tracks: switch S on the first track, a new switch
  // on the parallel track (returned) facing back toward S.
  // Pass type 'node' when the parallel track simply starts there (no third leg).
  const crossover = (id, S, dir, side, spacing = TRACK_SPACING, type = 'switch') => {
    const A = ahead(S, dir, TURNOUT_LEN);
    const B = add(ahead(A, dir, spacing / Math.tan(FROG_ANGLE)), mul(perp(dir, side), spacing));
    const X = node(id, ahead(B, dir, TURNOUT_LEN), type);
    route(S, c(A), c(B), X);
    return X;
  };

  // Passing siding: leaves switch S to `side`, runs `length` parallel, rejoins the
  // through track at a new switch (returned). The caller lays the through track S → J.
  const passing = (id, S, dir, side, length, spacing = TRACK_SPACING) => {
    const run = spacing / Math.tan(FROG_ANGLE);
    const nrm = mul(perp(dir, side), spacing);
    const A = ahead(S, dir, TURNOUT_LEN);
    const B = add(ahead(A, dir, run), nrm);
    const C = ahead(B, dir, length);
    const D = sub(ahead(C, dir, run), nrm);
    const J = sw(id, ahead(D, dir, TURNOUT_LEN));
    route(S, c(A), c(B), c(C), c(D), J);
    return J;
  };

  // Yard ladder. S0 is a switch on track 0 (the lead) heading `dir`. Tracks 1..n fan
  // out to `side`, `spacing` apart. Returns T[k]: the first point of track k past its
  // turnout curve (k = 1..n). Track k continues along line(k, u). The caller extends
  // each track from T[k].
  const ladder = (prefix, S0, dir, side, n, { spacing = TRACK_SPACING, alpha = FROG_ANGLE, d = TURNOUT_LEN, tail = 50 } = {}) => {
    const nrm = perp(dir, side);
    const ldir = unit(add(mul(dir, Math.cos(alpha)), mul(nrm, Math.sin(alpha))));
    const A = ahead(S0, dir, d);
    const step = spacing / Math.sin(alpha);
    const C = [], S = [], T = [];
    for (let k = 1; k <= n; k++) {
      C[k] = ahead(A, ldir, k * step);
      T[k] = node(`${prefix}_t${k}`, ahead(C[k], dir, tail));
      if (k < n) S[k] = sw(`${prefix}_s${k}`, ahead(C[k], ldir, -d));
    }
    // Ladder body.
    if (n === 1) route(S0, c(A), c(C[1]), T[1]);
    else {
      route(S0, c(A), S[1]);
      for (let k = 1; k < n - 1; k++) route(S[k], S[k + 1]);
      route(S[n - 1], c(C[n]), T[n]);
    }
    // Branches.
    for (let k = 1; k < n; k++) route(S[k], c(C[k]), T[k]);
    const line = (k, u) => add(ahead(S0, dir, u), mul(nrm, k * spacing));
    return { T, line };
  };

  // Resolves switch branches from geometry and returns the RailGraph.
  const build = () => {
    const byNode = new Map();
    for (const s of segments) {
      for (const nid of [s.from, s.to]) {
        if (!byNode.has(nid)) byNode.set(nid, []);
        byNode.get(nid).push(s);
      }
    }
    const switches = [];
    for (const n of nodes) {
      if (n.type !== 'switch') continue;
      const segs = byNode.get(n.id) || [];
      if (segs.length !== 3) throw new Error(`Switch ${n.id} has ${segs.length} segments`);
      const vec = segs.map(s => {
        const o = known.get(s.from === n.id ? s.to : s.from);
        return unit(sub(o, n));
      });
      const ang = (i, j) => Math.acos(Math.max(-1, Math.min(1, vec[i].x * vec[j].x + vec[i].y * vec[j].y)));
      let best = [0, 1], min = Infinity;
      for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) if (ang(i, j) < min) { min = ang(i, j); best = [i, j]; }
      const trunk = [0, 1, 2].find(i => !best.includes(i));
      const [i, j] = best;
      const def = ang(i, trunk) >= ang(j, trunk) ? i : j;
      const div = def === i ? j : i;
      switches.push({
        id: `sw_${n.id}`, nodeId: n.id,
        defaultSegment: segs[def].id, divergingSegment: segs[div].id,
        activeSegment: segs[def].id, isLocked: false,
      });
    }
    return { nodes, segments, switches, entryPoints, curves: [] };
  };

  return { c, node, sw, entry, route, diverge, crossover, passing, ladder, build };
}
