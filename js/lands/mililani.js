// Mililani. A morning run down through the planned town on the plateau: clean streets, lawns, Cook pines and monkeypods, then the green gulch, the freeway overhead, and town again.
import { at, mix, sst, abs, max, min, sin, cos, floor, PI } from '../common.js';
import { Kit, M } from '../kit.js';
import * as T from '../kit-town.js';
import * as K from '../kit-road.js';
import { WALL } from '../roadside.js';
// ---- the plan, in metres from the start. the road without an end goes through the same places again every three kilometres
const LOOP = 3000, at_ = (s, p) => p?.endless ? (s % LOOP + LOOP) % LOOP : s, L = 20;
const PARK = [600, 740], GULCH = [1230, 2220], BRIDGE = [1720, 1800], OVER = 2320, FIELD = [2680, 2800];
const wild = m => T.band(m, ...GULCH, 34);
const bank = (m, a) => 6.3 * sst(8.5, 20, a) * (1 - sst(6, 17, abs(m - OVER))), inPark = (m, side) => side > 0 && m > PARK[0] && m < PARK[1] || side < 0 && m > FIELD[0] && m < FIELD[1];
const STREET = ['MEHEʻULA PKWY', 'ʻĀINAMAKUA DR', 'KUAHELANI AVE', 'LEHIWA DR', 'UKUWAI ST', 'KOʻOLANI DR'];
// what a lot is: a house, a side street, open ground
const what = (path, i, side) => {
  const s = (i + .5) * L, m = at_(s, path); if (!path.endless && (s < -40 || s > path.finish + 330)) return null; if (wild(m) > .02 || abs(m - OVER) < 34) return null; if (inPark(m, side)) return 'park';
  if ((i * 2 + (side > 0 ? 7 : 0)) % 22 === 0 && abs(path.curve(s)) < .009) return 'street'; return T.room(path, s, side * 17) > .74 ? 'house' : 'garden';
};
const driveway = (h, side, s) => s - side * h.flip * h.H.gx;
const home = (path, i, side) => { const s = (i + .5) * L, q = T.hash(i, side + 3), tight = T.room(path, s, side * 17); let k = q * T.TRACT | 0; if (tight < .9) k = k - k % 4 + 3 < T.TRACT ? k - k % 4 + 3 : 3; const H = T.tract(k), flip = T.hash(i, side + 5) < .5 ? -1 : 1; return { H, flip, s, u: side * (11.9 + H.D / 2), dice: n => T.hash(i * 7 + n, side + 11) }; };

function gate(B, s) { const p = this.path.at(s, {}); B.stamp(arch(), at(p.x, p.y, p.z, 0, -p.h, 0)); }
export default {
  id: 'mililani', name: 'Mililani', say: 'Cul-de-sacs and Cook pines under the Waiʻanae', seed: 31, wet: .22, sunAz: 58, sunEl: 50, par: 165, wild: { tight: 58, link: 2.6 },
  turns: [[150, 0, .06], [90, -170, .06], [70, 150, .065], [80, 120, .065], [90, 0, .07], [100, -105, .07], [60, 0, .07], [90, 90, .065], [80, -95, .065], [120, 0, .075], [70, -80, .07], [70, 100, .07], [100, 160, .07], [80, 0, .075], [80, 70, .07], [50, 0, .07], [90, -66, .07], [80, 0, .075], [100, -120, .07], [60, 0, .07],
    [110, 0, .065], [90, 92, .07], [50, 0, .07], [80, -72, .07], [80, 0, .075], [80, 86, .07], [80, -150, .065], [130, 0, .07], [80, 82, .07], [70, -102, .07], [80, -164, .07], [90, 0, .075], [80, -80, .07], [50, 0, .07], [80, 66, .07], [90, 0, .075], [120, -110, .07], [80, 110, .07], [100, 177, .06], [120, 0, .06]],
  // the land: level lots in steps down the hill; in the gulch a bank on the left and the drop on the right
  rise(s, u, path) {
    const a = abs(u); if (a < 4.36) return -.012 * a; const m = at_(s, path), w = wild(m), side = u < 0 ? -1 : 1, e = a - 4.35, p = path.ph; let y = 0;
    if (w < .999) { const lift = side < 0 ? 1.15 * sst(6.3, 12, a) + 8 * sst(30, 60, a) : -.35 * sst(6.3, 12, a) - 9 * sst(32, 64, a); y = .11 * sst(4.36, 4.5, a) - .052 * (1 - sst(4.36, 4.5, a)) + lift + T.terrace(path, s, L) * sst(7.2, 11, a) * (1 - sst(33, 44, a)); }
    if (w > .001) { const lump = .5 + .5 * sin(s * .023 + p[0]) * cos(s * .0091 + p[1]), f = .5 * sin(s * .07 + u * .19) * sst(3, 12, e); const g = side < 0 ? -.05 + .2 * sst(0, 1, e) + sst(2, 13, e) * mix(3, 6.5, lump) + sst(11, 48, e) * mix(8, 15, lump) + f : -.05 + .1 * sst(0, 1, e) - sst(2.2, 17, e) * mix(3, 7, lump) - sst(16, 58, e) * mix(7, 12, lump) + f; y = mix(y, g, w); }
    return y + bank(m, a) + K.gulch(m, u, ...BRIDGE, 11);
  },
  settle(W, B, wires, s0, s1, r) {
    const { path } = W, out = [], gaps = { '-1': [], 1: [] }, box = (s, u, w, d) => out.push({ s, u, w, d });
    T.lots(s0, s1, L, (i, side, s, mine) => {
      const kind = what(path, i, side); if (!kind) return;
      if (kind === 'street') { gaps[side].push([s - 6.3, s + 6.3]); box(s, side * 26, 5.6, 21); if (!mine) return; T.sideStreet(B, path, s, side); K.sign(B, T.stand(path, s + side * 5.6, side * 6.4, side, PI), 'stop'); K.sign(B, T.along(path, s - 5.8, side * 6.3), 'street', STREET[(T.hash(i, 1) * 6) | 0]); return; }
      if (kind !== 'house') return;
      const h = home(path, i, side), { H, dice } = h, sx = driveway(h, side, s), y = path.at(s, {}).y + T.lie(path, s, h.u) + .12; gaps[side].push([sx - 2.9, sx + 2.9]); box(s, h.u, H.W / 2 + .7, H.D / 2 + .6); box(sx, side * 9, 2.9, 3.2); if (!mine) return;
      B.stamp(H.K, T.stand(path, s, h.u, side, 0, 0, y).multiply(at(0, 0, 0, 0, 0, 0, { x: h.flip, y: 1, z: 1 })), (q => [q * (.98 + .04 * dice(1)), q, q * (.96 + .05 * dice(2))])(.92 + .14 * dice(0)), dice(3));
      T.pad(B, path, M.concrete, dice(4) < .3 ? '#7f7b72' : '#918d83', sx - 2.65, sx + 2.65, side * (T.WALK - .02), side * 12.2, .06); 
      // the step between two lots is held by a wall of hollow tile
      if (dice(5) < .8 && what(path, i - 1, side) === 'house') T.partyWall(B, path, i * L + 1, side * 11, side * 29, 1.55, ['#b9b4a8', '#c9bd9f', '#a9a79d'][dice(6) * 3 | 0]);
      const o = driveway(h, side, s) > s ? -1 : 1;   // the half of the front that is lawn
      if (dice(7) < .62) { const c = dice(8) * T.PARKED | 0; T.parkAt(B, path, T.parked(c), sx - 1.25 * o * -1, side * 9.1, dice(9) < .5 ? 1 : -1, 3.2); if (dice(10) < .35) T.parkAt(B, path, T.parked((c + 3) % T.PARKED), sx + 1.25 * o * -1, side * 9.3, 1, 3); } else if (dice(8) < .16) T.parkAt(B, path, T.boat(i & 1), sx, side * 8.7, 1, 4.2);
      if (dice(11) < .5) for (let j = 0; j < 3; j++) if (dice(12 + j) < .8) B.stamp(T.bin(j), T.stand(path, sx + o * (3.4 + j * .72), side * 6.45, side, .2 * (dice(20 + j) - .5)));
      if (dice(15) < .4) B.stamp(T.mailbox(i & 3), T.stand(path, sx - o * 3.3, side * 6.25)); if (dice(16) < .16) B.stamp(T.hoop(), T.stand(path, sx - o * 3.2, side * 10.6, side));
      const a = min(sx + o * 3.1, s + o * 9.6), b = max(sx + o * 3.1, s + o * 9.6); if (dice(17) < .22) { T.lava(B, path, a, b, side * WALL, .62); W.rails?.push({ side, a, b, u: WALL, top: .62, half: .28 }); }
    });
    W.gaps = gaps; return out;
  },
  plant(put, s0, s1, r, path) {
    T.lots(s0, s1, L, (i, side, s, mine) => {
      if (!mine) return; const kind = what(path, i, side), m = at_(s, path), d = n => T.hash(i * 5 + n, side + 40), avenue = floor(m / 400) % 2; if (!kind) return;
      // trees of the street: Cook pines in one part of it, plumeria in another
      if (kind !== 'street' && kind !== 'park') { if (avenue) { if (d(0) < .75) put('cookpine', i * L + 1.6, side * 8.6, 13 + 6 * d(1), .95); } else if (i % 2 === 0 && d(0) < .6) put('plumeria', i * L + 1.6, side * 9.2, 3.4 + 1.2 * d(1)); }
      if (kind === 'house') { const h = home(path, i, side), o = driveway(h, side, s) > s ? -1 : 1, z = s + o * 5.4; if (d(2) < .5) put('plumeria', z, side * 9.4, 2.8 + 1.2 * d(3)); else if (d(2) < .62) put('coconut', z, side * 9.6, 7 + 3 * d(3)); else if (d(2) < .72) put('banana', z + o * 2, side * 10.2, 3);
        if (d(4) < .55) { const k = d(5) < .55 ? 'hibiscus' : 'bougainvillea', c = d(6) * 4 | 0; for (let q = 0; q < 6.4; q += .85) put(k, s + o * (3.1 + q), side * 7.35, .95 + .2 * r(), 1.05, { c }); } for (let q = 0; q < 5; q++) if (r() < .7) put('ti', s + o * (1.5 + q * 1.25), side * 11.4, 1 + .5 * r(), 1); if (d(7) < .5) { const c = d(8) * 4 | 0; for (let q = 0; q < 6; q++) put('hibiscus', i * L + 2.6, side * (10.6 + q * .9), 1.2 + .3 * r(), 1, { c }); }
        if (d(9) < .5) put(d(9) < .2 ? 'coconut' : 'plumeria', s - 7 * o, side * 26, 5 + 4 * d(10)); if (d(11) < .4) put('monkeypod', s, side * 33, 9 + 3 * d(12), .9); }
      if (kind === 'garden') { put('monkeypod', s, side * 14, 9 + 3 * d(3)); for (let q = 0; q < 8; q++) put('bougainvillea', s - 8 + q * 2.1, side * 8, 1.4 + .5 * r(), 1.2, { c: d(4) * 3 | 0 }); }
      if (kind === 'park' && i % 2 === 0) put('monkeypod', s, side * (15 + 3 * d(2)), 11 + 2 * d(3), 1.1);
    });
  },
  // haole koa and elephant grass on the banks of the gulch, albizia below, vines where it is steep
  flora: [
    { k: 'elephant', n: 58, u: [6.6, 13], h: [2, 3.3], clump: .8, near: 1.3, when: (s, p) => wild(at_(s, p)) > .55 }, { k: 'haolekoa', n: 45, u: [7, 24], h: [2.4, 4.6], clump: .8, near: 1.2, when: (s, p) => wild(at_(s, p)) > .5 },
    { k: 'albizia', n: 4, u: [18, 46], h: [13, 21], when: (s, p) => wild(at_(s, p)) > .8 }, { k: 'monstera', n: 14, u: [6, 12], side: -1, h: [.8, 1.4], clump: .6, when: (s, p) => wild(at_(s, p)) > .8 }, { k: 'banana', n: 4, u: [8, 18], h: [3, 4.6], clump: .7, when: (s, p) => wild(at_(s, p)) > .8 },
    { k: 'ti', n: 7, u: [6, 10], h: [1, 1.8], clump: .6, when: (s, p) => wild(at_(s, p)) > .7 }, { k: 'haolekoa', n: 16, u: [38, 66], h: [3, 5], clump: .8 }, { k: 'albizia', n: 2, u: [44, 66], h: [12, 18] }],
  *furnish(W, B, wires, s0, s1, r) {
    const { path } = W; if (s0 <= -100 && W.rails) W.rails.length = 0; const M_ = s => at_(s, path), town = s => wild(M_(s)) < .5, near = path.endless ? 1e9 : path.finish + 200;
    for (const side of [-1, 1]) { for (let s = s0; s < s1;) { if (!town(s) || s >= near) { s += 10; continue; } let e = s; while (e < s1 && town(e) && e < near) e += 10; T.kerb(B, path, s, min(e, s1), side, W.gaps?.[side] || []); s = e; } yield; }
    for (let i = Math.ceil(s0 / 40); i * 40 < s1; i++) { const s = i * 40 + .5, side = i % 2 ? 1 : -1; if (!town(s) || abs(M_(s) - OVER) < 12) continue; if (T.under(W.gapBoxes || [], s, 6)) continue; B.stamp(T.cobra(0), T.stand(path, s, side * 6.15)); }
    for (let i = Math.ceil(s0 / 100); i * 100 < s1; i++) { const s = i * 100 + 21, side = i % 2 ? -1 : 1; if (s >= s1 || !town(s)) continue; B.stamp(T.hydrant(), T.stand(path, s, side * 6.35)); if (i % 3 === 0) B.stamp(T.utility(i & 1), T.stand(path, s + 1.8, side * 7.2)); }
    yield; for (const [m, kind, word, side] of [[96, 'speed25', '', 1], [470, 'crossing', '', 1], [1180, 'curve-l', '25', 1], [1660, 'slippery', '', 1], [2450, 'speed25', '', 1], [2620, 'crossing', '', 1]]) for (let s = path.endless ? floor(s0 / LOOP) * LOOP + m : m; s < s1; s += path.endless ? LOOP : 1e9) if (s >= s0) K.sign(B, T.along(path, s, side * 6.3), kind, word);
    yield; const deep = s => wild(M_(s)) > .5 && !(M_(s) > BRIDGE[0] - 2 && M_(s) < BRIDGE[1] + 2); K.guardrail(W, B, s0, s1, { side: 1, on: deep }); K.guardrail(W, B, s0, s1, { side: -1, on: s => deep(s) && -path.curve(s) * -1 > .0085 }); K.poles(W, B, wires, s0, s1, { side: -1, u: 7.4, on: s => wild(M_(s)) > .9 && !(M_(s) > BRIDGE[0] - 25 && M_(s) < BRIDGE[1] + 25) });
    yield; const base = path.endless ? floor(s0 / LOOP) * LOOP : 0, here = (m, f) => { const s = base + m; if (s >= s0 && s < s1) f(s); };
    // the park: a court, a backstop, tables under the trees
    here(660, s => { T.pad(B, path, M.concrete, '#7f9a86', s - 9, s + 7, 17, 30, .06); T.pad(B, path, M.sign, '#e9e7de', s - 1.05, s - .95, 17, 30, .07); for (const e of [-8.2, 6.2]) B.stamp(T.hoop(), T.along(path, s + e, 23.5, e < 0 ? PI : 0)); }); here(604, s => K.sign(B, T.along(path, s, 7.2), 'park', 'MAUKA PARK')); here(706, s => T.chain(B, wires, path, s - 16, s + 16, 13.5, 2.4)); here(630, s => { B.stamp(T.shelter(1), T.stand(path, s, 7.7)); }); here(2560, s => B.stamp(T.shelter(1), T.stand(path, s, what(path, floor(s / L), 1) === 'street' ? 60 : 7.7)));
    // where the houses end the red earth lies bare behind a wire fence
    here(1190, s => T.chain(B, wires, path, s, s + 9, 8.2, 1.6)); here(34, s => gate.call(W, B, s));
  },
  *extra(W, G, B, wires, s0, s1, r, z) {
    const { path } = W, base = path.endless ? floor(s0 / LOOP) * LOOP : 0; K.bridge(W, G, B, base + BRIDGE[0], base + BRIDGE[1], { s0, s1, z }); yield; if (base + OVER >= s0 && base + OVER < s1) K.overpass(W, G, B, base + OVER, { name: 'H-2 WAHIAWĀ' }); yield;
    const built = G.userData.built, street = s => wild(at_(s, path)) < .5; yield* T.mow(W, G, s0, (s, u) => { const a = abs(u), w = wild(at_(s, path)); if (w > .5) return a < 5 ? .6 : 1; if (a < T.WALK + .12) return 0; if (T.under(built, s, u, .1)) return 0; return a < 32 ? .36 : .9; });
  },
  gate,
  coverAt(s, u, path) { const m = at_(s, path), w = wild(m), a = abs(u), edge = w * (1 - w) * 4; if (m > BRIDGE[0] - 6 && m < BRIDGE[1] + 6 && a < 7) return {}; return { dirt: min(1, edge * 1.2 + w * (.75 * (1 - sst(5.5, 8.5, a)) + .55 * sst(.45, .8, sin(s * .043 + u * .12) * .5 + .5)) + .5 * bank(m, a) / 6.3) }; },
  props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: .25 }, bloom: null,
  haze: '#86c4ec', hazeK: 1 / 900, shade: '#5268ae', light: '#fffaf0',
  grass: ['#24443f', '#3c6139', '#718f38', '#a6b44a'], asphalt: ['#666a7a', '#7d808c', '#94939a'], water: '#3b5f86', line: '#ffb52b',
  sky: ['#06509e', '#0869b6', '#14a4de', '#5ad8f2'], cloud: ['#fcf3f0', '#ecd8de', '#bcc0e0', '#88a6da', '#5d8fd0'], fleck: '#eebfca', cirrus: '#4cc3f0',
  hills: ['#4ba3d8', '#2f80a8', '#2a7078', '#357256'], sea: ['#2f97d2', '#dff8fd'], turq: '#43c6cf', town: .85, woods: ['#1f5f78', '#2f8a5e', '#8cc45a'], mist: '#7cc6ea', high: .60, open: .8, flecks: .8, stars: 0, glow: ['#ffffff', 0], cloudBase: 1.6, hz: 7, land: [[-1.2, -2.9, -8.2, -12.4], [2.6, 2.4, 7.2, 8.4]],
  ground: { covers: ['dirt'], drift: .5, tar: '#66656a', earth: '#8a5a42', stone: '#7d6a5c', grass: ['#1a3010', '#37601f', '#6a9436', '#9aa84c'], drain: 0, film: .22 },
  light3: { key: ['#fff3dc', 2.85], amb: ['#96b0d6', .80], bnc: ['#7d8a52', .30], exp: 1.0, far: [1.35, .9, .10] },
  lush: { tall: .12, dry: .15 },
  leaves: { leaf: ['#172c12', '#35591f', '#6a8736'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#e8e4da', '#ffffff', '#d9a514', '#ffe04a', '#b99a72', '#efe0bd', '#c9549a', '#f7b6d8'], bark: '#5a4a3c' },
  sky3: 'skies/mililani.webp' };
// the banner over the road, on two white posts with stone feet; a plumeria lei is wound round each and hangs along the cloth
const arch = T.once(() => {
  const k = new Kit(), X = 5.75; for (const s of [-1, 1]) { k.use(M.stone, '#6d6863').box(1.1, 1.5, 1.1, s * X, .55, 0); k.use(M.concrete, '#c9c3b4').box(1.24, .14, 1.24, s * X, 1.36, 0); k.use(M.paint, '#f4f1e8').tube([[s * X, 1.3, 0, .15], [s * X, 7.5, 0, .13]], 14, true); k.use(M.paint, '#e8b84a').tube([[s * X, 7.5, 0, .06], [s * X, 7.6, 0, .17], [s * X, 7.78, 0, .17], [s * X, 7.88, 0, .04]], 12, true); T.lei(k, T.coil(s * X, 1.7, 6.9, .22, 9, 90), .15); T.tiRound(k, s * X, 1.45, 0, 16, .9); }
  k.use(M.concrete, '#2f6f8c').box(X * 2 - .3, 1.35, .05, 0, 6.45, 0); k.use(M.sign, '#f2ead2').box(X * 2 - .3, .07, .06, 0, 7.08, 0).box(X * 2 - .3, .07, .06, 0, 5.82, 0); K.text(k, 'MILILANI', 0, 6.08, .035, .74, { color: '#fff6df', bold: .16 }); k.at(at(0, 0, 0, 0, PI, 0)); K.text(k, 'MILILANI', 0, 6.08, .035, .74, { color: '#fff6df', bold: .16 }); k.at(null);
  k.use(M.zinc, '#c2c7c8').tube([[-X, 7.18, 0, .03], [X, 7.18, 0, .03]], 6).tube([[-X, 5.72, 0, .03], [X, 5.72, 0, .03]], 6); for (const z of [.12, -.12]) for (let i = 0; i < 4; i++) { const w = (X * 2 - .6) / 4, a = -X + .3 + i * w; T.lei(k, T.swag(a, 7.2, a + w, 7.2, .34, z), .13); } return k; });
