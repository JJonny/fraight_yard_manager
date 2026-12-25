import { tickIndustries, crawlSpeedCap, INDUSTRY_TYPES, industryAccepts } from '../../src/engine/industry.js';
import { advanceTrain } from '../../src/engine/movement.js';
import { assert, results } from './helpers.mjs';

// Line 1 (y=0): segments a (0→300), b (300→600) — coal loader at x=150 on a.
// Line 2 (y=100): segments c (0→300), d (300→600) — warehouse zone c[200,300] + d[0,100].
const g = {
  nodes: [
    { id: 'a0', x: 0, y: 0, type: 'node' }, { id: 'a1', x: 300, y: 0, type: 'node' }, { id: 'a2', x: 600, y: 0, type: 'node' },
    { id: 'c0', x: 0, y: 100, type: 'node' }, { id: 'c1', x: 300, y: 100, type: 'node' }, { id: 'c2', x: 600, y: 100, type: 'node' },
  ],
  segments: [
    { id: 'a', from: 'a0', to: 'a1' }, { id: 'b', from: 'a1', to: 'a2' },
    { id: 'c', from: 'c0', to: 'c1' }, { id: 'd', from: 'c1', to: 'c2' },
  ],
  switches: [], entryPoints: [], curves: [],
  industries: [
    { id: 'coal1', type: 'coal', label: 'COAL', accepts: ['hopper'], point: { x: 150, y: 0 }, slowTrack: ['a'] },
    { id: 'wh1', type: 'warehouse', label: 'WH', accepts: ['box', 'refrigerator'],
      zone: [{ segmentId: 'c', from: 200, to: 300 }, { segmentId: 'd', from: 0, to: 100 }] },
  ],
};

const car = (typeId, load, id = `${typeId}-${Math.random()}`) =>
  ({ kind: 'wagon', typeId, length: 28, id, load, op: null, history: [] });
const loco = () => ({ kind: 'loco', typeId: 'sd40', length: 52 });

// Train whose first unit's center sits at `x` on the given line.
function trainAt(line, x, units, speedPos = 0) {
  const path = line === 1 ? [{ segmentId: 'a', dir: 1 }, { segmentId: 'b', dir: 1 }]
                          : [{ segmentId: 'c', dir: 1 }, { segmentId: 'd', dir: 1 }];
  return { id: `t${Math.random()}`, units, path, headPos: x + units[0].length / 2, speedPos };
}

function run(trains, seconds, log = [], step = 0.05, t0 = 0) {
  let t = t0;
  for (let i = 0; i < Math.round(seconds / step); i++) { t += step; tickIndustries(g, trains, step, t, log); }
  return log;
}

console.log('--- coal ---');
{
  const h = car('hopper', 0);
  const log = run([trainAt(1, 150, [h])], 5);
  assert(Math.abs(h.load - 1) < 1e-9, `coal loads in 5 s when stopped (${h.load})`);
  assert(h.history.length === 1 && h.history[0].action === 'load' && h.history[0].industryId === 'coal1', 'one load event');
  assert(log.length === 1 && log[0].carId === h.id, 'event in log');
}
{
  const h = car('hopper', 0);
  run([trainAt(1, 150, [h], 2)], 1);
  assert(h.load === 0, 'coal does not load at gear 2');
  const h2 = car('hopper', 0);
  run([trainAt(1, 150, [h2], -1)], 1);
  assert(Math.abs(h2.load - 0.2) < 1e-6, `coal loads at gear -1 (${h2.load})`);
}
{
  const b = car('box', 0);
  run([trainAt(1, 150, [b])], 5);
  assert(b.load === 0, 'coal ignores wrong type');
  const h = car('hopper', 1);
  run([trainAt(1, 150, [h])], 10);
  assert(h.load === 1 && h.history.length === 0, 'full hopper ignored');
  const far = car('hopper', 0);
  run([trainAt(1, 250, [far])], 5);
  assert(far.load === 0, 'hopper away from loader point not loaded');
}

{
  // Crawl at gear 1 with the loading speed cap: every hopper passes under the loader fully loaded.
  const hs = [car('hopper', 0), car('hopper', 0), car('hopper', 0), car('hopper', 0)];
  const t = trainAt(1, 150 - 60, [loco(), ...hs], 1);
  t.headPos = 150 - 60 + 26;
  let time = 0;
  const log = [];
  const dt = 1 / 60; // real frame step
  for (let i = 0; i < 6000 && t.headPos < 600 - 2; i++) {
    t.speedCap = crawlSpeedCap(g, t);
    advanceTrain(g, t, dt);
    time += dt;
    tickIndustries(g, [t], dt, time, log);
  }
  assert(hs.every(h => h.load === 1), `a crawl fully loads each car (${hs.map(h => h.load.toFixed(3))})`);
  assert(log.length === 4, 'four load events');
}

console.log('--- warehouse ---');
{
  const b = car('box', 0);
  run([trainAt(2, 250, [b])], 60);
  assert(Math.abs(b.load - 1) < 1e-9, `warehouse loads empty uncoupled box in 60 s (${b.load})`);
  const r = car('refrigerator', 1);
  run([trainAt(2, 250, [r])], 60);
  assert(Math.abs(r.load) < 1e-9 && r.history[0].action === 'unload', 'unloads full refrigerator in 60 s');
}
{
  const b = car('box', 0);
  run([trainAt(2, 250 + 66, [loco(), b])], 60);
  assert(b.load === 0, 'warehouse ignores cut with a loco');
  const h = car('hopper', 0);
  run([trainAt(2, 250, [h])], 60);
  assert(h.load === 0, 'warehouse ignores hopper');
  const out = car('box', 0);
  run([trainAt(2, 100, [out])], 60);
  assert(out.load === 0, 'warehouse ignores car outside the zone');
}
{
  const b = car('box', 0);
  run([trainAt(2, 350, [b])], 60);
  assert(Math.abs(b.load - 1) < 1e-9, 'warehouse zone spanning two segments');
}
{
  const b = car('box', 0);
  const t = trainAt(2, 250, [b]);
  run([t], 30);
  assert(Math.abs(b.load - 0.5) < 1e-6, 'half loaded after 30 s');
  t.headPos = 100 + 14;
  run([t], 30);
  assert(Math.abs(b.load - 0.5) < 1e-6, 'progress kept outside zone');
  t.headPos = 250 + 14;
  run([t], 30);
  assert(Math.abs(b.load - 1) < 1e-6 && b.history.length === 1, 'resumed and completed once');
}
{
  const b = car('box', 1);
  const t = trainAt(2, 250, [b]);
  run([t], 30);
  t.units = [loco(), b];
  t.headPos = 250 + 14 + 52;
  run([t], 30);
  assert(Math.abs(b.load - 0.5) < 1e-6 && b.op && b.op.action === 'unload', 'coupled loco pauses and keeps direction');
  t.units = [b];
  t.headPos = 250 + 14;
  run([t], 30);
  assert(Math.abs(b.load) < 1e-6 && b.history[0].action === 'unload', 'resumes unloading after decoupling');
}
{
  const cars = [car('box', 0), car('box', 0), car('refrigerator', 0), car('box', 0)];
  run([trainAt(2, 380, cars)], 60);
  assert(cars.every(c => Math.abs(c.load - 1) < 1e-9), `four cars in zone finish together (${cars.map(c => c.load.toFixed(2))})`);
}
{
  const b = car('box', 0);
  const log = [];
  tickIndustries(g, [trainAt(2, 250, [b])], 500, 500, log);
  assert(b.load === 1 && b.history.length === 1 && log.length === 1, 'large dt clamps and completes once');
}

{
  const b = car('box', 0);
  const t = trainAt(2, 250, [b]);
  run([t], 120);
  assert(b.load === 1 && b.history.length === 1, `finished car left in zone does not flip back (${b.load}, ${b.history.length})`);
  t.headPos = 100 + 14;
  run([t], 1);
  t.headPos = 250 + 14;
  run([t], 60);
  assert(Math.abs(b.load) < 1e-9 && b.history.length === 2, 'after leaving and returning, a full car unloads');
}

console.log('--- crawlSpeedCap ---');
{
  const cap = 42 / INDUSTRY_TYPES.coal.secondsPerCar; // hopper length
  assert(Math.abs(crawlSpeedCap(g, trainAt(1, 150, [loco(), car('hopper', 0)], 1)) - cap) < 1e-9, 'cap at gear 1 on slow track');
  assert(Math.abs(crawlSpeedCap(g, trainAt(1, 150, [loco(), car('hopper', 0)], -1)) - cap) < 1e-9, 'cap at gear -1 on slow track');
  assert(crawlSpeedCap(g, trainAt(1, 150, [loco(), car('hopper', 0)], 2)) === null, 'no cap at gear 2');
  assert(crawlSpeedCap(g, trainAt(1, 500, [loco(), car('hopper', 0)], 1)) === null, 'no cap off the slow track');
  assert(crawlSpeedCap(g, trainAt(1, 150, [loco()], 1)) === null, 'no cap for a light engine');
  assert(crawlSpeedCap(g, trainAt(1, 150, [loco(), car('hopper', 1)], 1)) === null, 'no cap when all hoppers are loaded');
  assert(crawlSpeedCap(g, trainAt(1, 150, [loco(), car('box', 0)], 1)) === null, 'no cap without hoppers');
  assert(crawlSpeedCap({ ...g, industries: undefined }, trainAt(1, 150, [loco()], 1)) === null, 'no industries → no cap');
}

console.log('--- lumber ---');
{
  // Same line 2 zone, but a lumber yard that (wrongly) also lists boxcars.
  const lg = { ...g, industries: [{ id: 'lb1', type: 'lumber', label: 'LUMBER', accepts: ['centerbeam', 'box'],
    zone: [{ segmentId: 'c', from: 200, to: 300 }, { segmentId: 'd', from: 0, to: 100 }] }] };
  const runL = (trains, seconds) => { for (let i = 0; i < seconds / 0.05; i++) tickIndustries(lg, trains, 0.05, i * 0.05, []); };
  const cb = { ...car('centerbeam', 0), length: 58 };
  runL([trainAt(2, 250, [cb])], 60);
  assert(Math.abs(cb.load - 1) < 1e-9, `lumber loads empty uncoupled centerbeam in 60 s (${cb.load})`);
  const full = { ...car('centerbeam', 1), length: 58 };
  runL([trainAt(2, 250, [full])], 60);
  assert(full.load === 0 && full.history[0].action === 'unload', 'lumber unloads full centerbeam');
  const b = car('box', 0);
  runL([trainAt(2, 250, [b])], 60);
  assert(b.load === 0, 'lumber never works a boxcar, even if listed in accepts');
  const cbw = { ...car('centerbeam', 0), length: 58 };
  run([trainAt(2, 250, [cbw])], 60);
  assert(cbw.load === 0, 'warehouse never works a centerbeam');
  assert(!industryAccepts({ type: 'warehouse', accepts: ['centerbeam'] }, 'centerbeam'), 'warehouse accepts cannot widen to centerbeam');
  assert(industryAccepts({ type: 'lumber' }, 'centerbeam'), 'lumber without accepts uses its type list');
}

results('industry.test.mjs');
