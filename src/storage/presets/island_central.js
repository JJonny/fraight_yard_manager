// "Island Central" — inspired by the Island Central RR track plan (Model Railroader).
// A horseshoe mainline wraps around two bodies of water: Carlsen on the west leg,
// Richmond Hill Junction (stub yard, passing siding, engine terminal) across the top,
// Port Richmond and North Lake on the east leg. A branch drops from the junction down
// the central peninsula to the East Utica waterfront district.
import { createBuilder, P, on, ahead, dirOf, add, mul, perp } from './geometry.js';
import { Scene } from './scenery.js';
import { coalYard, coalYardScene, coalIndustry, warehouseIndustry } from './industry_layout.js';

const W = 3400;
const H = 3000;

// Warehouse buildings: position along their spur (t) and length along the track (w).
const LIBERTY = { t: 0.5, w: 260 };
const FREIGHT_HOUSE = { t: 0.6, w: 160 };
// Baxter Supply sits north of the Carlsen road; the machine shop south of the creek.
const BAXTER = { t: 0.66, w: 150 };
const MACHINE = { t: 0.65, w: 180 };

function buildGraph() {
  const b = createBuilder();
  const { c, sw, entry, route, diverge, passing, ladder } = b;
  const k = {};

  // --- Mainline (horseshoe) ---------------------------------------------------------
  const mW = entry('mW', 'Main West (Utica)', P(300, 2990));
  const mE = entry('mE', 'Main East (North Lake)', P(3000, 2990));
  const P1 = P(320, 2300), P2 = P(420, 700), P3 = P(900, 260), P4 = P(2500, 240), P5 = P(3000, 700), P6 = P(3050, 2300);
  const top = dirOf(P3, P4), left = dirOf(P1, P2), right = dirOf(P5, P6);
  const xTop = (x) => on(P3, P4, (x - P3.x) / (P4.x - P3.x));

  const A1 = sw('A1', on(P1, P2, 0.25));
  const A2 = sw('A2', on(P1, P2, 0.55));
  const A3 = sw('A3', on(P1, P2, 0.8));
  const J0 = sw('J0', xTop(1250));
  const J1 = sw('J1', xTop(1480));
  const R1 = sw('R1', on(P5, P6, 0.2));
  const R2 = sw('R2', on(P5, P6, 0.4));
  const R3 = sw('R3', on(P5, P6, 0.65));
  const R4 = sw('R4', on(P5, P6, 0.85));

  route(mW, c(P1, 2000), A1);
  route(A1, A2);
  route(A2, A3);
  route(A3, c(P2, 700), c(P3, 600), J0);
  route(J0, J1);
  const J2 = passing('J2', J1, top, -1, 480);
  route(J1, J2);
  route(J2, c(P4, 600), c(P5, 600), R1);
  route(R1, R2);
  route(R2, R3);
  route(R3, R4);
  route(R4, c(P6, 2000), mE);
  k.top = { J1, J2, P3, P4 };

  // --- Richmond Hill Junction: 5-track stub yard; track 5 is the branch drill --------
  const yd = ladder('rh', J0, top, 1, 5);
  for (let i = 1; i <= 4; i++) route(yd.T[i], yd.line(i, 800 - i * 15));
  k.yard = yd;

  // --- Central branch down the peninsula to East Utica ------------------------------
  const Q0 = yd.line(5, 880), Q1 = P(2150, 800), Q2 = P(1700, 1250), Q3 = P(1650, 2000), Q4 = P(1500, 2450), Q5 = P(1200, 2600), G = P(700, 2620);
  const BB = sw('BB', on(Q0, Q1, 0.55));
  const B0 = sw('B0', on(Q1, Q2, 0.5));
  const B1 = sw('B1', on(Q2, Q3, 0.1));
  const U1 = sw('U1', on(Q4, Q5, 0.5));
  const U2 = sw('U2', on(Q5, G, 0.4));
  route(yd.T[5], c(Q0, 400), BB);
  route(BB, c(Q1, 500), B0);
  // Feed mill spur off the branch, swinging west into Richmond Hill.
  const fm0 = P(1950, 690), fmEnd = P(1480, 640);
  route(BB, c(ahead(BB, dirOf(Q0, Q1), 50)), c(fm0, 250), fmEnd);
  k.feed = { a: fm0, b: fmEnd };
  route(B0, c(Q2, 600), B1);
  const B1b = passing('B1b', B1, dirOf(Q2, Q3), 1, 220);
  // B2 must lie past the siding's far switch, otherwise B1b -> B2 doubles back.
  const B2 = sw('B2', ahead(B1b, dirOf(Q2, Q3), 100));
  route(B1, B1b);
  route(B1b, B2);
  route(B2, c(Q3, 700), c(Q4, 500), U1);
  route(U1, c(Q5, 500), U2);
  route(U2, G);
  k.branch = { Q2, Q3, B1, Q4, Q5, G };

  // Engine terminal off B0: lead with two stalls.
  const ed = dirOf(Q1, Q2);
  const e0 = P(1700, 950), eEnd = P(1300, 880);
  const EN1 = sw('EN1', on(e0, eEnd, 0.3));
  route(B0, c(ahead(B0, ed, 50)), c(e0, 250), EN1);
  route(EN1, eEnd);
  k.eng2 = diverge(EN1, dirOf(e0, eEnd), 1, { length: 200 });
  k.eng = { a: e0, b: eEnd };

  // Coal loader off B2: a lead down the peninsula to a small yard south of North Lake.
  k.coal = coalYard(b, B2, dirOf(Q2, Q3), [P(1840, 2200)], P(1960, 2470), 0.35);

  // East Utica: Liberty Ave warehouse spur (south) and freight house track (north).
  const lv0 = P(1150, 2660), lvEnd = P(800, 2780);
  route(U1, c(ahead(U1, dirOf(Q4, Q5), 50)), c(lv0, 300), lvEnd);
  k.liberty = { a: lv0, b: lvEnd };
  k.freight = diverge(U2, dirOf(Q5, G), 1, { spacing: 28, length: 260 });

  // --- Carlsen (west leg) -------------------------------------------------------------
  const fh0 = P(470, 1650), fhEnd = P(520, 1300);
  const AA1 = sw('AA1', on(fh0, fhEnd, 0.3));
  route(A1, c(ahead(A1, left, 50)), c(fh0, 250), AA1);
  route(AA1, fhEnd);
  k.printing = diverge(AA1, dirOf(fh0, fhEnd), 1, { spacing: 28, length: 180 });
  k.freightHouse = { a: fh0, b: fhEnd };
  const bx0 = P(230, 1180), bxEnd = P(190, 880);
  route(A2, c(ahead(A2, left, 50)), c(bx0, 250), bxEnd);
  k.baxter = { a: bx0, b: bxEnd };
  const bk0 = P(540, 860), bkEnd = P(610, 760);
  route(A3, c(ahead(A3, left, 50)), c(bk0, 250), bkEnd);
  k.bakery = { a: bk0, b: bkEnd };

  // --- Port Richmond / North Lake (east leg) ----------------------------------------
  const ms0 = P(2850, 1250), msEnd = P(2780, 1600);
  route(R1, c(ahead(R1, right, 50)), c(ms0, 250), msEnd);
  k.machine = { a: ms0, b: msEnd };
  const hf0 = P(3150, 1550), hfEnd = P(3190, 1850);
  route(R2, c(ahead(R2, right, 50)), c(hf0, 250), hfEnd);
  k.hanes = { a: hf0, b: hfEnd };
  const jy0 = P(2850, 1980), jyEnd = P(2700, 2250);
  route(R3, c(ahead(R3, right, 50)), c(jy0, 300), jyEnd);
  k.junk = { a: jy0, b: jyEnd };
  const bp0 = P(2900, 2280), bpEnd = P(2780, 2650);
  const BP1 = sw('BP1', on(bp0, bpEnd, 0.35));
  route(R4, c(ahead(R4, right, 50)), c(bp0, 300), BP1);
  route(BP1, bpEnd);
  k.quarry = diverge(BP1, dirOf(bp0, bpEnd), 1, { spacing: 30, length: 160 });
  k.barclay = { a: bp0, b: bpEnd };

  return { graph: b.build(), k };
}

function buildScene(graph, k) {
  const s = new Scene(W, H, graph, 777);
  const ang = (a, b) => { const d = dirOf(a, b); return Math.atan2(d.y, d.x); };

  // Terrain.
  s.fillAll('url(#grass)');
  s.area([P(250, 700), P(700, 650), P(700, 2300), P(250, 2400)], 'url(#gravel)', 0.9);
  s.area([P(800, 200), P(2400, 180), P(2300, 500), P(1900, 1050), P(1300, 1080), P(900, 500)], 'url(#gravel)', 0.9);
  s.area([P(2700, 800), P(3300, 800), P(3300, 2900), P(2600, 2900), P(2650, 1900)], 'url(#gravel)', 0.8);
  s.area([P(650, 2420), P(1700, 2380), P(1650, 2980), P(600, 2980)], 'url(#gravel)', 0.95);
  s.area([P(1550, 1300), P(1900, 1300), P(1900, 2350), P(1550, 2350)], 'url(#dirt)', 0.5);

  // Water: Jamaica Bay, North Lake, upper harbor, Hanes Falls creek.
  const bay = [P(700, 1250), P(1000, 1120), P(1350, 1150), P(1550, 1300), P(1560, 1700), P(1500, 2100), P(1300, 2330), P(950, 2380), P(720, 2200), P(640, 1800), P(660, 1500)];
  const lake = [P(1990, 1160), P(2300, 1090), P(2640, 1160), P(2690, 1500), P(2600, 1800), P(2540, 2100), P(2400, 2350), P(2100, 2400), P(1990, 2150), P(1950, 1700)];
  s.water(bay);
  s.water(lake);
  s.water([P(0, 0), P(560, 0), P(520, 230), P(300, 400), P(0, 540)]);
  s.stream([P(3400, 380), P(3200, 700), P(3060, 1150), P(2800, 1330), P(2660, 1350)], 18);
  s.stream([P(0, 2700), P(200, 2620), P(500, 2560), P(640, 2300), P(720, 2220)], 22);

  // Roads.
  s.road([P(0, 2950), P(1500, 2960), P(3400, 2950)]);
  s.road([P(1200, 2960), P(1250, 2480), P(1450, 2400)], 28);
  s.road([P(1520, 1130), P(1250, 1100), P(700, 1080), P(560, 1080), P(0, 1100)], 28);
  s.road([P(3300, 2950), P(3280, 2000), P(3300, 900), P(2700, 600), P(2560, 0)], 28);

  // Richmond Hill Junction.
  const yl = k.yard.line;
  const st = yl(-2.2, 650);
  s.building(st.x, st.y, 150, 34, ang(k.top.P3, k.top.P4), { label: 'STATION', roof: '#8e3b2e', ribs: false });
  const tw = yl(0, 120);
  s.building(tw.x - 10, tw.y - 70, 34, 34, 0, { label: '', roof: '#6d4c35', ribs: false, name: 'tower' });
  for (let i = 0; i < 3; i++) { const p = yl(7.5, 200 + i * 170); s.building(p.x, p.y, 120, 36, ang(k.top.P3, k.top.P4), { label: i === 1 ? 'FREIGHT' : '', roof: '#a7b0b5' }); }
  s.beside(k.eng.a, k.eng.b, 0.75, -1, 160, 60, { label: 'ENGINE HOUSE', roof: '#7b5a44', ribs: false }, 26);
  s.tank(1540, 1035, 18, '#8a6f55');
  s.building(1640, 1010, 40, 40, 0.3, { label: '', roof: '#3e3e3e', name: 'coal tower' });
  s.pile(1430, 1020, 30, '#2b2b2b', 'coal');
  s.L.low.push('<circle cx="1200" cy="760" r="70" fill="#9d937f" stroke="#555" stroke-width="2"/><line x1="1130" y1="760" x2="1270" y2="760" stroke="#333" stroke-width="5"/>');

  // Feed mill.
  const fd = dirOf(k.feed.a, k.feed.b);
  for (let i = 0; i < 5; i++) { const p = add(on(k.feed.a, k.feed.b, 0.25 + i * 0.12), mul(perp(fd, 1), 42)); s.tank(p.x, p.y, 17, '#e9e4d6'); }
  s.beside(k.feed.a, k.feed.b, 0.55, -1, 220, 60, { label: 'FEED MILL', roof: '#c9b98e' }, 22);

  // Carlsen.
  s.beside(k.freightHouse.a, k.freightHouse.b, FREIGHT_HOUSE.t, -1, FREIGHT_HOUSE.w, 50, { label: 'FREIGHT HOUSE', roof: '#9a8a70' }, 22);
  s.beside(k.freightHouse.a, k.freightHouse.b, 0.7, 1, 150, 60, { label: 'PRINTING', roof: '#b4b8bb', doors: 2 }, 52);
  s.beside(k.baxter.a, k.baxter.b, BAXTER.t, 1, BAXTER.w, 70, { label: 'BAXTER SUPPLY', roof: '#c9b98e' }, 22);
  // Material stacks across the spur from the building, at the same angle.
  const bxs = s.besidePoint(k.baxter.a, k.baxter.b, BAXTER.t, -1, 22 + 52);
  s.stacks(bxs.x, bxs.y, 2, 3, ang(k.baxter.a, k.baxter.b), { name: 'baxter stacks' });
  s.beside(k.bakery.a, k.bakery.b, 0.4, 1, 110, 50, { label: 'BAKERY', roof: '#c47c5a', ribs: false }, 22);
  for (let i = 0; i < 6; i++) s.building(80 + (i % 2) * 90, 1500 + Math.floor(i / 2) * 110, 60, 50, 0.05, { roof: ['#8e4b3a', '#6d6a5f', '#9b7653'][i % 3], ribs: false, name: 'house' });
  s.lot(520, 2050, 160, 60, -1.5);
  s.lighthouse(760, 2150);
  s.pier(P(700, 2150), P(760, 2150), 12);
  s.boat(1050, 1700, 0.4);
  s.boat(1200, 1950, -0.3, 50, '#1f5fa8');
  s.boat(300, 200, 0.6, 90, '#555');

  // East Utica.
  s.beside(k.liberty.a, k.liberty.b, LIBERTY.t, -1, LIBERTY.w, 80, { label: 'WAREHOUSE', roof: '#a7b0b5', doors: 4 }, 22);
  s.beside(k.branch.Q5, k.branch.G, 0.55, 1, 220, 54, { label: 'TENEMENTS', roof: '#8e4b3a', ribs: false }, 60);
  for (let i = 0; i < 8; i++) s.building(1350 + (i % 4) * 75, 2830 + Math.floor(i / 4) * 60, 60, 44, 0, { roof: ['#8e4b3a', '#7a6a58', '#a0583c', '#6b6157'][i % 4], ribs: false, name: 'house' });
  s.building(1500, 2720, 140, 60, 0, { label: 'TROLLEY BARN', roof: '#6d6a5f' });
  s.building(1420, 2290, 90, 40, -1.25, { label: 'STATION', roof: '#8e3b2e', ribs: false });
  // Warehouse truck lot: behind the building, parallel to it, clear of the road.
  const lvl = s.besidePoint(k.liberty.a, k.liberty.b, LIBERTY.t, -1, 22 + 80 + 8 + 30);
  s.lot(lvl.x, lvl.y, 200, 60, ang(k.liberty.a, k.liberty.b), { cars: 0.7 });

  // Coal loader yard south of North Lake.
  coalYardScene(s, k.coal);
  s.pier(P(2000, 1900), P(2150, 1880), 14);

  // Port Richmond.
  s.beside(k.machine.a, k.machine.b, MACHINE.t, -1, MACHINE.w, 70, { label: 'MACHINE SHOP', roof: '#8e3b2e' }, 22);
  s.beside(k.hanes.a, k.hanes.b, 0.55, -1, 150, 60, { label: 'MILL', roof: '#9b7653', ribs: false }, 22);
  s.building(3215, 1260, 60, 90, 0, { label: '', roof: '#d7d2c4', ribs: false, name: 'church' });
  s.building(3230, 1100, 80, 60, 0, { label: 'BARN', roof: '#8e3b2e', ribs: false });

  // North Lake.
  for (let i = 0; i < 6; i++) s.scrapPile(2620 + (i % 3) * 50, 2300 + Math.floor(i / 3) * 55, 22);
  s.beside(k.junk.a, k.junk.b, 0.3, -1, 90, 40, { label: 'JUNK', roof: '#c2b59b', ribs: false }, 22);
  s.beside(k.barclay.a, k.barclay.b, 0.6, -1, 300, 70, { label: 'BARCLAY PACKAGING', roof: '#a7b0b5', doors: 3 }, 22);
  s.pile(3195, 2700, 50, '#9a958a', 'quarry');
  s.building(3150, 2550, 120, 50, 0, { label: 'MILLWORKS', roof: '#9b7653' });
  s.building(2600, 2780, 140, 60, 0.3, { label: 'HILLCREST PACKING', roof: '#c47c5a' });

  // Junk and trees.
  s.junk({ x: 100, y: 300, w: 3200, h: 2600 }, 220);
  s.forest({ x: 0, y: 0, w: W, h: H }, 900, { margin: 30 });
  return s;
}

export function makeIslandCentralPreset() {
  const { graph, k } = buildGraph();
  graph.industries = [
    coalIndustry(graph, 'ic_coal', 'COAL LOADER', k.coal),
    warehouseIndustry(graph, 'ic_liberty', 'LIBERTY AVE WAREHOUSE', k.liberty.a, k.liberty.b, LIBERTY.t, LIBERTY.w),
    warehouseIndustry(graph, 'ic_freight', 'FREIGHT HOUSE', k.freightHouse.a, k.freightHouse.b, FREIGHT_HOUSE.t, FREIGHT_HOUSE.w),
  ];
  const scene = buildScene(graph, k);
  return { W, H, graph, scene };
}
