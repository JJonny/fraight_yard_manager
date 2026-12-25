// Built-in preset maps: full map packages (same shape as stored maps) with a
// procedurally generated SVG background and a hand-laid rail graph.
import { SCHEMA_VERSION } from '../engine/rail_graph.js';
import { makeCanalStreetPreset } from './presets/canal_street.js';
import { makeIslandCentralPreset } from './presets/island_central.js';

const DEFS = [
  { id: 'preset_industrial_canal', name: '★ Preset: Canal Street Industrial', make: makeCanalStreetPreset },
  { id: 'preset_island_central', name: '★ Preset: Island Central', make: makeIslandCentralPreset },
];

function toPackage(def) {
  const { W, H, graph, scene } = def.make();
  return {
    meta: { id: def.id, name: def.name, createdAt: 0, schemaVersion: SCHEMA_VERSION, preset: true },
    background: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scene.toSvg())}`,
    railGraph: graph,
    imgSize: { w: W, h: H },
    sceneWarnings: scene.warnings,
  };
}

let _presets = null;
export function getPresetMaps() {
  if (!_presets) _presets = DEFS.map(toPackage);
  return _presets;
}
