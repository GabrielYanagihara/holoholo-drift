// What the ride throws up: water from the puddles, smoke, grit, sand and dust from the wheels, petals in the air, marks on the road.
import { level, pools, taps } from './rain.js';
import { THREE, COMMON_F, WETNESS, mat, floor, clamp, mix, sst, sin, cos, abs, max, min, hex } from './common.js';
import { Specks, Marks } from './fx.js';
import { stage } from './stage.js';
import { coverMap, onRoad, surfaceAt, coverOf, toneOf, COVERS } from './ground.js';
export const WHITE = hex('#f4fbff');
// o: R, C, lite, snd, and what is live now: path, world, game, me, course
//
// what each ground throws up under sliding wheels. cloud: colour of its dust. haze: how much of it, big: how large the clouds get, hang: how long they stay in the air (seconds)
// chip: colours of its stones, chips: how many, from, to: their size (half, in metres). fan: sheets of it, grain: single grains. roll: how much of all that already flies when the wheels only roll. mark: colour, strength, half width and depth of the tracks
const KIT = {
  asphalt: { cloud: ['#f4f1ec', '#e6e2de'], haze: 1.15, big: 1.22, hang: 1.05, chip: ['#8d877f', '#6f6a66', '#a89f92', '#5f5b58'], chips: 2.2, from: .0045, to: .0175, fan: 0, grain: 0, roll: 0, mark: ['#e9e3d6', .62, .019, .25] },
  gravel: { cloud: ['#d9ccb6', '#c8baa4'], haze: 1.2, big: 1.1, hang: 1.2, chip: ['#a29684', '#837869', '#bdb19b', '#5f574c'], chips: 2.6, from: .006, to: .023, fan: .15, grain: .3, roll: .35, mark: ['#8f8371', .4, .024, .8] },
  sand: { tone: 'sand', cloud: ['#f0dcb0', '#dfc592'], haze: 1.15, big: 1.55, hang: 1.2, chip: ['#fbf3e2', '#efe0c2', '#e9cfc0'], chips: .30, from: .004, to: .012, fan: 1, grain: 1, roll: .30, mark: ['#a98f64', .62, .027, 1] },
  dirt: { tone: 'dirt', cloud: ['#dc946a', '#c67850'], haze: 1.5, big: 2.0, hang: 2.3, chip: ['#7e3a22', '#a1512f', '#5a2a1c'], chips: 1.0, from: .0055, to: .020, fan: .22, grain: .35, roll: .30, mark: ['#6b2f1c', .5, .026, 1] },
  cinder: { tone: 'cinder', cloud: ['#d2ab98', '#b98d7c'], haze: 1.2, big: 1.75, hang: 1.7, chip: ['#5b2a22', '#8a4030', '#2d2526', '#9c6a3c', '#3f3033'], chips: 3.2, from: .0055, to: .023, dim: .72, fan: .20, grain: .45, roll: .32, mark: ['#33211f', .5, .028, 1] },
  grass: { cloud: ['#cbbf9c', '#b6ab88'], haze: .5, big: 1, hang: 1, chip: ['#6d5a42', '#8a755a'], chips: .6, from: .003, to: .009, fan: 0, grain: 0, roll: .1, mark: ['#5a4c38', .4, .024, 1] },
};
KIT.lava = { ...KIT.cinder, cloud: ['#8f8c90', '#77757c'], chip: ['#2b2a2e', '#444349', '#1c1b1f'], haze: .4 };
export function rideFx(o) {
const { R, C, lite, snd } = o, specks = new Specks(), marks = new Marks(4), group = new THREE.Group(), few = lite ? .45 : 1; group.add(marks.mesh, specks.mesh);
// where the road is wet: asked of the graphics chip once per road, metre by metre, so that spray flies exactly where the puddles are drawn
let wetAt = () => 0; const LANES = 19;
const soaker = w => { const P = new Float32Array(w * LANES * 4), T = new THREE.DataTexture(P, w, LANES, THREE.RGBAFormat, THREE.FloatType), rt = new THREE.WebGLRenderTarget(w, LANES, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), s = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2), M = mat({ depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: COMMON_F + WETNESS + 'uniform highp sampler2D uP;void main(){gl_FragColor=vec4(wetBase(texelFetch(uP,ivec2(gl_FragCoord.xy),0).xy));}', uniforms: { uP: { value: T } } }), q = new THREE.Mesh(g, M), o = {}; q.frustumCulled = false; s.add(q);
  return { rt, draw(path, s0) { for (let i = 0; i < w; i++) for (let k = 0; k < LANES; k++) { path.place(s0 + i, (k - 9) * .5, 0, o); P[(k * w + i) * 4] = o.x; P[(k * w + i) * 4 + 1] = o.z; } T.needsUpdate = true; R.setRenderTarget(rt); R.render(s, C); }, drop() { for (const x of [T, rt, g, M]) x.dispose(); } }; };
const lane = u => clamp(Math.round(u * 2) + 9, 0, LANES - 1);
function soak(path) {
  const n = Math.ceil(path.finish) + 320, px = new Uint8Array(n * LANES * 4), S = soaker(n); S.draw(path, 0); R.readRenderTargetPixels(S.rt, 0, 0, n, LANES, px); R.setRenderTarget(null); S.drop();
  const wet = new Uint8Array(n * LANES); for (let i = 0; i < wet.length; i++) wet[i] = px[i * 4]; return (s, u) => sst(0, .035, wet[lane(u) * n + clamp(Math.round(s), 0, n - 1)] / 255 - 1 + level(o.course, path, s));
}
// on the road without an end the same question is asked a hundred metres at a time, a little ahead of her, and nobody waits for the answer: it is picked up a few pictures later
function puddles(path) {
  const N = 100, gl = R.getContext(), known = new Map(); let S = null, asked = [];
  return { at: (s, u) => { s = Math.round(s); const w = known.get(floor(s / N)); return w ? sst(0, .035, w[lane(u) * N + s - floor(s / N) * N] / 255 - 1 + level(o.course, path, s)) : 0; }, clear() { known.clear(); for (const a of asked) { gl.deleteSync(a.sync); gl.deleteBuffer(a.b); } asked = []; }, drop() { this.clear(); S?.drop(); S = null; },
    step(s) {
      const i = floor(s / N); if (known.has(i - 2)) known.delete(i - 2);
      if (asked.length) { const a = asked[0], q = gl.clientWaitSync(a.sync, 0, 0); if (q === gl.TIMEOUT_EXPIRED) return; if (q !== gl.WAIT_FAILED) { const px = new Uint8Array(N * LANES * 4), w = new Uint8Array(N * LANES); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, a.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); for (let k = 0; k < w.length; k++) w[k] = px[k * 4]; known.set(a.i, w); } gl.deleteSync(a.sync); gl.deleteBuffer(a.b); asked.shift(); return; }
      for (const k of [i, i + 1, i - 1]) if (k >= 0 && !known.has(k)) { S = S || soaker(N); path.from(path.frame(k * N), () => S.draw(path, k * N)); const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, N * LANES * 4, gl.STREAM_READ); gl.readPixels(0, 0, N, LANES, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); asked.push({ i: k, b, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }); gl.flush(); R.setRenderTarget(null); return; }
    } };
}
const DROP = [hex('#dff4ff'), hex('#a9dcf6'), WHITE]; let wetNow = 0, acc = 0, wakeT = 0, wakeN = 0, ringT = 0, mistT = 0, carT = 0, slideT = 0; const rnd = (a = 1) => (Math.random() - .5) * 2 * a, one = a => a[Math.random() * a.length | 0], NIL = { x: 0, y: 0, z: 0 };
// the colours of this place: whoever paints the sand of a land in another tone gets clouds and grains in that tone
let kits = null, kitOf = null; const kit = n => { const { course } = o; if (kitOf !== course) { kitOf = course; kits = {}; const flat = hex('#ffffff'); for (const k in KIT) { const K = KIT[k], c = K.tone && course.ground[K.tone] ? hex(toneOf(course, K.tone)) : null, f = (x, d, m = .65) => { const q = hex(x); if (c) q.lerp(c.clone().lerp(flat, d), m); return q; }; kits[k] = { ...K, cloud: K.cloud.map(x => f(x, .56)), chip: K.chip.map(hex), grains: [f(K.cloud[0], .4, .3), f(K.cloud[1], .3, .3), f(K.cloud[1], .15, .5)].map(q => q.multiplyScalar(K.dim || 1)), mark: [hex(K.mark[0]), ...K.mark.slice(1)] }; } } return kits[n] || kits.asphalt; };
// how the road leans under a place: metres up per metre along x and z, so that rings lie flat on the water and spray keeps to the hill
const LA = {}, LB = {}, LC = {}, LD = {}, lean = (s, u, to = {}) => { const path = o.path, a = path.place(s + .6, u, 0, LA), b = path.place(s - .6, u, 0, LB), c = path.place(s, u + .3, 0, LC), d = path.place(s, u - .3, 0, LD), k = (a.y - b.y) / ((a.x - b.x) ** 2 + (a.z - b.z) ** 2), q = (c.y - d.y) / ((c.x - d.x) ** 2 + (c.z - d.z) ** 2); to.x = (a.x - b.x) * k + (c.x - d.x) * q; to.z = (a.z - b.z) * k + (c.z - d.z) * q; return to; };

// ---------- dry: clouds, stones, grains, sparks. q: where on the road, l: how it leans, vx, vz: how fast it goes along with her
// a sculpted cloud. it billows, tears and hangs
const cloud = (K, q, l, vx, vz, size, life, a, up = .35) => { const p = specks.take(7, q.x, q.y + .01, q.z); p.vx = vx; p.vz = vz; p.vy = l.x * vx + l.z * vz + up; p.on(q.y, l); p.g = -.05; p.drag = .75; p.size = size; p.grow = 3.6; p.life = life; p.a = a; p.cell = Math.random() * 4 | 0; p.rot = rnd(.42); p.spin = rnd(.5); p.c = one(K.cloud); p.stretch = .06; p.w = Math.random(); return p; };
const stone = (K, q, l, vx, vy, vz, size) => { const p = specks.take(8, q.x, q.y + .012, q.z); p.vx = vx; p.vy = vy + l.x * vx + l.z * vz; p.vz = vz; p.on(q.y, l, 2 + (Math.random() * 2 | 0)); p.g = 9.8; p.drag = .25; p.size = size; p.life = .9 + Math.random() * .9; p.a = 1; p.cell = size > .006 ? Math.random() * 12 | 0 : Math.random() * 16 | 0; p.rot = rnd(3); p.spin = rnd(22); p.c = one(K.chip); return p; };
const grain = (K, q, l, vx, vy, vz, size = .0022) => { const p = specks.take(9, q.x, q.y + .012, q.z); p.vx = vx; p.vy = vy + l.x * vx + l.z * vz; p.vz = vz; p.on(q.y, l); p.g = 8.5; p.drag = 1.1; p.size = size * (.7 + .9 * Math.random()); p.stretch = .014; p.life = .45 + Math.random() * .5; p.a = .95; p.c = one(K.grains); return p; };
const fan = (K, q, l, vx, vz, ox, oy, oz, size, life, a) => { const p = specks.take(11, q.x, q.y + .012, q.z); p.vx = vx; p.vy = l.x * vx + l.z * vz + .1; p.vz = vz; p.g = 1.4; p.drag = .9; p.size = size; p.grow = .8; p.life = life; p.a = a; p.cell = 16 + (Math.random() * 8 | 0); p.rot = rnd(.14); p.aim = true; p.ox = ox; p.oy = oy; p.oz = oz; p.c = one(K.grains); return p; };
// steel on steel, or a wheel hub on lava. at: where, dir: which way and how fast most of them fly, metres a second. n: how many. floor: how high the ground is there, if they should hop on it
const HOT = [hex('#ffa53a'), hex('#ff7d1e'), hex('#ffc660'), hex('#ff5a12')];
function sparks(at, dir, n = 8, ground) { const v = Math.hypot(dir.x, dir.y, dir.z) || 1; n *= lite ? .6 : 1; { const p = specks.take(10, at.x, at.y, at.z); p.vx = dir.x * 1.2; p.vy = dir.y; p.vz = dir.z * 1.2; p.g = 0; p.drag = 0; p.stretch = 0; p.size = .022 + .030 * Math.random(); p.life = .05; p.a = .9; p.c = HOT[0]; } for (let i = 0; i < n; i++) { if (n - i < 1 && Math.random() > n - i) break; const w = .35 + Math.random() * .85, p = specks.take(10, at.x + rnd(.02), at.y + rnd(.01), at.z + rnd(.02)); p.vx = dir.x * w + rnd(v * .22 + .5); p.vy = dir.y * w + (Math.random() - .25) * (v * .20 + 1.1); p.vz = dir.z * w + rnd(v * .22 + .5); if (ground !== undefined) p.on(ground, NIL, 2); p.g = 9.8; p.drag = 1.1; p.size = .0050 + Math.random() * .0055; p.stretch = .040; p.life = .18 + Math.random() ** 2 * .75; p.a = 1; p.c = one(HOT); } }

// ---------- wet
const drop = (p, f, r, v, k, up) => { const big = Math.random() ** 4, d = specks.take(0, p.x + r.x * rnd(.10), p.y + .04, p.z + r.z * rnd(.10)); d.vx = f.x * v * k + r.x * rnd(1.5); d.vy = up * (.35 + Math.random() * .9); d.vz = f.z * v * k + r.z * rnd(1.5); d.size = .0020 + Math.random() * .0032 + big * .0065; d.stretch = .010; d.life = .30 + Math.random() * .34; d.c = one(DROP); d.a = .92; d.floor = p.y - .02; return d; };
const ring = (q, l, size, grow, life, a) => { const p = specks.take(5, q.x, q.y, q.z); p.g = p.drag = 0; p.nx = l.x; p.nz = l.z; p.size = size; p.grow = grow; p.life = life; p.a = a; p.rot = Math.random() * 6; p.c = WHITE; };
const mist = (q, l, vx, vz, size, a, life = .75) => { const p = specks.take(6, q.x + rnd(.12), q.y + size * .5, q.z + rnd(.12)); p.vx = vx + rnd(.4); p.vy = l.x * vx + l.z * vz + .25; p.vz = vz + rnd(.4); p.g = 0; p.drag = 1.3; p.cell = 24 + (Math.random() * 8 | 0); p.size = size; p.grow = 2.2; p.life = life; p.a = a; p.rot = rnd(3); p.c = WHITE; };
// a sheet of water: leaves the wheel at q, points along ox, oy, oz, is carried along with vx, vz
const sheet = (q, l, vx, vz, ox, oy, oz, size, life, a = 1) => { const p = specks.take(3, q.x, q.y + .015, q.z); p.vx = vx; p.vy = l.x * vx + l.z * vz; p.vz = vz; p.g = 1.2; p.drag = .8; p.cell = 16 + (Math.random() * 8 | 0); p.size = size; p.grow = .75; p.life = life; p.a = a; p.rot = rnd(.12); p.aim = true; p.ox = ox; p.oy = oy; p.oz = oz; p.c = WHITE; };
const powder = (q, f, k, s) => { const v = o.game.b.v, p = specks.take(6, q.x + rnd(.2), q.y + .06 + s * .9, q.z + rnd(.2)); p.vx = f.x * v * k + rnd(.8); p.vy = .35 + Math.random() * .6; p.vz = f.z * v * k + rnd(.8); p.g = -.2; p.drag = 2.4; p.size = s * (1.8 + Math.random() * 1.8); p.grow = 2.6; p.life = .5 + Math.random() * .5; p.cell = 24 + (Math.random() * 8 | 0); p.rot = rnd(3); p.a = .5; p.c = WHITE; return p; };

// ---------- she comes down, or takes off. k: how hard
const dir = h => ({ x: cos(h), z: sin(h) });
function splash(k) {
  const { path, game, me, course } = o, b = game.b, q = path.place(b.s, b.u), f = me.fw, r = dir(q.h); if (!f) return; const l = lean(b.s, b.u), v = b.v * .74, vx = f.x * v, vz = f.z * v, vy = l.x * vx + l.z * vz;
  if (wetNow > .3) {
    { const p = specks.take(4, q.x, q.y - .02, q.z); p.vx = vx; p.vy = vy; p.vz = vz; p.g = 0; p.drag = .5; p.size = .26 + .30 * k; p.life = .46 + .14 * k; p.a = .45 + .45 * k; p.rot = Math.random() < .5 ? 1 : -1; p.c = WHITE; }
    for (const e of [-1, 1]) for (let i = 0; i < (k > .8 ? 3 : 1); i++) { W1.x = q.x + r.x * e * .1 - f.x * i * .18; W1.y = q.y; W1.z = q.z + r.z * e * .1 - f.z * i * .18; sheet(W1, l, vx, vz, r.x * e - f.x * (.1 + .5 * i), .42 + .25 * Math.random(), r.z * e - f.z * (.1 + .5 * i), .26 + .34 * k * (.7 + .5 * Math.random()), .34 + .16 * Math.random()); }
    for (let i = 0; i < 70 * k; i++) { const a = Math.random() * 6.28, w = .8 + Math.random() * 2.4, p = drop(q, NIL, r, 0, 0, 1.4 + 2.6 * k); p.vx = vx + cos(a) * w; p.vz = vz + sin(a) * w; p.vy += vy; p.life = .55 + Math.random() * .3; }
    ring(q, l, .16, 5 * k + 1.5, .9, .8); ring(q, l, .07, 6 * k + 1.5, 1.2, .6); for (let i = 0; i < 4 * k; i++) mist(q, l, vx * .9, vz * .9, .20 + .16 * k, .34); return; }
  if (course.snow) { for (let i = 0; i < 26 * k; i++) powder(q, f, .62, .06); return; }
  // on dry ground: a low crown of dust that runs outwards, and what lies loose jumps up
  const n = surfaceAt(course, b.s, b.u, path), K = kit(n), soft = n === 'asphalt' ? .8 : 1; for (let i = 0; i < 13 * k * few; i++) { const a = i / 13 / k * 6.28 + rnd(.3), w = .7 + 1.5 * k * Math.random(); cloud(K, q, l, vx * .95 + cos(a) * w, vz * .95 + sin(a) * w, (.045 + .05 * k) * K.big * (.7 + .6 * Math.random()), K.hang * (.55 + .4 * Math.random()), .62 * soft, .15 + .3 * Math.random()); }
  for (let i = 0; i < (10 + 12 * K.chips) * k * few; i++) { const a = Math.random() * 6.28, w = .4 + 2 * Math.random(); stone(K, q, l, vx * .9 + cos(a) * w, 1 + 2 * k * Math.random(), vz * .9 + sin(a) * w, mix(K.from, K.to, Math.random() ** 2)); }
  for (let i = 0; i < 60 * K.grain * k * few; i++) { const a = Math.random() * 6.28, w = .5 + 2.2 * Math.random(); grain(K, q, l, vx * .9 + cos(a) * w, .8 + 2.4 * k * Math.random(), vz * .9 + sin(a) * w); }
}
const LEAF = () => (o.course.snow ? [WHITE, WHITE, WHITE] : o.course.grass.slice(1).map(hex)), leaf = (x, y, z, vx, vy, vz, size, life, c, g = 5) => { const p = specks.take(2, x, y, z); p.vx = vx; p.vy = vy; p.vz = vz; p.g = g; p.drag = 1.4; p.size = size; p.life = life; p.a = 1; p.stretch = 0; p.c = c; return p; };
// she falls
function burst(v) {
  const { path, game, me, course } = o, q = path.place(v.s, v.u), f = me.fw, r = dir(q.h), l = lean(v.s, v.u), V = v.vel.length(), wet = wetNow > .3, n = surfaceAt(course, v.s, v.u, path), K = kit(n === 'water' ? 'asphalt' : n), L = LEAF();
  for (let i = 0; i < 78 && wet; i++) drop(q, f, r, game.b.v, .3 + Math.random() * .6, 3.4); if (course.snow) { for (let i = 0; i < 20; i++) powder(q, f, .2 + Math.random() * .6, .085); return; }
  if (!wet) { for (let i = 0; i < 20 * few; i++) { const k = .15 + .6 * Math.random(); W1.x = q.x + rnd(.3); W1.y = q.y; W1.z = q.z + rnd(.3); cloud(K, W1, l, f.x * V * k + rnd(1.4), f.z * V * k + rnd(1.4), (.08 + .09 * Math.random()) * K.big, K.hang * (.8 + .5 * Math.random()), .8, .3 + .6 * Math.random()); } for (let i = 0; i < 34 * (.6 + .5 * K.chips) * few; i++) { const k = .3 + .7 * Math.random(); stone(K, q, l, f.x * V * k + rnd(2.2), 1 + 3 * Math.random(), f.z * V * k + rnd(2.2), mix(K.from, K.to * 1.25, Math.random() ** 1.6)); } for (let i = 0; i < 120 * K.grain * few; i++) grain(K, q, l, f.x * V * .6 * Math.random() + rnd(2.4), 1 + 3.4 * Math.random(), f.z * V * .6 * Math.random() + rnd(2.4)); }
  if (n === 'grass') for (let i = 0; i < 26; i++) leaf(q.x + rnd(.4), q.y + .2, q.z + rnd(.4), f.x * V * .5 + rnd(3), 1.5 + Math.random() * 3.5, f.z * V * .5 + rnd(3), .03 + Math.random() * .04, 1.6, one(L));
}

// ---------- the ride, once for every picture
const W1 = {}, W2 = {}, Q = {}, LN = {}, HV = new THREE.Vector3(), WH = [0, 1, 2, 3].map(() => new THREE.Vector3()), T = { cloud: 0, chip: 0, grain: 0, fan: 0, hand: 0, foe: 0 }, due = (k, n) => { T[k] += n; const m = T[k] | 0; T[k] -= m; return m; };
// her wheels in the world: 0, 1 in front, 2, 3 behind
function wheels(me, b, path) { const m = me.board?.matrix, z = me.plank?.z ?? .32; for (let i = 0; i < 4; i++) { const w = WH[i].set(i & 1 ? .106 : -.106, 0, i < 2 ? -z : z); if (m) w.applyMatrix4(m); } return !!m; }
// a hand that is down on the road
function hand(me, y) { const m = me.at && me.B, k = me.K; if (!m || !k) return null; let best = null; for (const n of ['haL', 'haR']) { const e = m[me.at[n]]?.elements, j = k[n]; if (!e || !j) continue; const Y = e[1] * j.x + e[5] * j.y + e[9] * j.z + e[13]; if (Y - y < .17 && (!best || Y < best.y)) { best = HV; HV.set(e[0] * j.x + e[4] * j.y + e[8] * j.z + e[12], Y, e[2] * j.x + e[6] * j.y + e[10] * j.z + e[14]); } } return best; }
function dry(dt, b, f, r, s, v, name, l) {
  const { me, course, path } = o, K = kit(name), K0 = K, k = clamp(v / 22), out = -b.side, edge = sst(1.4, 3.8, abs(b.u)), roll = K.roll * k * (1 - s), D = dt * few; wheels(me, b, path); const at = (i, w = W1) => { const p = WH[i]; w.x = p.x + rnd(.03); w.z = p.z + rnd(.03); w.y = b_y(p); return w; };
  // where dirt or sand lies beside the road, its dust lies thinly on the asphalt too
  let D2 = null, film = 0; if (name === 'asphalt') { coverOf(course, b.s, b.u < 0 ? -4.9 : 4.9, path, CW_); for (let i = 0; i < 4; i++) if (CW_[i] > max(.3, film)) { film = CW_[i]; D2 = COVERS[i]; } film *= .16 + .5 * edge; }
  // on a long slide the smoke builds up
  slideT = s > .3 ? slideT + dt : max(0, slideT - dt * 3); const warm = .55 + .45 * sst(.05, .5, slideT), g = s * warm;
  for (let i = due('cloud', D * K.haze * (g * (46 + 50 * k) + roll * 34)); i > 0; i--) { const K = Math.random() < film ? kit(D2) : K0, back = Math.random() < .6 ? 2 : 0, p = at(back + (Math.random() * 2 | 0)), go = mix(.58, .95, Math.random() ** .8), w = g * (.6 + 2.6 * Math.random()); cloud(K, p, l, f.x * v * go + r.x * out * w + rnd(.35), f.z * v * go + r.z * out * w + rnd(.35), K.big * mix(.024, .046, s) * (.5 + 1.1 * Math.random() ** 1.5), K.hang * (.55 + .75 * Math.random()), mix(.42, .96, s), .16 + .55 * Math.random() * (.4 + s)); }
  // grit, thrown forward and outward. where the cars never drive lie the bigger stones
  for (let i = due('chip', D * K.chips * (g * (130 + 110 * k) * (.65 + .9 * edge) + (roll + .30 * edge * edge * k * (name === 'asphalt' ? 1 : 0)) * 34)); i > 0; i--) { const p = at(Math.random() * 4 | 0), big = Math.random() ** mix(3.2, 1.5, edge), go = .45 + .65 * Math.random(), w = (s > .2 ? out * (.4 + 4.2 * Math.random()) : rnd(1.8)); stone(K, p, l, f.x * v * go + r.x * w, .5 + (1.2 + 2.3 * s) * Math.random(), f.z * v * go + r.z * w, mix(K.from, K.to * (1 + .5 * edge), big)); }
  for (let i = due('grain', D * K.grain * (g * 700 + roll * 420)); i > 0; i--) { const p = at(Math.random() * 4 | 0), go = .40 + .65 * Math.random(), w = s > .2 ? out * (.3 + 4.6 * Math.random() ** 1.4) : rnd(1.1); grain(K, p, l, f.x * v * go + r.x * w, .4 + (.8 + 2.3 * s) * Math.random(), f.z * v * go + r.z * w); }
  for (let i = due('fan', D * K.fan * (g * 60 + roll * 22)); i > 0; i--) { const p = at(Math.random() * 4 | 0), e = s > .25 ? out : rnd(1) < 0 ? -1 : 1; fan(K, p, l, f.x * v * (.86 - .14 * s), f.z * v * (.86 - .14 * s), r.x * e * (.5 + s) - f.x * (.9 - 1.1 * s), .16 + .20 * Math.random() + .22 * s, r.z * e * (.5 + s) - f.z * (.9 - 1.1 * s), .10 + .10 * k + s * (.24 + .22 * Math.random()), .24 + .16 * Math.random(), .9); }
}
let b_l = NIL, b_q = NIL; const b_y = p => b_q.y + (p.x - b_q.x) * b_l.x + (p.z - b_q.z) * b_l.z;
// ---------- where the water comes from (rain.js): jets, showers, sprinklers, spray over the wall, rain
const waters = (() => {
let turn = 0; const due = {}, every = (k, rate, dt) => { due[k] = (due[k] || 0) + rate * few * dt; const n = floor(due[k]); due[k] -= n; return min(n, 40); };
const bead = (x, y, z, vx, vy, vz, size, life, floor_) => { const d = specks.take(0, x, y, z); d.vx = vx; d.vy = vy; d.vz = vz; d.g = 9.8; d.drag = .25; d.size = size; d.stretch = .030; d.life = life; d.c = one(DROP); d.a = .95; if (floor_ !== undefined) d.floor = floor_; return d; };
const veil = (x, y, z, vx, vy, vz, size, life, a) => { const p = specks.take(6, x, y, z); p.vx = vx; p.vy = vy; p.vz = vz; p.g = 1.2; p.drag = 1.1; p.cell = 24 + (Math.random() * 8 | 0); p.size = size; p.grow = 1.8; p.life = life; p.a = a; p.rot = rnd(3); p.c = WHITE; };
const Q = {}, QA = {};
function waters(dt) {
  const { path, course, game } = o, s = game.b.s; turn += dt;
  for (const p of pools(course, path, s - 12, s + 85)) {
    for (const t of taps(p)) { const d = t.s - s; if (d < -10 || d > 80) continue; path.place(t.s, t.u, t.h, Q); const h = path.at(t.s, QA).h, e = -p.side, X = cos(h) * e, Z = sin(h) * e, fx = sin(h), fz = -cos(h), y0 = Q.y - t.h, big = 1 + sst(8, 50, d) * 1.1, key = p.from + t.s; let n;
      if (p.from === 'sprinkler') { const a = 1.15 * sin(turn * 1.5 + t.s); for (n = every(key, 130, dt); n > 0; n--) { const v = 5.2 + 1.6 * Math.random(), b = a + rnd(.10); bead(Q.x, Q.y, Q.z, (X * cos(b) + fx * sin(b)) * v, 3.6 + rnd(.4), (Z * cos(b) + fz * sin(b)) * v, (.010 + .012 * Math.random()) * big, .95, y0 - .1); } }
      else if (p.from === 'hydrant') { for (n = every(key, 420, dt); n > 0; n--) { const v = 6.2 + 2.2 * Math.random(); bead(Q.x + X * .25, Q.y, Q.z + Z * .25, X * v + rnd(.5), 3.3 + rnd(.7), Z * v + rnd(.5), (.014 + .022 * Math.random()) * big, 1.1, y0 - .1); } for (n = every(key + 'm', 34, dt); n > 0; n--) { const k = Math.random(); veil(Q.x + X * (.4 + 4 * k), Q.y + 2.2 * k * (1.25 - k), Q.z + Z * (.4 + 4 * k), X * 4, 1.5 - 3 * k, Z * 4, .20 + .34 * k, .5, .62); } }
      else if (p.from === 'hose') { for (n = every(key, 170, dt); n > 0; n--) { const v = 2.6 + .5 * Math.random(); bead(Q.x + X * .15, Q.y + .02, Q.z + Z * .15, X * v + fx * 1.1 + rnd(.15), 1.3 + rnd(.2), Z * v + fz * 1.1 + rnd(.15), (.010 + .011 * Math.random()) * big, .5, y0 - .06); } }
      else if (p.from === 'shower') { for (n = every(key, 130, dt); n > 0; n--) { const k = Math.random() < .5 ? -.39 : .39; bead(Q.x + fx * k + rnd(.05), Q.y, Q.z + fz * k + rnd(.05), rnd(.5), -1.2, rnd(.5), (.006 + .006 * Math.random()) * big, .7, y0); } for (n = every(key + 'm', 5, dt); n > 0; n--) veil(Q.x + rnd(.3), y0 + .15, Q.z + rnd(.3), X * .5, .4, Z * .5, .16, .8, .28); }
      else if (p.from === 'spring') { for (n = every(key, 150, dt); n > 0; n--) { const w = rnd(.55), v = .9 + .9 * Math.random(); bead(Q.x + fx * w, Q.y + rnd(.1), Q.z + fz * w, X * v + rnd(.2), -.2 + rnd(.5), Z * v + rnd(.2), (.008 + .012 * Math.random()) * big, .75, y0 - .05); } for (n = every(key + 'm', 9, dt); n > 0; n--) veil(Q.x + fx * rnd(.5) + X * .5, y0 + .25, Q.z + fz * rnd(.5) + Z * .5, X * .7, .5, Z * .7, .20, .9, .36); } }
    // a set comes in: white water stands up behind the wall and falls on the road
    if (p.from === 'spray') { for (let k = 0; k < 3; k++) { const at_ = p.a + (p.b - p.a) * (.18 + .32 * k), d = at_ - s, t = (turn * .40 + k * .37) % 1; if (d < 1 || d > 80 || t > .26) continue; path.place(at_, p.side * 8.6, .6, Q); const h = path.at(at_, QA).h, X = -cos(h) * p.side, Z = -sin(h) * p.side, fx = sin(h), fz = -cos(h); for (let n = every('sp' + k, 130, dt); n > 0; n--) { const w = rnd(4.5), up = 5 + 4.5 * Math.random(); veil(Q.x + fx * w, Q.y + Math.random(), Q.z + fz * w, X * (1 + 2.4 * Math.random()), up, Z * (1 + 2.4 * Math.random()), .70 + .95 * Math.random(), 1.2 + .5 * Math.random(), .95); } for (let n = every('sd' + k, 200, dt); n > 0; n--) { const w = rnd(4.5); bead(Q.x + fx * w, Q.y, Q.z + fz * w, X * (2 + 4 * Math.random()), 5 + 5 * Math.random(), Z * (2 + 4 * Math.random()), .014 + .022 * Math.random(), 1.6, Q.y - 1.2); } } }
    // a shower in the sunshine, as every afternoon on the windward side
    if (p.from === 'rain') { const in_ = sst(p.a - 45, p.a - 5, s) * sst(p.b + 12, p.b - 20, s); for (let n = every('rn', 420 * in_, dt); n > 0; n--) { path.place(s + 3 + Math.random() * 30, rnd(8), 0, Q); bead(Q.x, Q.y + 3 + Math.random() * 5, Q.z, 1.2, -9, .4, .006 + .006 * Math.random(), .75, Q.y).stretch = .045; } for (let n = every('rr', 60 * in_, dt); n > 0; n--) { const a = s + 2 + Math.random() * 16, u = rnd(3.8); if (wetAt(a, u) < .5) continue; path.place(a, u, .004, Q); ring(Q, lean(a, u, QA), .03 + .03 * Math.random(), 5, .55, .55); } }
  }
}
return waters; })();
function fly(dt) {
  waters(dt);
  const { path, world, game, me, course } = o, b = game.b, q = path.place(b.s, b.u, 0, Q), f = me.fw; if (!f) return; const r = W2; r.x = cos(q.h); r.z = sin(q.h); const wet_ = wetAt(b.s, b.u), name = api.ground = course.snow ? 'snow' : surfaceAt(course, b.s, b.u, path); wetNow = name === 'water' || course.snow ? wet_ : 0; api.loose = name === 'asphalt' || name === 'water' || name === 'snow' ? 0 : 1; world.roadMat.uniforms.uRide?.value.set(q.x, q.z, b.air || game.crash ? 0 : 1, 0);
  const up = !!(b.air || game.crash || b.grind || b.rail), s = b.slide, n = b.v, l = lean(b.s, b.u, LN); b_q = q; b_l = l;
  if (!up && n > 3 && !course.snow) { wheels(me, b, path); const K = kit(name === 'water' ? 'asphalt' : name), soft = name !== 'asphalt' && name !== 'water', k = name === 'water' ? 0 : soft ? K.mark[1] * mix(.55, 1, s) : K.mark[1] * sst(.25, .8, s) * sst(5, 10, n); for (let i = 0; i < 4; i++) marks.put(i, WH[i].x, b_y(WH[i]) + .006, WH[i].z, k, K.mark[2] * (1 + (soft ? .5 : 1.1) * s), K.mark[0], K.mark[3]); } else for (let i = 0; i < 4; i++) marks.lift(i);
  if (!up && n > 4) {
    if (course.snow && wetNow <= .3) { acc += dt * (s * 34 + course.snow * (n * .9 + s * 90)); while (acc > 1) { acc--; const e = rnd(.12 + .2 * s) - b.side * s * .25; W1.x = q.x + r.x * e - f.x * .3; W1.y = q.y - .03; W1.z = q.z + r.z * e - f.z * .3; const d = powder(W1, f, .62, .026 + .040 * s); if (s > .35) { const w = b.side * (1 + Math.random() * 3.5); d.vx -= r.x * w; d.vz -= r.z * w; d.vy += 1.1 * s; d.g = 2.5; } } }
    else if (wetNow <= .3) dry(dt, b, f, r, s, n, name, l);
    else { const wheel = (e, a) => { W1.x = q.x + f.x * a + r.x * e; W1.z = q.z + f.z * a + r.z * e; W1.y = b_y(W1); return W1; };
      acc += dt * few * (60 + n * 6 + s * 260); while (acc > 1) { acc--; const d = drop(wheel(rnd(.10 + .2 * s), -.28 + .1 * s), f, r, n, .62 + .3 * Math.random(), 1.3 + s * 2.2); if (s > .4) { const w = b.side * (1 + Math.random() * 3); d.vx -= r.x * w; d.vz -= r.z * w; } }
      // the wheels lift the water in sheets: two low fans behind her, and one tall wall on the outside of a slide
      wakeT += dt * (9 + n * .55 + s * 16); while (wakeT > 1) { wakeT--; const e = (wakeN++ & 1) ? 1 : -1, k = clamp(n / 24, .25, 1), out = s > .35 ? -b.side : e, big = s * k; sheet(wheel(out * (.08 + .22 * s), s > .35 ? rnd(.25) : -.26), l, f.x * n * (.90 - .12 * s), f.z * n * (.90 - .12 * s), r.x * out * (.55 + s) - f.x * (.95 - .75 * s), .20 + .16 * Math.random() + .28 * s, r.z * out * (.55 + s) - f.z * (.95 - .75 * s), .14 + .19 * k + .42 * big * (.7 + .5 * Math.random()), .20 + .10 * Math.random() + .12 * s, .85); }
      ringT += dt * (5 + n * .28); while (ringT > 1) { ringT--; ring(wheel(rnd(.08), -.2), l, .05 + .03 * Math.random(), 4.2, .8, .36); }
      mistT += dt * max(0, n - 9) * (.55 + s * 1.6); while (mistT > 1) { mistT--; mist(wheel(-b.side * s * .3 + rnd(.1), -.5), l, f.x * n * .62 - r.x * b.side * s * 1.5, f.z * n * .62 - r.z * b.side * s * 1.5, .13 + .14 * s, .16 + .14 * s); } }
    // her glove on the road
    if (s > .4 && !course.snow) { const h = hand(me, q.y); if (h) { const K = kit(name === 'water' ? 'asphalt' : name), m = due('hand', dt * few * s * 95); W1.x = h.x; W1.z = h.z; W1.y = b_y(W1); for (let i = 0; i < m; i++) { const go = .55 + .4 * Math.random(), w = rnd(1.1) - b.side * .7; if (wetNow > .3) { const d = drop(W1, f, r, n, go, 1.6); d.vx += r.x * w; d.vz += r.z * w; } else if (K.grain > .25 && Math.random() < .75) grain(K, W1, l, f.x * n * go + r.x * w, .4 + 1.5 * Math.random(), f.z * n * go + r.z * w); else if (Math.random() < .22) cloud(K, W1, l, f.x * n * go + r.x * w, f.z * n * go + r.z * w, .020 + .018 * Math.random(), .45 + .3 * Math.random(), .55, .2); else stone(K, W1, l, f.x * n * go + r.x * w * 1.6, .4 + 1.2 * Math.random(), f.z * n * go + r.z * w * 1.6, mix(K.from, K.to, .35 * Math.random())); } } } }
  // the one she races smokes too
  const R = game.r; if (R && !game.endless && !game.net && R.slide > .3 && !R.air && !course.snow && abs(R.s - b.s) < 45) { const h = path.place(R.s, R.u, 0, LA2), K = kit(surfaceAt(course, R.s, R.u, path)), fx = sin(h.h), fz = -cos(h.h); for (let i = due('foe', dt * few * 26 * R.slide * K.haze); i > 0; i--) { const go = .35 + .5 * Math.random(); W1.x = h.x + rnd(.25); W1.y = h.y; W1.z = h.z + rnd(.25); cloud(K, W1, l, fx * R.v * go - cos(h.h) * R.side * 1.5, fz * R.v * go - sin(h.h) * R.side * 1.5, .055 * K.big * (.6 + .8 * Math.random()), K.hang, .7); } }
  traffic(dt, game, path, course, b); tumble(dt, game, me, course); air(dt, b, path, course);
}
const LA2 = {}, LCAR = {}, PC = {}, HC = {}, CW_ = [0, 0, 0, 0];
// what drives by: water from a puddle, dust and stones from everything that lies loose, and a little grit from the road's edge
function traffic(dt, game, path, course, b) {
  carT += dt; if (carT < .06) return; carT = 0; if (course.snow) return; for (const c of game.cars) {
    const v = c.now ?? c.v; if (!c.on || c.off || !(v > 4) || abs(c.s - b.s) > 60) continue; const s0 = c.s - c.dir * c.half * .62, p = path.place(s0, c.u, 0, PC), h = path.at(c.s, HC).h, l = lean(s0, c.u, LCAR), Fx = sin(h) * c.dir, Fz = -cos(h) * c.dir, Rx = cos(h), Rz = sin(h), side = c.u < 0 ? -1 : 1; coverOf(course, s0, side * 4.9, path, CW_); let top = -1, most = .25; for (let i = 0; i < 4; i++) if (CW_[i] > most) { most = CW_[i]; top = i; }
    for (const e of [-1, 1]) { const u = c.u + e * .78, on = surfaceAt(course, s0, u, path); W1.x = p.x + Rx * e * .78; W1.z = p.z + Rz * e * .78; W1.y = p.y + (l.x * Rx + l.z * Rz) * e * .78;
      if (on === 'water') { sheet(W1, l, Fx * v * .9, Fz * v * .9, Rx * e * .5 - Fx, .28, Rz * e * .5 - Fz, .28 + .012 * v, .26, .8); if (Math.random() < .6) mist(W1, l, Fx * v * .5, Fz * v * .5, .26, .20, .9); continue; }
      // on bare asphalt the dust of the place still trails behind a truck, thinner
      const loose = on !== 'asphalt', K = kit(loose ? on : top >= 0 ? COVERS[top] : 'gravel'), much = (loose ? 1 : top >= 0 ? .34 * most : .07) * clamp(v / 9) * few; if (Math.random() < much * K.haze) cloud(K, W1, l, Fx * v * .35 + rnd(.6), Fz * v * .35 + rnd(.6), (.10 + .07 * Math.random()) * K.big, K.hang * (.8 + .5 * Math.random()), loose ? .75 : .42, .3 + .4 * Math.random());
      if (Math.random() < much * 1.4 + (e === side ? .16 : 0)) stone(K, W1, l, Fx * v * (.1 + .5 * Math.random()) + rnd(1.8), .8 + 2 * Math.random(), Fz * v * (.1 + .5 * Math.random()) + rnd(1.8), mix(K.from, K.to, Math.random())); if (loose) for (let i = 0; i < 5 * K.grain; i++) grain(K, W1, l, Fx * v * .4 + rnd(1.5), .8 + 2 * Math.random(), Fz * v * .4 + rnd(1.5)); } }
}
function tumble(dt, game, me, course) {
  const rag = game.crash && me.rag; if (!rag) return; if (rag.jolt > .25) { snd.play('knock', rag.jolt); game.shake = max(game.shake, rag.jolt); } if (!(rag.v > 3 && Math.random() < dt * 46)) return;
  const x = rag.W.pel.x, v = rag.W.pel.v, on = course.snow ? 'snow' : surfaceAt(course, rag.s ?? game.b.s, rag.u, o.path); W1.x = x.x + rnd(.3); W1.y = x.y - .08; W1.z = x.z + rnd(.3);
  if (on === 'water') { const p = drop(W1, NIL, NIL, 0, 0, 1.8); p.vx = v.x * .5 + rnd(1.4); p.vz = v.z * .5 + rnd(1.4); return; } if (on === 'grass' || on === 'snow') { leaf(W1.x, W1.y, W1.z, v.x * .5 + rnd(1.4), 1 + Math.random() * 1.8, v.z * .5 + rnd(1.4), .045, 1, one(LEAF()), 4); return; }
  const K = kit(on); W1.y -= .1; cloud(K, W1, NIL, v.x * .45 + rnd(.8), v.z * .45 + rnd(.8), (.09 + .06 * Math.random()) * K.big, K.hang, .7, .4); for (let i = 0; i < 2 + 3 * K.chips; i++) { const p = stone(K, W1, NIL, v.x * .6 + rnd(1.8), 1 + 2 * Math.random(), v.z * .6 + rnd(1.8), mix(K.from, K.to, Math.random())); p.floor = undefined; p.life = .7; }
}
// ---------- what the wind carries. C.air: { plumeria, koa, leaf, seed, sand, cinder, dust, ash }: how many a second of each. without it: what suits the place
const SHED = { plumeria: ['#fffdf4', '#fff3cf', '#ffe48a'], koa: ['#6f8f34', '#93a83f', '#c7b04a'], leaf: ['#8a6a35', '#b48f45', '#6d7a35'], seed: ['#f6f9e2', '#ffffff', '#e9e6c8'], sakura: ['#ffc9dc', '#ffe3ea', '#f7a3c4'] }; let shed = null; const wind = {};
function air(dt, b, path, course) {
  if (course.snow) return; shed ||= Object.fromEntries(Object.entries(SHED).map(([k, v]) => [k, v.map(hex)])); let A = course.air; if (!A) { coverOf(course, b.s, 5, path, CW_); A = course.air_ ||= { plumeria: course.ground.cover === 'cinder' ? 0 : 1.6, koa: course.ground.cover === 'cinder' ? 0 : 4, sand: CW_[0] > .3 || course.ground.cover === 'sand' ? 26 : 0, cinder: CW_[2] > .3 || course.ground.cover === 'cinder' ? 16 : 0, dust: CW_[1] > .3 ? 1 : 0 }; }
  for (const k in A) { wind[k] = (wind[k] || 0) + dt * A[k] * (lite ? .5 : 1) * (course.dark ? .3 : 1); while (wind[k] > 1) { wind[k]--; const d = 3 + Math.random() * 30, low = k === 'sand' || k === 'cinder' || k === 'dust', p = path.place(b.s + d, rnd(low ? 6 : 9), low ? .03 : .4 + Math.random() * 5, PC), h = path.at(b.s + d, HC).h, wx = cos(h), wz = sin(h);
    if (k === 'sand') { const K = kit('sand'), t = grain(K, p, NIL, wx * (3 + 3 * Math.random()) + rnd(.6), .25 * Math.random(), wz * (3 + 3 * Math.random()) + rnd(.6), .0030); t.floor = undefined; t.y += Math.random() ** 3 * .7; t.g = .1; t.drag = 0; t.life = 1.1 + Math.random(); t.stretch = .014; }
    else if (k === 'cinder' || k === 'ash') { const t = specks.take(9, p.x, p.y + Math.random() ** 2 * 2.2, p.z); t.vx = wx * (1.5 + 2 * Math.random()) + rnd(.5); t.vy = .1 + rnd(.25); t.vz = wz * (1.5 + 2 * Math.random()) + rnd(.5); t.g = 0; t.drag = .05; t.size = .0035 + .004 * Math.random(); t.stretch = .02; t.life = 2 + Math.random() * 2; t.a = .85; t.c = one(kit('cinder').chip); }
    else if (k === 'dust') cloud(kit('dirt'), p, NIL, wx * 1.8, wz * 1.8, .10, 2.6, .30, .1);
    else { const big = k === 'plumeria', t = leaf(p.x, p.y, p.z, wx * (.8 + 1.4 * Math.random()) + rnd(.7), -.3 - Math.random() * .5, wz * (.8 + 1.4 * Math.random()) + rnd(.7), big ? .030 + Math.random() * .020 : k === 'koa' ? .013 + Math.random() * .010 : k === 'leaf' ? .028 + Math.random() * .02 : k === 'sakura' ? .035 + Math.random() * .025 : .016 + Math.random() * .016, 4, one(shed[k] || shed.seed), 0); t.drag = .1; t.w = big ? 1 : k === 'koa' ? 2 : 0; } } }
}

// what lies beside the road, as a picture for the two materials that draw it
const lay = (p, w) => { const m = coverMap(p.course, p); for (const k of [w.roadMat, w.landMat]) if (k?.uniforms.uCov) k.uniforms.uCov.value = m.t; return m; };
const GO = new THREE.Vector3(), WAS = new THREE.Vector3(), api = { specks, marks, group, splash, burst, fly, sparks, soak(p, w) { lay(p, w).fill(-64, p.length); return soak(p); }, puddles(p, w) { const m = lay(p, w), q = puddles(p), { step, clear } = q; q.step = s => { m.ahead(s); step.call(q, s); }; q.clear = () => { m.start(); m.ahead(0); clear.call(q); }; return q; }, use(f) { wetAt = f; onRoad(o.path, f); }, get wet() { return wetNow; }, ground: 'asphalt', loose: 0,
  // go: how the camera flies. whatever is small and quick is drawn out along its way across the picture
  step(dt) { if (dt > 0) { GO.copy(C.position).sub(WAS).divideScalar(dt); WAS.copy(C.position); if (GO.lengthSq() < 3600) specks.go.lerp(GO, .4); else specks.go.set(0, 0, 0); } specks.step(dt); }, reset() { specks.empty(); marks.clear(); slideT = 0; }, shift(d) { specks.shift(d); marks.shift(d); } };
// for places that throw something up themselves: a cloud, stones or grains of any ground. q: { x, y, z } on it, v: { x, y, z } metres a second
api.puff = (name, q, v, size = .08, a = .7) => { const K = kit(name); return cloud(K, q, NIL, v.x, v.z, size * K.big, K.hang, a, v.y); };
api.chips = (name, q, v, n = 6, wild = 1.5) => { const K = kit(name); for (let i = 0; i < n; i++) stone(K, q, NIL, v.x + rnd(wild), v.y * (.5 + Math.random()), v.z + rnd(wild), mix(K.from, K.to, Math.random() ** 1.6)); };
stage.fx = api; return api;
}
