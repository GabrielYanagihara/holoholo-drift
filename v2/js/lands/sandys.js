// Sandy Beach. Everything that makes this place what it is: Kalanianaʻole Highway along the Ka Iwi coast, from the lookouts above the lava down to the shorebreak.
// ground, light3 (sun), lush (grass), leaves, bloom, props: numbers and colours. rise(s, u, path), settle, furnish, extra, gate: functions, where the ordinary ones do not fit (see world.js)
import { THREE, sin, cos, abs, max, min, mix, sst, clamp, PI } from '../common.js';
import { Plan, within, ridge, gulch, tunnel, bridge, poles, guardrail, parapet, lavaWall, sign, stand, boulder, weed, hash } from '../kit-road.js';
import { Coast } from '../ocean.js';
import { board, tower, shower, restroom, table, umbrella, tent, person, kite, postsGate } from '../kit-coast.js';
import { parked, park, PARKED, pad } from '../kit-town.js';

// beach: the road comes down to the sand. tunnel, bridge, cut (a road blasted through a ridge), look (a place to stop above the cliffs), jet (the blowhole)
const plan = new Plan([
  { k: 'look', a: 640, b: 700 }, { k: 'jet', a: 716, b: 716 }, { k: 'tunnel', a: 1190, b: 1244 }, { k: 'beach', a: 1430, b: 1780 }, { k: 'bridge', a: 1886, b: 1924 }, { k: 'jet', a: 2262, b: 2262 }, { k: 'cut', a: 2866, b: 2926 }, { k: 'beach', a: 3060, b: 3800 },
], (n, h) => { const L = [], f = h(1) < .5; L.push({ k: 'beach', a: f ? 130 : 520, b: f ? 420 : 800 }); const t = f ? 640 : 180, len = 44 + 2 * Math.round(h(2) * 14); L.push({ k: h(3) < .62 ? 'tunnel' : 'cut', a: t, b: t + len }); if (h(4) < .7) L.push({ k: 'bridge', a: f ? 820 : 330, b: f ? 858 : 368 }); L.push({ k: 'jet', a: f ? 752 : 292, b: f ? 752 : 292 }); return L; });
const sandy = (s, path) => { let k = 0; for (const q of plan.of(path, s)) if (q.k === 'beach') k = max(k, within(s, q.a, q.b, 150)); return k; };
const hills = (s, path, soft = 24) => { let k = 0; for (const q of plan.of(path, s)) if (q.k === 'tunnel' || q.k === 'cut') k = max(k, within(s, q.a, q.b, soft)); return k; };
const look = (s, path, soft = 8) => { const q = plan.on(path, s, 'look', soft); return q ? within(s, q.a, q.b, soft) : 0; };
const sea = new Coast({ side: 1, slope: .10, wave: { L: 27, T: 6.8, H: 2.4, at: 8, run: 7 }, tint: { pale: '#a4ecdf', turq: '#27bcc4', mid: '#1270b6', deep: '#0f479c' },
  down: (s, path) => mix(13.5 + 2.2 * sin(s * .011), 4.0, sandy(s, path)), out: (s, path) => mix(27 + 3 * sin(s * .017 + 1), 38, sandy(s, path)) + 13 * hills(s, path, 40) + 7 * look(s, path, 30), sand: (s, path) => sst(.62, .96, sandy(s, path)) });
const K = {};
function rise(s, u, path) {
  const a = abs(u); if (a < 4.35) return -.012 * a; const e = a - 4.35, verge = -.05 + .10 * sst(0, 1.2, e); let h, add = 0, sub = 0;
  for (const q of plan.of(path, s)) { if (s < q.a - 36 || s > q.b + 36) continue; if (q.k === 'tunnel') add = max(add, ridge(s, u, q.a, q.b, 14)); else if (q.k === 'cut') add = max(add, ridge(s, u, q.a, q.b, 11)); else if (q.k === 'bridge') sub = gulch(s, u, q.a, q.b, 9); }
  if (u < 0) { // the foot of Koko Crater: tuff washed out into ribs, higher and higher
    const b = sandy(s, path), t = s * .118 + .7 * sin(s * .037) + a * .012, rib = 1 - Math.pow(1 - abs(sin(t)), 1.7), low = .5 + .5 * sin(s * .016 + 2), k = mix(1, .34, b);
    h = verge + k * (sst(1.6, 13, e) * mix(1.6, 5.4, low) * (.62 + .38 * rib) + sst(9, 62, e) * mix(17, 34, low) * (.62 + .38 * rib)) + .16 * sin(s * .31 + u * .8) * sst(1, 5, e) + .4 * sin(s * .09 + u * .23) * sst(4, 14, e);
    return h + add + sub;
  }
  h = verge + .10 * sin(s * .27 + u * .7) * sst(1, 4, e); const fall = sst(38, 15, u), flat = h, lot = look(s, path); h = sea.rise(path, s, u, h); if (lot) h = mix(h, flat, lot * sst(15.5, 13.2, u)); if (add) h += add * fall; if (sub) { h += sub; h = max(h, sea.at(path, s, u, K).y - 1.4); } return h;
}
function coverAt(s, u, path) {
  const a = abs(u), b = sandy(s, path), p = .5 + .27 * sin(s * .05 + 1.7 * sin(u * .13 + s * .021)) + .23 * sin(u * .27 + s * .09), rock = hills(s, path, 4) * sst(5, 7, a);
  if (u < 0) { const v = sst(8.5, 5.5, a); return { dirt: clamp(v * .8 + .75 * sst(.50, .72, p) * sst(6, 12, a)), lava: rock * mix(1, .4, sst(9, 20, a)), sand: .35 * b * v }; }
  const k = sst(.55, .85, b), v = sst(7.6, 5.4, a); return { sand: k * mix(.5, 1, sst(5, 10, a)), lava: (1 - k) * sst(6.6, 9.5, a) * .96, dirt: (1 - k) * v * .85 };
}
export default { id: 'sandys', name: 'Sandy Beach', say: 'Ka Iwi coast, shorebreak and lava rock', seed: 11, gap: 84, wet: .22, sunAz: 74, sunEl: 46, par: 178, wild: { tight: 48, link: 2.8 },
  turns: [[130, 0, .065], [77, -110, .07], [92, 80, .07], [60, 0, .075], [67, -56, .068], [45, 0, .065], [80, 52, .062], [80, 0, .08], [59, -75, .07], [55, -68, .07], [54, 60, .07], [90, 0, .08], [50, 58, .065], [55, 0, .07], [91, -52, .062], [87, 110, .07], [100, 0, .07], [45, 64, .068], [60, -120, .065], [60, 0, .055], [70, -70, .055], [117, 130, .052], [110, 0, .055], [54, 90, .058], [77, -110, .062], [80, 0, .07], [50, 56, .068], [55, 0, .07], [82, -50, .062], [72, 85, .07], [90, 0, .08], [40, 62, .07], [69, -55, .07], [69, 62, .07], [95, 0, .08], [83, -55, .066], [50, 0, .07], [83, 52, .062], [69, -100, .07], [90, 0, .07], [48, -68, .062], [60, 0, .055], [112, 80, .055], [91, -130, .05], [150, 0, .055]],
  props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: 0 },
  haze: '#8fc2ee', hazeK: 1 / 760, shade: '#4660ac', light: '#fffaf0',
  grass: ['#4a4a2c', '#8a7c3e', '#c0a256', '#e0c888'], asphalt: ['#5f6d88', '#7e8ba2', '#9ba7b6'], water: '#1d55a0', line: '#ffc23a',
  sky: ['#0d2f86', '#1c57bd', '#4f98e2', '#c8e8f8'], cloud: ['#ffffff', '#e9f1fb', '#b4cbea', '#7ea6da', '#5a88cb'], fleck: '#dfeefb', cirrus: '#a9d3f5',
  hills: ['#86aede', '#5583bd', '#35689a', '#2f6a5c'], sea: ['#2377c4', '#f2fdff'], turq: '#4fd0c8', town: 0, woods: ['#1d5a78', '#2f8060', '#7fbf62'], mist: '#86b8ea', high: .66, open: 1, flecks: .35, stars: .15, glow: ['#ffffff', 0], cloudBase: 2, cloudLight: .33, hz: 8.5, land: [[-1.1, -2.4, -13, -16], [3.2, 2.6, 9, 9.5]],
  ground: { tar: '#6b655e', earth: '#94765a', stone: '#8f8c84', grass: ['#33300f', '#77682c', '#b1954a', '#d8bd7c'], covers: ['sand', 'dirt', 'lava'], sand: '#b89c6c', dirt: '#8d6a4c', lava: '#3b3734', drain: 0, film: .24 },
  light3: { key: ['#fff4dd', 3.00], amb: ['#90a9cf', .76], bnc: ['#a08c5c', .30], exp: 1.0, far: [1.4, .9, .08] },
  lush: { tall: .40, dry: .95, n: .6, gold: .75 },
  leaves: { leaf: ['#182b13', '#39581e', '#6f8234'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#ece8dc', '#ffffff', '#dba818', '#ffe352', '#b8975f', '#ecd9a8', '#d8583a', '#ff9a6a'], bark: '#6a5040' },
  bloom: null,
  flora: [
    { k: 'haolekoa', n: 24, u: [8, 34], side: -1, h: [2.0, 4.4], clump: .9 }, { k: 'kiawe', n: 4, u: [11, 36], side: -1, h: [3.6, 6.2], clump: .3 }, { k: 'buffel', n: 105, u: [5.6, 26], side: -1, clump: .9, near: 2, when: (s, p, u) => u < -10 || !plan.on(p, s, 'cut', 2) }, { k: 'ilima', n: 5, u: [6, 14], side: -1, clump: .8 },
    { k: 'buffel', n: 34, u: [5.9, 9], side: 1, clump: .8, when: (s, p) => sandy(s, p) < .7 }, { k: 'naupaka', n: 7, u: [7, 13], side: 1, h: [.7, 1.2], clump: .9, when: (s, p) => sandy(s, p) < .6 },
    { k: 'naupaka', n: 20, u: [10, 17], side: 1, h: [.8, 1.4], clump: 1, when: (s, p) => sandy(s, p) > .6 && sin(s * .09) + sin(s * .031) > .1 }, { k: 'pohuehue', n: 11, u: [11, 24], side: 1, clump: 1, when: (s, p) => sandy(s, p) > .9 },
    { k: 'coconut', n: 3.4, u: [10, 19], side: 1, h: [7.5, 12], clump: .5, when: (s, p) => sandy(s, p) > .97 }, { k: 'coconut', n: 1.6, u: [9, 18], side: -1, h: [7, 11], clump: .5, when: (s, p) => sandy(s, p) > .97 } ],
  rise, coverAt, sky3: 'skies/sandys.webp',
  settle: (W, B, wires, s0, s1) => plan.of(W.path, s0 + 50).filter(q => q.b > s0 - 10 && q.a < s1 + 10).flatMap(q => q.k === 'tunnel' ? [{ s: (q.a + q.b) / 2, u: 0, w: (q.b - q.a) / 2 + 3, d: 10.5 }] : q.k === 'bridge' ? [{ s: (q.a + q.b) / 2, u: 0, w: (q.b - q.a) / 2 + 4, d: 9 }] : q.k === 'look' ? [{ s: (q.a + q.b) / 2, u: 9, w: (q.b - q.a) / 2 + 2, d: 4.5 }] : q.k === 'beach' ? lots(q).filter(s => s >= s0 && s < s1).map(s => ({ s, u: 8.1, w: 2.8, d: 1.1 })).concat([0, 1, 2].map(i => ({ s: q.a + 100 + i * 170, u: 15, w: 5, d: 3.6 })).filter(b => b.s >= s0 && b.s < s1 && b.s < min(q.b, q.a + 420))) : []),
  *furnish(W, B, wires, s0, s1, r) {
    const { path } = W, built = s => plan.on(path, s, 'tunnel', 10) || plan.on(path, s, 'bridge', 6), free = s => !built(s), low = s => sandy(s, path), end = path.endless ? 1e9 : path.finish - 12, gate = s => path.endless ? abs(s - Math.round(s / 1000) * 1000) < 12 && s > 500 : abs(s - path.finish) < 14;
    poles(W, B, wires, s0, s1, { side: -1, u: 7.4, on: s => !plan.on(path, s, 'tunnel', 16) && !plan.on(path, s, 'cut', 4) && !plan.on(path, s, 'bridge', 4) && !gate(s) }); yield;
    // the old wall along the cliffs, in long pieces with gaps between them
    const L = 60; for (let a = Math.floor(s0 / L) * L; a < s1; a += L) { let p = a, q = a + L - (hash(a, 1) < .4 ? 10 : 0); const ok = s => s > 20 && free(s) && low(s) < .5 && !gate(s) && s < end && !plan.on(path, s, 'look', 1); while (p < q && !ok(p)) p += 2; let e = p; while (e < q && ok(e)) e += 2; if (e - p >= 8 && hash(a, 2) < .72) parapet(W, B, p, e, { side: 1, h: .6, style: hash(floorK(a), 3) < .3 ? 'white' : 'stone', s0, s1 }); } yield;
    guardrail(W, B, s0, s1, { side: -1, on: (s, side) => free(s) && !gate(s) && path.curve(s) * -side > .0085 && !plan.on(path, s, 'cut', 2) }); guardrail(W, B, s0, s1, { side: 1, on: s => free(s) && !gate(s) && low(s) >= .5 && path.curve(s) < -.0085 }); yield;
    // signs
    for (let s = s0; s < s1; s += 10) { const k = path.curve(s + 45), k0 = path.curve(s + 35); if (abs(k) > .0125 && abs(k0) <= .0125 && free(s) && !gate(s)) sign(B, stand(W, s, 6.1), (abs(k) > .017 ? 'turn-' : 'curve-') + (k > 0 ? 'r' : 'l'), abs(k) > .017 ? '20' : '25'); }
    const n = Math.round(s0 / 100), put = (s, u, k, w) => { if (s >= s0 && s < s1 && free(s) && !gate(s) && s > 25) sign(B, stand(W, s, u), k, w); }; if (n % 7 === 1) put(s0 + 14, 5.9, 'speed35'); if (n % 5 === 2) put(s0 + 44, low(s0 + 44) > .5 ? 5.9 : -5.8, low(s0 + 44) > .5 ? 'crossing' : 'rocks'); if (n % 8 === 5) put(s0 + 70, 5.9, 'route', '72');
    for (const q of plan.of(path, s0 + 50)) if (q.k === 'beach') { put(q.a - 60, 6.0, 'tsunami'); put(q.a + 6, 6.6, 'beach', 'SANDY BEACH|PARK'); put(q.a + 60, 5.9, 'waves'); } else if (q.k === 'look') put(q.a - 30, 6.2, 'park', 'BLOWHOLE|LOOKOUT');
    yield;
    for (let i = 0; i < 5; i++) { const s = s0 + r() * (s1 - s0), z = 1.2 + 2.2 * r(); if (low(s) > .3) continue; const u = sea.across(path, s, 5 + 16 * r()), k = sea.at(path, s, u); if (k.b > .1) continue; const p = path.place(s, 0, 0, {}), h = path.at(s, {}).h; boulder(B, p.x + cos(h) * u, p.y + k.y + z * .05, p.z + sin(h) * u, z * 1.5, z * .8, z * 1.1, r() * 6, r, [.8, .77, .75]); } yield;
    // lava boulders: on the ledges, at the foot of the slope, along the cuts
    for (let i = 0; i < 46; i++) { const s = s0 + r() * (s1 - s0), side = r() < .62 ? 1 : -1, b = low(s); if (side > 0) { const c = -(r() * 17) + 2.5, k = sea.at(path, s, 24), u = 24 + (k.c - c); if (b > .55 && r() < .93 || u < 8.5 || u > path.reach(s, 1) - 1 || !free(s)) continue; const p = path.place(s, u, 0, {}), z = .4 + 1.5 * r() * r() + (c > -2 ? .5 : 0), t = .75 + .5 * r(); boulder(B, p.x, p.y + z * .1, p.z, z * (1 + .6 * r()), z * (.55 + .4 * r()), z * (1 + .3 * r()), r() * 6, r, [t, t * .96, t * .92]); }
      else { const u = -(6.6 + r() * r() * 24), p = path.place(s, u, 0, {}), z = .16 + .9 * r() * r(), t = 1.2 + .7 * r(); if (!free(s) || -u > path.reach(s, -1) - 1) continue; boulder(B, p.x, p.y + z * .1, p.z, z * 1.3, z * .8, z, r() * 6, r, [t * 1.25, t * 1.02, t * .78]); } } yield;
    yield; yield* beach(W, B, s0, s1, r);
    if (!path.endless && s0 < 44 && s1 > 44) B.stamp(postsGate('HOLOHOLO'), stand(W, 44, 0));
  },
  gate(B, s) { B.stamp(postsGate(this.path.endless ? 'KA IWI COAST' : 'SANDY BEACH'), stand(this, s, 0)); },
  *extra(W, G, B, wires, s0, s1, r, z) {
    const { path } = W, L = plan.of(path, s0 + 50); weed(W, G, s0, s1, (s, u) => { const b = sandy(s, path); if (abs(u) > 5.2 && abs(u) < 10 && plan.on(path, s, 'cut', 1)) return 0; return u < 0 ? 1 : b > .6 ? sst(6.2, 4.9, u) * .4 : sst(8.5, 6.6, u); }); yield; yield* sea.make(W, G, s0, s1, z, { blow: L.filter(q => q.k === 'jet').map(q => [q.a, -5]) });
    for (const q of L) { if (q.b < s0 || q.a > s1) continue; if (q.k === 'tunnel') tunnel(W, G, B, q.a, q.b, { style: 'lava', s0, s1, z }); if (q.k === 'bridge') bridge(W, G, B, q.a, q.b, { s0, s1, z }); yield; }
  } };
const floorK = a => Math.floor(a / 300);

const V13 = new THREE.Vector3(1.35, 1.35, 1.35);
// where trucks stand beside the beach
const lots = q => { const L = []; for (let s = q.a + 14; s < Math.min(q.b, q.a + 420) - 6; s += 6.6) if (hash(s, 5) < (s < q.a + 84 ? .72 : .07)) L.push(s); return L; };
// everything people have brought to the beach, and the lookout above the cliffs
function* beach(W, B, s0, s1, r) {
  const { path } = W, on = s => s >= s0 && s < s1, T = (s, c, turn = 0, up = 0) => stand(W, s, sea.across(path, s, c), turn, up);
  for (const q of plan.of(path, s0 + 50)) {
    if (q.k === 'look') { if (q.b < s0 || q.a > s1) continue; pad(B, path, 1, '#77726a', max(q.a, s0), min(q.b, s1), 4.5, 12.4, .03); lavaWall(W, B, q.a, q.b, 12.8, { h: .85, cap: 1, s0, s1 }); for (let i = 0; i < 7; i++) { const s = q.a + 7 + i * 7.5; if (!on(s) || hash(s, 3) < .25) continue; park(B, path, parked(hash(s, 4) * PARKED | 0), s, 9.4, PI / 2 + .02); } for (const d of [16, 39]) if (on(q.a + d)) { B.stamp(person(d, 0), stand(W, q.a + d, 12.0, -1.4)); B.stamp(person(d + 1, 0), stand(W, q.a + d + .8, 12.0, -1.8)); } continue; }
    if (q.k !== 'beach' || q.b < s0 || q.a > s1) continue;
    for (const s of lots(q)) if (on(s)) park(B, path, parked(hash(s, 6) * PARKED | 0), s, 8.1, hash(s, 7) < .6 ? PI : 0);
    yield; const a = q.a + 6, b = min(q.b, q.a + 420) - 6, n = b - a;
    for (let i = 0; i * 170 + 60 < n; i++) { const s = a + 60 + i * 170; if (on(s)) B.stamp(tower(), T(s, -13, -PI / 2)); if (on(s + 34)) { B.stamp(restroom(), stand(W, s + 34, 15, -PI / 2, .25)); } if (on(s + 48)) B.stamp(shower(), stand(W, s + 48, 12.5, 0, .1)); for (let j = 0; j < 3; j++) if (on(s + 10 + j * 6)) B.stamp(table(), stand(W, s + 10 + j * 6, 13 + j % 2, j)); }
    yield; for (let i = 0; i < n / 7; i++) { const s = a + (i + hash(i, 1)) * 7; if (!on(s) || s > b) continue; const c = -(9 + 15 * hash(s, 2)), k = hash(s, 3), j = hash(s, 4) * 60 | 0; if (k < .30) { B.stamp(umbrella(j % 10), T(s, c, k * 9)); B.stamp(person(j, 1), T(s + 1, c - .3, -PI / 2, .06)); } else if (k < .42) { B.stamp(tent(j % 5), T(s, c - 2, -PI / 2 + k)); B.stamp(person(j, 0), T(s + 2.2, c, 1)); } else if (k < .62) { for (let m = 0; m < 1 + j % 3; m++) B.stamp(board(j % 8 + m, m % 2 ? 2.7 : 2.2), T(s + m * .9, c, -1.2 + m * .5, -.22)); } else if (k < .80) B.stamp(person(j, 0), T(s, -4 - 4 * hash(s, 8), j)); else if (k < .92) { B.stamp(person(j, 1), T(s, c, -PI / 2)); B.stamp(person(j + 2, 1), T(s + .8, c + .1, -PI / 2)); } }
    yield; for (let s = a + 25; s < b; s += 34) if (on(s) && hash(s, 9) < .85) { const M4 = T(s, -14, -.6 + hash(s, 3)); M4.scale(V13); B.stamp(kite(hash(s, 1) * 30 | 0, 12 + 9 * hash(s, 2)), M4); }
  }
}
