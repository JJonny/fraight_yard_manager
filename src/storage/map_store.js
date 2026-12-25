// LocalStorage-based map package store.
import { SCHEMA_VERSION } from '../engine/rail_graph.js';
import { getPresetMaps } from './preset_maps.js';

const KEY = 'trainz_maps_v1';

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); }
  catch { return {}; }
}
function writeAll(obj) {
  try {
    localStorage.setItem(KEY, JSON.stringify(obj));
  } catch (e) {
    if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      throw new Error('localStorage quota exceeded. Try reducing the background image size or deleting old maps.');
    }
    throw e;
  }
}

export function listMaps() {
  const all = readAll();
  // Built-in presets come first; a saved map with the same id overrides its preset.
  const presets = getPresetMaps()
    .filter(p => !all[p.meta.id])
    .map(p => ({ id: p.meta.id, name: p.meta.name, createdAt: p.meta.createdAt, preset: true }));
  const saved = Object.values(all).map(m => ({ id: m.meta.id, name: m.meta.name, createdAt: m.meta.createdAt }));
  return [...presets, ...saved];
}

export function loadMap(id) {
  const all = readAll();
  if (all[id]) return all[id];
  const preset = getPresetMaps().find(p => p.meta.id === id);
  // Deep clone so callers can never mutate the shared preset object.
  return preset ? JSON.parse(JSON.stringify(preset)) : null;
}

export function saveMap({ id, name, background, railGraph, imgSize }) {
  const all = readAll();
  const meta = {
    id: id || `map_${Date.now()}`,
    name: name || 'Untitled Map',
    createdAt: Date.now(),
    schemaVersion: SCHEMA_VERSION
  };
  all[meta.id] = { meta, background, railGraph, imgSize };
  writeAll(all);
  return meta.id;
}

export function deleteMap(id) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}
