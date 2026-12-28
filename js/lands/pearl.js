// Pearl Harbor. A soft morning on the way down ʻAiea Heights: old wooden houses under tin roofs in steps on the slope, lava-rock and hollow-tile walls, mango and plumeria, wires everywhere,
// then a long viaduct with nothing between the rail and the harbor, and low condominiums below it. The harbor itself is far away and only in the painted sky.
import { at, mix, sst, abs, max, min, sin, cos, floor, PI } from '../common.js';
import { Kit, M } from '../kit.js';
import * as T from '../kit-town.js';
import * as K from '../kit-road.js';
import { WALL } from '../roadside.js';
import { hang } from '../wires.js';
// ---- the plan, in metres from the start. the road without an end goes through the same places again every three kilometres
const LOOP = 3000, at_ = (s, p) => p?.endless ? (s % LOOP + LOOP) % LOOP : s, L = 20, BIG = 40, FOOT = 975, VIA = [2150, 2410], STEP = 36, STONE = side => side < 0 ? '#5c544e' : '#4e4843';
const open_ = m => T.band(m, 2095, 2465, 22), low = (m, p) => sst(2440, 2500, m) * (p?.endless ? 1 - sst(LOOP - 70, LOOP - 30, m) : 1), ramp = (a, x, y) => min(1, max(0, (a - x) / (y - x)));
const free = path => path.endless ? 1e9 : path.finish + 330;
const STREET = ['ʻAIEA HTS DR', 'HOʻOMALU ST', 'ULUNE ST', 'KAULAINAHEʻE PL', 'HALEWILI PL'];
// what stands on a lot of twenty metres above, and of forty below
const what = (path, i, side) => { const s = (i + .5) * L, m = at_(s, path); if (s < (path.endless ? -1e9 : -40) || s > free(path) || open_(m) > .02 || low(m, path) > .02 || abs(m - FOOT) < 16) return null; if ((i * 3 + (side > 0 ? 8 : 0)) % 29 === 0 && abs(path.curve(s)) < .009) return 'street'; return T.room(path, s, side * 15) > .66 ? 'house' : 'garden'; };
const block = (path, i, side) => { const s = (i + .5) * BIG, m = at_(s, path); if (s > free(path) || low(m, path) < .98 || low(at_(s - 18, path), path) < .9) return null; return T.room(path, s, side * 22) > .74 ? (i + (side > 0 ? 1 : 0)) % 4 === 3 ? 'lot' : 'condo' : 'garden'; };
const home = (path, i, side) => { const s = (i + .5) * L, d = n => T.hash(i * 7 + n, side + 31), wide = T.room(path, s, side * 15) > .86, new_ = wide && d(1) < .2, H = new_ ? T.tract(d(2) * T.TRACT | 0) : T.plantation(d(2) * T.PLANTATION | 0), f = d(3) < .5 ? 1 : -1; return { H, new_, wide, f, d, s, h: new_ ? s : wide ? s + 2.6 * f : s, c: new_ ? s - side * f * H.gx : s - 6.6 * f, u: side * ((side < 0 ? 11.6 : 12.2) + (new_ ? 2.7 : 0) + H.D / 2) }; };
// where the poles stand
const wired = (path, s) => { const m = at_(s, path); return open_(m) < .02 && abs(m - FOOT) > 20 && what(path, floor(s / L), 1) !== 'street' && s < (path.endless ? 1e9 : path.finish + 250); };
function gate(B, s) { const p = this.path.at(s, {}); B.stamp(arch(), at(p.x, p.y, p.z, 0, -p.h, 0)); }
export default {
  id: 'pearl', name: 'Pearl Harbor', say: 'ʻAiea Heights down to the harbor', seed: 59, gap: 84, wet: .14, sunAz: 72, sunEl: 40, par: 175, wild: { tight: 50, link: 2.8 },
  turns: [[140, 0, .065], [90, -95, .07], [80, 85, .07], [70, 0, .075], [90, -58, .065], [40, 0, .065], [90, 56, .065], [90, 0, .08], [70, 72, .07], [80, -66, .07], [60, 70, .07], [100, 0, .08], [100, -60, .065], [50, 0, .065], [90, 64, .065], [80, -80, .07], [110, 0, .08], [80, 62, .07], [80, -60, .065], [70, 0, .07], [90, 90, .07],
    [90, 0, .075], [90, -64, .065], [60, 0, .065], [90, 110, .065], [60, 0, .07], [270, 230, .06], [60, 0, .065], [90, -70, .07], [80, 66, .07], [100, 0, .08], [100, -62, .065], [50, 0, .065], [90, 60, .065], [80, -77, .07], [90, 0, .08], [80, -84, .07], [90, 96, .07], [120, 0, .06]],
  rise(s, u, path) {
    const a = abs(u); if (a < 4.36) return -.012 * a; const m = at_(s, path), side = u < 0 ? -1 : 1, v = open_(m), c = low(m, path), e = a - 4.35, p = path.ph, edge = .11 * sst(4.36, 4.5, a) - .052 * (1 - sst(4.36, 4.5, a)), h = (1 - v) * (1 - c); let y = 0;
    if (h > .001) y += h * (edge + (side < 0 ? 1.45 * ramp(a, 6.4, 12.4) + 10 * sst(27, 60, a) : -1.6 * sst(7.4, 12.4, a) - 15 * sst(27, 66, a)) + T.terrace(path, s, L) * sst(8.6, 11, a) * (1 - sst(29, 40, a)));
    if (c > .001) y += c * (1 - v) * (edge + (side < 0 ? .7 * sst(7, 14, a) + 7 * sst(38, 62, a) : -.9 * sst(7, 14, a) - 9 * sst(38, 66, a)) + T.terrace(path, s, BIG, 6) * sst(9, 15, a) * (1 - sst(36, 48, a)));
    if (v > .001) { const lump = .5 + .5 * sin(s * .023 + p[0]) * cos(s * .0091 + p[1]); y += v * (-.05 + (side < 0 ? sst(9, 40, e) * mix(3, 7, lump) : -sst(3, 60, e) * mix(10, 15, lump))); }
    return y + K.gulch(m, u, ...VIA, 14);
  },
  settle(W, B, wires, s0, s1, r) {
    const { path } = W, out = [], gaps = { '-1': [], 1: [] }, box = (s, u, w, d) => out.push({ s, u, w, d }), Y = (s, u) => path.at(s, {}).y + T.lie(path, s, u);
    T.lots(s0, s1, L, (i, side, s, mine) => {
      const kind = what(path, i, side); if (!kind) return;
      if (kind === 'garden') { if (mine && side < 0) { T.lava(B, path, i * L, i * L + L, -WALL, 1.5, STONE(-1)); W.rails?.push({ side, a: i * L, b: i * L + L, u: WALL, top: 1.5, half: .3 }); } return; }
      if (kind === 'street') { gaps[side].push([s - 6.3, s + 6.3]); box(s, side * 26, 5.6, 21); if (!mine) return; T.sideStreet(B, path, s, side); K.sign(B, T.stand(path, s + side * 5.6, side * 6.4, side, PI), 'stop'); K.sign(B, T.along(path, s - 5.8, side * 6.3), 'street', STREET[(T.hash(i, 1) * STREET.length) | 0]); return; }
      const { H, new_, wide, f, d, h, c, u } = home(path, i, side), way = 1.9 + (new_ ? .9 : 0), y = Y(h, u) + (new_ ? .12 : .02); if (wide) gaps[side].push([c - way - .3, c + way + .3]); box(h, u, H.W / 2 + .4, H.D / 2 + .5); if (wide) box(c, side * 12, way, 6.5); if (!mine) return;
      const q = .9 + .16 * d(4); B.stamp(H.K, T.stand(path, h, u, side, 0, 0, y).multiply(at(0, 0, 0, 0, 0, 0, { x: new_ ? f : 1, y: 1, z: 1 })), [q, q * (.98 + .04 * d(5)), q * (.94 + .08 * d(6))], d(7));
      if (wide) { T.pad(B, path, M.concrete, d(8) < .5 ? '#7a766d' : '#8b877d', c - way, c + way, side * 5.9, side * (new_ ? 14.8 : 17.4), .06); if (!new_) { if (d(9) < .75) B.stamp(T.carport(d(10) * 3 | 0), T.stand(path, c, side * 14.4, side, 0, 0, Y(c, side * 14.4))); if (d(11) < .8) T.parkAt(B, path, T.parked(d(12) * T.PARKED | 0), c, side * 14.2, d(13) < .6 ? 1 : -1, 3.2); } else T.parkAt(B, path, T.parked(d(12) * T.PARKED | 0), c + 1.2, side * (side < 0 ? 11.4 : 12), 1, 3.2); }
      // the wall in front: lava stones or hollow tile; on the upper side it holds the garden up
      const A = i * L + .2, Z = A + L - .4, stone = d(14) < .55, tall = side < 0 ? 1.55 : .8, col = ['#a7a296', '#b8a98a', '#9fa79a', '#c0b7a6'][d(15) * 4 | 0]; for (const [a, b] of wide ? [[A, c - way - .2], [c + way + .2, Z]] : [[A, Z]]) { if (b - a < 1.6 || side > 0 && d(16) < .3) continue; if (stone) T.lava(B, path, a, b, side * WALL, tall, STONE(side)); else T.tileWall(B, path, a, b, side * WALL, tall, col); W.rails?.push({ side, a, b, u: WALL, top: tall, half: .28 }); }
      if (side > 0 && d(16) < .3) T.picket(B, path, wide && c < s ? c + way + .4 : A, wide && c > s ? c - way - .4 : Z, side * 7.5, .95);
      if (what(path, i - 1, side) === 'house') { if (d(17) < .5) T.lavaAcross(B, path, i * L + 1, side * 10.4, side * 27, 1.35, '#5c544e'); else T.partyWall(B, path, i * L + 1, side * 10.4, side * 27, 1.6, col); }
      if (d(18) < .5) for (let j = 0; j < 3; j++) if (d(19 + j) < .75) B.stamp(T.bin(j), T.stand(path, c + (c < s ? 1 : -1) * (way + .7 + j * .7), side * 6.5, side)); if (d(23) < .5) B.stamp(T.mailbox(i & 3), T.stand(path, c - (c < s ? 1 : -1) * (way + .5), side * 6.4)); if (d(24) < .1) T.parkAt(B, path, T.boat(i & 1), s + (c < s ? 7 : -7), side * 14, 1, 4);
      // the wire that brings the light into the house
      const n = Math.round(h / STEP) * STEP, P = path.place(n, 6.6, 6.75, {}), E = path.at(h, {}), x = u - side * (H.D / 2 - .4); if (wired(path, n)) for (const o of [0, .22]) hang(wires, [P.x, P.y + o, P.z], [E.x + cos(E.h) * x, y + (new_ ? 3.6 : 3.75) + o * .4, E.z + sin(E.h) * x], .3, .011, 8);
    });
    T.lots(s0, s1, BIG, (i, side, s, mine) => {
      const kind = block(path, i, side), d = n => T.hash(i * 11 + n, side + 51), c = s + 3; if (!kind || kind === 'garden') return;
      if (kind === 'condo') { const H = T.condo(d(1) * 12 | 0), u = side * 24; box(c, u, H.W / 2 + .5, 6.5); gaps[side].push([c - 19, c - 14]); box(c - 16.5, side * 10, 2.6, 5); if (!mine) return; B.stamp(H.K, T.stand(path, c, u, side, 0, 0, Y(c, u) + .1), null, d(2)); T.pad(B, path, M.concrete, '#5b595a', c - 18.8, c + 14, side * 11, side * 17.4, .045); T.pad(B, path, M.concrete, '#5b595a', c - 18.8, c - 14.2, side * 5.9, side * 11.2, .05); for (let j = 0; j < 7; j++) { T.pad(B, path, M.sign, '#e4e2da', c - 12 + j * 3, c - 11.9 + j * 3, side * 12.6, side * 17.2, .06); if (d(5 + j) < .7) T.parkAt(B, path, T.parked(d(15 + j) * T.PARKED | 0), c - 10.5 + j * 3, side * 14.7, d(25 + j) < .5 ? 1 : -1, 3); }
        T.tileWall(B, path, c - 13.6, s + 19.6, side * WALL, .95, '#b8ad98'); W.rails?.push({ side, a: c - 13.6, b: s + 19.6, u: WALL, top: .95, half: .2 }); }
      else { box(s, side * 18, 17, 8); if (!mine) return; T.pad(B, path, M.concrete, '#7f9a86', s - 13, s + 13, side * 12, side * 25, .06); T.pad(B, path, M.sign, '#e9e7de', s - .05, s + .05, side * 12, side * 25, .07); for (const e of [-1, 1]) B.stamp(T.hoop(), T.along(path, s + e * 12.4, side * 18.5, e < 0 ? PI : 0)); T.chain(B, wires, path, s - 16, s + 16, side * 9, 2.6); }
    });
    W.gaps = gaps; return out;
  },
  plant(put, s0, s1, r, path) {
    T.lots(s0, s1, L, (i, side, s, mine) => {
      if (!mine) return; const kind = what(path, i, side); if (!kind || kind === 'street') return; if (kind === 'garden') { put('tree', s, side * 12, 7); for (let q = 0; q < 9; q++) put('bougainvillea', i * L + 1 + q * 2.1, side * 9.6, 1.9 + .5 * r(), .7, { c: q % 3 }); put('banana', s + 6, side * 11, 3.6); put('plumeria', s - 6, side * 10.5, 3.8); return; }
      const { d, c, h, u, H } = home(path, i, side), e = c < s ? 1 : -1; // mango in the yard, plumeria by the wall, ti under the windows
      if (d(30) < .42) put('tree', s + 8.4 * e, side * 11, 6 + 2 * d(31), .9); else if (d(30) < .75) put('plumeria', s + 6.5 * e, side * 9.8, 3.2 + 1.4 * d(31)); else put('coconut', s + 8 * e, side * 10, 8 + 3 * d(31));
      if (d(32) < .6) put('tree', h, side * (28 + 3 * d(33)), 9 + 3 * d(34)); if (d(35) < .5) put('banana', s - 9 * e, side * 21, 3.8 + d(36)); if (d(37) < .3) put('coconut', s + 7 * e, side * 24, 9 + 3 * d(38));
      const col = d(40) * 4 | 0, k = d(41) < .5 ? 'hibiscus' : 'bougainvillea'; if (d(42) < .55) for (let q = 0; q < 8; q += 1.1) put(k, s + e * (q - .5), side * (side < 0 ? 9.4 : 9), (side < 0 ? 1.9 : 1.3) + .3 * r(), side < 0 ? .62 : .8, { c: col }); for (let q = 0; q < 4; q++) if (r() < .7) put('ti', h - 3.5 + q * 1.8, u - side * (H.D / 2 + 1.7), 1.1 + .5 * r());
    });
    T.lots(s0, s1, BIG, (i, side, s, mine) => { if (!mine) return; const k = block(path, i, side); if (!k) return; if (k === 'garden') { put('monkeypod', s, side * 16, 10); put('tree', s - 13, side * 12, 7); } for (let q = -10; q < 19; q += 1.3) put('hibiscus', s + q, side * 8.9, 1.4 + .2 * r(), .75, { c: (i % 4 + 4) % 4 }); for (const q of [-6, 6, 17]) put(q === 6 ? 'plumeria' : 'coconut', s + q, side * 10.2, q === 6 ? 4 : 9 + 2 * r()); });
  },
  flora: [
    { k: 'haolekoa', n: 42, u: [6.6, 30], h: [2.2, 4.4], clump: .8, when: (s, p) => open_(at_(s, p)) > .5 }, { k: 'elephant', n: 34, u: [6.6, 16], h: [2, 3.2], clump: .8, when: (s, p) => open_(at_(s, p)) > .5 }, { k: 'albizia', n: 3, side: -1, u: [22, 46], h: [13, 20], when: (s, p) => open_(at_(s, p)) > .7 }, { k: 'coconut', n: 3, side: 1, u: [20, 40], h: [8, 12], when: (s, p) => open_(at_(s, p)) > .7 },
    { k: 'tree', n: 6, u: [32, 66], h: [7, 12], clump: .4, when: (s, p) => open_(at_(s, p)) < .4 }, { k: 'haolekoa', n: 16, u: [34, 68], h: [2.5, 4.5], clump: .8 }, { k: 'coconut', n: 2, u: [31, 60], h: [9, 13] }],
  *furnish(W, B, wires, s0, s1, r) {
    const { path } = W; if (s0 <= -100 && W.rails) W.rails.length = 0; const M_ = s => at_(s, path), town = s => open_(M_(s)) < .5, near = path.endless ? 1e9 : path.finish + 200, base = path.endless ? floor(s0 / LOOP) * LOOP : 0, here = (m, f) => { const s = base + m; if (s >= s0 && s < s1) f(s); };
    for (const side of [-1, 1]) { for (let s = s0; s < s1;) { if (!town(s) || s >= near) { s += 10; continue; } let e = s; while (e < s1 && town(e) && e < near) e += 10; T.kerb(B, path, s, min(e, s1), side, W.gaps?.[side] || [], { walk: side > 0 || low(M_(s), path) > .5 ? T.WALK : 0 }); s = e; } yield; }
    K.poles(W, B, wires, s0, s1, { side: 1, u: 6.6, step: STEP, lamp: 2, on: s => wired(path, s) }); yield; const deep = s => !town(s) && !(M_(s) > VIA[0] - 2 && M_(s) < VIA[1] + 2); for (const side of [1, -1]) K.guardrail(W, B, s0, s1, { side, on: deep }); yield;
    for (const m of [130, 520, 1330, 1720, 2600, 2830]) here(m, s => B.stamp(T.hydrant(), T.stand(path, s, 6.35))); here(700, s => what(path, floor(s / L), 1) !== 'street' && B.stamp(T.utility(1), T.stand(path, s, 6.9)));
    for (const [m, kind, word] of [[84, 'speed25', ''], [380, 'turn-l', '15'], [930, 'crossing', ''], [1030, 'curve-l', '20'], [1570, 'curve-r', '25'], [2090, 'slippery', ''], [2520, 'speed25', '']]) here(m, s => K.sign(B, T.along(path, s, 6.25), kind, word)); here(34, s => gate.call(W, B, s));
  },
  *extra(W, G, B, wires, s0, s1, r, z) {
    const { path } = W, base = path.endless ? floor(s0 / LOOP) * LOOP : 0; K.bridge(W, G, B, base + VIA[0], base + VIA[1], { s0, s1, z }); yield; if (base + FOOT >= s0 && base + FOOT < s1) K.overpass(W, G, B, base + FOOT, { style: 'foot' }); yield;
    const boxes = G.userData.built; yield* T.mow(W, G, s0, (s, u) => { const m = at_(s, path), a = abs(u); if (open_(m) > .5) return 1; if (a < (u > 0 || low(m, path) > .5 ? T.WALK + .12 : 4.7)) return 0; if (T.under(boxes, s, u, .1)) return 0; return a < 7.2 ? .3 : a < 30 ? .5 : 1; });
  },
  gate,
  coverAt(s, u, path) { const m = at_(s, path), a = abs(u); return { dirt: open_(m) > .5 ? (a > 7 ? .5 * sst(.55, .8, .5 + .5 * sin(s * .05 + u * .15)) : 0) : .55 * sst(.6, .85, .5 + .5 * sin(s * .31 + u * .4 + 2 * sin(s * .05))) * (1 - low(m, path)) }; },
  props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: .3 }, bloom: null,
  haze: '#a3cbee', hazeK: 1 / 800, shade: '#5a6cb2', light: '#fff0e0',
  grass: ['#1f4a4c', '#2f6e4c', '#5f9a4a', '#a9c46a'], asphalt: ['#5f6d88', '#7e8ba2', '#9ba7b6'], water: '#3b5f86', line: '#ffb52b',
  sky: ['#0d2f86', '#1c57bd', '#4f98e2', '#c8e8f8'], cloud: ['#ffffff', '#e9f1fb', '#b4cbea', '#7ea6da', '#5a88cb'], fleck: '#dfeefb', cirrus: '#a9d3f5',
  hills: ['#86aede', '#5583bd', '#35689a', '#2f6a5c'], sea: ['#2377c4', '#f2fdff'], turq: '#4fd0c8', town: 1, woods: ['#1d5a78', '#2f8060', '#7fbf62'], mist: '#86b8ea', high: .66, open: 1, flecks: .35, stars: .15, glow: ['#ffffff', 0], cloudBase: 2, cloudLight: .33, hz: 8.5, land: [[-1.1, -2.4, -13, -16], [3.2, 2.6, 9, 9.5]],
  ground: { covers: ['dirt'], drift: .4, dirt: '#8f5a40', tar: '#67646a', earth: '#83604a', stone: '#6f665e', grass: ['#1b2f12', '#40651f', '#73933a', '#a6a650'], drain: 0, film: .22 },
  light3: { key: ['#ffeed2', 2.75], amb: ['#9ab2da', .82], bnc: ['#86905c', .30], exp: 1.0, far: [1.4, .9, .14] },
  lush: { n: .75, tall: .16, dry: .3 },
  leaves: { leaf: ['#15280f', '#335420', '#668235'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#ece8dc', '#ffffff', '#dba818', '#ffe352', '#b8975f', '#ecd9a8', '#d8583a', '#ff9a6a'], bark: '#5f4a3c' },
  sky3: 'skies/pearl.webp' };
// a white arch over the road with leis wound round it from foot to foot: maile first, then plumeria and red carnation over it
const arch = T.once(() => {
  const k = new Kit(), X = 5.75, P = [[-X, 1.2]]; for (let i = 0; i <= 28; i++) { const t = PI - i / 28 * PI; P.push([cos(t) * X, 4.6 + sin(t) * 2.8]); } P.push([X, 1.2]); k.use(M.paint, '#f3f0e6').tube(P.map(([x, y]) => [x, y, 0, .16]), 12);
  for (const s of [-1, 1]) { k.use(M.stone, '#6d6863').box(1.15, 1.6, 1.15, s * X, .5, 0); k.use(M.concrete, '#c9c3b4').box(1.3, .14, 1.3, s * X, 1.36, 0); T.tiRound(k, s * X, 1.45, 0, 18, .95); }
  const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const total = len[len.length - 1], on = (d, a, R) => { let i = 1; while (i < P.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1]), dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dy); return [mix(P[i - 1][0], P[i][0], t) - dy / l * cos(a) * R, mix(P[i - 1][1], P[i][1], t) + dx / l * cos(a) * R, sin(a) * R]; }, wind = (off, R) => Array.from({ length: 240 }, (_, i) => { const t = i / 239; return on(mix(.3, total - .3, t), t * 17 * PI * 2 + off, R); });
  T.lei(k, wind(0, .2), .11, ['#3f7f3a', '#5c9a3f', '#2f6b34'], .16); T.lei(k, wind(1.6, .24), .14, undefined, .17); T.lei(k, wind(3.2, .23), .12, ['#c4304a', '#d8455a', '#a82440'], .17); return k; });
