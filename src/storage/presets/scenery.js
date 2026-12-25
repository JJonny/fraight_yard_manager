// SVG scenery builder for preset maps. Keeps trees/junk off the track and out of
// the water, and records a warning whenever a building overlaps a track.
import { dirOf, perp, on, ahead, add, mul } from './geometry.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const f = (v) => (Math.round(v * 10) / 10).toString();

// Closed smooth path through points (Catmull-Rom → cubic Bezier).
export function smoothPath(pts, closed = true) {
  const n = pts.length;
  const get = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return closed ? d + ' Z' : d;
}

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

const SHADES = ['#3d6b35', '#4a7a3c', '#335c2d', '#5a8a45', '#46703a'];
const CAR_COLORS = ['#c0392b', '#2c3e50', '#ecf0f1', '#7f8c8d', '#2980b9', '#16a085', '#d4ac0d'];
const BOX_COLORS = ['#b03a2e', '#1f618d', '#239b56', '#ca6f1e', '#7d3c98', '#5d6d7e', '#a04000'];

export class Scene {
  constructor(W, H, graph, seed = 1) {
    this.W = W; this.H = H; this.graph = graph;
    this.rand = rng(seed);
    this.L = { ground: [], water: [], roads: [], ballast: [], low: [], high: [], trees: [] };
    this.waters = [];
    this.blockers = [];
    this.warnings = [];
    // Spatial hash of points sampled along every segment.
    this.cell = 40;
    this.grid = new Map();
    const nm = new Map(graph.nodes.map(n => [n.id, n]));
    this.nodeMap = nm;
    for (const s of graph.segments) {
      const a = nm.get(s.from), b = nm.get(s.to);
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6));
      for (let i = 0; i <= steps; i++) {
        const p = on(a, b, i / steps);
        const k = `${Math.floor(p.x / this.cell)},${Math.floor(p.y / this.cell)}`;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(p);
      }
    }
  }

  trackDist(x, y) {
    const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
    let best = Infinity;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const arr = this.grid.get(`${cx + i},${cy + j}`);
      if (!arr) continue;
      for (const p of arr) best = Math.min(best, Math.hypot(p.x - x, p.y - y));
    }
    return best;
  }
  inWater(x, y) { return this.waters.some(w => inPoly(x, y, w)); }
  hitBlocker(b, x, y, m = 0) {
    const dx = x - b.cx, dy = y - b.cy;
    const lx = dx * Math.cos(-b.ang) - dy * Math.sin(-b.ang);
    const ly = dx * Math.sin(-b.ang) + dy * Math.cos(-b.ang);
    return Math.abs(lx) < b.w / 2 + m && Math.abs(ly) < b.h / 2 + m;
  }
  inBlocker(x, y, m = 0) { return this.blockers.some(b => this.hitBlocker(b, x, y, m)); }
  free(x, y, trackMargin = 22, m = 4) {
    return x > 0 && y > 0 && x < this.W && y < this.H &&
      this.trackDist(x, y) > trackMargin && !this.inWater(x, y) && !this.inBlocker(x, y, m);
  }
  // Register a footprint and record a warning if it lands on track, water, a road or
  // another object. Roads are drawn as a chain of squares tagged `road`.
  block(cx, cy, w, h, ang, name, { kind = 'object' } = {}) {
    const hits = new Set();
    for (let i = -0.5; i <= 0.501; i += 0.1) for (let j = -0.5; j <= 0.501; j += 0.1) {
      const lx = i * w, ly = j * h;
      const x = cx + lx * Math.cos(ang) - ly * Math.sin(ang);
      const y = cy + lx * Math.sin(ang) + ly * Math.cos(ang);
      if (!hits.has('track') && this.trackDist(x, y) < 9) {
        hits.add('track');
        this.warnings.push(`${name} overlaps track near ${f(x)},${f(y)}`);
      }
      if (!hits.has('water') && this.inWater(x, y)) {
        hits.add('water');
        this.warnings.push(`${name} overlaps water near ${f(x)},${f(y)}`);
      }
      for (const b of this.blockers) {
        const key = b.kind === 'road' ? 'road' : b;
        if (hits.has(key) || !this.hitBlocker(b, x, y, -1)) continue;
        hits.add(key);
        this.warnings.push(`${name} overlaps ${b.name} near ${f(x)},${f(y)}`);
      }
    }
    this.blockers.push({ cx, cy, w, h, ang, name, kind });
  }

  // ---- terrain ----
  fillAll(fill) { this.L.ground.push(`<rect width="${this.W}" height="${this.H}" fill="${fill}"/>`); }
  area(pts, fill, opacity = 1) {
    this.L.ground.push(`<path d="${smoothPath(pts)}" fill="${fill}" opacity="${opacity}"/>`);
  }
  water(pts, { bank = '#7a7468' } = {}) {
    this.waters.push(pts);
    const d = smoothPath(pts);
    this.L.water.push(`<path d="${d}" fill="${bank}" stroke="${bank}" stroke-width="16" stroke-linejoin="round"/>`);
    this.L.water.push(`<path d="${d}" fill="url(#water)"/>`);
  }
  // Rectangular canal / river strip (straight banks).
  canal(x, y, w, h) {
    const pts = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
    this.waters.push(pts);
    this.L.water.push(`<rect x="${x}" y="${y - 12}" width="${w}" height="${h + 24}" fill="#7a7468"/>`);
    this.L.water.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#water)"/>`);
  }
  stream(pts, width = 16) {
    const d = smoothPath(pts, false);
    // Register as thin polygon for tree rejection.
    for (let i = 0; i < pts.length - 1; i++) {
      const dd = dirOf(pts[i], pts[i + 1]), nn = perp(dd, 1);
      const a = add(pts[i], mul(nn, width)), b = add(pts[i + 1], mul(nn, width));
      const c = add(pts[i + 1], mul(nn, -width)), e = add(pts[i], mul(nn, -width));
      this.waters.push([a, b, c, e]);
    }
    this.L.water.push(`<path d="${d}" stroke="#7a7468" stroke-width="${width + 10}" fill="none" stroke-linecap="round"/>`);
    this.L.water.push(`<path d="${d}" stroke="#4f7f96" stroke-width="${width}" fill="none" stroke-linecap="round"/>`);
  }
  road(pts, width = 36, { center = true } = {}) {
    const d = smoothPath(pts, false);
    this.L.roads.push(`<path d="${d}" stroke="#55595c" stroke-width="${width}" fill="none" stroke-linejoin="round"/>`);
    if (center) this.L.roads.push(`<path d="${d}" stroke="#e6c34a" stroke-width="2" fill="none" stroke-dasharray="20 14"/>`);
    for (let i = 0; i < pts.length - 1; i++) {
      const steps = Math.ceil(Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y) / 20);
      for (let k = 0; k <= steps; k++) {
        const p = on(pts[i], pts[i + 1], k / steps);
        this.blockers.push({ cx: p.x, cy: p.y, w: width, h: width, ang: 0, name: 'road', kind: 'road' });
      }
    }
  }
  lot(cx, cy, w, h, ang = 0, { cars = 0.6 } = {}) {
    const deg = ang * 180 / Math.PI;
    let s = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(deg)})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#5b5f62"/>`;
    for (let x = -w / 2 + 8; x < w / 2 - 8; x += 18) {
      s += `<line x1="${x}" y1="${-h / 2 + 4}" x2="${x}" y2="${-h / 2 + 30}" stroke="#ddd" stroke-width="1"/>`;
      if (this.rand() < cars) s += `<rect x="${x + 2}" y="${-h / 2 + 8}" width="14" height="22" rx="3" fill="${CAR_COLORS[Math.floor(this.rand() * CAR_COLORS.length)]}" stroke="#222" stroke-width="0.5"/>`;
      if (h > 70) {
        s += `<line x1="${x}" y1="${h / 2 - 4}" x2="${x}" y2="${h / 2 - 30}" stroke="#ddd" stroke-width="1"/>`;
        if (this.rand() < cars) s += `<rect x="${x + 2}" y="${h / 2 - 30}" width="14" height="22" rx="3" fill="${CAR_COLORS[Math.floor(this.rand() * CAR_COLORS.length)]}" stroke="#222" stroke-width="0.5"/>`;
      }
    }
    this.L.low.push(s + '</g>');
    this.block(cx, cy, w, h, ang, 'lot');
  }

  // ---- objects ----
  building(cx, cy, w, h, ang = 0, { roof = '#a7b0b5', label = '', ribs = true, doors = 0, name = label || 'building' } = {}) {
    // Keep roof labels upright: a rectangle rotated by π looks the same.
    if (ang > Math.PI / 2) ang -= Math.PI;
    if (ang <= -Math.PI / 2) ang += Math.PI;
    const deg = ang * 180 / Math.PI;
    let s = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(deg)})">`;
    s += `<rect x="${-w / 2 + 4}" y="${-h / 2 + 5}" width="${w}" height="${h}" fill="#000" opacity="0.25"/>`;
    s += `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${roof}" stroke="#3e4549" stroke-width="1.5"/>`;
    if (ribs) for (let x = -w / 2 + 14; x < w / 2; x += 14) s += `<line x1="${x}" y1="${-h / 2}" x2="${x}" y2="${h / 2}" stroke="#000" opacity="0.12" stroke-width="0.8"/>`;
    else s += `<line x1="${-w / 2}" y1="0" x2="${w / 2}" y2="0" stroke="#000" opacity="0.2"/>`;
    if (w > 60 && h > 30) {
      s += `<rect x="${-w * 0.3}" y="${-h * 0.25}" width="10" height="8" fill="#cfd4d6" stroke="#555"/>`;
      s += `<rect x="${w * 0.15}" y="${h * 0.05}" width="12" height="8" fill="#cfd4d6" stroke="#555"/>`;
    }
    for (let i = 0; i < doors; i++) {
      const x = -w / 2 + (w / (doors + 1)) * (i + 1) - 10;
      s += `<rect x="${f(x)}" y="${h / 2 - 5}" width="20" height="5" fill="#2f3336"/>`;
    }
    if (label) {
      const fs = Math.max(9, Math.min(16, (w / label.length) * 1.3));
      s += `<text x="0" y="${fs / 3}" font-family="Arial, sans-serif" font-size="${f(fs)}" font-weight="bold" fill="#22282b" text-anchor="middle" opacity="0.7">${label}</text>`;
    }
    this.L.high.push(s + '</g>');
    this.block(cx, cy, w, h, ang, name);
  }
  // Building parallel to the track line P→Q at fraction t, offset to `side` (±1).
  // `gap` is the distance from the track center to the near wall.
  beside(Pp, Q, t, side, w, h, opts = {}, gap = 22) {
    const d = dirOf(Pp, Q);
    const c = add(on(Pp, Q, t), mul(perp(d, side), gap + h / 2));
    this.building(c.x, c.y, w, h, Math.atan2(d.y, d.x), opts);
    return c;
  }
  // Point at fraction t of track line P→Q, `dist` px off to `side`. Use it to place
  // lots, trucks and stacks next to a building laid with beside(), at the same angle.
  besidePoint(Pp, Q, t, side, dist) {
    return add(on(Pp, Q, t), mul(perp(dirOf(Pp, Q), side), dist));
  }
  tank(cx, cy, r, color = '#e3e6e8') {
    this.L.high.push(`<circle cx="${f(cx + 4)}" cy="${f(cy + 5)}" r="${r}" fill="#000" opacity="0.25"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${r}" fill="${color}" stroke="#6b7378" stroke-width="2"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.65)}" fill="none" stroke="#9aa1a6" stroke-width="1"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="3" fill="#6b7378"/>`);
    this.block(cx, cy, r * 1.6, r * 1.6, 0, 'tank');
  }
  silos(cx, cy, n, r, ang = 0, color = '#d9d6cc') {
    const d = { x: Math.cos(ang), y: Math.sin(ang) };
    for (let i = 0; i < n; i++) {
      const p = ahead({ x: cx, y: cy }, d, (i - (n - 1) / 2) * r * 2.05);
      this.tank(p.x, p.y, r, color);
    }
  }
  scrapPile(cx, cy, r) {
    const R = this.rand;
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, rr = r * (0.6 + R() * 0.5);
      pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.75 });
    }
    let s = `<path d="${smoothPath(pts)}" fill="#6e5a48" stroke="#4a3b2f"/>`;
    for (let i = 0; i < 14; i++) {
      const x = cx + (R() - 0.5) * r * 1.3, y = cy + (R() - 0.5) * r;
      const col = ['#8a4b2a', '#5d5d5d', '#a0632f', '#3f3f3f'][Math.floor(R() * 4)];
      s += `<rect x="${f(x)}" y="${f(y)}" width="${f(3 + R() * 7)}" height="${f(2 + R() * 3)}" fill="${col}" transform="rotate(${Math.floor(R() * 180)} ${f(x)} ${f(y)})"/>`;
    }
    this.L.low.push(s);
    this.block(cx, cy, r * 1.4, r * 1.1, 0, 'scrap');
  }
  pile(cx, cy, r, fill = '#3a3a3a', name = 'pile') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, rr = r * (0.75 + this.rand() * 0.3);
      pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.8 });
    }
    this.L.low.push(`<path d="${smoothPath(pts)}" fill="${fill}" stroke="#0004"/><circle cx="${f(cx - r * 0.2)}" cy="${f(cy - r * 0.2)}" r="${f(r * 0.35)}" fill="#fff" opacity="0.08"/>`);
    this.block(cx, cy, r * 1.6, r * 1.3, 0, name);
  }
  containers(cx, cy, cols, rows, ang = 0) {
    const deg = ang * 180 / Math.PI;
    let s = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(deg)})">`;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i - cols / 2) * 44, y = (j - rows / 2) * 14;
      s += `<rect x="${x}" y="${y}" width="40" height="12" fill="${BOX_COLORS[Math.floor(this.rand() * BOX_COLORS.length)]}" stroke="#222" stroke-width="0.7"/>`;
    }
    this.L.low.push(s + '</g>');
    this.block(cx, cy, cols * 44, rows * 14, ang, 'containers');
  }
  trucks(cx, cy, n, ang = 0) {
    const deg = ang * 180 / Math.PI;
    let s = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(deg)})">`;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 20;
      s += `<rect x="${x - 6}" y="-22" width="12" height="34" fill="#e8e8e8" stroke="#333" stroke-width="0.7"/>` +
        `<rect x="${x - 6}" y="13" width="12" height="9" fill="${CAR_COLORS[Math.floor(this.rand() * CAR_COLORS.length)]}" stroke="#333" stroke-width="0.7"/>`;
    }
    this.L.low.push(s + '</g>');
    this.block(cx, cy, n * 20, 44, ang, 'trucks');
  }
  // Grid of lumber / material stacks, rotated by `ang` around its center.
  stacks(cx, cy, cols, rows, ang = 0, { w = 56, h = 24, gx = 14, gy = 16, name = 'stacks' } = {}) {
    const deg = ang * 180 / Math.PI;
    const W = cols * w + (cols - 1) * gx, H = rows * h + (rows - 1) * gy;
    let s = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(deg)})">`;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      s += `<rect x="${f(-W / 2 + i * (w + gx))}" y="${f(-H / 2 + j * (h + gy))}" width="${w}" height="${h}" fill="#c8a165" stroke="#8a6a3a"/>`;
    }
    this.L.low.push(s + '</g>');
    this.block(cx, cy, W, H, ang, name);
  }
  crane(x, y, ang, len = 70) {
    const e = ahead({ x, y }, { x: Math.cos(ang), y: Math.sin(ang) }, len);
    this.L.high.push(`<line x1="${f(x)}" y1="${f(y)}" x2="${f(e.x)}" y2="${f(e.y)}" stroke="#e2b12a" stroke-width="5"/><rect x="${f(x - 9)}" y="${f(y - 9)}" width="18" height="18" fill="#e2b12a" stroke="#333"/>`);
  }
  lighthouse(x, y) {
    this.L.high.push(`<circle cx="${x}" cy="${y}" r="13" fill="#f4f4f4" stroke="#c0392b" stroke-width="4"/><circle cx="${x}" cy="${y}" r="4" fill="#f1c40f"/>`);
  }
  boat(x, y, ang, w = 70, color = '#c23b22') {
    const deg = ang * 180 / Math.PI;
    this.L.high.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})"><path d="M${-w / 2} -9 L${w / 3} -9 L${w / 2} 0 L${w / 3} 9 L${-w / 2} 9 Z" fill="${color}" stroke="#222"/><rect x="${-w / 6}" y="-5" width="${w / 4}" height="10" fill="#eee"/></g>`);
  }
  pier(Pp, Q, width = 16) {
    this.L.low.push(`<line x1="${f(Pp.x)}" y1="${f(Pp.y)}" x2="${f(Q.x)}" y2="${f(Q.y)}" stroke="#8a6a4a" stroke-width="${width}"/>`);
  }

  // ---- scatter ----
  tree(x, y, r) {
    const R = this.rand;
    this.L.trees.push(`<circle cx="${f(x + 3)}" cy="${f(y + 4)}" r="${f(r)}" fill="#000" opacity="0.22"/>` +
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${SHADES[Math.floor(R() * SHADES.length)]}"/>` +
      `<circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.3)}" r="${f(r * 0.5)}" fill="#6b9a52" opacity="0.55"/>`);
  }
  // Trees inside polygon `poly` (or rect {x,y,w,h}).
  forest(region, count, { minR = 7, maxR = 16, margin = 26 } = {}) {
    const R = this.rand;
    const poly = Array.isArray(region) ? region : null;
    const bb = poly
      ? poly.reduce((b, p) => ({ x0: Math.min(b.x0, p.x), y0: Math.min(b.y0, p.y), x1: Math.max(b.x1, p.x), y1: Math.max(b.y1, p.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
      : { x0: region.x, y0: region.y, x1: region.x + region.w, y1: region.y + region.h };
    let placed = 0;
    for (let tries = 0; tries < count * 6 && placed < count; tries++) {
      const x = bb.x0 + R() * (bb.x1 - bb.x0), y = bb.y0 + R() * (bb.y1 - bb.y0);
      if (poly && !inPoly(x, y, poly)) continue;
      const r = minR + R() * (maxR - minR);
      if (!this.free(x, y, margin + r, r)) continue;
      this.tree(x, y, r);
      placed++;
    }
  }
  junk(region, count) {
    const R = this.rand;
    for (let i = 0; i < count; i++) {
      const x = region.x + R() * region.w, y = region.y + R() * region.h;
      if (!this.free(x, y, 18, 2)) continue;
      const k = R();
      if (k < 0.3) this.L.low.push(`<circle cx="${f(x)}" cy="${f(y)}" r="3.5" fill="none" stroke="#1d1d1d" stroke-width="2"/>`);
      else if (k < 0.55) this.L.low.push(`<rect x="${f(x)}" y="${f(y)}" width="10" height="8" fill="#a67c52" stroke="#6b4e2e" stroke-width="0.6"/>`);
      else if (k < 0.8) this.L.low.push(`<circle cx="${f(x)}" cy="${f(y)}" r="3" fill="${R() > 0.5 ? '#1f618d' : '#7b241c'}" stroke="#111" stroke-width="0.6"/>`);
      else this.L.low.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(20 + R() * 30)}" height="2.5" fill="#5b4a3a" transform="rotate(${Math.floor(R() * 180)} ${f(x)} ${f(y)})"/>`);
    }
  }

  // ---- output ----
  ballast() {
    const nm = this.nodeMap;
    const seg = (s, stroke, w) => {
      const a = nm.get(s.from), b = nm.get(s.to);
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
    };
    // Bridges where the track is over water.
    for (const s of this.graph.segments) {
      const a = nm.get(s.from), b = nm.get(s.to), m = on(a, b, 0.5);
      if (this.inWater(m.x, m.y)) this.L.ballast.push(seg(s, '#4b3b2c', 28));
    }
    for (const s of this.graph.segments) this.L.ballast.push(seg(s, '#8c8478', 18));
    for (const s of this.graph.segments) this.L.ballast.push(seg(s, '#6f685e', 10));
  }
  toSvg() {
    this.ballast();
    const defs = `<defs>
    <pattern id="gravel" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#b8ae9a"/><circle cx="2" cy="3" r="0.8" fill="#9d937f"/><circle cx="6" cy="6" r="0.7" fill="#a59b88"/></pattern>
    <pattern id="grass" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#8fa86a"/><circle cx="3" cy="4" r="1" fill="#7f9a5c"/><circle cx="8" cy="8" r="1" fill="#a2b97c"/></pattern>
    <pattern id="dirt" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#a8977c"/><circle cx="4" cy="5" r="1.2" fill="#93836a"/><circle cx="9" cy="10" r="0.8" fill="#b9a98e"/></pattern>
    <pattern id="water" width="40" height="12" patternUnits="userSpaceOnUse"><rect width="40" height="12" fill="#4f7f96"/><path d="M0 6 Q10 2 20 6 T40 6" stroke="#6b9ab0" stroke-width="1" fill="none"/></pattern>
  </defs>`;
    const L = this.L;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.W}" height="${this.H}" viewBox="0 0 ${this.W} ${this.H}">${defs}` +
      [L.ground, L.water, L.roads, L.low, L.ballast, L.high, L.trees].map(a => a.join('')).join('') + '</svg>';
  }
}
