// Car identity and initial load state for wagons spawned in play mode.

export const CAR_PREFIX = {
  hopper: 'HOP',
  box: 'BOX',
  refrigerator: 'RFR',
  tank: 'TNK',
  flatcar: 'FLT',
  centerbeam: 'CBF',
};

// Types that always spawn empty (they are only ever loaded on the map).
const SPAWN_EMPTY = new Set(['hopper']);

// Returns a "<PREFIX> <5 digits>" id that is not yet in `used`, and records it.
// On a collision the number is stepped forward, so a poor `rand` cannot loop forever.
export function makeCarId(typeId, used, rand) {
  const prefix = CAR_PREFIX[typeId] || typeId.slice(0, 3).toUpperCase();
  let n = 10000 + Math.floor(rand() * 90000);
  for (let i = 0; i < 90000; i++) {
    const id = `${prefix} ${n}`;
    if (!used.has(id)) { used.add(id); return id; }
    n = n >= 99999 ? 10000 : n + 1;
  }
  throw new Error(`No free car ids for ${prefix}`);
}

export function initWagonState(typeId, used, rand = Math.random) {
  const id = makeCarId(typeId, used, rand);
  const load = SPAWN_EMPTY.has(typeId) ? 0 : (rand() < 0.5 ? 0 : 1);
  return { id, load, op: null, doneAt: null, history: [] };
}
