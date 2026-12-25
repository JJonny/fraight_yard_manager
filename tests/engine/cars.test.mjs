import { makeCarId, initWagonState, CAR_PREFIX } from '../../src/engine/cars.js';
import { assert, results } from './helpers.mjs';

console.log('--- makeCarId ---');
{
  const used = new Set();
  const id = makeCarId('box', used, Math.random);
  assert(/^BOX \d{5}$/.test(id), `box id format (${id})`);
  assert(used.has(id), 'id recorded in used set');
  const ids = new Set([id]);
  for (let i = 0; i < 199; i++) ids.add(makeCarId('box', used, Math.random));
  assert(ids.size === 200, '200 calls give 200 distinct ids');
  assert(CAR_PREFIX.refrigerator === 'RFR', 'refrigerator prefix');
  assert(/^CBF \d{5}$/.test(makeCarId('centerbeam', used, Math.random)), 'centerbeam prefix CBF');
}

console.log('--- initWagonState ---');
{
  const used = new Set();
  let allEmpty = true;
  for (let i = 0; i < 50; i++) {
    const v = i / 50;
    if (initWagonState('hopper', used, () => v).load !== 0) allEmpty = false;
  }
  assert(allEmpty, 'hopper always spawns empty');

  for (const type of ['box', 'refrigerator', 'tank', 'flatcar']) {
    assert(initWagonState(type, used, () => 0.1).load === 0, `${type} empty when rand < 0.5`);
    assert(initWagonState(type, used, () => 0.9).load === 1, `${type} loaded when rand >= 0.5`);
  }
  const s = initWagonState('box', used);
  assert(s.op === null, 'op is null');
  assert(Array.isArray(s.history) && s.history.length === 0, 'history empty');
  assert(/^BOX \d{5}$/.test(s.id), 'state carries id');
}

results('cars.test.mjs');
