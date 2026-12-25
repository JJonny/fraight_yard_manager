// Industry simulation: loads and unloads wagons standing at industries.
// Car state lives on the wagon unit: { id, load: 0..1, op, history }.
import { unitWorldPositions, UNIT_LENGTH } from './movement.js';
import { WAGON_TYPES } from '../assets/wagon_types.js';

const HOPPER_LENGTH = WAGON_TYPES.hopper.length ?? UNIT_LENGTH;

export const INDUSTRY_TYPES = {
  // Hoppers load under a single loader point; the loco may stay coupled.
  coal: { secondsPerCar: 5, mode: 'loadOnly', needsUncoupled: false, maxGear: 1 },
  // Box and reefer cars load when empty and unload when full, uncoupled only.
  warehouse: { secondsPerCar: 60, mode: 'toggle', needsUncoupled: true, maxGear: null, cars: ['box', 'refrigerator'] },
  // Lumber yards work centerbeam flatcars only, the same way as a warehouse.
  lumber: { secondsPerCar: 60, mode: 'toggle', needsUncoupled: true, maxGear: null, cars: ['centerbeam'] },
};

// May this industry work this car type? The industry's own `accepts` list narrows the
// type's list but can never widen it (a boxcar is never worked at a lumber yard).
export function industryAccepts(ind, typeId) {
  const allowed = INDUSTRY_TYPES[ind.type]?.cars;
  if (allowed && !allowed.includes(typeId)) return false;
  return ind.accepts ? ind.accepts.includes(typeId) : !!allowed;
}

// A car is under the loader while its center is within this distance of the loader point.
// Slightly more than half a car, so a crawl at loading speed (one car length per
// secondsPerCar) keeps each car under the loader a little longer than it takes to fill.
const COAL_REACH = HOPPER_LENGTH / 2 + 2;

function hasLoco(train) {
  return train.units.some(u => u.kind === 'loco');
}

// Is the car center physically at the industry (loader point or dock zone)?
function atIndustry(ind, pos) {
  if (ind.type === 'coal') {
    if (!ind.slowTrack?.includes(pos.segmentId)) return false;
    return Math.hypot(pos.x - ind.point.x, pos.y - ind.point.y) <= COAL_REACH;
  }
  return (ind.zone || []).some(r => r.segmentId === pos.segmentId && pos.offset >= r.from && pos.offset <= r.to);
}

// May the industry work cars of this train right now?
function canWork(ind, train) {
  const rules = INDUSTRY_TYPES[ind.type];
  if (!rules) return false;
  if (rules.maxGear != null && Math.abs(train.speedPos) > rules.maxGear) return false;
  if (rules.needsUncoupled && hasLoco(train)) return false;
  return true;
}

function startOp(ind, unit) {
  const mode = INDUSTRY_TYPES[ind.type].mode;
  if (mode === 'loadOnly') return unit.load < 1 ? { industryId: ind.id, action: 'load' } : null;
  return { industryId: ind.id, action: unit.load < 0.5 ? 'load' : 'unload' };
}

// Advances every wagon that stands at an industry by `dt` seconds.
// Completed operations are appended to the car's history and to `log`.
export function tickIndustries(graph, trains, dt, simTime, log) {
  const industries = graph.industries;
  if (!industries || industries.length === 0) return;
  for (const train of trains) {
    if (train.isExiting) continue;
    if (!train.units.some(u => u.kind === 'wagon')) continue;
    const positions = unitWorldPositions(graph, train);
    for (const pos of positions) {
      const unit = pos.unit;
      if (unit.kind !== 'wagon' || typeof unit.load !== 'number') continue;
      const ind = industries.find(i => industryAccepts(i, unit.typeId) && atIndustry(i, pos));
      // A car finished here is not worked again until it physically leaves the industry.
      if (unit.doneAt && unit.doneAt !== ind?.id) unit.doneAt = null;
      if (!ind || unit.doneAt === ind.id || !canWork(ind, train)) continue;
      if (!unit.op) unit.op = startOp(ind, unit);
      if (!unit.op) continue;
      const step = dt / INDUSTRY_TYPES[ind.type].secondsPerCar;
      const loading = unit.op.action === 'load';
      unit.load = Math.max(0, Math.min(1, unit.load + (loading ? step : -step)));
      if ((loading && unit.load >= 1) || (!loading && unit.load <= 0)) {
        const event = { t: simTime, industryId: ind.id, action: unit.op.action, carId: unit.id };
        unit.history.push(event);
        log.push(event);
        unit.op = null;
        unit.doneAt = ind.id;
      }
    }
  }
}

// Loading speed cap (px/s) for a train crawling at gear ±1 on a coal loading track.
// Only trains that still have an unloaded hopper are slowed.
export function crawlSpeedCap(graph, train) {
  if (Math.abs(train.speedPos) !== 1) return null;
  if (!train.units.some(u => u.typeId === 'hopper' && typeof u.load === 'number' && u.load < 1)) return null;
  const slow = (graph.industries || []).filter(i => i.type === 'coal' && i.slowTrack?.length);
  if (slow.length === 0) return null;
  const positions = unitWorldPositions(graph, train);
  const onSlow = positions.some(p => slow.some(i => i.slowTrack.includes(p.segmentId)));
  return onSlow ? HOPPER_LENGTH / INDUSTRY_TYPES.coal.secondsPerCar : null;
}
