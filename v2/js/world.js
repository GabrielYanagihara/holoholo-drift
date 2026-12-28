// The land the road runs through: asphalt under rainwater, grass banks, poles and wires, rails, signs and the finish gate.
import { dress } from './rain.js';
import { THREE, at, rng, clamp, sin, abs, max, min, floor, PI } from './common.js';
import { RHW, START, GATE, SPAN, HEAP } from './path.js';
import { roadMat, landMat } from './ground.js';
import { caster, castMat, around } from './light.js';
import { Kit, kitMat } from './kit.js';
import { leafMats, grow, thinGreen, TALL } from './trees.js';
import { TRUNK as OURS } from './plants.js';
import { grassMat, sow, thin } from './grass.js';
import { wireMat, wireGeo } from './wires.js';
import { furnish } from './roadside.js';
import { settle } from './houses.js';
const TRUNK = { tree: .034, pine: .030, ...OURS };   // how thick a trunk is, for one metre of height
// ---------- planting by data. a land lists what grows there: flora: [{ k: kind, n: how many on 100 m, u: [from, to] metres from the middle of the road, side: -1 left, 1 right, 0 both, h: [from, to] metres high,
// wide: 1, clump: 0 (each for itself) to 1 (thickets), near: 1 (more than 1: thicker towards the road), row: metres from plant to plant instead of n, c: which of the kind's colours, when: (s, path, u) => true }, ...]
const moaned = new Set();
function* sowFlora(path, C, s0, s1, r, put) {
  const len = s1 - s0, edge = path.half + .9;
  for (const f of C.flora) {
    if (!(f.k in TALL)) { if (!moaned.has(f.k)) { moaned.add(f.k); console.warn(`flora: nobody knows a plant called '${f.k}' (${C.id})`); } continue; }
    const [u0, u1] = f.u || [7, 30], [h0, h1] = f.h || [TALL[f.k] * .8, TALL[f.k] * 1.2], wide = f.wide ?? 1, clump = f.clump ?? 0, more = f.c === undefined ? null : { c: f.c };
    const one = (s, side, d) => { const h = h0 + (h1 - h0) * r(), w = wide * (.85 + .3 * r()), u = side * max(edge, d); if (s < s0 || s >= s1 || f.when && !f.when(s, path, u)) return; put(f.k, s, u, h, w, more); }, out = () => u0 + (u1 - u0) * Math.pow(r(), f.near || 1);
    if (f.row) { for (const side of f.side ? [f.side] : [-1, 1]) for (let s = Math.ceil(s0 / f.row) * f.row; s < s1; s += f.row) one(s + (r() - .5) * .08 * f.row, side, out()); yield; continue; }
    const c = f.n * len / 100; let n = floor(c) + (r() < c % 1 ? 1 : 0), k = 0;
    while (n > 0) { // a company: its middle, and those who stand around it
      const side = f.side || (r() < .5 ? -1 : 1), s = s0 + r() * len, d = out(), m = min(n, 1 + floor(clump * (3 + 9 * r()))), R = (h0 + h1) * .5 * (.35 + .22 * Math.sqrt(m)) * wide; n -= m;
      for (let i = 0; i < m; i++) { one(i ? clamp(s + (r() + r() - 1) * R * 1.7, s0, s1 - .01) : s, side, i ? clamp(d + (r() + r() - 1) * R, u0, u1) : d); if (++k % 40 === 0) yield; }
    }
  }
}
const CH = 100;     // the land is cut into pieces this long, and only those near the rider are drawn
// on a road without an end the brush strokes along the asphalt are counted anew at every measuring point. the seam lies under a gate, and the dashes run on across it
const zero = s => floor(max(0, floor(s / SPAN)) * SPAN / 5.2) * 5.2;

function strip(path, s0, s1, ds, cols, side, z = 0, lift = null) {
  const P = [], N = [], R = [], I = [], rows = Math.round((s1 - s0) / ds) + 1, n = cols.length, o = {}, a = new THREE.Vector3(), b = new THREE.Vector3(), q = {};
  for (let r = 0; r < rows; r++) { const s = s0 + r * ds, lim = side ? path.reach(s, side) : 99; for (let c = 0; c < n; c++) {
    let u = cols[c]; if (side) u = side * min(u, max(lim, RHW + .45 + c * .05)); path.place(s, u, lift ? lift(s, u) : 0, o); P.push(o.x, o.y, o.z); R.push(u, s - z);
    path.place(s, u + (lift ? .08 : .3), lift ? lift(s, u + .08) : 0, q); a.set(q.x - o.x, q.y - o.y, q.z - o.z); path.place(s + .4, u, lift ? lift(s + .4, u) : 0, q); b.set(q.x - o.x, q.y - o.y, q.z - o.z); a.cross(b).normalize(); if (a.y < 0) a.negate(); N.push(a.x, a.y, a.z); } }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < n - 1; c++) { const k = r * n + c; I.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
export class World {
  constructor(R, path, C, sheet, mirror, res, lite, L) {
    this.path = path; this.C = C; this.group = new THREE.Group(); this.noMirror = new THREE.Group(); this.group.add(this.noMirror); this.chunks = []; this.flat = [];
    this.lite = Kit.rough = lite; this.roadMat = roadMat(C, L, mirror, res, path.finish, lite); this.landMat = landMat(C, L); this.leaf = leafMats(C, sheet, lite); this.kit = kitMat(C, L); this.wire = wireMat(); this.grass = grassMat(C, lite); this.plain = castMat(); this.ground = { value: new THREE.Vector4(0, 1, 0, 0) };
    this.mats = [this.roadMat, this.landMat, this.leaf.seen, this.leaf.cast, this.leaf.frond.seen, this.leaf.frond.cast, this.kit, this.wire.seen, this.wire.cast, this.grass, this.plain];
    if (path.endless) return; const r = rng(C.seed + 100); for (let s0 = -50; s0 < path.length - CH; s0 += CH) { const it = this.piece(s0, r); let q; do q = it.next(); while (!q.done); this.group.add(q.value); this.chunks.push({ s0, s1: s0 + CH, G: q.value }); }
  }
  // one piece of land and everything that stands on it. it is made in a few strokes, so that on a road without an end no single picture has to wait for all of them
  *piece(s0, r, z = 0) {
    const { path, C, lite } = this, P = C.props, dusk = P.city > 0;
    const roadCols = [-4.35, -RHW, -2.6, -1.3, 0, 1.3, 2.6, RHW, 4.35], landCols = [4.35, 4.6, 4.95, 5.5, 6.3, 7.5, 9, 11, 14, 18, 23, 30, 40, 54, 70];
    const s1 = s0 + CH, G = new THREE.Group(), o = {}, a = {}, b = {}, road = new THREE.Mesh(strip(path, s0, s1, 2, roadCols, 0, z), this.roadMat); road.renderOrder = 10; G.add(road); road.userData.road = 1;
    for (const side of [-1, 1]) { const m = new THREE.Mesh(strip(path, s0, s1, 2, landCols, side, z), this.landMat); G.add(m); yield; }
    if (C.snow) for (const side of [-1, 1]) { G.add(new THREE.Mesh(strip(path, s0, s1, 1, [4.22, 4.36, 4.55, 4.8, 5.05, 5.35, 5.75, 6.3], side, z, HEAP), this.landMat)); yield; }
    const g = yield* sow(path, C, s0, CH, rng(r() * 1e9), lite); if (g) { const tm = new THREE.Mesh(around(g, 'aAt', 2), this.grass); tm.userData.fine = 1; G.add(tm); G.userData.grass = g; } yield;
    // where houses stand, nothing else may grow
    const B = new Kit(), W = [], built = (C.settle || settle)(this, B, W, s0, s1, r), free = (s, u, m) => built.every(b => abs(s - b.s) > b.w + m || abs(u - b.u) > b.d + m); G.userData.built = built; yield;
    // plants
    const list = [], solid = G.userData.solid = [], put = (kind, s, u, size, wide = 1, more = null) => { if (abs(u) > path.reach(s, Math.sign(u)) - 1 || !free(s, u, kind === 'bush' || kind === 'ball' ? .9 : 1.6)) return; path.place(s, u, 0, o); path.place(s + .5, u, 0, a); path.place(s, u + .5, 0, b); const ax = a.x - o.x, az = a.z - o.z, bx = b.x - o.x, bz = b.z - o.z, D = ax * bz - az * bx || 1, ay = a.y - o.y, by = b.y - o.y; list.push({ kind, at: [o.x, o.y, o.z], slope: [(ay * bz - by * az) / D, (by * ax - ay * bx) / D], size, wide, turn: r() * 6.283, far: abs(u) > 17, ...more }); if (TRUNK[kind]) solid.push({ s, u, r: TRUNK[kind] * size }); };
    const few = (n, f) => { const c = n * CH / 100; for (let i = 0; i < Math.floor(c) + (r() < c % 1 ? 1 : 0); i++) f(s0 + r() * CH); };
    if (C.flora) yield* sowFlora(path, C, s0, s1, r, put); else {
    const wild = P.flowers > .9 ? .5 : P.flowers > .4 ? .12 : 0, bushy = (s, u, a, b, w) => put(r() < wild && abs(u) < 14 ? 'ball' : 'bush', s, u, a + r() * b, w * (.85 + .4 * r()));
    few(15 * P.bush, s => bushy(s, -(8 + r() * 9), 1.7, 1.5, 1.2)); few(20 * P.bush, s => bushy(s, -(15 + r() * 26), 2.4, 2.4, 1.3)); few(13 * P.bush, s => bushy(s, -(6.1 + r() * 3), .7, .7, 1.2));
    few(8 * P.bush, s => bushy(s, 9 + r() * 12, 1.5, 1.5, 1.3)); few(12 * P.bush, s => bushy(s, 6.8 + r() * 6, .7, .7, 1.25)); few(10 * P.bush, s => bushy(s, 20 + r() * 34, 2.4, 2.4, 1.3));
    few(10 * P.tree, s => put('tree', s, -(9.5 + r() * 26), 7.5 + r() * 5)); few(6 * P.tree, s => put('tree', s, 10 + r() * 26, 6.5 + r() * 4));
    few(7 * P.pine, s => put('pine', s, -(8 + r() * 9), 6 + r() * 5)); few(5 * P.pine, s => put('pine', s, 8.4 + r() * 10, 5 + r() * 4.4)); few(6 * P.pine, s => put('pine', s, -(18 + r() * 20), 8 + r() * 5));
    // trees in a row close to the road, on the side the sun comes from: their shade lies across the asphalt
    if (!dusk && s0 > 0 && r() < .62) { const pine = P.pine > .5, n = 3 + r() * 3, s = s0 + 6 + r() * 55, side = r() < .8 ? 1 : -1; for (let j = 0; j < n; j++) { const q = s + j * (6 + 2 * r()); if (q < s1 - 2 && path.curve(q) * side < .008) put(pine && r() < .75 ? 'pine' : 'tree', q, side * (8.5 + r() * 1.5), 7.6 + r() * 2.6); } }
    }
    if (C.plant) { C.plant(put, s0, s1, r, path); yield; }   // single plants just where a land wants them: put(kind, s, u, metres high, wide, { c: colour })
    // flowers grow in company
    const F = C.bloom || { n: 0 }; for (let i = 0; i < F.n; i++) { const kind = F.k[r() * F.k.length | 0], s = s0 + r() * CH, side = r() < .55 ? -1 : 1, u = side * (5.0 + r() * r() * 9), n = 5 + r() * 16; for (let j = 0; j < n; j++) put(kind, clamp(s + (r() + r() - 1) * 4, s0, s1), side * max(4.9, abs(u) + (r() + r() - 1) * 1.7), (kind === 'plume' ? 1.15 : .46) * (.8 + .5 * r())); }
    list.sort((a, b) => a.at[0] - b.at[0]); yield; yield* this.green(G, list, r, B); yield;
    yield* (C.furnish || furnish)(this, B, W, s0, s1, r);
    yield* dress(this, B, s0, s1, r);   // hydrants, sprinklers and whatever else wets the road
    if (C.extra) yield* C.extra(this, G, B, W, s0, s1, r, z);   // whatever only this place has: sea, tunnels, bridges
    const goal = path.endless ? s0 > 0 && s0 % GATE === 0 ? s0 + 1 : -1e3 : path.finish + 1; if (goal >= s0 && goal < s1) (C.gate || this.gate).call(this, B, goal, '#c8402c'); yield;
    if (B.count) { const bg = yield* B.made(90000); G.add(new THREE.Mesh(bg, this.kit), caster(bg, this.plain)); } yield;
    if (W.length) { const wg = around(wireGeo(W), 'position', 1), l = new THREE.Mesh(wg, this.wire.seen); l.userData.fine = 1; l.renderOrder = 55; G.add(l, caster(wg, this.wire.cast)); }
    return G;
  }
  // plants a list (see grow in trees.js) into the group G; their wood goes into the kit B
  *green(G, list, r, B) {
    const g = yield* grow(list, r, B), { cards, fronds, plain } = g, { leaf } = this; (G.userData.green ||= []).push(g); if (cards.instanceCount) { around(cards, 'aAt', 3); G.add(new THREE.Mesh(cards, leaf.seen), caster(cards, leaf.cast)); }
    if (fronds) { plain.boundingSphere = around(fronds, 'aAt', 4.5).boundingSphere; g.strips = [new THREE.Mesh(fronds, leaf.frond.seen), caster(fronds, leaf.frond.cast)]; G.add(...g.strips); }
  }
  // ---------- the road without an end: the next pieces are made ready well before they come into sight, and those behind her are taken down. every piece keeps its own zero
  restart() { for (const c of this.chunks) this.drop(c); this.chunks.length = 0; this.job = null; this.next = -CH; }
  grow(s, view) {
    while (this.chunks.length && this.chunks[0].s1 < s - 70) this.drop(this.chunks.shift()); const { path } = this, g = max(1, floor((s - 40) / GATE) + 1) * GATE; this.roadMat.uniforms.uFin.value = g - zero(g);
    do {
      if (!this.job) { const s0 = this.next; if (s0 > s + view + 1.6 * CH) return; const p = path.from({ x: 0, y: 0, z: 0 }, () => path.at(s0 + CH / 2)); this.job = { s0, s1: s0 + CH, at: p, it: this.piece(s0, rng(path.seed + Math.imul(s0 / CH + 2, 0x9E3779B1)), zero(s0)) }; }
      const j = this.job, q = path.from(j.at, () => j.it.next()); if (!q.done) continue; const G = j.G = q.value, d = { x: j.at.x - path.ox, y: j.at.y - path.oy, z: j.at.z - path.oz }; G.position.set(d.x, d.y, d.z); G.visible = false; this.group.add(G); this.chunks.push(j); this.job = null; this.next += CH;
    } while (this.next < s + view + 12);
  }
  shift(d) { for (const c of this.chunks) { c.G.position.x += d.x; c.G.position.y += d.y; c.G.position.z += d.z; } }
  drop(c) { this.group.remove(c.G); for (const g of c.G.userData.green || []) { g.plain?.dispose(); g.fronds?.dispose(); } c.G.traverse(o => { o.geometry?.dispose(); }); }
  // a torii over the finish line, taller than any pole
  gate(B, s, red) {
    const p = this.path.at(s), T = at(p.x, p.y, p.z, 0, -p.h, 0), add = (g, col, m, id = 0) => B.add(g, col, T.clone().multiply(m), id), dark = '#23242c';
    for (const x of [-5.6, 5.6]) { add(new THREE.CylinderGeometry(.27, .33, 7.4, 14), red, at(x, 3.4, 0, 0, 0, x > 0 ? .03 : -.03)); add(new THREE.CylinderGeometry(.4, .44, .9, 14), dark, at(x * 1.015, .2, 0)); }
    add(new THREE.BoxGeometry(12.6, .42, .34), red, at(0, 5.6, 0)); add(new THREE.BoxGeometry(.5, 1.1, .3), red, at(0, 6.35, 0));
    const top = (w, h, d, y, col) => { const g = new THREE.BoxGeometry(w, h, d, 16, 1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / (w / 2); P.setY(i, P.getY(i) + .55 * x * x * abs(x)); } g.computeVertexNormals(); add(g, col, at(0, y, 0)); };
    top(14.4, .46, .5, 7.05, red); top(15.2, .26, .7, 7.42, dark);
    for (let i = 0; i < 13; i++) add(new THREE.CylinderGeometry(.13, .13, .02, 8), i % 2 ? '#ffffff' : '#ffd27a', at(-4.8 + i * .8, 5.2 - .5 * sin(i / 12 * PI), 0, PI / 2)); add(new THREE.BoxGeometry(1.5, .95, .1), '#fff4dc', at(0, 6.32, .2));
  }
  update(s, view) { for (const c of this.chunks) { const on = c.G.visible = c.s1 > s - 58 && c.s0 < s + view; if (!on) continue; if (c.G.userData.grass) thin(c.G.userData.grass, max(0, c.s0 - s)); for (const g of c.G.userData.green || []) thinGreen(g, max(0, c.s0 - s)); } }
  // in the mirror only what stands up counts: no road, no grass blades, no outlines, no shadows
  mirror(on) { for (const c of this.chunks) if (c.G.visible) for (const m of c.G.children) { const d = m.userData; if (d.road || d.fine || d.ink || d.shade) m.visible = !on; } }
  dispose() { for (const c of [...this.chunks]) this.drop(c); this.group.traverse(o => { o.geometry?.dispose(); }); for (const m of this.mats) m.dispose(); }
}
