// Sanity checks for built-in preset maps: switch geometry, exit tails, crossings,
// minimum track spacing and building/track overlaps.
import { getPresetMaps } from '../../src/storage/preset_maps.js';
import { findSwitchBranches, segmentsAt } from '../../src/engine/rail_graph.js';
import { assert, results } from './helpers.mjs';

const MIN_EXIT_TAIL = 450;     // px of track between an exit and the nearest switch
const MIN_SWITCH_GAP = 44;     // switch hitboxes must not overlap
const MIN_TRACK_GAP = 22;      // closest approach between unrelated tracks
const UNIT_LENGTH = 28;
const REQUIRE_INDUSTRIES = new Set(['preset_island_central', 'preset_industrial_canal']);

function segIntersect(p1, p2, p3, p4) {
  const d = (a, b, c) => (c.x - a.x) * (b.y - a.y) - (b.x - a.x) * (c.y - a.y);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function pointSegDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

for (const m of getPresetMaps()) {
  const g = m.railGraph;
  const name = m.meta.name;
  const nm = new Map(g.nodes.map(n => [n.id, n]));
  const adj = new Map();
  for (const s of g.segments) {
    const l = Math.hypot(nm.get(s.to).x - nm.get(s.from).x, nm.get(s.to).y - nm.get(s.from).y);
    for (const [a, b] of [[s.from, s.to], [s.to, s.from]]) {
      if (!adj.has(a)) adj.set(a, []);
      adj.get(a).push({ to: b, l });
    }
  }

  // Switches: three segments, branches match the engine's own detection.
  let badSw = [];
  for (const sw of g.switches) {
    const r = findSwitchBranches(g, sw.nodeId) || {};
    const br = [r.defaultSegment, r.divergingSegment];
    const ok = segmentsAt(g, sw.nodeId).length === 3 && br.includes(sw.defaultSegment) && br.includes(sw.divergingSegment);
    if (!ok) badSw.push(sw.nodeId);
  }
  assert(badSw.length === 0, `${name}: switch branches valid (${badSw.join(',')})`);

  // The trunk must point away from both branches, otherwise the track doubles back.
  const backward = [];
  for (const sw of g.switches) {
    const n = nm.get(sw.nodeId);
    const vecOf = (s) => {
      const o = nm.get(s.from === n.id ? s.to : s.from);
      const l = Math.hypot(o.x - n.x, o.y - n.y) || 1;
      return { x: (o.x - n.x) / l, y: (o.y - n.y) / l };
    };
    const segs = segmentsAt(g, sw.nodeId);
    const trunk = segs.find(s => s.id !== sw.defaultSegment && s.id !== sw.divergingSegment);
    if (!trunk) continue;
    const t = vecOf(trunk);
    for (const s of segs) {
      if (s === trunk) continue;
      const v = vecOf(s);
      if (t.x * v.x + t.y * v.y > -0.5) { backward.push(sw.nodeId); break; }
    }
  }
  assert(backward.length === 0, `${name}: switch trunks face away from branches (${backward.join(',')})`);

  // Every non-switch node has degree <= 2.
  const odd = g.nodes.filter(n => n.type !== 'switch' && (adj.get(n.id) || []).length > 2).map(n => n.id);
  assert(odd.length === 0, `${name}: no junctions without a switch (${odd.join(',')})`);

  // Exit tails.
  for (const ep of g.entryPoints) {
    const dist = new Map([[ep.nodeId, 0]]);
    const q = [ep.nodeId];
    let nearest = Infinity;
    while (q.length) {
      const id = q.shift();
      if (nm.get(id).type === 'switch') { nearest = Math.min(nearest, dist.get(id)); continue; }
      for (const e of adj.get(id) || []) if (!dist.has(e.to)) { dist.set(e.to, dist.get(id) + e.l); q.push(e.to); }
    }
    assert(nearest >= MIN_EXIT_TAIL, `${name}: exit ${ep.label} tail ${Math.round(nearest)}px >= ${MIN_EXIT_TAIL}`);
  }

  // Switch hitboxes apart.
  const sws = g.nodes.filter(n => n.type === 'switch');
  let close = [];
  for (let i = 0; i < sws.length; i++) for (let j = i + 1; j < sws.length; j++) {
    if (Math.hypot(sws[i].x - sws[j].x, sws[i].y - sws[j].y) < MIN_SWITCH_GAP) close.push(`${sws[i].id}/${sws[j].id}`);
  }
  assert(close.length === 0, `${name}: switches >= ${MIN_SWITCH_GAP}px apart (${close.join(',')})`);

  // No crossings between segments that don't share a node.
  const segs = g.segments.map(s => ({ s, a: nm.get(s.from), b: nm.get(s.to) }));
  let crossings = [];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const A = segs[i], B = segs[j];
    if (A.s.from === B.s.from || A.s.from === B.s.to || A.s.to === B.s.from || A.s.to === B.s.to) continue;
    // Touching (a turnout's first few px running along the through track) is not a crossing.
    if (Math.min(pointSegDist(A.a, B.a, B.b), pointSegDist(A.b, B.a, B.b), pointSegDist(B.a, A.a, A.b), pointSegDist(B.b, A.a, A.b)) < 0.5) continue;
    if (segIntersect(A.a, A.b, B.a, B.b)) crossings.push(`${A.s.from}-${A.s.to} x ${B.s.from}-${B.s.to}`);
  }
  assert(crossings.length === 0, `${name}: no track crossings (${crossings.slice(0, 5).join('; ')})`);

  // Unrelated tracks keep a minimum distance (ignore anything within 300px along the graph).
  let tight = [];
  for (const n of g.nodes) {
    const near = new Map([[n.id, 0]]);
    const q = [n.id];
    while (q.length) {
      const id = q.shift();
      for (const e of adj.get(id) || []) {
        const d = near.get(id) + e.l;
        if (d < 300 && (!near.has(e.to) || near.get(e.to) > d)) { near.set(e.to, d); q.push(e.to); }
      }
    }
    for (const sg of segs) {
      if (near.has(sg.s.from) || near.has(sg.s.to)) continue;
      const d = pointSegDist(n, sg.a, sg.b);
      if (d < MIN_TRACK_GAP) { tight.push(`${n.id}~${sg.s.from} ${d.toFixed(1)}`); break; }
    }
  }
  assert(tight.length === 0, `${name}: track gap >= ${MIN_TRACK_GAP}px (${tight.slice(0, 5).join('; ')})`);

  // Industries.
  const inds = g.industries || [];
  const segById = new Map(g.segments.map(s => [s.id, s]));
  const segLen = (id) => { const s = segById.get(id); const a = nm.get(s.from), b = nm.get(s.to); return Math.hypot(b.x - a.x, b.y - a.y); };
  for (const ind of inds) {
    const ranges = ind.zone ? ind.zone : ind.slowTrack.map(id => ({ segmentId: id, from: 0, to: segById.has(id) ? segLen(id) : 0 }));
    const missing = ranges.filter(r => !segById.has(r.segmentId));
    assert(missing.length === 0, `${name}: ${ind.id} references existing segments`);
    if (missing.length) continue;
    assert(ranges.every(r => r.from >= 0 && r.from < r.to && r.to <= segLen(r.segmentId) + 1e-6), `${name}: ${ind.id} ranges inside segments`);
    const total = ranges.reduce((s, r) => s + r.to - r.from, 0);
    if (ind.zone) {
      assert(total >= 2 * UNIT_LENGTH, `${name}: ${ind.id} zone ${Math.round(total)}px >= 2 cars`);
    } else {
      assert(total >= 4 * UNIT_LENGTH, `${name}: ${ind.id} loading track ${Math.round(total)}px >= 4 cars`);
      const onTrack = ind.slowTrack.some(id => { const s = segById.get(id); return pointSegDist(ind.point, nm.get(s.from), nm.get(s.to)) < 1; });
      assert(onTrack, `${name}: ${ind.id} loader point on the loading track`);
      // Bypass: both ends of the loading track stay connected without it.
      const slow = new Set(ind.slowTrack);
      const deg = new Map();
      for (const id of slow) for (const nid of [segById.get(id).from, segById.get(id).to]) deg.set(nid, (deg.get(nid) || 0) + 1);
      const ends = [...deg].filter(([, d]) => d === 1).map(([n]) => n);
      let linked = ends.length === 2;
      if (linked) {
        const seen = new Set([ends[0]]);
        const q = [ends[0]];
        while (q.length) {
          const id = q.shift();
          for (const s of g.segments) {
            if (slow.has(s.id) || (s.from !== id && s.to !== id)) continue;
            const o = s.from === id ? s.to : s.from;
            if (!seen.has(o)) { seen.add(o); q.push(o); }
          }
        }
        linked = seen.has(ends[1]);
      }
      assert(linked, `${name}: ${ind.id} bypass links both sides of the loader`);
    }
  }
  if (REQUIRE_INDUSTRIES.has(m.meta.id)) {
    assert(inds.filter(i => i.type === 'coal').length >= 1, `${name}: has a coal loader`);
    assert(inds.filter(i => i.type === 'warehouse').length >= 2, `${name}: has >= 2 warehouses`);
  }

  assert(m.sceneWarnings.length === 0, `${name}: no scenery overlaps: track, water, roads, other objects (${m.sceneWarnings.slice(0, 6).join('; ')})`);
}

results('presets.test.mjs');
