// Schofield. An afternoon ride out of the old post on the plateau: quads with their arcades, lawns, palms and the parade field, through the gatehouse, past sheds and parked trucks,
// then red earth where the pineapples were, rows of eucalyptus, a short tunnel through a red bank, and ironwoods below the Waiʻanae Range.
import { at, mix, sst, abs, max, min, sin, cos, floor, PI } from '../common.js';
import { Kit, M } from '../kit.js';
import * as T from '../kit-town.js';
import * as K from '../kit-road.js';
// ---- the plan, in metres from the start. the road without an end comes through again every three kilometres
const LOOP = 3000, at_ = (s, p) => p?.endless ? (s % LOOP + LOOP) % LOOP : s, L = 50;
const POST = 955, DEPOT = 1290, HOUSE = 880, PARADE = [100, 350], TUNNEL = [2210, 2250], BRIDGE = [2760, 2800], TANK = 1175;
const again = (m, p) => p?.endless ? sst(LOOP - 80, LOOP - 30, m) : 0;   // near the end of the round the post begins once more
const built = (m, p) => max(1 - sst(DEPOT - 20, DEPOT + 30, m), again(m, p)), street = (m, p) => m < POST || p?.endless && m > LOOP - 60, pass = m => sst(2280, 2420, m), cut = m => T.band(m, 2140, 2320, 30);
const parade = (m, side) => side > 0 && m > PARADE[0] && m < PARADE[1];
// what a lot of fifty metres is
const what = (path, i, side) => {
  const s = (i + .5) * L, m = at_(s, path); if (!path.endless && (s < -70 || s > path.finish + 330)) return null; if (m > DEPOT) return null; if (m > POST) return m > TANK - 25 && m < TANK + 25 && side > 0 ? 'tank' : ['shed', 'yard', 'huts'][((i + (side > 0 ? 1 : 0)) % 3 + 3) % 3];
  return parade(m, side) ? 'field' : T.room(path, s, side * 32) > .76 ? (i * 3 + (side > 0 ? 2 : 0)) % 7 === 6 ? 'lawn' : 'quad' : 'lawn';
};
export function gate(B, s) { const p = this.path.at(s, {}); T.gatehouse(B, at(p.x, p.y, p.z, 0, -p.h, 0)); }
export default {
  id: 'schofield', name: 'Schofield', say: 'Barracks, red dirt and Kolekole Pass', seed: 47, wet: .06, sunAz: 98, sunEl: 40, par: 165, wild: { tight: 58, link: 2.6 },
  turns: [[160, 0, .055], [120, -190, .055], [80, 0, .055], [130, 160, .055], [90, 0, .06], [120, -170, .055], [70, 0, .06], [150, 0, .065], [90, 95, .07], [60, 0, .07], [90, -88, .07], [90, 0, .075],
    [80, 78, .07], [70, 0, .07], [90, -100, .07], [100, 0, .075], [80, 72, .07], [90, -64, .07], [110, 0, .075], [80, 86, .07], [80, -110, .07], [60, 0, .07], [160, 240, .065], [70, -76, .07], [60, 0, .07], [90, 70, .07], [100, 0, .075], [70, -95, .07],
    [140, 0, .065], [90, 80, .07], [80, -70, .07], [90, 0, .075], [80, 90, .07], [100, -105, .07], [80, 74, .07], [100, -140, .065], [120, 0, .06]],
  rise(s, u, path) {
    const a = abs(u); if (a < 4.36) return -.012 * a; const m = at_(s, path), side = u < 0 ? -1 : 1, e = a - 4.35, b = built(m, path), p = path.ph; let y = 0;
    if (b > .001) { const k = street(m, path) ? .11 * sst(4.36, 4.5, a) - .052 * (1 - sst(4.36, 4.5, a)) : -.052 + .06 * sst(0, 1.5, e); y = k + (side < 0 ? .8 * sst(7, 16, a) + 5 * sst(42, 66, a) : -.3 * sst(7, 16, a) - 5 * sst(44, 68, a)) + T.terrace(path, s, L, 8) * sst(8, 15, a) * (1 - sst(42, 54, a)); }
    if (b < .999) { const lump = .5 + .5 * sin(s * .019 + p[0]) * cos(s * .0083 + p[1]), fine = .35 * sin(s * .06 + u * .16) * sst(3, 14, e), w = pass(m), c = cut(m);
      let f = -.05 - .22 * sst(.4, 1.4, e) * (1 - sst(1.6, 3.2, e)) + (side < 0 ? sst(3, 40, e) * mix(1.2, 3.5, lump) : -sst(4, 50, e) * mix(1.5, 4.5, lump));
      const g = side < 0 ? -.05 + .2 * sst(0, 1, e) + sst(2, 13, e) * mix(2, 5.5, lump) + sst(12, 55, e) * mix(7, 14, lump) : -.05 + .1 * sst(0, 1, e) - sst(2.4, 20, e) * mix(2, 5, lump) - sst(18, 60, e) * mix(5, 9, lump);
      f = mix(f, g, w) + fine + c * sst(1.6, 7, e) * (2.2 + lump); y = mix(f, y, b); }
    return y + K.ridge(m, u, ...TUNNEL, 12) + K.gulch(m, u, ...BRIDGE, 9);
  },
  settle(W, B, wires, s0, s1, r) {
    const { path } = W, out = [], box = (s, u, w, d) => out.push({ s, u, w, d }), Y = (s, u) => path.at(s, {}).y + T.lie(path, s, u), put = (H, s, u, side, t = 0, tint = null) => B.stamp(H.K, T.stand(path, s, u, side, t, 0, Y(s, u) + .1), tint, T.hash(s, u));
    T.lots(s0, s1, L, (i, side, s, mine) => {
      const kind = what(path, i, side), d = n => T.hash(i * 9 + n, side + 21); if (!kind) return; const m = at_(s, path), u = side * 25, c = s + 3;
      if (kind === 'quad') { const H = T.quad(9, m > 450 ? 1 : 0); box(c, u, H.W / 2, 7); box(c, side * 14, 1.6, 6); if (!mine) return; put(H, c, u, side); T.pad(B, path, M.concrete, '#8d897f', c - 1.5, c + 1.5, side * 5.9, side * 18.8, .05); T.pad(B, path, M.concrete, '#8d897f', c - 18, c + 18, side * 16.6, side * 17.8, .045); }
      else if (kind === 'shed') { const H = T.shed(i & 1); box(c, side * 24, 12, 8); if (!mine) return; put(H, c, side * 24, side); T.pad(B, path, M.concrete, '#7f7a72', c - 11, c + 11, side * 9, side * 17, .05); T.chain(B, wires, path, s - 21, s - 7, side * 8.4, 2.3, '#4c6a4a'); T.chain(B, wires, path, s + 13, s + 23, side * 8.4, 2.3, '#4c6a4a'); if (d(1) < .7) T.parkAt(B, path, T.hauler(0), c - 5, side * 13, 1, 5); T.parkAt(B, path, T.parked(7), c + 7, side * 12.5, -1, 3); }
      else if (kind === 'huts') { for (const x of [-15, -1, 13]) { box(c + x, side * 22, 5, 8); if (mine) put(T.quonset((x + 30 + i) % 3), c + x, side * 22, side, 0); } if (!mine) return; T.pad(B, path, M.concrete, '#8d897f', c - 21, c + 19, side * 11.6, side * 13.6, .045); }
      else if (kind === 'yard') { box(s + 2, side * 20, 21, 11); if (!mine) return; T.pad(B, path, M.concrete, '#8a7a6c', s - 18, s + 22, side * 9, side * 30, .05); for (let j = 0; j < 8; j++) if (d(j) < .85) T.parkAt(B, path, T.hauler((d(j + 10) * 3) | 0), s - 15 + j * 4.6, side * 14.5, 1, 5); for (let j = 0; j < 7; j++) if (d(j + 20) < .6) T.parkAt(B, path, T.hauler((d(j + 30) * 3) | 0), s - 13 + j * 4.6, side * 25, 1, 5); T.chain(B, wires, path, s - 20, s - 4, side * 8.4, 2.3, '#4c6a4a'); T.chain(B, wires, path, s + 4, s + 24, side * 8.4, 2.3, '#4c6a4a'); }
      else if (kind === 'tank') { box(s, side * 30, 8, 8); if (!mine) return; put(T.tank(), s, side * 30, side); T.chain(B, wires, path, s - 20, s + 22, side * 17, 2.2); }
    });
    if (path.endless ? at_(s0, path) <= HOUSE && at_(s0, path) + 100 > HOUSE : HOUSE >= s0 - 10 && HOUSE < s1 + 10) { const s = path.endless ? floor(s0 / LOOP) * LOOP + HOUSE : HOUSE; box(s, 7, 4.5, 2.6); box(s, -7, 4.5, 2.6); }
    return out;
  },
  plant(put, s0, s1, r, path) {
    // the post is planted by the ruler: palms along the street, Cook pines at the corners, monkeypods on the parade field
    for (let i = Math.ceil(s0 / 10); i * 10 < s1; i++) { const s = i * 10, m = at_(s, path); if (!street(m, path) || !path.endless && s > path.finish + 300 || abs(m - HOUSE) < 9) continue; for (const side of [-1, 1]) { const d = T.hash(i, side); if (((i % 5) + 5) % 5 === 0) put('cookpine', s, side * 13.5, 14 + 4 * d, .95); else put('coconut', s, side * 9, 8.5 + 2 * d, 1); if (parade(m, side) && i % 4 === 0) put('monkeypod', s, side * 47, 11 + 2 * d); } }
    T.lots(s0, s1, L, (i, side, s, mine) => { if (!mine) return; const k = what(path, i, side), c = T.hash(i, 5) * 4 | 0; if (k === 'quad') for (let x = -17; x <= 17; x += 1.1) if (abs(x) > 2.6) put('hibiscus', s + 3 + x, side * 15.6, 1.0, 1, { c }); if (k && k !== 'field') for (const q of [-19, -6, 8, 20]) if (T.hash(i * 4 + q, side) < .8) put(q % 2 ? 'cookpine' : 'monkeypod', s + q, side * (39 + 5 * T.hash(q, i)), q % 2 ? 17 : 11); if (k === 'lawn') { put('monkeypod', s + 16, side * 30, 11); put('cookpine', s - 20, side * 24, 17); put('cookpine', s - 14, side * 26, 15); put('monkeypod', s, side * 20, 12); put('plumeria', s - 14, side * 14, 4); put('plumeria', s + 14, side * 14, 4.2); } });
    // windbreaks of eucalyptus in the old fields: one along the road, others out across the rows
    for (let i = Math.ceil(s0 / 6.5); i * 6.5 < s1; i++) { const s = i * 6.5, m = at_(s, path), d = T.hash(i, 9); if (m > 1400 && m < 1720) put('eucalyptus', s, -9.5 - d * .8, 14 + 5 * d); if (m > 1830 && m < 2080) put('eucalyptus', s, 10 + d * .8, 13 + 5 * d); if (m > 2440 && m < 2700) put('ironwood', s, -8.8 - d, 11 + 5 * d); if (m > 2880 && (m < 3080 || !path.endless && m < 3500) && m < LOOP - (path.endless ? 90 : -1000)) put('ironwood', s, 9 + d, 11 + 6 * d); }
    for (const m0 of [1360, 1560, 1780, 1990]) for (let u = 14; u < 66; u += 6) for (const side of [-1, 1]) { const s = (path.endless ? floor(s0 / LOOP) * LOOP : 0) + m0 + (side > 0 ? 55 : 0) + (u % 4) * .5; if (s >= s0 && s < s1) put('eucalyptus', s, side * u, 13 + 6 * T.hash(u, m0)); }
  },
  flora: [
    { k: 'elephant', n: 48, u: [6.6, 12], h: [1.9, 3.2], clump: .85, near: 1.3, when: (s, p, u) => at_(s, p) > DEPOT + 20 && !again(at_(s, p), p) }, { k: 'haolekoa', n: 34, u: [7, 26], h: [2, 4], clump: .8, when: (s, p) => at_(s, p) > 2120 && !again(at_(s, p), p) }, { k: 'haolekoa', n: 18, u: [44, 68], h: [3, 5], clump: .9, when: (s, p) => at_(s, p) > DEPOT },
    { k: 'buffel', n: 60, u: [5.6, 20], h: [.5, 1], clump: .8, near: 1.4, when: (s, p) => at_(s, p) > DEPOT && !again(at_(s, p), p) }, { k: 'ironwood', n: 5, u: [14, 50], h: [10, 17], clump: .6, when: (s, p) => at_(s, p) > 2400 && !again(at_(s, p), p) }, { k: 'eucalyptus', n: 4, u: [46, 68], h: [14, 22], clump: .7 }],
  *furnish(W, B, wires, s0, s1, r) {
    const { path } = W; if (s0 <= -100 && W.rails) W.rails.length = 0; const M_ = s => at_(s, path), far = path.endless ? 1e9 : path.finish + 200, base = path.endless ? floor(s0 / LOOP) * LOOP : 0, here = (m, f) => { const s = base + m; if (s >= s0 && s < s1) f(s); };
    for (let s = s0; s < s1; s += 10) if (street(M_(s), path) && s < far) for (const side of [-1, 1]) { T.kerb(B, path, s, s + 10, side, [], { paint: 0, kerb: '#c9c5b8' }); T.whitestones(B, path, s, s + 10, side * 7, 2.5); } yield;
    for (let i = Math.ceil(s0 / 40); i * 40 < s1; i++) { const s = i * 40 + 4.5; if (M_(s) < DEPOT - 20 && s < s1) B.stamp(T.cobra(1), T.stand(path, s, (i % 2 ? 1 : -1) * 6.3)); }
    // the parade field: a mast, benches of concrete, white posts with a chain at its edge
    here(226, s => { const p = path.place(s, 24, 0, {}); B.stamp(T.mast(), at(p.x, p.y - .1, p.z, 0, -path.at(s, {}).h, 0)); T.pad(B, path, M.concrete, '#8d897f', s - 1, s + 1, 6, 22.6, .05); }); for (let s = Math.ceil(s0 / 5) * 5; s < s1; s += 5) if (parade(M_(s), 1)) { const p = T.stand(path, s, 11.5); B.at(p).use(M.sign, '#e9e7de').box(.16, 1.0, .16, 0, .4, 0).box(.22, .06, .22, 0, .92, 0); B.at(null); }
    here(HOUSE, s => gate.call(W, B, s)); here(HOUSE + 26, s => B.stamp(T.utility(1), T.stand(path, s, -7))); here(HOUSE - 42, s => B.stamp(T.shelter(1), T.stand(path, s, 7.9))); for (const m of [70, 300, 540, 760, 1080]) here(m, s => B.stamp(T.hydrant(), T.stand(path, s, 6.5)));
    for (const [m, kind, word, side = 1] of [[52, 'speed25', ''], [160, 'street', 'KOLEKOLE AVE'], [430, 'street', 'WAIʻANAE AVE'], [600, 'crossing', ''], [960, 'speed35', ''], [1340, 'curve-r', '30'], [1800, 'turn-l', '25'], [2150, 'rocks', ''], [2330, 'curve-l', '25'], [2620, 'slippery', '']]) here(m, s => K.sign(B, T.along(path, s, side * 6.3), kind, word));
    yield; const open_ = s => M_(s) > POST + 12 && !(M_(s) > TUNNEL[0] - 30 && M_(s) < TUNNEL[1] + 30) && !(M_(s) > BRIDGE[0] - 20 && M_(s) < BRIDGE[1] + 20) && !again(M_(s), path); K.poles(W, B, wires, s0, s1, { side: 1, u: 7.2, on: open_ });
    const drop = (s, side) => M_(s) > 2330 && !again(M_(s), path) && !(M_(s) > BRIDGE[0] - 2 && M_(s) < BRIDGE[1] + 2) && (side > 0 || path.curve(s) > .009); K.guardrail(W, B, s0, s1, { side: 1, on: drop }); K.guardrail(W, B, s0, s1, { side: -1, on: s => M_(s) > DEPOT && !again(M_(s), path) && path.curve(s) > .0095 && !(M_(s) > BRIDGE[0] - 2 && M_(s) < BRIDGE[1] + 2) && !(M_(s) > TUNNEL[0] - 4 && M_(s) < TUNNEL[1] + 4) }); yield;
    for (const [a, b] of [[1320, 2120], [2360, 2740]]) for (const side of [-1, 1]) { const x = max(s0, base + a), y = min(s1, base + b); if (y - x > 5) T.wireFence(B, wires, path, x, y + 3.9, side * (side > 0 ? 8.6 : 7.6)); }
    // red boulders at the foot of the bank
    for (let i = 0; i < 10; i++) { const s = s0 + r() * (s1 - s0), side = r() < .5 ? -1 : 1, m = M_(s), u = side * (6.4 + r() * 3), z = .2 + .5 * r() * r(); if (cut(m) < .5 && pass(m) < .5 || abs(m - (TUNNEL[0] + TUNNEL[1]) / 2) < 24 || m > BRIDGE[0] && m < BRIDGE[1] || again(m, path)) continue; const p = path.place(s, u, z * .15, {}); K.boulder(B, p.x, p.y, p.z, z * 1.3, z * .9, z, r() * 6, r, [1.7, 1.0, .75]); }
  },
  *extra(W, G, B, wires, s0, s1, r, z) {
    const { path } = W, base = path.endless ? floor(s0 / LOOP) * LOOP : 0; K.tunnel(W, G, B, base + TUNNEL[0], base + TUNNEL[1], { s0, s1, z }); yield; K.bridge(W, G, B, base + BRIDGE[0], base + BRIDGE[1], { s0, s1, z, style: 'steel', paint: '#6d7f68' }); yield;
    const boxes = G.userData.built; yield* T.mow(W, G, s0, (s, u) => { const m = at_(s, path), a = abs(u); if (built(m, path) < .5) { const c = m < 2140 ? T.band(a, 11, 60, 3) : 0; return a < 5 ? .7 : 1 - c * .9; } if (street(m, path) && a < T.WALK + .12) return 0; return T.under(boxes, s, u, .1) ? 0 : a < 40 ? .32 : 1; });
  },
  gate,
  coverAt(s, u, path) {
    const m = at_(s, path), a = abs(u), b = built(m, path); if (m > BRIDGE[0] - 6 && m < BRIDGE[1] + 6 && a < 7) return {}; if (b > .5) return { dirt: street(m, path) ? 0 : .7 * sst(6, 8, a) * (1 - sst(34, 40, a)) + .5 * (1 - sst(5.5, 7, a)) };
    const row = sst(.35, .6, .5 + .5 * sin(m * .021 + (u < 0 ? 2 : 0))), field = m < 2160 ? sst(9, 12, a) * (.35 + .65 * row) : 0, near = .8 * (1 - sst(5.6, 8, a)); return { dirt: min(1, max(field, near, cut(m) * .95 * sst(5, 6, a) * (1 - sst(16, 30, a)), pass(m) * .6 * sst(.5, .85, .5 + .5 * sin(m * .05 + u * .13)))) };
  },
  props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: .15 }, bloom: null,
  haze: '#9cc0e0', hazeK: 1 / 950, shade: '#5a62a0', light: '#fff0d8',
  grass: ['#24443f', '#3c6139', '#718f38', '#a6b44a'], asphalt: ['#666a7a', '#7d808c', '#94939a'], water: '#4a5a78', line: '#ffb52b',
  sky: ['#06509e', '#0869b6', '#14a4de', '#5ad8f2'], cloud: ['#fcf3f0', '#ecd8de', '#bcc0e0', '#88a6da', '#5d8fd0'], fleck: '#eebfca', cirrus: '#4cc3f0',
  hills: ['#4ba3d8', '#2f80a8', '#2a7078', '#357256'], sea: ['#2f97d2', '#dff8fd'], turq: '#43c6cf', town: .85, woods: ['#1f5f78', '#2f8a5e', '#8cc45a'], mist: '#7cc6ea', high: .60, open: .8, flecks: .8, stars: 0, glow: ['#ffffff', 0], cloudBase: 1.6, hz: 7, land: [[-1.2, -2.9, -8.2, -12.4], [2.6, 2.4, 7.2, 8.4]],
  ground: { covers: ['dirt'], drift: 1, tar: '#6b645f', earth: '#94543a', stone: '#8a5c46', grass: ['#22300f', '#4b661f', '#86923a', '#b7a552'], drain: 0, film: .2 },
  light3: { key: ['#ffe7bd', 2.9], amb: ['#94a8d0', .76], bnc: ['#a0784e', .36], exp: 1.0, far: [1.35, .9, .16] },
  lush: { n: .72, tall: .26, dry: .6 },
  leaves: { leaf: ['#1b2c12', '#3f5a1f', '#7a8c38'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#e8e4da', '#ffffff', '#d9a514', '#ffe04a', '#b99a72', '#efe0bd', '#c9549a', '#f7b6d8'], bark: '#6a5040' },
  sky3: 'skies/schofield.webp' };
