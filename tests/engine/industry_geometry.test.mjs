import { zoneAlong, zoneBeside, segmentsAlong } from '../../src/storage/presets/industry_geometry.js';
import { assert, results } from './helpers.mjs';

// Straight line 0→200→400→600 on y=0, and a parallel track 28 px below.
const g = {
  nodes: [
    { id: 'n0', x: 0, y: 0 }, { id: 'n1', x: 200, y: 0 }, { id: 'n2', x: 400, y: 0 }, { id: 'n3', x: 600, y: 0 },
    { id: 'm0', x: 0, y: 28 }, { id: 'm1', x: 600, y: 28 },
  ],
  segments: [
    { id: 'A', from: 'n0', to: 'n1' }, { id: 'B', from: 'n2', to: 'n1' }, { id: 'C', from: 'n2', to: 'n3' },
    { id: 'M', from: 'm0', to: 'm1' },
  ],
  switches: [], entryPoints: [], curves: [],
};

const near = (a, b) => Math.abs(a - b) < 0.01;
const total = (z) => z.reduce((s, r) => s + (r.to - r.from), 0);

{
  const z = zoneAlong(g, { x: 150, y: 0 }, { x: 450, y: 0 });
  const by = Object.fromEntries(z.map(r => [r.segmentId, r]));
  assert(z.length === 3, `three ranges (${JSON.stringify(z)})`);
  assert(by.A && near(by.A.from, 150) && near(by.A.to, 200), 'A [150,200]');
  // B runs n2→n1 (reversed), so offsets are measured from x=400.
  assert(by.B && near(by.B.from, 0) && near(by.B.to, 200), 'B [0,200] on a reversed segment');
  assert(by.C && near(by.C.from, 0) && near(by.C.to, 50), 'C [0,50]');
  assert(!by.M, 'parallel track 28 px away is not included');
  assert(z.every(r => r.from < r.to), 'from < to');

  const zr = zoneAlong(g, { x: 450, y: 0 }, { x: 150, y: 0 });
  assert(near(total(zr), 300), 'order of a/b does not matter');
}
{
  const z = zoneBeside(g, { x: 0, y: 0 }, { x: 600, y: 0 }, 0.5, 120);
  assert(near(total(z), 120), `zoneBeside length equals building width (${total(z)})`);
  const ids = segmentsAlong(g, { x: 100, y: 0 }, { x: 300, y: 0 });
  assert(ids.length === 2 && ids.includes('A') && ids.includes('B'), `segmentsAlong (${ids})`);
}

results('industry_geometry.test.mjs');
