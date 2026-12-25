// "Canal Street Industrial" — modern US switching district along a barge canal.
// A slightly skewed mainline with an A/D track and a double-ended 8-track yard,
// an engine terminal, and a long hooked industrial lead (drill track off the yard)
// that sweeps north to the canal wharf, serving plastics, cement, grain, a regional
// DC and a scrap yard. A south lead serves a packing plant, a tank spur a tank farm.
import { createBuilder, P, add, mul, perp, on, ahead, dirOf } from './geometry.js';
import { Scene } from './scenery.js';
import { zoneAlong } from './industry_geometry.js';
import { coalYard, coalYardScene, coalIndustry, warehouseIndustry } from './industry_layout.js';

const W = 4400;
const H = 2400;
const TH = -0.05;                       // skew of the main/yard frame
const O = P(450, 1950);                 // frame origin
const A = { x: Math.cos(TH), y: Math.sin(TH) };
const NORTH = perp(A, -1);
const F = (u, v) => add(add(O, mul(A, u)), mul(NORTH, v));
const WEST = mul(A, -1);

// Regional DC building: position along its spur (t) and length along the track (w).
const DC = { t: 0.5, w: 560 };
// Lumber shed on the lumber spur.
const LUMBER = { t: 0.55, w: 160 };
// Straight part of the team track along the cold storage dock.
const TEAM_LEN = 120;

function buildGraph() {
  const b = createBuilder();
  const { c, sw, entry, route, diverge, crossover, ladder } = b;
  const k = {};

  // --- Mainline, A/D track and crossovers -------------------------------------------
  const mW = entry('mW', 'Main West', P(20, 2200));
  const mE = entry('mE', 'Main East', P(4380, 1560));
  const X1 = sw('X1', F(150, 0));
  const M2 = sw('M2', F(1000, 0));
  const M3 = sw('M3', F(2600, 0));
  const X2 = crossover('X2', X1, A, -1, undefined, 'node');
  const E1 = sw('E1', F(450, 26));
  const Y0 = sw('Y0', F(700, 26));
  const YE = sw('YE', F(3000, 26));
  const X3 = b.node('X3', F(3100, 26));
  const Xe = crossover('Xe', X3, A, 1);

  route(mW, c(F(-220, 0), 900), X1);
  route(X1, M2);
  route(M2, M3);
  route(M3, Xe);
  route(Xe, c(F(3750, 0), 900), mE);
  route(X2, E1);
  route(E1, Y0);
  route(Y0, YE);
  route(YE, X3);

  // --- Classification yard: west ladder 9 tracks (9th = drill), east ladder 8 -------
  const yw = ladder('yw', Y0, A, -1, 9);
  const ye = ladder('ye', YE, WEST, 1, 8);
  for (let i = 1; i <= 8; i++) route(yw.T[i], ye.T[i]);
  k.yard = { west: yw, east: ye };

  // --- Engine terminal (two stub tracks fanning west off the A/D) -------------------
  const eng = ladder('eng', E1, WEST, 1, 2);
  route(eng.T[1], F(40, 52));
  route(eng.T[2], F(40, 78));

  // --- North industrial lead: drill off yard track 9, hooks round to the canal -----
  const B = F(1650, 260);
  const C = P(2500, 1300), D = P(2750, 950), E = P(2700, 600), Fp = P(2400, 430), G = P(700, 430);
  const N0 = sw('N0', on(B, C, 0.55));
  const N1 = sw('N1', on(C, D, 0.5));
  const N2 = sw('N2', on(D, E, 0.5));
  const N3 = sw('N3', on(E, Fp, 0.5));
  const N4 = sw('N4', on(Fp, G, 0.3));
  const N5 = sw('N5', on(Fp, G, 0.65));
  route(yw.T[9], c(B, 400), N0);
  route(N0, c(C, 500), N1);
  route(N1, c(D, 500), N2);
  route(N2, c(E, 400), N3);
  route(N3, c(Fp, 400), N4);
  route(N4, N5);
  route(N5, G);
  // Wharf track along the canal.
  k.wharfEnd = diverge(N5, P(-1, 0), 1, { spacing: 30, length: 520 });

  // Plastics plant (two tracks).
  const pl0 = P(2150, 1150), plEnd = P(1650, 1060);
  const PL1 = sw('PL1', on(pl0, plEnd, 0.2));
  route(N0, c(ahead(N0, dirOf(B, C), 50)), c(pl0, 300), PL1);
  const plDir = dirOf(pl0, plEnd);
  // Lumber yard spur: leaves the plastics track at its west end and swings north-west
  // past the plastics building; the plastics track itself goes on as a short tail.
  const LB = sw('LB', plEnd);
  route(PL1, LB);
  route(LB, ahead(LB, plDir, 120));
  const lb0 = P(1460, 975), lbEnd = P(1170, 935);
  route(LB, c(ahead(LB, plDir, 50)), c(lb0, 300), lbEnd);
  k.lumber = { a: lb0, b: lbEnd };
  k.plastics2 = diverge(PL1, plDir, -1, { spacing: 30, length: 280 });
  k.plastics = { a: PL1, b: plEnd };

  // Cement plant (two tracks).
  const cm0 = P(2980, 1140), cmEnd = P(3600, 1180);
  const CM1 = sw('CM1', on(cm0, cmEnd, 0.3));
  route(N1, c(ahead(N1, dirOf(C, D), 50)), c(cm0, 300), CM1);
  route(CM1, cmEnd);
  k.cement2 = diverge(CM1, dirOf(cm0, cmEnd), 1, { spacing: 30, length: 300 });
  k.cement = { a: cm0, b: cmEnd };

  // Grain elevator (two tracks).
  const gr0 = P(2800, 580), grEnd = P(3800, 540);
  const GR1 = sw('GR1', on(gr0, grEnd, 0.25));
  route(N2, c(ahead(N2, dirOf(D, E), 50)), c(gr0, 250), GR1);
  route(GR1, grEnd);
  k.grain2 = diverge(GR1, dirOf(gr0, grEnd), -1, { spacing: 28, length: 600 });
  k.grain = { a: gr0, b: grEnd };

  // Regional DC warehouse spur.
  const wh0 = P(2300, 580), whEnd = P(1650, 680);
  route(N3, c(ahead(N3, dirOf(E, Fp), 50)), c(wh0, 250), whEnd);
  k.dc = { a: wh0, b: whEnd };

  // Scrap yard spur.
  route(N4, c(P(1850, 430)), c(P(1700, 520), 250), c(P(1300, 700), 300), P(900, 760));

  // --- South lead off the main: packing plant + team track --------------------------
  const sl0 = P(1800, 2080), sl1 = P(2600, 2200);
  const SL1 = sw('SL1', on(sl0, sl1, 0.4));
  const SL2 = sw('SL2', on(sl0, sl1, 0.75));
  route(M2, c(F(1060, 0)), c(sl0, 500), SL1);
  route(SL1, SL2);
  route(SL2, c(sl1, 400), P(3050, 2215));
  route(SL1, c(ahead(SL1, dirOf(sl0, sl1), 50)), c(P(2350, 2250), 250), P(2900, 2330));
  k.team = diverge(SL2, dirOf(sl0, sl1), -1, { spacing: 30, length: TEAM_LEN });
  k.south = { sl0, sl1, SL2 };

  // --- Tank farm spur ---------------------------------------------------------------
  const tf0 = F(2900, -140), tfEnd = F(3450, -200);
  const TF1 = sw('TF1', on(tf0, tfEnd, 0.6));
  route(M3, c(F(2660, 0)), c(tf0, 400), TF1);
  route(TF1, tfEnd);

  // --- Coal loader: lead off the tank farm spur, yard along the south edge ----------
  k.coal = coalYard(b, TF1, dirOf(tf0, tfEnd), [P(3950, 2040)], P(3960, 2225), Math.PI - 0.03, { prefix: 'cc', side: 1 });

  return { graph: b.build(), k };
}

function buildScene(graph, k) {
  const s = new Scene(W, H, graph, 4242);
  const deg = TH;

  // Ground and water.
  s.fillAll('url(#gravel)');
  s.area([P(0, 0), P(W, 0), P(W, 150), P(0, 150)], 'url(#grass)');
  s.area([P(0, 450), P(620, 450), P(800, 900), P(700, 1500), P(520, 1830), P(0, 1880)], 'url(#grass)', 0.9);
  s.area([P(3700, 640), P(4400, 620), P(4400, 1500), P(4150, 1620), P(3750, 1450), P(3650, 1000)], 'url(#grass)', 0.9);
  s.area([P(1300, 800), P(2250, 820), P(2400, 1000), P(2200, 1350), P(1500, 1420), P(1150, 1150)], 'url(#dirt)', 0.6);
  s.area([P(0, 2340), P(W, 2340), P(W, H), P(0, H)], 'url(#grass)');
  s.area([P(3300, 2080), P(4400, 1900), P(4400, 2340), P(3200, 2340)], 'url(#grass)', 0.85);
  s.canal(0, 150, W, 170);
  s.stream([P(300, 330), P(330, 700), P(250, 1100), P(310, 1500), P(220, 1900), P(140, 2400)]);
  s.water([P(3820, 1260), P(4020, 1200), P(4180, 1300), P(4150, 1460), P(3950, 1500), P(3800, 1400)]);

  // Roads.
  s.road([P(0, 2370), P(W, 2370)]);
  s.road([P(1080, 2370), P(1100, 1300), P(1130, 480)], 30);
  s.road([P(4250, 2370), P(4260, 1600), P(4230, 700)], 30);

  // Wharf: apron, cranes, barges.
  s.L.low.push('<rect x="600" y="332" width="640" height="52" fill="#c4c1b8" stroke="#8b877d"/>');
  for (let x = 620; x < 1230; x += 40) s.L.low.push(`<circle cx="${x}" cy="338" r="3" fill="#333"/>`);
  s.crane(780, 360, -1.4, 90);
  s.crane(1020, 360, -1.7, 90);
  s.L.high.push('<rect x="640" y="200" width="300" height="56" rx="6" fill="#5a3b2a" stroke="#2c1d14" stroke-width="2"/>');
  for (let x = 652; x < 930; x += 46) s.L.high.push(`<rect x="${x}" y="208" width="38" height="40" fill="#2b2b2b"/>`);
  s.boat(980, 228, 0, 60);
  s.L.high.push('<rect x="2700" y="190" width="320" height="56" rx="6" fill="#4d3a2a" stroke="#2c1d14" stroke-width="2"/>');
  s.boat(3100, 260, Math.PI, 80, '#1f5fa8');
  s.building(1275, 491, 550, 78, 0, { label: 'CANAL TERMINAL', doors: 6, roof: '#9fa8ad' });
  s.silos(2100, 378, 7, 17);

  // Yard: office, car shop, engine house, sand/fuel.
  // Yard office and its lot sit beside the access road (x≈1090), never on it.
  s.building(F(735, -75).x, F(735, -75).y, 120, 50, deg, { label: 'YARD OFFICE', roof: '#d7d2c4' });
  s.lot(F(735, -150).x, F(735, -150).y, 160, 60, deg);
  s.building(F(2700, 330).x, F(2700, 330).y, 320, 60, deg, { label: 'CAR SHOP', roof: '#8e3b2e', doors: 3 });
  s.building(F(-30, 65).x, F(-30, 65).y, 100, 76, deg, { label: 'ENGINE HOUSE', roof: '#7b5a44', ribs: false });
  s.tank(F(260, 115).x, F(260, 115).y, 14);
  s.building(F(330, 120).x, F(330, 120).y, 36, 30, deg, { roof: '#c9ccce', ribs: false, name: 'sand tower' });

  // Regional DC (south of its spur).
  // Truck side of the DC: parking lot and trailers parallel to the building.
  s.beside(k.dc.a, k.dc.b, DC.t, -1, DC.w, 130, { label: 'REGIONAL DISTRIBUTION', doors: 8 });
  const dd = dirOf(k.dc.b, k.dc.a), dAng = Math.atan2(dd.y, dd.x);
  const dLot = s.besidePoint(k.dc.a, k.dc.b, 0.62, -1, 22 + 130 + 40 + 45);
  s.lot(dLot.x, dLot.y, 300, 90, dAng);
  const dTr = s.besidePoint(k.dc.a, k.dc.b, 0.12, -1, 22 + 130 + 30 + 22);
  s.trucks(dTr.x, dTr.y, 6, dAng);

  // Scrap yard.
  // Scrap yard between the access road and the plastics/lumber district.
  for (let i = 0; i < 6; i++) s.scrapPile(1190 + i * 52, 775 + (i % 2) * 36, 24);
  s.building(1530, 790, 80, 46, 0.1, { label: 'METALS', roof: '#c2b59b', ribs: false });
  s.L.low.push('<rect x="1150" y="742" width="440" height="100" fill="none" stroke="#3c3c3c" stroke-dasharray="3 3"/>');
  s.crane(1470, 830, -2.4, 60);

  // Plastics plant.
  const pd = dirOf(k.plastics.a, k.plastics.b);
  for (let i = 0; i < 5; i++) {
    const p = add(on(k.plastics.a, k.plastics.b, 0.15 + i * 0.17), mul(perp(pd, 1), 42));
    s.tank(p.x, p.y, 17, '#f0efe9');
  }
  s.beside(k.plastics.a, k.plastics.b, 0.55, -1, 300, 90, { label: 'PLASTICS', roof: '#b7c3c9' }, 52);
  // Finished-goods container stack east of the plastics building, parallel to it.
  const pAng = Math.atan2(-pd.y, -pd.x);
  const pc = s.besidePoint(k.plastics.a, k.plastics.b, 0.03, -1, 52 + 45);
  s.containers(pc.x, pc.y, 2, 5, pAng + Math.PI / 2);

  // Cement plant.
  const cd = dirOf(k.cement.a, k.cement.b);
  for (let i = 0; i < 4; i++) {
    const p = add(on(k.cement.a, k.cement.b, 0.35 + i * 0.12), mul(perp(cd, -1), 44));
    s.tank(p.x, p.y, 20, '#cfcac0');
  }
  s.beside(k.cement.a, k.cement.b, 0.6, 1, 260, 90, { label: 'CEMENT', roof: '#b9b4a8' }, 52);
  s.pile(3700, 1110, 40, '#9a958a', 'aggregate');

  // Grain elevator.
  const gd = dirOf(k.grain.a, k.grain.b);
  for (let i = 0; i < 8; i++) {
    const p = add(on(k.grain.a, k.grain.b, 0.45 + i * 0.065), mul(perp(gd, -1), 72));
    s.tank(p.x, p.y, 18, '#e9e4d6');
  }
  s.beside(k.grain.a, k.grain.b, 0.3, -1, 140, 50, { label: 'GRAIN', roof: '#c9b98e' }, 50);
  s.lot(3300, 700, 260, 70, -0.04, { cars: 0.4 });

  // Tank farm.
  for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) s.tank(3480 + q * 76, 2040 + r * 68 - q * 4, 26);
  coalYardScene(s, k.coal);
  s.L.low.push('<rect x="3430" y="2030" width="370" height="210" fill="none" stroke="#555" stroke-dasharray="6 4"/>');

  // South lead: packing plant, cold storage, team track.
  s.beside(k.south.sl0, k.south.sl1, 0.85, -1, 330, 110, { label: 'COLD STORAGE', doors: 5, roof: '#dfe3e5' }, 50);
  s.building(2760, 2258, 260, 26, 0.08, { label: 'PACKING CO.', roof: '#a46b4f', ribs: false });
  s.building(1650, 2200, 200, 90, 0.05, { label: 'TRUCK TERMINAL', doors: 6, roof: '#a7b0b5' });
  s.lot(1350, 2230, 260, 90, 0);
  s.trucks(1660, 2290, 8, 0);
  s.containers(2050, 2290, 4, 2, 0.1);

  // Lumber yard on its spur: shed along the track, stacks behind it.
  const ld = dirOf(k.lumber.b, k.lumber.a), lAng = Math.atan2(ld.y, ld.x);
  s.beside(k.lumber.a, k.lumber.b, LUMBER.t, -1, LUMBER.w, 44, { label: 'LUMBER', roof: '#8f6f4c', ribs: false });
  const ls = s.besidePoint(k.lumber.a, k.lumber.b, 0.5, -1, 22 + 44 + 20 + 50);
  s.stacks(ls.x, ls.y, 4, 3, lAng, { name: 'lumber stacks' });

  // Junk and trees everywhere that's free.
  s.junk({ x: 500, y: 450, w: 3500, h: 1900 }, 260);
  s.forest({ x: 0, y: 0, w: W, h: 150 }, 160, { margin: 10 });
  s.forest([P(0, 450), P(620, 450), P(800, 900), P(700, 1500), P(520, 1830), P(0, 1880)], 160);
  s.forest([P(3700, 640), P(4400, 620), P(4400, 1500), P(4150, 1620), P(3750, 1450), P(3650, 1000)], 150);
  s.forest({ x: 0, y: 2330, w: W, h: 70 }, 120, { margin: 10 });
  s.forest([P(3300, 2080), P(4400, 1900), P(4400, 2340), P(3200, 2340)], 60);
  s.forest({ x: 1150, y: 950, w: 1300, h: 500 }, 50);
  s.forest({ x: 0, y: 1900, w: 1100, h: 440 }, 60);
  s.forest({ x: 2900, y: 1250, w: 900, h: 400 }, 40);
  return s;
}

export function makeCanalStreetPreset() {
  const { graph, k } = buildGraph();
  // Cold storage dock: the straight part of the team track, which runs along the building.
  const sd = dirOf(k.south.sl0, k.south.sl1);
  graph.industries = [
    coalIndustry(graph, 'cs_coal', 'COAL LOADER', k.coal),
    warehouseIndustry(graph, 'cs_dc', 'REGIONAL DISTRIBUTION', k.dc.a, k.dc.b, DC.t, DC.w),
    { id: 'cs_cold', type: 'warehouse', label: 'COLD STORAGE', accepts: ['box', 'refrigerator'],
      zone: zoneAlong(graph, ahead(k.team, sd, -TEAM_LEN), k.team, 1) },
    { ...warehouseIndustry(graph, 'cs_lumber', 'LUMBER', k.lumber.a, k.lumber.b, LUMBER.t, LUMBER.w),
      type: 'lumber', accepts: ['centerbeam'] },
  ];
  const scene = buildScene(graph, k);
  return { W, H, graph, scene };
}
