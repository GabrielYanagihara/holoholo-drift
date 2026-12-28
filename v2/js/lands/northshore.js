// North Shore. Everything that makes this place what it is: Kamehameha Highway in winter, late in the day. Ironwoods, plate-lunch trucks, houses behind lava walls,
// the old bridge with its twin arches, the road above the bay, and on the right the big waves.
// ground, light3 (sun), lush (grass), leaves, props: numbers and colours. rise(s, u, path), settle, furnish, extra, gate: functions, where the ordinary ones do not fit (see world.js)
import { THREE, sin, cos, abs, max, min, mix, sst, clamp, PI } from '../common.js';
import { Plan, within, gulch, bridge, poles, guardrail, parapet, lavaWall, sign, stand, boulder, weed, hash } from '../kit-road.js';
import { Coast } from '../ocean.js';
import { board, rack, tower, table, umbrella, tent, person, contestGate, shrimpTruck, stall, surfShack, chicken } from '../kit-coast.js';
import { parked, park, PARKED, plantation, PLANTATION, boat, mailbox, bin, pad } from '../kit-town.js';

// open: nothing between the road and the beach. town: houses on both sides. food: trucks and stalls. iron: the road runs between ironwoods. bay: high above a rocky bay. bridge: the one with the arches
const plan = new Plan([
  { k: 'open', a: 70, b: 330 }, { k: 'town', a: 420, b: 750 }, { k: 'food', a: 784, b: 886 }, { k: 'iron', a: 930, b: 1140 }, { k: 'open', a: 1190, b: 1430 }, { k: 'bridge', a: 1490, b: 1550 }, { k: 'town', a: 1610, b: 1850 },
  { k: 'bay', a: 2000, b: 2330 }, { k: 'food', a: 2364, b: 2466 }, { k: 'iron', a: 2520, b: 2740 }, { k: 'open', a: 2810, b: 3900 },
], (n, h) => { const f = h(1) < .5, L = f ? [{ k: 'open', a: 90, b: 330 }, { k: 'food', a: 390, b: 480 }, { k: 'town', a: 700, b: 900 }] : [{ k: 'town', a: 90, b: 300 }, { k: 'bay', a: 430, b: 610 }, { k: 'iron', a: 730, b: 900 }]; if (f) L.push(h(2) < .6 ? { k: 'bridge', a: 560, b: 620 } : { k: 'iron', a: 520, b: 640 }); else if (h(2) < .6) L.push({ k: 'food', a: 330, b: 372 }); return L; });
const how = (k, soft) => (s, path) => { let t = 0; for (const q of plan.of(path, s)) if (q.k === k) t = max(t, within(s, q.a, q.b, soft)); return t; };
const bay = how('bay', 130), open = how('open', 70), river = how('bridge', 60), is = (path, s, k, p = 0) => plan.on(path, s, k, p);
const sea = new Coast({ side: 1, slope: .085, far: [170, 430], wave: { L: 88, T: 11.5, H: 4.8, at: 66, run: 9, out: 1.5 }, tint: { pale: '#a8e0cc', turq: '#2fa3a8', mid: '#176f92', deep: '#114f80', foam: '#fff8ea' },
  down: (s, path) => mix(mix(4.7, 4.0, open(s, path)) + 1.0 * river(s, path), 11.5, bay(s, path)), out: (s, path) => mix(mix(50, 37, max(open(s, path), river(s, path))), 27, bay(s, path)), sand: (s, path) => 1 - sst(.12, .5, bay(s, path)) });
const K = {}, SPOT = {};
function rise(s, u, path) {
  const a = abs(u); if (a < 4.35) return -.012 * a; const e = a - 4.35, low = .5 + .5 * sin(s * .013 + 1), verge = -.05 + .10 * sst(0, 1.2, e) + .06 * sin(s * .27 + u * .7) * sst(1, 4, e); let cut = 0;
  const q = is(path, s, 'bridge'); if (q) cut = gulch(s, u, q.a, q.b, 8.5);
  let h = u > 0 ? sea.rise(path, s, u, verge) : verge + .5 * sst(2, 12, e) + sst(19, 64, e) * mix(6, 14, low) + sst(2, 12, e) * bay(s, path) * 4 + .35 * sin(s * .07 + u * .19) * sst(6, 16, e);
  return cut ? max(h + cut, sea.at(path, s, u, K).y - 1.8) : h;
}
function coverAt(s, u, path) {
  const a = abs(u), p = .5 + .27 * sin(s * .06 + 1.7 * sin(u * .13 + s * .021)) + .23 * sin(u * .27 + s * .11), lot = is(path, s, 'food', 3) ? sst(22, 17, a) : 0, v = max(sst(8.6 + 2.5 * p, 5.4 + 2 * p, a) * .95, lot); if (u < 0) return { dirt: v };
  const b = bay(s, path), k = sea.at(path, s, u, SPOT).c, sand = (1 - sst(.1, .5, b)) * sst(-31, -23, k + 4 * p), rock = sst(.25, .6, b) * sst(6.8, 9.5, a); return { sand, lava: rock * .95, dirt: v * (1 - max(sand, rock)) };
}
const bare = (path, s, p = 4) => is(path, s, 'bridge', p) || is(path, s, 'food', p), wood = (s, p) => open(s, p) < .3 && bay(s, p) < .2 && !bare(p, s, 6), c = (s, p, u) => sea.at(p, s, u, SPOT).c;
export default { id: 'northshore', name: 'North Shore', say: 'Big surf, ironwoods and shrimp trucks', seed: 23, gap: 96, wet: .20, sunAz: 62, sunEl: 24, par: 172, wild: { tight: 58, link: 2.6 },
  turns: [[150, 0, .06], [82, -150, .065], [90, 120, .065], [60, 110, .068], [60, 0, .07], [115, -85, .07], [50, 0, .07], [87, 72, .068], [86, -82, .068], [110, 0, .075], [32, -64, .068], [94, 90, .07], [70, 140, .07], [80, 0, .075], [75, -60, .066], [40, 0, .07], [81, 58, .066], [82, -110, .068], [150, 0, .06], [67, -95, .062], [111, 105, .062], [90, 0, .06], [111, -130, .06], [60, 0, .07], [94, 72, .066], [50, 0, .07], [96, -62, .064], [88, 84, .068], [110, 0, .075], [45, 70, .068], [91, -96, .07], [78, -120, .068], [80, 0, .07], [128, 88, .064], [110, -110, .062], [90, 0, .055], [60, -150, .055], [101, 170, .052], [150, 0, .055]],
  props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: 0 },
  haze: '#c9b3c4', hazeK: 1 / 720, shade: '#5268ae', light: '#ffe6bd',
  grass: ['#2c4a24', '#4c7030', '#7f9a3e', '#b8b85a'], asphalt: ['#666a7a', '#7d808c', '#94939a'], water: '#154a8e', line: '#ffb52e',
  sky: ['#06509e', '#0869b6', '#14a4de', '#5ad8f2'], cloud: ['#fcf3f0', '#ecd8de', '#bcc0e0', '#88a6da', '#5d8fd0'], fleck: '#eebfca', cirrus: '#4cc3f0',
  hills: ['#4ba3d8', '#2f80a8', '#2a7078', '#357256'], sea: ['#2f97d2', '#dff8fd'], turq: '#43c6cf', town: .85, woods: ['#1f5f78', '#2f8a5e', '#8cc45a'], mist: '#7cc6ea', high: .60, open: .8, flecks: .8, stars: 0, glow: ['#ffffff', 0], cloudBase: 1.6, hz: 7, land: [[-1.2, -2.9, -8.2, -12.4], [2.6, 2.4, 7.2, 8.4]],
  ground: { tar: '#65605c', earth: '#8a5238', stone: '#8d8f8e', grass: ['#17280e', '#38571e', '#6c8636', '#a3a052'], covers: ['sand', 'dirt', 'lava'], sand: '#bd9d6e', dirt: '#99492c', lava: '#3b3734', drain: 0, film: .24 },
  light3: { key: ['#ffd9a0', 3.35], amb: ['#9aa6cc', .80], bnc: ['#97804e', .32], exp: 1.04, far: [1.35, .9, .16] },
  lush: { tall: .30, dry: .35, n: .75, gold: .12 },
  leaves: { leaf: ['#1a3012', '#3b5e1f', '#769238'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#e8e4da', '#ffffff', '#d9a514', '#ffe04a', '#b99a72', '#efe0bd', '#c9549a', '#f7b6d8'], bark: '#5a4a3c' },
  bloom: null,
  flora: [
    { k: 'haolekoa', n: 30, u: [9, 36], side: -1, h: [2.4, 5], clump: .9, when: (s, p) => !bare(p, s) }, { k: 'elephant', n: 34, u: [6.8, 15], side: -1, clump: .9, near: 1.5, when: (s, p, u) => !bare(p, s) && (!is(p, s, 'town', 8) || u < -11) && !is(p, s, 'iron') },
    { k: 'ironwood', row: 7.5, u: [8.3, 10.2], h: [10, 15], when: (s, p) => is(p, s, 'iron') }, { k: 'ironwood', n: 6, u: [13, 27], side: 1, h: [9, 15], clump: .4, when: (s, p, u) => wood(s, p) && c(s, p, u) < -20 }, { k: 'ironwood', n: 3, u: [22, 40], side: -1, h: [10, 16], clump: .5, when: (s, p) => !bare(p, s) },
    { k: 'coconut', n: 3, u: [9, 26], side: 1, h: [8, 13], clump: .5, when: (s, p, u) => !is(p, s, 'bridge', 6) && bay(s, p) < .1 && c(s, p, u) < -13 }, { k: 'coconut', n: 2.4, u: [9, 24], side: -1, h: [8, 13], clump: .4, when: (s, p) => !is(p, s, 'bridge', 6) },
    { k: 'naupaka', n: 16, u: [11, 30], side: 1, h: [.8, 1.6], clump: 1, when: (s, p, u) => { const d = c(s, p, u); return bay(s, p) < .1 && !bare(p, s) && d > -31 && d < -19; } }, { k: 'pohuehue', n: 8, u: [14, 34], side: 1, clump: 1, when: (s, p, u) => { const d = c(s, p, u); return bay(s, p) < .1 && !bare(p, s) && d > -23 && d < -13; } },
    { k: 'plumeria', n: 2, u: [9, 13], h: [3, 4.6], when: (s, p) => is(p, s, 'town') }, { k: 'ti', n: 7, u: [8.4, 12], clump: .8, when: (s, p) => is(p, s, 'town') }, { k: 'banana', n: 3, u: [9.5, 22], side: -1, clump: .7, when: (s, p) => is(p, s, 'town') }, { k: 'bougainvillea', n: 4, u: [8.2, 9.5], h: [1.2, 2.2], clump: .5, when: (s, p) => is(p, s, 'town') } ],
  rise, coverAt, sky3: 'skies/northshore.webp',
  settle(W, B, wires, s0, s1) { const { path } = W, out = homes(W, B, s0, s1), end = path.endless ? 1e9 : path.finish - 18;
    for (const q of plan.of(path, s0 + 50)) { if (q.b < s0 - 8 || q.a > s1 + 8 || q.a > end) continue; if (q.k === 'bridge') out.push({ s: (q.a + q.b) / 2, u: 0, w: (q.b - q.a) / 2 + 2, d: 75 }); if (q.k === 'food') out.push({ s: (q.a + q.b) / 2, u: -13, w: (q.b - q.a) / 2, d: 7 }); } return out; },
  *furnish(W, B, wires, s0, s1, r) {
    const { path } = W, on = s => s >= s0 && s < s1, end = path.endless ? 1e9 : path.finish - 14, gate = s => path.endless ? s > 500 && abs(s - Math.round(s / 1000) * 1000) < 12 : abs(s - path.finish) < 14 || abs(s - 44) < 8, free = s => !gate(s) && !is(path, s, 'bridge', 5), L = plan.of(path, s0 + 50);
    poles(W, B, wires, s0, s1, { side: -1, u: 7.6, on: s => free(s) && !is(path, s, 'iron', 4) }); yield;
    for (const q of L) if (q.k === 'bay') parapet(W, B, q.a - 40, q.b + 20, { side: 1, style: 'white', h: .62, s0, s1 }); yield;
    for (const side of [-1, 1]) guardrail(W, B, s0, s1, { side, on: s => free(s) && !is(path, s, 'town', 4) && !is(path, s, 'food', 4) && !is(path, s, 'bay', 44) && path.curve(s) * -side > .009 }); yield;
    // signs
    for (let s = s0; s < s1; s += 10) { const k = path.curve(s + 45); if (abs(k) > .0118 && abs(path.curve(s + 35)) <= .0118 && free(s)) sign(B, stand(W, s, 6.2), (abs(k) > .0155 ? 'turn-' : 'curve-') + (k > 0 ? 'r' : 'l'), abs(k) > .0155 ? '20' : '25'); }
    const put = (s, u, k, w) => { if (on(s) && s > 25 && s < end && free(s)) sign(B, stand(W, s, u), k, w); };
    for (const q of L) { if (q.k === 'open') { put(q.a + 8, 6.4, 'tsunami'); put(q.a + 40, 6.0, 'waves'); } if (q.k === 'town') { put(q.a - 12, 6.0, 'speed25'); put(q.a + 30, -6.0, 'street', 'KAMEHAMEHA HWY'); } if (q.k === 'bay') put(q.a - 56, 6.2, 'park', 'BAY VIEW|HIGH SURF'); if (q.k === 'food') put(q.a - 14, 5.9, 'crossing'); if (q.k === 'bridge') put(q.a - 30, 6.0, 'route', '83'); } yield;
    // plate lunch on the left, all of it under strings of bulbs
    for (const q of L) if (q.k === 'food' && q.a < end) { const n = (q.b - q.a) / 17 | 0, T = (s, u, t = 0) => stand(W, s, u, PI / 2 + t); for (let i = 0; i < n; i++) { const s = q.a + 9 + i * 17, j = (i + (hash(q.a, 1) * 3 | 0)) % 6; if (!on(s)) continue;
      if (j === 0 || j === 3 || j === 5) B.stamp(shrimpTruck(j % 3 + (j === 5 ? -1 : 0)), T(s, -12)); else if (j === 1) B.stamp(stall(0), T(s, -12)); else if (j === 2) B.stamp(surfShack(), T(s, -14)); else B.stamp(stall(1), T(s, -12));
      if (j === 1 || j === 2 || j === 4) { B.at(T(s, j === 2 ? -14 : -12)).use(8, '#6a5f57', .4).box(j === 2 ? 6.4 : 4.6, 1.7, j === 2 ? 5.4 : 3.6, 0, -.76, j === 2 ? .4 : 0, 'rlfk'); B.at(null); }
      for (const [d, u] of [[-3.5, -8.6], [3.2, -8.9]]) { B.stamp(table(), T(s + d, u)); if (hash(s, d) < .7) { B.stamp(person(i * 3 + 1, 1), stand(W, s + d + .4, u - .78, 0, .42)); B.stamp(umbrellaTop(i + (d > 0 ? 3 : 0)), T(s + d, u)); } } B.stamp(person(i * 5, 0), T(s + 1, -10)); B.stamp(person(i * 5 + 2, 0), T(s - .2, -9.9, 2.6));
      for (const d of [-6, 5]) if (hash(s, d + 9) < .75) B.stamp(chicken((i + d + 9) % 3), stand(W, s + d, -7.2 - hash(s, d), hash(s, d + 1) * 6)); if (hash(s, 5) < .75) park(B, path, parked(hash(s, 6) * PARKED | 0), s + 8, 8.4, hash(s, 7) < .5 ? PI : 0); } } yield;
    // the beach: boards, tents, people who watch the waves
    for (const q of L) { if (q.k !== 'open' || q.b < s0 || q.a > s1) continue; const at_ = (s, d, t = 0, up = 0) => stand(W, s, sea.across(path, s, d), t, up); for (let i = 0; i < (q.b - q.a) / 8; i++) { const s = q.a + (i + hash(q.a + i, 1)) * 8; if (!on(s) || is(path, s, 'bridge', 6)) continue; const d = -(12 + 11 * hash(s, 2)), k = hash(s, 3), j = hash(s, 4) * 60 | 0;
        if (k < .22) { B.stamp(tent(j % 5), at_(s, d, -PI / 2 + k)); B.stamp(person(j, 0), at_(s + 2.3, d + 2, 1)); } else if (k < .40) { B.stamp(umbrella(j % 10), at_(s, d, k * 9)); B.stamp(person(j, 1), at_(s + 1, d, -PI / 2, .06)); } else if (k < .64) for (let m = 0; m < 1 + j % 3; m++) B.stamp(board(j % 8 + m, m % 2 ? 2.9 : 2.3), at_(s + m * .9, d, -1.2 + m * .5, -.2)); else if (k < .86) { B.stamp(person(j, 0), at_(s, d + 4, -PI / 2)); B.stamp(person(j + 1, 0), at_(s + 1, d + 3.6, -PI / 2)); } }
      const t = q.a + 110; if (on(t)) B.stamp(tower(), at_(t, -15, -PI / 2)); if (on(t + 40)) B.stamp(rack(1), stand(W, t + 40, 11.5, -PI / 2)); if (on(q.a + 24)) park(B, path, parked(4), q.a + 24, 8.6, PI); } yield;
    // lava boulders above the bay, and in the water
    for (let i = 0; i < 34; i++) { const s = s0 + r() * 100, b = bay(s, path), d = -(r() * 16) + 4, t = .8 + .5 * r(), z = .5 + 1.7 * r() * r(); if (b < .5) continue; const u = sea.across(path, s, d); if (u < 8.5 || u > path.reach(s, 1) - 1) continue; const p = path.place(s, u, 0, {}), y = max(p.y, path.at(s, {}).y + sea.at(path, s, u, K).y); boulder(B, p.x, y + z * .1, p.z, z * 1.4, z * .8, z * 1.1, r() * 6, r, [t, t * .96, t * .92]); }
    if (!path.endless && s0 < 44 && s1 > 44) B.stamp(contestGate('HOLOHOLO'), stand(W, 44, 0));
  },
  gate(B, s) { B.stamp(contestGate('NORTH SHORE'), stand(this, s, 0)); },
  *extra(W, G, B, wires, s0, s1, r, z) {
    const { path } = W; weed(W, G, s0, s1, (s, u) => { if (is(path, s, 'bridge')) return 0; if (u < 0) return is(path, s, 'food') && u > -21 ? .06 : u > -7 ? .7 : 1; if (bay(s, path) > .4) return sst(8.5, 6.6, u); return sst(-23, -29, c(s, path, u)) * (u < 7 ? .7 : 1); }); yield;
    yield* sea.make(W, G, s0, s1, z); for (const q of plan.of(path, s0 + 50)) if (q.k === 'bridge' && q.b > s0 && q.a < s1) { bridge(W, G, B, q.a, q.b, { style: 'rainbow', s0, s1, z }); const a = max(q.a, s0), b = min(q.b, s1), m = path.at((a + b) / 2, {}); sea.pool(W, G, a, b, -min(66, path.reach((a + b) / 2, -1)), sea.across(path, (a + b) / 2, 2), z); yield; }
    for (const d of [40]) { const s = s0 + d, n = abs(Math.round(s)); if (hash(n, 1) < .85) sea.surfer(W, G, person(n % 11, 2), s, z, hash(n, 2) < .5 ? 1 : -1, 1.6); }
  } };
const TOP = {}, umbrellaTop = k => TOP[k % 10] ||= umbrella(k % 10);
// houses of boards on both sides of a town, each behind a wall of lava rock
function homes(W, B, s0, s1) {
  W.rails ||= []; const { path } = W, out = [], o = {}; for (const q of plan.of(path, s0 + 50)) { if (q.k !== 'town') continue;
    for (const side of [-1, 1]) for (let i = 0; q.a + 9 + i * 19 < q.b - 6; i++) { const s = q.a + 9 + i * 19, h = hash(s, side + 4); if (s < s0 + 8 || s > s1 - 8 || h < .16 || path.curve(s) * side > .0105) continue; const H = plantation(hash(s, side + 7) * PLANTATION | 0), w = H.W / 2 + .3, d = H.D / 2 + .3, u = side * (11.4 + d); if (abs(u) + d > path.reach(s, side)) continue;
      let hi = -1e9, lo = 1e9; for (const a of [-w, 0, w]) for (const b of [-d, 0, d]) { const y = path.place(s + a, u + b, 0, o).y; hi = max(hi, y); lo = min(lo, y); } const p = path.place(s, u, 0, {}), T = new THREE.Matrix4().makeRotationY(-path.at(s, {}).h - side * PI / 2).setPosition(p.x, hi - .25, p.z); B.at(T).use(8, '#5f554d', .4).box(w * 2, hi - lo + 1, d * 2, 0, -(hi - lo + 1) / 2 + .24, 0, 'rlfkt'); B.at(null); const t = .94 + .12 * h; B.stamp(H.K, T, [t, t, t * .97], h); out.push({ s, u, w, d });
      const g = s - 6.2, y = .62; lavaWall(W, B, Math.ceil(s - 4), Math.ceil(s - 4) + 12, 7.35, { h: y + .25 * h, side, cap: h > .6 ? 1 : 0, s0, s1 }); out.push({ s: s + 2, u: side * 7.35, w: 6.2, d: .5 }); B.stamp(mailbox(i), stand(W, g + 1.2, side * 6.6, -side * PI / 2));
      if (hash(s, 11) < .55) { park(B, path, parked(hash(s, 12) * PARKED | 0), g - 1.6, side * 10.2, -side * PI / 2); out.push({ s: g - 1.6, u: side * 10.2, w: 1.2, d: 2.9 }); } else if (hash(s, 13) < .4) B.stamp(rack(i % 3), stand(W, g - 1, side * 9.4, -side * PI / 2)); if (hash(s, 14) < .4) B.stamp(chicken(i % 3), stand(W, g, side * 6.4, h * 6)); if (hash(s, 15) < .4) B.stamp(bin(i % 3), stand(W, g + 2.2, side * 6.7, -side * PI / 2)); } }
  return out;
}
