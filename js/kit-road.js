// What stands along a road in Hawaiʻi: wooden poles, W-beam rails, lava-rock walls, old coast-road parapets, green street signs, tunnels, bridges.
// Shared by all lands. Everything is built with a Kit B in metres along (s) and across (u) the road, and what stops a fall is entered in W.rails by itself.
// Pieces of land are 100 m long and shown one by one, so whatever is longer has to be cut: call it in every piece it touches and hand over { s0, s1 } (the piece); it builds only what lies between.
//
//   poles(W, B, wires, s0, s1, { side: 1, u: 6.6, step: 40, on: s => true, lamp: 0 })   wooden utility poles with cross-arms, now and then a transformer, and the wires between them. on(s): where there may be any
//   guardrail(W, B, s0, s1, { side: 1, on })        W-beam on posts, 5.62 m out. without on(s, side): outside of the bends
//   lavaWall(W, B, sA, sB, u, { h: .9, side: 1, cap: 0 | 1, tint, s0, s1 })   dry-stacked lava rock, u metres out (7.35 stops a fall, other places are only looks). cap: a rounded concrete top
//   parapet(W, B, sA, sB, { side: 1, style: 'stone' | 'white', h: .72, s0, s1 })     the old low walls of the coast road, 5.62 m out: mortared stone with a pale cap, or white concrete with slots
//   sign(B, T, kind, word)     T: matrix of its foot, front towards +z (stand(W, s, u) makes one that faces the rider). kinds: street, curve-l, curve-r, turn-l, turn-r, rocks, slippery, waves, bump, nene, speed25, speed35, park, tsunami, route, beach, stop, crossing
//   text(K, 'HALEʻIWA', x, y, z, h, { color, bold: .13, align: .5, id })   plain capitals out of small strips on the plane z. h: their height. knows A-Z 0-9 ʻ - . / & ! $ and Ā Ē Ī Ō Ū
//   tunnel(W, G, B, sA, sB, { style: 'concrete' | 'lava', name, s0, s1, z })     portals, ribbed lining, lamps, hill over it. needs + ridge(s, u, sA, sB) in the land's rise. sA, sB: even numbers. call it from `extra`
//   bridge(W, G, B, sA, sB, { style: 'concrete' | 'steel' | 'wood' | 'rainbow', s0, s1, z })   needs + gulch(s, u, sA, sB, deep) in rise. call it from `extra`
//   overpass(W, G, B, s, { style: 'road' | 'foot', name })    something that crosses above ours, 5.7 m up. must not come nearer than 12 m to the end of a piece
//   ridge(s, u, sA, sB, high = 13) and gulch(s, u, sA, sB, deep = 9): metres to add to rise(s, u). both leave |u| < 5.5 alone
//   mow(W, G, sA, sB, u)     takes away the grass between -u and u;  boulder(B, x, y, z, sx, sy, sz, turn, r, tint): a lava boulder;  stand(W, s, u, turn, up): a matrix beside the road
import { THREE, U, COMMON_F, WETNESS, mat, at, rng, clamp, mix, sst, sin, cos, abs, max, min, floor, PI, hex } from './common.js';
import { Kit, M } from './kit.js';
import { hang } from './wires.js';
import { caster } from './light.js';
import { RAIL, WALL, rockShape } from './roadside.js';
const once = f => { const m = {}; return (...k) => m[k.join()] ||= f(...k); }, hash = (n, k = 0) => { const x = sin(n * 127.1 + k * 311.7) * 43758.5453; return x - floor(x); };
export { hash };
export const stand = (W, s, u, turn = 0, up = 0) => { const p = W.path.place(s, u, up, {}); return at(p.x, p.y, p.z, 0, -W.path.at(s, {}).h + turn, 0); };
// stretches of s0..s1 where on(s) holds. first, last: whether it really begins and ends there, or only the piece of land does
function* runs(s0, s1, step, on) { for (let s = s0; s < s1;) { if (!on(s)) { s += step; continue; } let e = s; while (e < s1 && on(e)) e += step; yield { a: s, b: min(e, s1), first: s > s0 || !on(s - step), last: e < s1 || !on(e) }; s = e + step; } }
const clean = W => { W.rails ||= []; while (W.path.endless && W.rails[0]?.b < (W.next ?? 0) - 700) W.rails.shift(); }, rail = (W, side, a, b, u, top, half) => { clean(W); W.rails.push({ side, a, b, u, top, half }); };
const ringAt = (W, u, up = 0) => { const o = {}, q = {}; return s => { const p = W.path.place(s, u, up, o), h = W.path.at(s, q).h; return at(p.x, p.y, p.z, 0, -h, 0); }; };
const cut = (sA, sB, o) => [max(sA, o.s0 ?? -1e9), min(sB, o.s1 ?? 1e9)];

// ---------- letters
const F = { A: '002626401232', B: '0006063636454544443303333342424141303000', C: '45363616160505010110103030 41', D: '000606262644444242202000', E: '0006064603330040', F: '000606460333', G: '453636161605050101101030304141434323', H: '000640460343', I: '2026', J: '3631312020101001', K: '000602461340', L: '06000040', M: '0006062323464640', N: '000606404046', O: '16363645454141303010100101050516', P: '000606363645454444333303', Q: '163636454541413030101001010505162240', R: '0006063636454544443333032340', S: '4536361616050504041313333342424141303010 1001', T: '06462620', U: '06010110103030414146', V: '06202046', W: '0610102424303046', X: '00460640', Y: '062323462320', Z: '064646000040', 0: '16363645454141303010100101050516', 1: '152626201030', 2: '051616363645454444000040', 3: '0646462323333342424141303010 1001', 4: '303636020242', 5: '4606060303333342424141303010 1001', 6: '361616050501011010303041414242333303', 7: '06464610', 8: '163636454544443333131304040505161302020101101030304141424233', 9: '103030414145453636161605050404131343', '-': '1333', '.': '2021', '/': '0046', 'ʻ': '14261424', "'": '2625', '&': '401515262635350101101030304 2', '!': '26222021', $: '453636161605041304131333334242414130102026' };
const LONG = { 'Ā': 'A', 'Ē': 'E', 'Ī': 'I', 'Ō': 'O', 'Ū': 'U' };
export function text(K, str, x, y, z, h, { color = '#ffffff', bold = .16, align = .5, id = M.sign, back = false } = {}) {
  const g = h / 6, adv = c => c === ' ' ? 3 : c === 'I' || c === 'ʻ' || c === '.' || c === '!' || c === "'" ? 3.2 : 5.7, L = [...str.toUpperCase()], len = L.reduce((t, c) => t + adv(LONG[c] || c), 0) - 1.7; let X = x - len * g * align; K.use(id, color); const w = bold * h * .5;
  const seg = (a, b, c, d) => { let dx = c - a, dy = d - b; const l = Math.hypot(dx, dy) || 1; dx = dx / l * w; dy = dy / l * w; a -= dx * .8; b -= dy * .8; c += dx * .8; d += dy * .8; K.quad([a + dy, b - dx, z], [c + dy, d - dx, z], [c - dy, d + dx, z], [a - dy, b + dx, z]); };
  for (const c0 of L) { const c = LONG[c0] || c0, S = (F[c] || '').replace(/ /g, ''), off = adv(c) === 3.2 ? -1.2 : 0; for (let i = 0; i + 3 < S.length; i += 4) { const [a, b, d, e] = [S[i], S[i + 1], S[i + 2], S[i + 3]].map(Number); seg(X + (a + off) * g, y + b * g, X + (d + off) * g, y + e * g); } if (c !== c0) seg(X + (.6 + off) * g, y + 7.2 * g, X + (3.4 + off) * g, y + 7.2 * g); X += adv(c) * g; } return K;
}

// ---------- wooden poles
const LINES3 = [[-1.12, 10.42, .85, .011], [.42, 10.42, .9, .011], [1.12, 10.42, .85, .011]], LOW = [[.16, 8.55, 1.0, .014], [.17, 7.05, 1.25, .024], [.17, 6.72, 1.35, .034], [.18, 6.45, 1.4, .016]];
const pole = once(kind => {
  const K = new Kit(), wood = '#6b5140'; K.use(M.bark, wood).tube([[0, -1.4, 0, .185], [0, 2, 0, .17], [0, 6, 0, .15], [0, 10.9, 0, .118]], 11, true); K.use(M.zinc, '#a9b0b2').box(.02, 2.4, .05, .165, 1.1, .03);
  K.use(M.wood, '#75604c').box(2.6, .13, .10, 0, 10.18, .14); for (const s of [-1, 1]) K.use(M.zinc, '#8c9296').tube([[s * .78, 10.13, .17, .014], [0, 9.52, .16, .014]], 5);
  for (const [x, y] of LINES3) K.use(M.paint, '#8a5f4a').tube([[x, y - .18, .14, .02], [x, y - .13, .14, .055], [x, y - .09, .14, .03], [x, y - .05, .14, .05], [x, y, .14, .02]], 8, true);
  K.use(M.zinc, '#8f9598').box(.10, .10, .12, .16, 7.0, .02).box(.10, .34, .05, .16, 6.6, .02);
  if (kind) { const x = -.44; K.use(M.zinc, '#b4bbbd').tube([[x, 8.32, 0, .24], [x, 8.38, 0, .27], [x, 9.18, 0, .27], [x, 9.26, 0, .24], [x, 9.32, 0, .08]], 14, true); K.box(.3, .07, .08, -.22, 8.55, 0).box(.3, .07, .08, -.22, 9.05, 0); K.use(M.paint, '#7a4a38').tube([[x, 9.3, .08, .045], [x, 9.56, .08, .025]], 7, true); K.use(M.rubber, '#1c1e22').tube([[x, 9.55, .08, .011], [-.62, 9.85, .14, .011], [-1.0, 10.15, .14, .011]], 5); }
  if (kind === 2) { K.use(M.rubber, '#26282b').tube([[.42, 6.95, .1, .10], [.42, 7.0, .1, .12], [.42, 7.35, .1, .12], [.42, 7.4, .1, .08]], 9, true); }
  K.use(M.sign, '#d8dbd8').box(.10, .16, .006, 0, 2.1, .175); return K; });
export function poles(W, B, wires, s0, s1, { side = 1, u = 6.6, step = 40, on = () => true, lamp = 0 } = {}) {
  const { path } = W, far = path.endless ? 1e9 : path.length - 10, P = s => { const p = path.place(s, side * u, 0, {}); p.h = path.at(s, {}).h; return p; }, wx = (p, x) => [p.x + cos(p.h) * x - sin(p.h) * .14, p.z + sin(p.h) * x + cos(p.h) * .14];
  for (let i = Math.ceil(s0 / step); i * step < s1; i++) { const s = i * step; if (s > far || !on(s)) continue; const p = P(s), j = ((i % 6) + 6) % 6; B.stamp(pole(j === 2 ? 2 : j === 5 ? 1 : 0), at(p.x, p.y, p.z, 0, -p.h + (side < 0 ? PI : 0), 0));
    if (lamp && !(i % lamp)) { B.at(at(p.x, p.y, p.z, 0, -p.h, 0)); B.use(M.zinc, '#a9afb1').tube([[0, 7.7, 0, .035], [-side * .9, 8.15, 0, .032], [-side * 2.0, 8.3, 0, .028]], 7); B.use(M.zinc, '#c4c9cc').box(.6, .10, .24, -side * 2.25, 8.29, 0); B.use(M.glow, '#ffe9bd').box(.42, .03, .17, -side * 2.27, 8.23, 0); B.at(null); }
    if (!on(s + step) || s + step > far) { const e = wx(p, 0); wires.push([[e[0], p.y + 9.6, e[1]], [p.x + sin(p.h) * 3.4, path.place(s + 3.4, side * u, 0, {}).y, p.z - cos(p.h) * 3.4], .012]); continue; }   // the last one is held by a wire in the ground
    const q = P(s + step), k = side < 0 ? -1 : 1; for (const [x, y, sag, t] of [...LINES3, ...LOW]) { const [ax, az] = wx(p, x * k), [bx, bz] = wx(q, x * k); hang(wires, [ax, p.y + y, az], [bx, q.y + y, bz], sag, t, y > 8 ? 10 : 12); } }
}

// ---------- rails and walls
const WAVE = [[-.012, -.155], [.020, -.150], [.062, -.112], [.066, -.075], [.020, -.032], [.006, 0], [.020, .032], [.066, .075], [.062, .112], [.020, .150], [-.012, .155]];
const bend = W => (s, side) => { let k = 0; for (const a of [-10, 0, 10]) k = max(k, -W.path.curve(s + a) * side); return k > .0075; };
export function guardrail(W, B, s0, s1, { side = 1, on = bend(W) } = {}) {
  clean(W); const { path } = W, step = 2, far = path.endless ? 1e9 : path.finish - 14, o = {}, ok = s => s > 22 && s < far && on(s, side), S = WAVE.map(([x, y]) => [-side * x, y]);
  for (const { a, b, first, last } of runs(s0, s1, step, ok)) { const n = Math.round((b - a) / step); if (n < 1) continue; rail(W, side, a, b, RAIL, .82, .09);
    const ring = i => { const e = min(first ? i : 9, last ? n - i : 9), out = e === 0 ? .55 : e === 1 ? .16 : 0, p = path.place(a + i * step, side * (RAIL + out), e === 0 ? .42 : .60, o); return at(p.x, p.y, p.z, 0, -path.at(a + i * step, {}).h, 0); };
    B.use(M.zinc, '#cfd4d4', .2).pull(S, n, ring, step);
    for (let i = 0; i <= n; i++) { if (i === n && !last) continue; B.at(stand(W, a + i * step, side * (RAIL + .12))); B.use(M.wood, '#6d5745').box(.15, 1.25, .15, side * .17, .18, 0).box(.14, .34, .15, side * .02, .60, 0); if (i % 4 === 0) B.use(M.glow, '#ffb52e').box(.02, .10, .08, -side * .12, .76, 0); }
    // the end of it is painted yellow and black
    for (const [q, yes] of [[a, first], [b, last]]) if (yes) { B.at(stand(W, q, side * (RAIL + .5))); B.use(M.sign, '#e8b51c').box(.34, .34, .02, 0, .5, q === a ? .06 : -.06); B.use(M.sign, '#1b1b1e'); for (const k of [-1, 0, 1]) B.at(stand(W, q, side * (RAIL + .5)).multiply(at(k * .11, .5, q === a ? .075 : -.075, 0, 0, side * .7))).box(.05, .36 - abs(k) * .2, .006); }
    B.at(null); }
}
const lava = once(k => { const K = new Kit(), g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, v = new THREE.Vector3(), r = rng(90 + k), cuts = Array.from({ length: 9 }, () => [new THREE.Vector3(r() - .5, r() - .4, r() - .5).normalize(), .50 + .36 * r()]); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); for (const [n, d] of cuts) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .9); } P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i); if (v.y > .5) { v.y = .5; const l = Math.hypot(v.x, v.z) || 1, q = .866 / l; if (l < .05) v.set(.6, .5, .62); else v.set(v.x * q, .5, v.z * q); N.setXYZ(i, v.x, v.y, v.z); } } return K.add(g, '#5c5349', null, M.rock); });   // the stuff called rock grows moss wherever it looks up. lava by the sea has none
export function boulder(B, x, y, z, sx, sy, sz, turn, r, tint = null) { B.stamp(lava(r() * 6 | 0), at(x, y, z, (r() - .5) * .7, turn, (r() - .5) * .7, new THREE.Vector3(sx, sy, sz)), tint); }
export function lavaWall(W, B, sA, sB, u, { h = .9, side = 1, cap = 0, tint = '#6a5f57', s0, s1 } = {}) {
  const [a, b] = cut(sA, sB, { s0, s1 }), step = 2, n = Math.round((b - a) / step); if (n < 1) return; const first = a === sA, last = b >= sA + floor((sB - sA) / step) * step, ring = ringAt(W, side * u, 0), wide = .30, o = {};
  const S = [[-wide - .05, -.7], [-wide, h * .5], [-wide + .05, h], [wide - .05, h], [wide, h * .5], [wide + .05, -.7]]; B.use(M.stone, tint, .3).pull(S, n, i => ring(a + i * step), step);
  if (cap) B.use(M.concrete, '#b8b2a4').pull([[-.33, h - .03], [-.33, h + .05], [-.2, h + .13], [0, h + .16], [.2, h + .13], [.33, h + .05], [.33, h - .03]], n, i => ring(a + i * step), step);
  else for (let i = 0; i < n * step * 1.35; i++) { const s = a + i / 1.35 + hash(a + i, 1) * .5; if (s > b - .2) break; const p = W.path.place(s, side * u + (hash(a + i, 2) - .5) * .32, h - .02 + hash(a + i, 3) * .05, o), z = .15 + .13 * hash(a + i, 4), q = .85 + .5 * hash(a + i, 5); B.stamp(lava(i % 6), at(p.x, p.y, p.z, hash(a + i, 6), hash(a + i, 7) * 6, 0, new THREE.Vector3(z * 1.3, z * .8, z)), [q * 1.15, q * 1.05, q]); }
  for (const [q, yes, e] of [[a, first, 1], [b, last, -1]]) if (yes) { B.at(ring(q)); B.use(M.stone, tint, .3).box(wide * 2 + .16, h + .9, .5, 0, (h - .55) / 2, -e * .15); if (cap) B.use(M.concrete, '#b8b2a4').box(wide * 2 + .26, .12, .6, 0, h + .12, -e * .15); } B.at(null);
  if (u === WALL || u === RAIL) rail(W, side, a, b, u, h, .32);
}
export function parapet(W, B, sA, sB, { side = 1, style = 'stone', h = .72, s0, s1 } = {}) {
  const step = 2, [a, b] = cut(sA, sB, { s0, s1 }), n = Math.round((b - a) / step); if (n < 1) return; const ring = ringAt(W, side * RAIL, 0), at_ = i => ring(a + i * step), w = .21; rail(W, side, a, a + n * step, RAIL, h + .08, w + .03);
  if (style === 'stone') { B.use(M.stone, '#8d8071', .4).pull([[-w - .03, -.7], [-w, h], [w, h], [w + .03, -.7]], n, at_, step); B.use(M.concrete, '#d3ccbc').pull([[-w - .06, h - .02], [-w - .06, h + .09], [-w, h + .12], [w, h + .12], [w + .06, h + .09], [w + .06, h - .02]], n, at_, step); }
  else { const c = '#e6e2d6'; B.use(M.plaster, c).pull([[-w - .02, -.7], [-w - .02, .22], [w + .02, .22], [w + .02, -.7]], n, at_, step); B.pull([[-w, h - .16], [-w - .04, h], [-w + .02, h + .06], [w - .02, h + .06], [w + .04, h], [w, h - .16], [-w, h - .16]], n, at_, step); for (let i = 0; i < n * 2; i++) { B.at(ring(a + i + .5)); B.box(w * 1.7, h - .36, .52, 0, .22 + (h - .36) / 2, 0, 'rlfk'); } }
  // a heavier block every ten metres and at both ends
  for (let i = 0; i <= n; i++) { const s = a + i * step, end = s === sA || s >= sB - .01; if (!end && Math.round(s) % 10) continue; B.at(ring(s)); if (style === 'stone') { B.use(M.stone, '#87796a', .7).box(w * 2 + .16, h + 1, .62, 0, h / 2 - .42, 0); B.use(M.concrete, '#d3ccbc').box(w * 2 + .28, .13, .74, 0, h + .13, 0); } else B.use(M.plaster, '#e9e5da').box(w * 2 + .12, h + .85, .5, 0, h / 2 - .33, 0).box(w * 2 + .2, .08, .58, 0, h + .13, 0); } B.at(null);
}

// ---------- signs
const plate = (K, P, z, id, c) => { K.use(id, c); for (let i = 1; i < P.length - 1; i++) K.tri([...P[0], z], [...P[i], z], [...P[i + 1], z]); };
const poly = (P, k, x = 0, y = 0) => P.map(([a, b]) => [x + a * k, y + b * k]), DIA = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const post = (K, h, x = 0, wood = false) => wood ? K.use(M.wood, '#6d5745').box(.10, h + .6, .10, x, h / 2 - .3, -.07) : K.use(M.zinc, '#aeb4b5').box(.055, h + .6, .035, x, h / 2 - .3, -.03);
const arrow = (K, P, w, z, c) => { K.use(M.sign, c); for (let i = 0; i < P.length - 1; i++) { let [a, b] = P[i], [d, e] = P[i + 1], x = d - a, y = e - b; const l = Math.hypot(x, y); x *= w / 2 / l; y *= w / 2 / l; K.quad([a + y - x, b - x - y, z], [d + y + x * .5, e - x + y * .5, z], [d - y + x * .5, e + x + y * .5, z], [a - y - x, b + x - y, z]); } const [a, b] = P[P.length - 2], [d, e] = P[P.length - 1], l = Math.hypot(d - a, e - b), x = (d - a) / l * w, y = (e - b) / l * w; K.tri([d + y * 1.5, e - x * 1.5, z], [d + x * 1.9, e + y * 1.9, z], [d - y * 1.5, e + x * 1.5, z]); };
const signs = once((kind, word) => {
  const K = new Kit(), blk = '#17171a', yel = '#f3b90f', dia = (y = 2.05, k = .56) => { post(K, y + .3); K.use(M.zinc, '#9aa0a3'); plate(K, poly(DIA, k, 0, y), -.012, M.zinc, '#9aa0a3'); plate(K, poly(DIA, k, 0, y), 0, M.sign, blk); plate(K, poly(DIA, k * .945, 0, y), .003, M.sign, yel); return y; };
  const flip = kind.endsWith('-l') ? -1 : 1, base = kind.replace(/-[lr]$/, ''), panel = (w, h, y, c, edge = '#f2f2ee', back = '#9aa0a3') => { K.use(M.sign, edge).box(w, h, .014, 0, y, -.004); K.use(M.sign, c).box(w - .05, h - .05, .006, 0, y, .006); K.use(M.zinc, back).box(w, h, .006, 0, y, -.015); };
  if (base === 'street') { const t = word || 'KALANIANAʻOLE HWY', w = max(.9, [...t].length * .108 + .2); K.use(M.zinc, '#aeb4b5').tube([[0, -.5, 0, .035], [0, 2.72, 0, .035]], 8, true); panel(w, .25, 2.86, '#0d6a3c'); text(K, t, 0, 2.79, .012, .135); K.at(at(0, 0, 0, 0, PI)); text(K, t, 0, 2.79, .022, .135); K.at(null); }
  else if (base === 'curve' || base === 'turn') { const y = dia(); arrow(K, base === 'turn' ? [[-.13 * flip, y - .28], [-.13 * flip, y + .08], [.10 * flip, y + .08]] : [[-.06 * flip, y - .30], [-.07 * flip, y - .08], [.02 * flip, y + .10], [.09 * flip, y + .19]], .085, .008, blk); if (word) { K.use(M.sign, blk).box(.46, .46, .01, 0, y - .86, 0); K.use(M.sign, yel).box(.43, .43, .01, 0, y - .86, .003); text(K, word, 0, y - .86, .012, .17, { color: blk }); text(K, 'MPH', 0, y - 1.02, .012, .08, { color: blk }); } }
  else if (base === 'rocks') { const y = dia(); K.use(M.sign, blk); plate(K, [[-.30, y - .22], [.02, y - .22], [-.06, y - .02], [-.14, y + .06], [-.16, y + .20], [-.30, y + .02]], .008, M.sign, blk); for (const [x, q, r] of [[.02, .14, .055], [.10, -.0, .07], [.17, -.17, .06], [-.02, .26, .035]]) plate(K, Array.from({ length: 7 }, (_, i) => [x + cos(i * .9 + x * 9) * r, y + q + sin(i * .9 + x * 9) * r * .9]), .008, M.sign, blk); }
  else if (base === 'slippery') { const y = dia(); K.use(M.sign, blk).box(.20, .12, .004, 0, y + .15, .008).box(.28, .09, .004, 0, y + .06, .008); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const f = t => [s * .08 + sin(t * 5.2 + 1) * .05, y - .02 - t * .22], [a, b] = f(i / 6), [c, d] = f((i + 1) / 6); K.quad([a - .017, b, .008], [a + .017, b, .008], [c + .017, d, .008], [c - .017, d, .008]); } }
  else if (base === 'waves') { const y = dia(); text(K, 'HIGH', 0, y + .10, .008, .13, { color: blk }); text(K, 'SURF', 0, y - .10, .008, .13, { color: blk }); }
  else if (base === 'bump') { const y = dia(); text(K, 'BUMP', 0, y - .07, .008, .16, { color: blk }); }
  else if (base === 'crossing') { const y = dia(); plate(K, Array.from({ length: 10 }, (_, i) => [.02 + cos(i * .63) * .055, y + .24 + sin(i * .63) * .055]), .008, M.sign, blk); for (const [a, b, c, d, w] of [[0, .16, 0, -.03, .10], [0, -.02, -.10, -.26, .05], [0, -.02, .10, -.25, .05], [0, .13, -.13, .02, .04], [0, .13, .13, .04, .04]]) { const l = Math.hypot(c - a, d - b), x = (c - a) / l * w / 2, z = (d - b) / l * w / 2; K.quad([a + z, y + b - x, .008], [c + z, y + d - x, .008], [c - z, y + d + x, .008], [a - z, y + b + x, .008]); } }
  else if (base === 'nene') { const y = dia(); plate(K, Array.from({ length: 12 }, (_, i) => [-.04 + cos(i * .5236) * .17, y - .02 + sin(i * .5236) * .085]), .008, M.sign, blk); K.use(M.sign, blk).quad([.07, y - .02, .008], [.13, y + .02, .008], [.16, y + .20, .008], [.11, y + .20, .008]); plate(K, [[.10, y + .18], [.25, y + .20], [.17, y + .25], [.11, y + .25]], .008, M.sign, blk); K.box(.02, .13, .003, -.06, y - .15, .008).box(.02, .13, .003, .02, y - .15, .008); }
  else if (base.startsWith('speed')) { post(K, 2.35); panel(.62, .78, 2.05, '#f4f4f0', blk); text(K, 'SPEED', 0, 2.29, .014, .085, { color: blk }); text(K, 'LIMIT', 0, 2.17, .014, .085, { color: blk }); text(K, base.slice(5), 0, 1.76, .014, .33, { color: blk, bold: .16 }); }
  else if (base === 'park' || base === 'beach') { const t = (word || 'BEACH PARK').split('|'), w = max(1.7, Math.max(...t.map(q => [...q].length)) * .185 + .35), h = .34 + t.length * .30; for (const x of [-w / 2 + .12, w / 2 - .12]) K.use(M.wood, '#5b4433').box(.15, 1.5 + h, .15, x, .35 + h / 2, -.05); K.use(M.wood, '#6b4a30').box(w, h, .07, 0, 1.0 + h / 2 - .1, 0); K.use(M.wood, '#56391f').box(w + .08, .06, .10, 0, .9 + h, 0); t.forEach((q, i) => text(K, q, 0, .9 + h - .32 - i * .30, .04, i ? .15 : .19, { color: '#f2e7c4' })); }
  else if (base === 'tsunami') { post(K, 2.45); panel(.62, .86, 2.05, '#1d5fae'); K.use(M.sign, '#f4f6f6'); const y = 2.20; const c = Array.from({ length: 9 }, (_, i) => { const a = PI * (1.05 - i / 8 * 1.25); return [-.02 + cos(a) * .17, y - .02 + sin(a) * .16]; }), q = Array.from({ length: 9 }, (_, i) => { const a = PI * (1.05 - i / 8 * 1.25); return [.01 + cos(a) * .105, y - .04 + sin(a) * .09]; }); for (let i = 0; i < 8; i++) K.quad([...q[i], .012], [...q[i + 1], .012], [...c[i + 1], .012], [...c[i], .012]); K.quad([-.24, y - .16, .012], [.24, y - .16, .012], [.24, y - .10, .012], [-.24, y - .06, .012]); text(K, 'TSUNAMI', 0, 1.88, .012, .085); text(K, 'EVACUATION', 0, 1.77, .012, .056); text(K, 'ZONE', 0, 1.67, .012, .065); }
  else if (base === 'route') { post(K, 2.35); panel(.60, .60, 2.05, '#f4f4f0', blk); text(K, 'HAWAIʻI', 0, 2.19, .012, .062, { color: blk }); text(K, word || '72', 0, 1.88, .012, .24, { color: blk, bold: .15 }); }
  else if (base === 'stop') { post(K, 2.35); const O = Array.from({ length: 8 }, (_, i) => [cos((i + .5) * PI / 4), sin((i + .5) * PI / 4)]); plate(K, poly(O, .40, 0, 2.1), -.002, M.sign, '#f4f4f0'); plate(K, poly(O, .375, 0, 2.1), .002, M.sign, '#c3211d'); text(K, 'STOP', 0, 2.0, .008, .20); }
  return K; });
export function sign(B, T, kind, word = '') { B.stamp(signs(kind, word), T); }

// ---------- the land under and over a road that does not lie on it
const NEAR = 5.5, SILL = 7.5;
// a hill for a tunnel: metres to add to rise(s, u). steep cuts on both sides of the portals, easy slopes further out
export function ridge(s, u, sA, sB, high = 13) {
  const a = abs(u); if (a <= NEAR || s < sA - 34 || s > sB + 34) return 0; const w = sst(8.5, 17, a), d = min(s - sA, sB - s), near = SILL * clamp(d / 2) + (high - SILL) * sst(2, min(28, (sB - sA) / 2), d), far = high * sst(-30, min(26, (sB - sA) / 2), d);
  return mix(near, far, w) * sst(5.5, 7.5, a) + (a > 7.5 ? .9 * sin(s * .31 + u * .5) * sin(u * .42 + s * .07) * sst(-20, 10, d) * w : 0);
}
// a ravine for a bridge
export function gulch(s, u, sA, sB, deep = 9) { const a = abs(u); if (a <= NEAR || s <= sA || s >= sB) return 0; const t = min(s - sA, sB - s), L = min(deep * 1.05, (sB - sA) * .42); return -deep * sst(0, L, t) * sst(5.5, 6.3, a) * (1 - .10 * sin(u * .3 + s * .2)); }
// a net of land from s to s and from u to u. h(s, u): height above the road's middle
function sheet(path, S, Us, h, z, push = 0) {
  const P = [], N = [], R = [], I = [], o = {}, n = Us.length, a = new THREE.Vector3(), b = new THREE.Vector3(), pt = (s, u, v) => { path.at(s, o); return v.set(o.x + cos(o.h) * u, o.y + h(s, u), o.z + sin(o.h) * u); }, q = new THREE.Vector3();
  for (const s of S) for (const u of Us) { pt(s, u, q); P.push(q.x, q.y, q.z); R.push(u + (u < 0 ? -push : push), s - z); pt(s, u + .3, a).sub(q); pt(s + .4, u, b).sub(q); a.cross(b).normalize(); if (a.y < 0) a.negate(); N.push(a.x, a.y, a.z); }
  for (let r = 0; r < S.length - 1; r++) for (let c = 0; c < n - 1; c++) { const k = r * n + c; I.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
const steps = (a, b, d) => { const n = max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
export function mow(W, G, sA, sB, u, u0 = -u) {
  const g = G.userData.grass; if (!g?.attributes.aAt) return; const A = g.attributes.aAt, H = g.attributes.aHow, p = W.path.at((sA + sB) / 2, {}), R = (sB - sA) / 2 + u + 6; for (let i = 0; i < A.count; i++) { const x = A.array[i * 4], z = A.array[i * 4 + 2]; if (Math.hypot(x - p.x, z - p.z) > R) continue; const q = W.path.near(x, z, (sA + sB) / 2); if (q.s > sA && q.s < sB && q.u < u && q.u > u0) { H.array[i * 4 + 2] = 0; A.array[i * 4 + 1] -= 30; } } A.needsUpdate = H.needsUpdate = true;
}
// takes the land away close to the road, so that one can look under a bridge
function open(W, G, sA, sB, z, lim = 6.31) { for (const m of G.children) { if (m.material !== W.landMat || m.userData.own) continue; const g = m.geometry, R = g.attributes.aR.array, I = g.index.array, J = []; for (let i = 0; i < I.length; i += 3) { let out = true; for (let k = 0; k < 3; k++) { const u = abs(R[I[i + k] * 2]), s = R[I[i + k] * 2 + 1] + z; if (u > lim || s < sA - .01 || s > sB + .01) { out = false; break; } } if (!out) J.push(I[i], I[i + 1], I[i + 2]); } if (J.length < I.length) g.setIndex(J); } }

// darkness that lies on the road inside a tunnel, and lamps that burn by day
const DARK_V = 'attribute float aK;varying float vK;varying vec3 vW;void main(){vK=aK;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const gloom = W => { if (!W.gloom) { W.gloom = mat({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -3, vertexShader: DARK_V, fragmentShader: COMMON_F + 'varying float vK;varying vec3 vW;void main(){clipAt(vW);gl_FragColor=vec4(.012,.014,.022,vK);}' }); W.mats.push(W.gloom); } return W.gloom; };
const bulb = W => { if (!W.bulb) { W.bulb = mat({ vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: COMMON_F + 'varying vec3 vW;void main(){clipAt(vW);gl_FragColor=vec4(haze(vec3(1.,.93,.74),vW),1.);}' }); W.mats.push(W.bulb); } return W.bulb; };
const flatGeo = (P, I, K) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (K) g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeBoundingSphere(); return g; };

// ---------- tunnel
const HW = 5.36, CROWN = 6.7;
const ARCH = (() => { const S = [[HW, -.3], [HW, 1.6], [HW, 3.0]]; for (let i = 1; i <= 15; i++) { const a = i / 16 * PI; S.push([cos(a) * HW, 3.0 + sin(a) * (CROWN - 3.0)]); } S.push([-HW, 3.0], [-HW, 1.6], [-HW, -.3]); return S; })();
export function tunnel(W, G, B, sA, sB, { style = 'concrete', name = '', s0, s1, z = 0 } = {}) {
  const [a, b] = cut(sA, sB, { s0, s1 }); if (b <= a) return; const { path } = W, wild = style === 'lava', ring = ringAt(W, 0, 0), LAMP = wild ? 18 : 12, o = {};
  mow(W, G, a, b, 9.2); for (const side of [-1, 1]) rail(W, side, a, b, RAIL, 5, .3);
  // how much daylight still gets in, and what the lamps add
  const day = s => { const d = min(s - sA, sB - s); return .26 + .74 * Math.exp(-max(0, d) / 10); }, lamp = s => { const m = ((s - sA - 6) % LAMP + LAMP) % LAMP, d = min(m, LAMP - m); return Math.exp(-d * d / 9); };
  // the lining
  { const S = ARCH, m = S.length, L = steps(a, b, wild ? 1.5 : 1), k0 = B.count, base = hex(wild ? '#6d625a' : '#c9c3b4'); B.use(wild ? M.rock : M.concrete, '#ffffff');
    const bump = (s, j) => clamp(.02 + .34 * hash(Math.round(s * 2), j) + .22 * (1 + sin(s * .8 + j)), 0, .72) * clamp(min(s - sA, sB - s) / 3); let row = 0; for (const s of L) { B.at(ring(s)); const l = day(s), g = lamp(s), rib = !wild && s > sA + 1 && s < sB - 1 && Math.round(s - sA) % 6 === 0 ? .16 : 0; for (let j = 0; j < m; j++) { const [x, y] = S[j], hy = y - 2.4, d = Math.hypot(x, hy), f = 1 - (wild ? bump(s, j) : rib) / d, up = clamp((y - 2.5) / 4), c = l + (1 - l) * g * mix(.35, 1.1, up); B.col = [base.r * c, base.g * c * mix(1, .93, g * (1 - l)), base.b * c * mix(1, .80, g * (1 - l))]; B.vert(x * f, y > 2 ? 2.4 + hy * f : y, 0, -x / d, -hy / d, 0, j * .9, s - sA); } row++; }
    for (let i = 0; i < row - 1; i++) for (let j = 0; j < m - 1; j++) { const q = k0 + i * m + j; B.i.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); } B.at(null); }
  // a kerb along both walls
  for (const side of [-1, 1]) { const L = steps(a, b, 2), k0 = B.count, S = [[4.46, -.12], [4.46, .13], [5.5, .16]]; B.use(M.concrete, '#fff'); for (const s of L) { B.at(ring(s)); const c = day(s) + .25 * lamp(s) * (1 - day(s)); B.col = [.70 * c, .67 * c, .61 * c]; for (let j = 0; j < 3; j++) B.vert(side * S[j][0], S[j][1], 0, j ? 0 : -side, j ? 1 : 0, 0, s, j); } for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < 2; j++) { const q = k0 + i * 3 + j; B.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } B.at(null); }
  // the dark on the road
  { const P = [], K = [], I = [], L = steps(a, b, 2), C = [-4.48, -2, 0, 2, 4.48], n = C.length; for (const s of L) { const l = day(s), g = lamp(s); for (const u of C) { path.place(s, u, .012, o); P.push(o.x, o.y, o.z); K.push(clamp((1 - l) * (.72 - .50 * g * (1 - abs(u) / 7)))); } } for (let r = 0; r < L.length - 1; r++) for (let c = 0; c < n - 1; c++) { const k = r * n + c; I.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); } const m = new THREE.Mesh(flatGeo(P, I, K), gloom(W)); m.renderOrder = 18; m.userData.fine = 1; G.add(m); }
  // lamps
  { const P = [], I = [], e = new THREE.Vector3(); for (let s = sA + 6; s < sB - 2; s += LAMP) { if (s < a || s >= b) continue; const T = ring(s); for (const x of wild ? [0] : [-2.5, 2.5]) { const y = 3 + Math.sqrt(1 - (x / HW) ** 2) * (CROWN - 3) - (wild ? .62 : .20); B.at(T).use(M.zinc, '#6d7174').box(.42, .12, 1.5, x, y + .08, 0); const k = P.length / 3; for (const [q, w] of [[-.16, .68], [.16, .68], [.16, -.68], [-.16, -.68]]) { e.set(x + q, y, w).applyMatrix4(T); P.push(e.x, e.y, e.z); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } } B.at(null); if (P.length) { const m = new THREE.Mesh(flatGeo(P, I), bulb(W)); m.userData.fine = 1; G.add(m); } }
  // the hill above
  { const Us = [-9, -7.4, -5.6, -3.6, -1.8, 0, 1.8, 3.6, 5.6, 7.4, 9], top = (s, u) => { const q = clamp(s, sA + 1.99, sB - 1.99), l = path.rise(q, -9.01), r = path.rise(q, 9.01), t = (u + 9) / 18; return max(CROWN + .55, mix(l, r, t) + .35 * sin(PI * t) + .03); }; const g = sheet(path, steps(a, b, 2), Us, top, z, 8), m = new THREE.Mesh(g, W.landMat); m.userData.own = 1; G.add(m, caster(g, W.plain)); }
  // portals
  for (const [s, dir] of [[sA, 1], [sB, -1]]) { if (s < (s0 ?? -1e9) || s >= (s1 ?? 1e9)) continue; const T = ring(s); if (dir < 0) T.multiply(at(0, 0, 0, 0, PI, 0)); B.at(T);
    const X = wild ? 9.8 : 9.4, Y = wild ? 9.0 : 8.5, S = ARCH, out = ([x, y]) => { const hy = y - 2.4, k = min(X / max(abs(x), 1e-6), hy > 0 ? (Y - 2.4) / hy : 1e9); return y < .5 ? [Math.sign(x) * X, -.9] : [x * k, 2.4 + hy * k]; };
    if (!wild) { B.use(M.concrete, '#c8c1af'); for (let j = 0; j < S.length - 1; j++) { const p = S[j], q = S[j + 1], P = out(p), Q = out(q), v = (c, d) => B.vert(c[0], c[1], d, 0, 0, 1, c[0], c[1]), k = B.count; v(p, .25); v(P, .25); v(Q, .25); v(q, .25); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      for (const x of [-1, 1]) B.box(.02, Y + .9, 2.6, x * X, Y / 2 - .45, -1.05, 'rl').box(1.1, Y + .5, .5, x * (X - 1.6), Y / 2 - .25, .45); B.use(M.concrete, '#d6d0bf').box(X * 2 + .5, .42, 1.0, 0, Y + .1, .12).box(X * 2 + .1, .18, .7, 0, Y - .75, .2);
      // the ring of the arch
      B.use(M.concrete, '#dcd6c6'); for (let j = 1; j < S.length - 1; j++) { const [x, y] = S[j - 1], [x2, y2] = S[j], f = 1.115, g = p => [p[0] * f, 2.4 + (p[1] - 2.4) * f], P = [x, y], Q = [x2, y2], P2 = y < 2.5 ? [x * f, y] : g(P), Q2 = y2 < 2.5 ? [x2 * f, y2] : g(Q); B.quad([...P, .55], [...P2, .55], [...Q2, .55], [...Q, .55]).quad([...P2, .55], [...P2, .2], [...Q2, .2], [...Q2, .55]).quad([...P, 0], [...P, .55], [...Q, .55], [...Q, 0]); }
      if (name) { B.use(M.concrete, '#e4dfd0').box([...name].length * .52 + 1, .95, .12, 0, 7.55, .30); text(B, name, 0, 7.32, .37, .46, { color: '#4b4a45', id: M.paint }); } }
    else { const r = rng(sA * 7 + dir), n = S.length, rows = 5, k0 = B.count; B.use(M.rock, '#675b52'); for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) { const p = S[j], P = out(p), t = i / rows, c = .9 + .4 * hash(i, j); B.col = [.34 * c, .29 * c, .26 * c]; const edge = i === rows || !i ? 0 : 1; B.vert(mix(p[0], P[0], t) + (r() - .5) * .7 * edge, mix(p[1], P[1], t) + (r() - .5) * .7 * edge, i === rows ? -1.9 : i ? .35 + r() * 1.3 - t * 1.4 : -.05, p[0] * -.05, .25, 1, j, i); } for (let i = 0; i < rows; i++) for (let j = 0; j < n - 1; j++) { const q = k0 + i * n + j; B.i.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
      B.at(null); for (let i = 0; i < 30; i++) { const h = (i + r()) / 30 * PI, x = cos(h) * (8.6 + r() * 1.6), y = max(-.1, 1 + sin(h) * (7.5 + r() * .9)), v = new THREE.Vector3(x, y, -.7 + r() * .5).applyMatrix4(T), c = .75 + .4 * r(), w = .8 + r() * 1.1; boulder(B, v.x, v.y, v.z, w * 1.3, w * .8, w * .9, r() * 6, r, [c * .74, c * .68, c * .62]); } }
    B.at(null); }
}

// ---------- bridge
export function bridge(W, G, B, sA, sB, { style = 'concrete', s0, s1, z = 0, h = .95, paint } = {}) {
  const [a, b] = cut(sA, sB, { s0, s1 }); if (b <= a) return; const { path } = W, ring = ringAt(W, 0, 0), step = 2, n = Math.round((b - a) / step), R = i => ring(a + i * step), low = (s, u) => path.rise(s, u) , EDGE = 5.95, o = {};
  open(W, G, sA, sB, z); mow(W, G, a, b, 6.35); for (const side of [-1, 1]) rail(W, side, a, b, RAIL, style === 'rainbow' ? 1.0 : h + .1, .2);
  // the bottom of the ravine under the road
  { const top = (s, u) => mix(low(s, -6.35), low(s, 6.35), (u + 6.31) / 12.62), g = sheet(path, steps(a, b, 2), [-6.31, -4, -2, 0, 2, 4, 6.31], top, z, 6), m = new THREE.Mesh(g, W.landMat); m.userData.own = 1; G.add(m); }
  const col = paint || (style === 'steel' ? '#5e7d6c' : style === 'wood' ? '#6d5644' : '#dedacd'), con = '#bdb7a8';
  // walkway, edge and underside
  for (const side of [-1, 1]) B.use(style === 'wood' ? M.wood : M.concrete, style === 'wood' ? '#7d6752' : con).pull([[4.42, -.10], [4.42, .12], [EDGE, .14], [EDGE + .06, .10], [EDGE + .06, -.55], [EDGE - .25, -.62], [EDGE - .3, -.9], [0, -.9]].map(([x, y]) => [side * x, y]), n, R, step);
  for (const x of [-3.6, 0, 3.6]) B.use(style === 'steel' ? M.paint : style === 'wood' ? M.wood : M.concrete, style === 'concrete' || style === 'rainbow' ? '#aaa494' : col).pull([[x - .22, -.88], [x - .22, -1.75], [x + .22, -1.75], [x + .22, -.88]], n, R, step);
  if (style === 'concrete' || style === 'rainbow') { const w = .16; for (const side of [-1, 1]) { const x = side * RAIL; B.use(M.plaster, col).pull([[x - w - .02, .1], [x - w - .02, .30], [x + w + .02, .30], [x + w + .02, .1]], n, R, step); B.pull([[x - w, h - .16], [x - w - .05, h - .02], [x - w, h + .06], [x + w, h + .06], [x + w + .05, h - .02], [x + w, h - .16], [x - w, h - .16]], n, R, step); for (let i = 0; i < n * 3; i++) { B.at(ring(a + (i + .5) * step / 3)); B.use(M.plaster, col).box(w * 1.5, h - .42, .30, x, .30 + (h - .42) / 2, 0, 'rlfk'); } } }
  if (style === 'steel') for (const side of [-1, 1]) { const x = side * RAIL; for (const y of [.42, .68, .98]) B.use(M.paint, col).pull([[x - .05, y - .05], [x - .05, y + .05], [x + .05, y + .05], [x + .05, y - .05], [x - .05, y - .05]], n, R, step); for (let i = 0; i <= n; i++) { B.at(R(i)); B.use(M.paint, col).box(.09, 1.3, .14, x + side * .08, .45, 0); } }
  if (style === 'wood') for (const side of [-1, 1]) { const x = side * RAIL; B.use(M.wood, col).pull([[x - .07, .50], [x - .07, .68], [x + .07, .68], [x + .07, .50], [x - .07, .50]], n, R, step); B.pull([[x - .16, .94], [x - .16, 1.02], [x + .16, 1.02], [x + .16, .94], [x - .16, .94]], n, R, step); for (let i = 0; i <= n; i++) { B.at(R(i)); B.use(M.wood, '#5f4a3a').box(.18, 1.9, .18, x + side * .12, .1, 0); } }
  B.at(null);
  // pillars at the ends
  for (const s of [sA, sB]) if (s >= (s0 ?? -1e9) && s < (s1 ?? 1e9)) for (const side of [-1, 1]) { B.at(ring(s)); if (style === 'wood' || style === 'steel') B.use(M.concrete, con).box(.5, 1.9, .7, side * RAIL, .2, 0); else B.use(M.plaster, col).box(.62, 2.4, .9, side * RAIL, .1, 0).box(.78, .14, 1.06, side * RAIL, 1.36, 0); B.use(M.concrete, con).box(1.2, 4, 1, side * 5.4, -2.2, 0); B.at(null); }
  // piers
  const len = sB - sA, k = max(1, Math.round(len / 14)); for (let i = 1; i < k; i++) { const s = sA + len * i / k; if (s < a || s >= b) continue; const d = -low(s, 6.35), T = ring(s); B.at(T); if (style === 'wood') { for (const x of [-4.6, -1.6, 1.6, 4.6]) B.use(M.bark, '#5e4b3c').tube([[x * 1.12, -d - 1, 0, .22], [x, -1.7, 0, .2]], 8); B.use(M.wood, '#5e4b3c').box(10.4, .34, .34, 0, -1.9, 0); for (const q of [-1, 1]) B.at(T.clone().multiply(at(0, -d / 2 - .9, q * .24, 0, 0, q * .5))).box(9, .22, .08); } else { B.use(M.concrete, '#b1ab9c').box(10.6, .8, 1.2, 0, -2.1, 0); for (const x of [-3.6, 3.6]) B.tube([[x, -d - 1, 0, .62], [x, -2.4, 0, .55]], 14); } } B.at(null);
  // twin white arches over the road, as at the old bridge of Haleʻiwa: two spans, on both sides
  if (style === 'rainbow') { const span = len / 2, H = 5.6; for (const side of [-1, 1]) for (let q = 0; q < 2; q++) { const c0 = sA + span * q + .8, L = span - 1.6, N = 22, x = side * 6.45, y = t => 4 * H * t * (1 - t) - .1, k0 = B.count; if (c0 + L < a || c0 > b) continue; const W2 = .36, T2 = t => mix(.62, .42, sin(PI * t)); B.use(M.plaster, col); let row = 0;
      for (let i = 0; i <= N; i++) { const t = i / N, s = c0 + L * t, sl = 4 * H * (1 - 2 * t) / L, l = Math.hypot(1, sl), ny = 1 / l, nz = sl / l; if (s < a - .01 && (i === N || c0 + L * (i + 1) / N < a)) continue; if (s > b && c0 + L * (i - 1) / N > b) break; B.at(ring(s)); const f = T2(t); for (const [dx, d, nx, up] of [[-W2, -f, -1, 0], [-W2, f, -1, 0], [-W2, f, 0, 1], [W2, f, 0, 1], [W2, f, 1, 0], [W2, -f, 1, 0], [W2, -f, 0, -1], [-W2, -f, 0, -1]]) B.vert(x + dx, y(t) + d * ny, d * nz, nx, up * ny, up * nz, dx + d, s - c0); row++; }
      for (let i = 0; i < row - 1; i++) for (let j = 0; j < 8; j += 2) { const e = k0 + i * 8 + j; B.i.push(e, e + 1, e + 8, e + 1, e + 9, e + 8); }
      for (let i = 1; i < 8; i++) { const t = i / 8, s = c0 + L * t; if (s < a || s >= b) continue; B.at(ring(s)); B.box(.34, y(t) + .1, .40, x, y(t) / 2 - .1, 0, 'rlfk'); } }
    B.at(null); }
}

// ---------- something that crosses above
export function overpass(W, G, B, s, { style = 'road', name = '', turn = 0 } = {}) {
  const T = stand(W, s, 0, turn, 0), y = 5.75, foot = style === 'foot', L = foot ? 17 : 44, w = foot ? 1.5 : 5.2, con = '#c3bdae', drop = u => -W.path.rise(s, u); B.at(T);
  B.use(M.concrete, con).box(L, foot ? .42 : .55, w * 2, 0, y + (foot ? .21 : .28), 0); if (!foot) for (const z of [-3.6, -1.2, 1.2, 3.6]) B.box(L, .0 + .5, .5, 0, y + .02, z);
  if (foot) { for (const z of [-1, 1]) { B.use(M.zinc, '#8f979a'); for (const q of [.55, 1.0, 1.45]) B.box(L, .05, .05, 0, y + .42 + q, z * w); for (let x = -L / 2; x <= L / 2 + .01; x += L / 14) B.box(.06, 1.5, .06, x, y + 1.15, z * w); } for (const x of [-7.4, 7.4]) { B.use(M.concrete, con).box(.8, y + 3, 1.3, x, (y - 3) / 2, 0); for (let i = 0; i < 19; i++) B.box(1.4, .5, .36, x * 1.13 , y + .2 - i * .32, -Math.sign(x) * (w + .2 + i * .33)); } }
  else { for (const z of [-1, 1]) { B.use(M.concrete, '#d2ccbd').box(L, .95, .28, 0, y + 1.0, z * w); B.use(M.zinc, '#a9b0b2').box(L, .08, .08, 0, y + 1.62, z * w); } B.use(M.concrete, con); for (const x of [-7.2, 7.2]) for (const z of [-3, 3]) B.tube([[x, -4, z, .5], [x, y, z, .5]], 14); for (const x of [-7.2, 7.2]) B.box(1.2, .8, 9.4, x, y - .35, 0); }
  if (name) for (const [z, r] of [[w + .15, 0], [-w - .15, PI]]) { B.at(T.clone().multiply(at(0, y + (foot ? 1.0 : 1.0), z, 0, r, 0))); const l = [...name].length * .42 + .7; B.use(M.sign, '#0d6a3c').box(l, .9, .05); text(B, name, 0, -.2, .03, .42); } B.at(null);
}
// ---------- where the tunnels, bridges, beaches of a land are. race: a list of { k: kind, a, b: from and to, ... }. wild(n, h): the same for kilometre n of a road without an end (metres from n * 1000, keep between 50 and 930: a gate stands at its end), h(i): chance number i, 0 to 1
//   const plan = new Plan([...], (n, h) => [...]);  plan.of(path, s) -> all that is near metre s;  plan.on(path, s, 'tunnel', pad = 0) -> the one s lies in, or undefined
export class Plan {
  constructor(race, wild) { this.race = race; this.wild = wild; this.m = new Map(); this.seed = null; }
  of(path, s) { if (!path.endless) return this.race; if (this.seed !== path.seed) { this.m.clear(); this.seed = path.seed; } const n = floor(s / 1000); let L = this.m.get(n); if (!L) this.m.set(n, L = n < 0 ? [] : this.wild(n, i => hash(n + (path.seed % 9973) * .618, i)).map(q => ({ ...q, a: q.a + n * 1000, b: q.b + n * 1000 }))); return L; }
  on(path, s, k, pad = 0) { for (const q of this.of(path, s)) if (q.k === k && s > q.a - pad && s < q.b + pad) return q; }
}
// how much of a stretch a..b holds at s: 1 inside, falling to 0 over `soft` metres outside of it
export const within = (s, a, b, soft) => sst(a - soft, a, s) * sst(b + soft, b, s);
// takes away the grass wherever keep(s, u) says less than chance
export function weed(W, G, s0, s1, keep) {
  const g = G.userData.grass; if (!g?.attributes.aAt) return; const A = g.attributes.aAt, H = g.attributes.aHow, a = A.array, h = H.array, mid = (s0 + s1) / 2; let k = 0;
  for (let i = 0; i < A.count; i++) { const q = W.path.near(a[i * 4], a[i * 4 + 2], mid), w = keep(q.s, q.u); if (w < 1 && w <= hash(i, 3)) continue; if (k !== i) for (let j = 0; j < 4; j++) { a[k * 4 + j] = a[i * 4 + j]; h[k * 4 + j] = h[i * 4 + j]; } k++; }
  g.userData.all = k; g.instanceCount = k; A.needsUpdate = H.needsUpdate = true;
}
