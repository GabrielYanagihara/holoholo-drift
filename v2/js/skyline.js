// Skyline: Honolulu's elevated rail line as a longboard ride. The line, its rules, the viaduct, the stations, the trains and the town underneath.
// Shapes, sizes, colours, station names and the train come from the owner's own game Linekeeper (Unity), rebuilt here from the same numbers. x there is metres to the right of the right-hand track, y = 0 the top of the rail.
// Two things are not as in life, on purpose: the real guideway is nearly flat, and this one runs in long dips and short climbs like a cheerful roller coaster; and the rails lie 2.24 m apart instead of 1.44, so that a longboard has room between them (js/rails.js rides the same width).
import { THREE, U, COMMON_F, WETNESS, mat, at, hex, rng, clamp, mix, sst, ease, sin, cos, abs, sign, min, max, floor, hypot, PI } from './common.js';
import { Path, Endless, START, GATE, hard } from './path.js';
import { World } from './world.js';
import { Board } from './game.js';
import { RailBoard, RailGame, RailThings, GAUGE, RAIL, pictures, picture } from './rails.js';
import { Kit, M } from './kit.js';
import { LIT, caster } from './light.js';
import { CLOUDY } from './ground.js';
import { ROLL } from './wheels.js';
import { hang } from './wires.js';
import { text } from './kit-road.js';
import { pools } from './rain.js';
import { once, hash, lie, along } from './kit-town.js';
import { stage } from './stage.js';
import * as snd from './audio.js';

export const TR = 2.2, EDGE = 4.9;                    // from the middle to the middle of each track, and to the outside of the parapet
const WALK = .135;                                   // how high the walkway between the tracks lies over the deck: the rival's wheels stand on it
const HIGH = 12.5, SPAN_ = 100 / 3, FLOOR = .98;      // how high the deck stands over the town on average, from pier to pier, how high a platform is
const TRAIN = 64, CAR = 16, FAST = .75;               // how long a train is, one car of it, and how fast it comes: a part of her own speed
export const prepare = () => pictures('hikers', '../skyline/riders', '../skyline/train');
// the whole line in its order (the first thirteen run today)
export const STOPS = ['Kualakaʻi', 'Keoneʻae', 'Honouliuli', 'Hōʻaeʻae', 'Pouhala', 'Hālaulani', 'Waiawa', 'Kalauao', 'Hālawa', 'Makalapa', 'Lelepaua', 'Āhua', 'Kahauiki', 'Mokauea', 'Niuhelewai', 'Kūwili', 'Hōlau', 'Kuloloia', 'Kaʻākaukukui', 'Kūkuluaeʻo', 'Kālia'];
const ACCENT = ['#178cb2', '#239a80', '#d76c47', '#1977ac', '#67508e', '#2f8969', '#2d8895', '#b06075', '#eb9039', '#285d8e', '#237b9e', '#159782', '#cb794b', '#b54e32', '#d48645', '#497888', '#ad4740', '#147a81', '#a47146', '#118c98', '#587b83'];

// ---------- the line
const line = Base => class extends Base {
  once(k, f) { if (this.known?.seed !== this.seed_) this.known = { seed: this.seed_, m: new Map() }; const m = this.known.m; if (!m.has(k)) m.set(k, f()); return m.get(k); }
  get seed_() { return this.endless ? this.seed : this.course.seed; }
  // the stations between two places: { s: the middle, n: which one, k: what kind of roof, stop: a train stands there on the right (1) or the left track (-1) }
  stations(s0, s1) { if (!this.endless) return this.course.stations.filter(t => t.s > s0 - 40 && t.s < s1 + 40); const L = []; for (let i = max(0, floor((s0 - 540) / GATE)); i * GATE + 460 < s1; i++) { const s = i * GATE + 500; if (s > s0 - 40 && s < s1 + 40) L.push(this.once('t' + i, () => ({ s, n: (i + 1) % STOPS.length, k: i % 3, stop: [-1, 1, 0][i % 3] }))); } return L; }
  station(s, pad = 0) { for (const t of this.stations(s, s)) if (abs(s - t.s) < 35 + pad) return t; return null; }
  trail(s) { return .16 * sin(s * .06 + this.ph[0]); }     // the walkway between the tracks, where the rival rides
  // ---- the town below. it is a little hilly, but smoother than the line above it, so the piers are now short, now tall. it only knows how far along the line a place is
  raw(s) { return this.y[clamp(Math.round(s + this.o), 0, this.n - 1)]; }
  low(j) { const m = this.lows?.seed === this.seed_ ? this.lows.m : (this.lows = { seed: this.seed_, m: new Map() }).m; let y = m.get(j); if (y !== undefined) return y; const s = j * 20; let a = 0; for (let k = -9; k <= 9; k++) a += this.raw(s + k * 20); y = min(a / 19 - HIGH, this.raw(s) - 8); if (s + 200 < this.n - this.o) m.set(j, y); return y; }
  lowland(s) { const f = s / 20, j = floor(f); return mix(this.low(j), this.low(j + 1), f - j); }
  // where the line crosses z, both in metres that never change
  cross(z) { const Z = this.z; let a = 0, b = this.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (Z[m] > z) a = m; else b = m; } const t = clamp((z - Z[a]) / ((Z[b] - Z[a]) || 1)), q = this.q_ ||= {}; q.s = a + t - this.o; q.x = mix(this.x[a], this.x[b], t); q.h = this.h[a]; return q; }
  // how high the town is at a place: it climbs to the left, towards the mountains, and falls a little to the right, towards the harbor
  town(x, z) { const q = this.cross(z), e = x - q.x; return this.lowland(q.s) + 26 * sst(110, 620, -e) - 7 * sst(60, 420, e) + .5 * sin(x * .021) * sin(z * .017); }
  rise(s, u) { if (abs(u) < 5.75) return 0; const p = this.at(s, this.p_ ||= {}); return this.town(p.x + this.ox + cos(p.h) * u, p.z + this.oz + sin(p.h) * u) - p.y - this.oy; }
};
export class SkyPath extends line(Path) { }
export class SkyEndless extends line(Endless) {
  grow(to, from) { super.grow(to + 420, from); }
  // in every kilometre a station in the middle and a gate at the end, both on straights, and between them dips, climbs and long sweeps
  bend() {
    const s = this.m - this.o, r = this.r, d = hard(s), k = floor((s + 100) / 500) + 1, half = k % 2 ? 78 : 62, a = k * 500 - half; if (a - s < 45) { this.put(k * 500 + half - s, 0, k % 2 ? .012 : .055); return; }
    this.up = !this.up; const climb = this.up && r() < .7, L0 = min(a - s, climb ? 48 + r() * 26 : 105 + r() * 90), g = climb ? -.030 - r() * .012 : mix(.074, .092, d) + r() * .014; if (climb && r() < .5) { this.put(L0, 0, g); return; }
    const R = mix(400, 235, d) + r() * 190; let q = abs(this.head) > .45 ? -sign(this.head) : r() < .75 ? -this.last : this.last; if ((.95 - q * this.head) * R < 50) q = -q; const L = min(L0, (.95 - q * this.head) * R); this.last = q; this.put(L, q * R, g);
  }
}

// ---------- the rider. between the rails and on them she rides as at Koko Head; here there are two tracks, and a jump with a lean towards the other one carries her across
const pace = (v, g, tuck, rail, up, slide) => (9.81 * g * 3.0 * (up ? .6 : 1) + (up ? 0 : rail ? 1.9 : .3 + 1.7 * tuck) - (up ? .0012 : rail ? .0036 : mix(.0050, .0034, tuck)) * v * v - slide * (1.1 + .14 * v));
export class SkyBoard extends RailBoard {
  reset(s, u) { this.lane = 1; this.hop = null; this.over = false; super.reset(s, 0); this.u = TR; }
  // on a rail the free hand rests on the cover of the power rail, half a metre further out and twice as high as the rail
  pose(shake) { const o = super.pose(shake); if (this.rail) o.hand = [.53, .31 - RAIL + .035]; return o; }
  get strain() { return this.air ? 0 : this.rail ? .08 + .75 * sst(.35, 1, this.tip) : .05 * sst(8, 24, this.v); }
  step(dt, inp) {
    const v0 = this.v, P = this.path, k = P.curve(this.s), need = v0 * v0 * k; let c = this.lane * TR, steer = this.over ? this.rail ? -this.rail : clamp((c - this.u) * 2 - this.vu, -.6, .6) : inp.steer; const h = this.hop;
    // a fast bend carries her outwards, unless she slides
    if (!this.air && !this.rail) this.vu -= need * .55 * dt * (1 - .8 * this.slide);
    if (h && this.air) { const w = clamp((this.air.t - h.t) / (.95 - h.t)); h.tl = ease(h.tl, inp.steer * h.to > .3 && this.air.t > .5 ? h.to * GAUGE : 0, 9, dt); this.u = mix(h.u, c + h.tl, w * w * (3 - 2 * w)); this.vu = 0; steer = 0; }
    const u0 = this.u; this.u -= c; const ev = super.step(dt, { ...inp, steer }); this.u += c; if (h) { if (this.air) this.vu = clamp((this.u - (h.was ?? u0)) / dt, -7, 7); else { this.hop = null; this.vu = 0; } h.was = this.u; }
    if (this.air && !h && this.air.t < .28 && inp.steer * -this.lane > .3 && !this.over) { this.hop = { t: this.air.t, u: this.u, to: -this.lane, tl: 0 }; this.air.dir = -this.lane; this.lane = -this.lane; ev.push(['swap']); }
    // too fast through a bend without sliding, and the wheels climb the outer rail: she is thrown onto it, already leaning
    const n = ev.findIndex(e => e[0] === 'nudge'); if (n >= 0 && abs(need) > 3.6 && this.slide < .35 && !this.over) { const o = -sign(need); if ((this.u - c) * o > 0) { ev.splice(n, 1); this.rail = o; this.tip = .26; this.vu = 0; ev.push(['grind', false]); } }
    this.rough = 0; this.y = this.jy + this.lift; const g = P.at(this.s, this._q ||= {}).g; this.v = max(5, v0 + pace(v0, g, this.tuck, this.rail, this.air, this.slide) * dt); if (this.time < 3) this.v = max(this.v, min(12, 6 + this.time * 2.2)); return ev;
  }
}
// the rival rides on the walkway between the two tracks, where no train ever comes
class Walker extends Board {
  step(dt, inp) {
    const P = this.path, p = P.at(this.s, this._p ||= {}), u = P.trail(this.s), d = (P.trail(this.s + 3) - P.trail(this.s - 3)) / 6, k = P.curve(this.s), need = this.v * this.v * k, want = abs(need) > 3 || this.v > 27.5 ? 1 : 0; this.time += dt; this.push = 0; if (want && this.slide < .05) this.side = sign(k) || 1; this.slide = ease(this.slide, want * .8, want ? 6 : 4, dt); if (this.slide < .004) this.slide = 0; this.tuck = ease(this.tuck, !want && inp.tuck ? 1 : 0, 3, dt);
    this.v = max(5, this.v + (pace(this.v, p.g, this.tuck, 0, 0, this.slide * .4) + (inp.boost || 0)) * dt); if (this.time < 3) this.v = max(this.v, min(11, 6 + this.time * 2)); this.s += this.v * dt; this.u = u; this.vu = d * this.v; this.slip = Math.atan2(d, 1); this.lean = ease(this.lean, clamp(need / 12, -.4, .4) * (1 - this.slide), 5, dt); this.landed = max(0, this.landed - dt * 2.6); this.y = 0; return [];
  }
  pose(shake) { return { ...super.pose(shake), floor: WALK }; }
}

// ---------- the rules. what lies between the rails she hops or rides round; what fills a whole track (work, a cart, a train that stands) can be seen from afar and means: jump across. the other track is always free there
const KIT = { toolbox: { w: .32, h: .36 }, spool: { w: .34, h: .44 }, coconuts: { w: .30, h: .30 }, lunch: { w: .30, h: .40 } }, KINDS = Object.keys(KIT), NAME = { toolbox: 'toolbox', spool: 'cable spool', coconuts: 'coconuts', lunch: 'lunch cooler' };
const LONG = { work: 11, cart: 8 }, CLEARLY = 280;    // how long a block is, and from how far a train is seen coming
export class SkyGame extends RailGame {
  reset() { if (!(this.b instanceof SkyBoard)) { this.b = new SkyBoard(this.path); this.r = new Walker(this.path); } this.swapT = -9; super.reset(); this.b.lane = 1; this.b.u = TR; this.cam.u = TR; this.r.u = this.path.trail(this.r.s); }
  draw(fair) {
    if (window.__seed !== undefined) return window.__seed; const J = fair ? this.judge ||= new SkyGame(this.path, this.course) : null; let best = 0, far = -1;
    for (let k = 0; k < 6; k++) { const lot = Math.random() * 2 ** 31 | 0; if (!J) return lot; J.next = lot; J.reset(); for (let i = 0; i < 15000 && !J.done && !J.crash; i++) { J.step(1 / 60, J.pilot(J.b)); J.events.length = 0; } if (J.done) return lot; if (J.b.s > far) { far = J.b.s; best = lot; } } return best;
  }
  make(n) { this.cars = []; this.things ||= Array.from({ length: n * KINDS.length }, (_, i) => ({ kind: KINDS[i % KINDS.length], ...KIT[KINDS[i % KINDS.length]] })); for (const t of this.things) Object.assign(t, { s: -1e6, u: 0, jump: 1, gone: 1, over: 0, hit: 0 }); this.gaps = []; }
  begin(seed, s) { this.blocks = []; this.runs = []; this.last = null; const r = rng(seed); this.q = { r, s: s + r() * 30, train: -1e9, quiet: -1e9, lie: { 1: -1e9, '-1': -1e9 }, wall: { 1: -1e9, '-1': -1e9 }, did: 0, n: 0 }; }
  put(seed) { this.make(10); this.begin(seed, 118); const end = this.path.finish - 95; while (this.q.s < end) this.next_(end); return [...this.things.filter(t => t.s > 0).map(t => [t.kind, t.s, t.u]), ...this.blocks.map(b => ['block', b.a, b.lane * TR])]; }
  open() { this.make(7); this.begin(this.path.seed + 5, 125); this.more = -1; this.ahead(); }
  ahead() {
    const s0 = this.b.s, P = this.path; if (s0 < this.more) return; this.more = s0 + 8; P.grow(s0 + 1000, s0); for (const t of this.things) if (t.s > 0 && t.s < s0 - 60) { t.s = -1e6; t.gone = 1; }
    this.blocks = this.blocks.filter(b => b.b > s0 - 90); this.runs = this.runs.filter(t => !t.off); while (this.q.s < s0 + 560) this.next_(1e9);
  }
  // puts down whatever comes next. q.train: where the last train met her. quiet: no train may meet her before that. lie, wall: where the last small thing and the last block lay, on each track
  next_(end) {
    const q = this.q, r = q.r, P = this.path, d = P.endless ? hard(q.s) : .55 * clamp(q.s / 1600), st = P.stations(q.s + 40, q.s + 700).find(t => t.s > q.s + 40 && t.stop && t.s > q.did), stop = st ? st.s - 33 - 125 : 1e9;
    if (q.s >= stop) { // a train that stands at its platform
      q.did = st.s; if (st.stop < 0 && q.train + 280 > st.s - 33) return; this.block(st.stop, st.s - 33, st.s + 33, 'stop'); if (st.stop < 0) { q.quiet = st.s + 270; q.s = st.s + 45; } else this.after(st.s + 33, .9, end); return; }
    let lim = min(stop, end); if (P.endless) { const g = (floor((q.s + 50) / GATE) + 1) * GATE; if (g - q.s < 60) { q.s = g + 50; return; } lim = min(lim, g - 50); }
    const x = r(), to = m => { q.s = min(max(q.s + 1, m), max(q.s + 1, stop)); };
    if (x < .30 && q.n) { // the right track is closed
      const a = max(q.s + 25, q.lie[-1] + 100, q.train + 135, q.wall[-1] + 120), kind = r() < .5 ? 'work' : 'cart', b = a + LONG[kind]; if (b + 60 < lim && !this.close(a)) { q.n = 0; this.block(1, a, b, kind); this.after(b, .8, lim); return; } }
    else if (x < .50) { // a train goes by on the left one
      const m = max(q.s + 70, q.train + 430, q.quiet); if (m + 20 < lim) { this.run(m); to(m + 30); return; } }
    else if (x < .58 && q.n) { // work on the left one
      const a = max(q.s + 20, q.train + 290, q.wall[1] + 120); if (a + 40 < lim && !this.close(a)) { this.block(-1, a, a + LONG.work, 'work'); q.quiet = a + 260; to(a + 50); return; } }
    // something small between the rails
    const s = q.s, lane = r() < .74 ? 1 : -1; if (s < lim - 10 && s > q.wall[lane] + 48) { const free = this.things.filter(t => t.s < 0 && t.kind !== this.last), t = free[r() * free.length | 0]; if (t) { this.last = t.kind; q.n++; q.lie[lane] = s; Object.assign(t, { s, u: lane * TR + (r() < .5 ? -1 : 1) * (.20 + .30 * r()), turn: (r() - .5) * 1.4, gone: 0, over: 0, hit: 0 }); } } to(s + mix(66, 42, d) + r() * mix(50, 36, d));
  }
  close(s) { return this.path.stations(s - 60, s + 60).length; }
  block(lane, a, b, kind) { this.q.wall[lane] = b; this.blocks.push({ lane, a, b, kind, told: 0 }); }
  run(m) { this.q.train = m; this.runs.push({ m, s: 1e9, v: 0, on: false, off: false, seen: 0 }); }
  // behind a block on the right a train soon sends her back there
  after(b, p, lim) { const q = this.q, r = q.r, m = max(b + 85 + r() * 70, q.quiet, q.train + 330); if (r() < p && m < lim + 5) { this.run(m); q.s = max(q.s + 1, m + 42 + r() * 20); } else q.s = max(q.s + 1, b + 52); }
  // seconds until a track is closed for her: 0 it is now, 99 it is free as far as she can see
  shut(lane) { const b = this.b, v = max(b.v, 8); let t = 99; for (const k of this.blocks) if (k.lane === lane && k.b > b.s - .5) t = min(t, max(0, k.a - b.s) / v); if (lane < 0) for (const n of this.runs) if (!n.off && (n.on ? n.s + TRAIN > b.s - 2 : n.m > b.s && n.m - b.s < CLEARLY)) t = min(t, max(0, n.m - b.s) / v); return t; }
  pilot(b) {
    const o = this.b; this.b = b; const mine = this.shut(b.lane), other = this.shut(-b.lane), land = [b.s + b.v * .95, b.s + b.v * 1.5 + 3], blocked = this.things.some(t => !t.gone && t.u * -b.lane > 0 && t.s > land[0] && t.s < land[1]); this.b = o;
    if (b.air || b.load) { if (b.plan && (b.load || !b.hop && b.air.t < .28)) return { steer: -b.lane, jump: false, slide: false, tuck: false }; if (b.hop) return { steer: 0, jump: false, slide: false, tuck: false }; } else { b.plan = other > 2.6 && (mine < 2.9 || b.lane < 0 && other > 6) && (!blocked || mine < 1.5); if (b.plan) return { steer: -b.lane, jump: true, slide: false, tuck: false }; }
    const c = b.lane * TR, all = this.things, rush = this.rush_; this.things = all.filter(t => !t.gone && t.u * c > 0 && t.s > b.s - 2 && t.s < b.s + 95).map(t => ({ ...t, u: t.u - c })); this.rush_ = mine < 4.5; b.u -= c; const i = super.pilot(b); b.u += c; this.things = all; this.rush_ = rush;
    if (b.load || b.air && b.air.t < .3 || i.jump) i.steer = b.lane > 0 ? max(i.steer, -.28) : min(i.steer, .28); const need = abs(b.v * b.v * b.path.curve(b.s + 6)); if (need > (b.slide > .3 ? 2.4 : 3.3) && !b.rail) { i.slide = true; i.tuck = false; } return i;
  }
  award(n, name, kind) { if (!name) { const t = this.things.find(t => t.over === 1); if (t) t.over = 2; name = 'Over the ' + (NAME[t?.kind] || 'gap'); } return super.award(n, name, kind); }
  step(dt, inp) {
    const b = this.b, lane = b.lane, live = this === stage.game?.() && !this.opening; b.over = !!this.done; super.step(dt, inp); if (this.crash) return; if (b.lane !== lane) this.swapT = this.time; if (this.done || this.net?.ghost > 0) return;
    // a long slide through a bend is worth what it is on every road
    if (b.slide > .5) { const m = b.v * dt, q = m * 15 * clamp((b.v - 12) / 14, 0, 1.2) * sst(1.5, 5, abs(b.need)); this.slideRun += m; this.runPts += q; this.score += q; } else if (b.slide < .1 && this.slideRun) { if (this.runPts > 40) this.events.push(['points', 'Slide', Math.round(this.runPts / 10) * 10, 0, 'slide']); this.slideRun = this.runPts = 0; }
    for (const k of this.blocks) {
      const on = abs(b.u - k.lane * TR) < 1.75; if (on && b.s > k.a - .7 && b.s < k.b) { this.fall(k.kind); this.crash.vel.multiplyScalar(k.kind === 'stop' ? .16 : .5); this.crash.vel.y = 3; return; }
      if (!k.paid && b.s > k.a) { k.paid = 1; if (this.time - this.swapT < 1.75) this.award(250, 'Just in time', 'near'); }
      if (live && !k.told && b.lane === k.lane && !b.air && k.a - b.s < b.v * 4.4 && k.a > b.s) { k.told = 1; stage.pop(k.kind === 'stop' ? 'Train ahead' : 'Track closed', k.lane > 0 ? 'lean left and jump across' : 'lean right and jump across', 'warn'); }
    }
  }
  traffic(dt) {
    if (this.net) this.net.traffic(dt); if (!this.runs) return; const b = this.b, live = this === stage.game?.() && !this.opening;
    for (const n of this.runs) {
      if (n.off) continue; if (!n.on) { if (b.s < n.m - CLEARLY || b.s > n.m) continue; n.on = true; n.s = n.m + (n.m - b.s) * FAST; n.v = b.v * FAST; }
      const was = n.s; if (this.crash && was > b.s) { n.v = max(0, min(n.v, Math.sqrt(max(0, was - this.crash.s - 9) * 9))); n.s -= n.v * dt; } else if (b.s < n.m && !this.crash) { n.s = min(was, n.m + (n.m - b.s) * FAST); n.v = ease(n.v, (was - n.s) / max(dt, 1e-4), 8, dt); } else { n.v = ease(n.v, 17, 1.5, dt); n.s -= n.v * dt; }
      if (n.s + TRAIN < b.s - 90) { n.off = true; continue; } if (this.crash || this.done) continue; const d = n.s - b.s, over = abs(b.u + TR) < 1.72, t = d / max(1, b.v + n.v);
      // nobody is ever run over: with the train almost there she throws herself off the track
      if (over && d < 6 && d > -TRAIN) { this.fall('train'); const p = this.path.at(b.s), v = this.crash.vel; v.set(sin(p.h) * b.v * .45 + cos(p.h) * 7.5, 3.6, -cos(p.h) * b.v * .45 + sin(p.h) * 7.5); this.events.push(['bump']); return; }
      if (live && !n.told && b.lane < 0 && !b.air && t < 2.7 && d > 0) { n.told = 1; stage.pop('Train!', 'lean right and jump across', 'warn'); }
      if (d < 20 && d > -TRAIN - 4) this.shake = max(this.shake, .34);
      if (!n.seen && d <= 0) { n.seen = 1; const ago = this.time - this.swapT; if (ago < 1.9) this.award(mix(900, 400, clamp((ago - .7) / 1.2)), ago < 1.2 ? 'Last-second switch!' : 'Switched in time', 'near'); else if (b.rail < 0) this.award(300, 'Grind past the train', 'near'); else this.award(80, 'Train wave', 'near'); }
    }
  }
  // for the camera a train and a block are what a car is elsewhere: it keeps out of them and holds still
  camera(dt, C, body, still, portrait) {
    const cars = this.cars, b = this.b, q = (s, long, lane, v, dir) => ({ on: true, off: false, s, half: long / 2, u: lane * TR * .86, v, now: v, dir }); this.cars = []; for (const k of this.blocks || []) if (k.b > b.s - 12 && k.a < b.s + 60) this.cars.push(q((k.a + k.b) / 2, k.b - k.a, k.lane, 0, 1)); for (const n of this.runs || []) if (n.on && !n.off && n.s < b.s + 90 && n.s + TRAIN > b.s - 14) this.cars.push(q(n.s + TRAIN / 2, TRAIN, -1, n.v, -1));
    super.camera(dt, C, body, still, portrait); this.cars = cars;
  }
  // up here the eye stands higher: the tracks far ahead must be seen, and the town over the parapet
  clear(T, sl, up, roll, tuck, dt) { const w = super.clear(T, sl, up, roll, tuck, dt); T[0] += .45; T[1] += .50 * (1 - .5 * up); T[5] += 1.6; return w; }
}

// ---------- the train: white enamel, a dark band of glass, the green stripe and the thin rainbow. its sides are the picture painted for Linekeeper, its nose the same rows of points. no seal, no letters
class Shell {
  constructor() { this.P = []; this.N = []; this.C = []; this.Q = []; this.I = []; }
  // three or four corners [x, y, z], z forwards. q: their places in the picture. kind: 0 paint, 1 picture, 2 lamp, 3 glass
  face(L, col, q = null, kind = q ? 1 : 0) { const [a, b, c] = L, k = this.P.length / 3, x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], d = L[3] || c, y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = hypot(...n) || 1, h = hex(col || '#ffffff'); L.forEach((p, i) => { this.P.push(p[0], p[1], -p[2]); this.N.push(n[0] / l, n[1] / l, -n[2] / l); this.C.push(h.r, h.g, h.b); this.Q.push(q ? (q[i][0] - 100) / 2000 : 0, q ? 1 - (q[i][1] - 150) / 410 : 0, kind); }); this.I.push(k, k + 1, k + 2); if (L[3]) this.I.push(k, k + 2, k + 3); return this; }
  box(x, y, z, w, h, d, col, f = 'xXyYzZ') { const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2]; for (const e of [0, 1]) { if (f.includes('xX'[e])) this.face([[X[e], Y[0], Z[0]], [X[e], Y[0], Z[1]], [X[e], Y[1], Z[1]], [X[e], Y[1], Z[0]]], col); if (f.includes('yY'[e])) this.face([[X[0], Y[e], Z[0]], [X[1], Y[e], Z[0]], [X[1], Y[e], Z[1]], [X[0], Y[e], Z[1]]], col); if (f.includes('zZ'[e])) this.face([[X[0], Y[0], Z[e]], [X[1], Y[0], Z[e]], [X[1], Y[1], Z[e]], [X[0], Y[1], Z[e]]], col); } return this; }
  geo() { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', this.P, 3); F('normal', this.N, 3); F('aCol', this.C, 3); F('aQ', this.Q, 3); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
const Yv = v => .685 + (535 - v) * .0078, WIDTH = v => v >= 247 ? 1.59 : v >= 216 ? mix(1.555, 1.59, (v - 216) / 31) : v >= 185 ? mix(1.46, 1.555, (v - 185) / 31) : mix(1.27, 1.46, (v - 168) / 17), JOINT = 6.34, ENAMEL = '#f2f2f4', BLACK = '#171d27';
// rows of the nose from the bottom up: height in the picture, how far forward the corner is, where that lies in the picture, half the width of the face
const NOSE = [[535, 7.46, 109, 1.20], [496, 7.53, 103, 1.25], [441, 7.62, 88, 1.29], [430, 7.62, 89, 1.29], [423, 7.61, 91, 1.29], [414, 7.59, 93, 1.29], [390, 7.54, 102, 1.28], [368, 7.48, 110, 1.27], [278, 7.18, 148, 1.21], [258, 7.11, 158, 1.18], [247, 7.06, 166, 1.16], [232, 6.98, 181, 1.14], [216, 6.86, 199, 1.12], [197, 6.65, 231, 1.08], [185, 6.48, 256, 1.03], [168, JOINT, 304, 1.00]];
const carriage = once(cab => {
  const K = new Shell(), V = [168, 185, 216, 247, 535], front = cab ? JOINT : 7.78;
  for (const s of [-1, 1]) { // the sides: a car in the middle of the train is the rear half of the picture twice, back to back
    for (const [z0, z1, u0, u1] of cab ? [[JOINT, -7.78, 232, 2074]] : [[7.78, 0, 2074, 1163], [0, -7.78, 1163, 2074]]) for (let i = 1; i < V.length; i++) { const p = (z, v) => [s * WIDTH(v), Yv(v), z], a = V[i - 1], b = V[i]; K.face([p(z0, a), p(z1, a), p(z1, b), p(z0, b)], null, [[u0, a], [u1, a], [u1, b], [u0, b]]); }
    K.box(s * .942, 3.55, (front - 7.78) / 2, .05, .06, front + 7.78, '#737c88', 'xXY'); for (const e of [-1, 1]) { const z = e * 5.24; K.box(0, .48, z, 1.96, .4, 2.42, '#21252a', 'zZxX').box(s * 1.1, .47, z, .2, .2, 2.3, '#3b3f47', 'xXY'); for (const j of [-1, 1]) for (let i = 0; i < 12; i++) { const q = i / 12 * 2 * PI, w = (i + 1) / 12 * 2 * PI, c = [s * 1.0, .33, z + j * .856], R = a => [c[0], .33 + .33 * cos(a), c[2] + .33 * sin(a)]; K.face([c, R(q), R(w)], '#4a4549'); K.face([R(q), [s * .85, ...R(q).slice(1)], [s * .85, ...R(w).slice(1)], R(w)], '#28272a'); } }
    for (let i = -2; i <= 2; i++) K.box(s * 1.15, .44, 1.34 * i, .3, .44, 1.2, i % 2 ? '#3a4048' : '#646870', 'xXyzZ');
  }
  const mid = (front - 7.78) / 2, len = front + 7.78; K.box(0, .77, mid, 3.1, .2, len, '#666970', 'xXy').face([[-1.27, Yv(168), front], [1.27, Yv(168), front], [1.27, Yv(168), -7.78], [-1.27, Yv(168), -7.78]], '#cfd3d6');
  for (const z of [-4.57, 0, 4.57]) K.box(0, 3.65, z, z ? 2.0 : 1.5, .2, z ? 3.3 : 4.2, '#aeb5bb').box(0, 3.76, z, 1.4, .03, z ? 2.8 : 3.6, '#59636c', 'Y');
  K.box(0, 2.04, -7.735, 3.16, 2.73, .09, '#b2b8c1', 'z').box(0, 2.04, -8, 2.8, 2.86, .5, '#12161f', 'xXY'); for (let i = -2; i <= 2; i++) K.box(0, 2.04, -8 + i * .1, 2.9, 2.94, .04, '#393d45', 'xXYzZ'); if (!cab) return K.box(0, 2.04, 7.735, 3.16, 2.73, .09, '#b2b8c1', 'Z').geo();
  // the nose: cheeks from the picture, a rounded corner, the face with its one curved pane
  const cheek = (r, s) => [s * WIDTH(r[0]), Yv(r[0]), r[1]], face = (r, t) => [r[3] * t, Yv(r[0]), r[1] + clamp((r[0] - 168) / 60) * (.29 - .075 * t * t)], pane = v => v === 430 ? .76 : v === 423 ? .88 : v === 258 ? .87 : v === 247 ? .78 : .925;
  for (let j = 1; j < NOSE.length; j++) { const a = NOSE[j - 1], b = NOSE[j]; for (const s of [-1, 1]) {
    const J = r => [s * WIDTH(r[0]), Yv(r[0]), JOINT], L = [cheek(a, s), J(a), J(b), cheek(b, s)]; b[0] >= 216 ? K.face(L, null, [[a[2] + 4, a[0]], [232, a[0]], [232, b[0]], [b[2] + 4, b[0]]]) : K.face(L, ENAMEL);
    const R = (r, t) => { const e = cheek(r, s), f = face(r, s), q = PI / 2 * t; return [mix(e[0], f[0], 1 - cos(q)), e[1], mix(e[2], f[2], sin(q))]; }; for (let k = 0; k < 5; k++) K.face([R(a, k / 5), R(a, (k + 1) / 5), R(b, (k + 1) / 5), R(b, k / 5)], ENAMEL);
    const l = s * pane(a[0]), r = s * pane(b[0]), g = !(a[0] > 430 || b[0] < 232), dark = b[0] >= 390 || b[0] < 247; K.face([face(a, l), face(a, s), face(b, s), face(b, r)], ENAMEL); for (let k = 0; k < 5; k++) { const t = k / 5, w = t + .2; K.face([face(a, l * t), face(a, l * w), face(b, r * w), face(b, r * t)], g ? dark ? BLACK : '#16242e' : ENAMEL, null, g && !dark ? 3 : 0); } } }
  for (const s of [-1, 1]) for (const [x, r, c] of [[.955, .10, 2], [.743, .072, 0]]) { const z = 7.885 - .05 * x; for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, b = (i + 1) / 14 * 2 * PI, R = (q, k, d) => [s * x + cos(q) * r * k, 1.706 + sin(q) * r * k, z + d]; K.face([[s * x, 1.706, z + .02], R(a, 1, .01), R(b, 1, .01)], c ? '#fff5d6' : '#8495a2', null, c); K.face([R(a, 1, .01), R(a, 1.3, -.02), R(b, 1.3, -.02), R(b, 1, .01)], '#46505a'); } }
  for (let i = -6; i < 6; i++) { const L = (j, y, d) => [.213 * j, y, d - .0038 * j * j], S = (y, z, y2, z2, c) => K.face([L(i, y, z), L(i + 1, y, z), L(i + 1, y2, z2), L(i, y2, z2)], c); S(1.349, 7.84, 1.265, 8.054, ENAMEL); S(1.265, 8.054, .893, 8.054, '#e0dfe2'); S(.893, 8.054, .79, 7.992, '#d5d7db'); S(.79, 7.992, .755, 7.62, '#959ba5'); if (i >= -5 && i < 5) S(1.215, 8.064, .964, 8.064, BLACK); }
  K.box(0, .56, 6.96, 1.74, .35, .92, BLACK).box(0, .44, 7.62, .31, .18, 1.09, BLACK).box(0, .467, 8.143, .63, .272, .217, '#373b41'); for (let i = 0; i < 6; i++) K.face([[-.57 + i * .2, 1.75 + i * .045, 7.93], [-.55 + i * .2, 1.73 + i * .045, 7.93], [-.35 + i * .2, 1.775 + i * .045, 7.925], [-.37 + i * .2, 1.795 + i * .045, 7.925]], '#70757c'); return K.geo();
});
const ABOVE = 'uniform sampler2D uSkyT;vec3 above(vec3 d,float blur){vec2 q=vec2(atan(d.x,-d.z)/6.2831853,clamp((degrees(asin(clamp(d.y,-1.,1.)))+16.)/90.,.01,.99));return textureLod(uSkyT,q,blur).rgb;}';
const trainMat = lamp => mat({ uniforms: { uMap: { value: picture('../skyline/train') }, uLamp: { value: hex(lamp) } }, vertexShader: 'attribute vec3 aCol,aQ;varying vec3 vC,vQ,vW,vN;void main(){vC=aCol;vQ=aQ;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}',
  fragmentShader: COMMON_F + LIT + ABOVE + /* glsl */`varying vec3 vC,vQ,vW,vN;uniform sampler2D uMap;uniform vec3 uLamp;
  void main(){clipAt(vW);vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;if(vQ.z>1.5&&vQ.z<2.5){gl_FragColor=vec4(uLamp,1.);return;}
   vec3 b=vC;float glass=step(2.5,vQ.z);if(vQ.z>.5&&vQ.z<1.5){b=texture2D(uMap,vQ.xy).rgb;float l=dot(b,vec3(.33));glass=smoothstep(.50,.30,l)*smoothstep(.36,.39,vQ.y)*smoothstep(.77,.74,vQ.y);}
   float sh=dapple(vW+n*.08);vec3 c=film(lit(lin(b),n,sh,mix(.45,1.,smoothstep(.2,1.4,vQ.z+1.-.6*step(n.y,-.2)))));float f=.05+.95*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);r.y=abs(r.y)*.9+.02;c=mix(c,above(r,3.5-2.*glass),clamp(mix(.10+.35*f,.22+.60*f,glass),0.,.85));c+=film(uKey*spark(n,v,.35)*sh)*.35;gl_FragColor=vec4(haze(c,vW),1.);}` });

// ---------- what stands on the line and beside it, each made once
const cone = (K, x, z, turn = 0) => { K.use(M.sign, '#f0641c').tube([[x, .05, z, .16], [x, .30, z, .105]], 10).use(M.sign, '#f6f3ea').tube([[x, .30, z, .105], [x, .42, z, .08]], 10).use(M.sign, '#f0641c').tube([[x, .42, z, .08], [x, .68, z, .035]], 10, true).use(M.rubber, '#26282b').box(.42, .05, .42, x, .025, z, 'rltfk'); };
// an A-frame with white and orange stripes and a lamp, as they stand on every road here
const frame = (K, x, z) => { for (const y of [.52, .88]) { K.use(M.sign, '#f4f1e8').box(1.7, .20, .035, x, y, z); for (let i = 0; i < 6; i++) { const a = x - .78 + i * .28; K.use(M.sign, '#f0641c').quad([a, y - .10, z + .02], [a + .13, y - .10, z + .02], [a + .23, y + .10, z + .02], [a + .10, y + .10, z + .02]); } } for (const e of [-.8, .8]) K.use(M.zinc, '#d6d2c6').tube([[x + e, 0, z + .28, .022], [x + e, 1.04, z, .022], [x + e, 0, z - .28, .022]], 6); K.use(M.glow, '#ffb21e').tube([[x - .6, 1.04, z, .075], [x - .6, 1.20, z, .075]], 8, true); };
// a panel of amber lamps that points to the left, on two legs
const arrow = (K, z, y = 1.9) => { K.use(M.paint, '#e59a1f').box(2.1, 1.12, .10, 0, y, z - .06); K.use(M.rubber, '#15171a').box(1.98, 1.0, .04, 0, y, z + .01); for (const e of [-.8, .8]) K.use(M.zinc, '#8d9296').box(.07, y - .5, .07, e, (y - .5) / 2, z - .05); K.use(M.glow, '#ffb21e'); for (let k = 0; k < 3; k++) for (const e of [-1, 1]) { const x = -.72 + k * .56, q = z + .05; K.quad([x, y, q], [x + .20, y, q], [x + .52, y + e * .36, q], [x + .32, y + e * .36, q]); } };
const MADE = {
  // work on the track, seen by whoever comes: cones, a frame, the arrow, and behind them a rail lying open and tools. it points left: on the left track it is turned round
  work: once(() => { const K = new Kit(); cone(K, -1.0, -.2); cone(K, 0, .1); cone(K, 1.0, -.2); frame(K, 0, -1.6); arrow(K, -3.0); K.use(M.wood, '#a08058').box(1.2, .12, .16, -.2, .1, -5).box(1.2, .12, .16, -.2, .1, -7.4); K.use(M.zinc, '#9a6a4a').box(.12, .14, 4.6, .1, .24, -6.2); K.use(M.paint, '#e8b41e').box(.7, .5, .9, -.6, .32, -8.6).box(.72, .06, .92, -.6, .6, -8.6); K.use(M.zinc, '#6f767a').tube([[.9, .05, -5.4, .03], [.9, 1.15, -5.8, .03]], 6); cone(K, -1.0, -10.6); cone(K, 1.0, -10.6); return K.geo(); }),
  // a yellow maintenance trolley with a little crane, generator and lamps
  cart: once(() => { const K = new Kit(), y = '#e9b21a'; for (const x of [-GAUGE, GAUGE]) for (const z of [-1.4, -5.6]) K.use(M.zinc, '#5b5e63').tube([[x - .07, .38, z, .24], [x + .07, .38, z, .24]], 14, true); K.use(M.paint, y).box(2.7, .26, 6.6, 0, .72, -3.5); for (let i = -5; i <= 5; i++) K.use(M.paint, i % 2 ? '#1c1d20' : y).box(.26, .24, .04, i * .25, .72, -.17, 'f'); K.use(M.paint, y).box(2.0, 1.5, 1.6, 0, 1.6, -5.6); K.use(M.window, '#2a2d31').quad([-.86, 1.4, -4.79], [.86, 1.4, -4.79], [.86, 2.2, -4.79], [-.86, 2.2, -4.79]); K.use(M.paint, '#f2efe6').box(2.2, .10, 1.9, 0, 2.4, -5.6); K.use(M.zinc, '#7f868a').box(.9, .8, 1.1, -.6, 1.25, -3.0); K.use(M.paint, '#d8481f').tube([[.7, .85, -2.7, .12], [.7, 2.0, -2.7, .10], [.2, 2.9, -2.1, .07], [-.3, 2.9, -1.6, .05]], 8, true); K.use(M.wood, '#97764e').box(1.0, .2, 1.4, .3, .95, -1.2); K.use(M.glow, '#ffb21e').tube([[.7, 2.45, -5.6, .10], [.7, 2.66, -5.6, .09]], 9, true).tube([[-.7, 2.45, -5.6, .10], [-.7, 2.66, -5.6, .09]], 9, true); frame(K, 0, 1.4); K.at(at(0, .55, -.1)); arrow(K, 0, 1.75); K.at(null); return K.geo(); }),
  // well before a block: a mast at the parapet with a red signal over the orange diamond
  warn: once(() => { const K = new Kit(), x = 2.32; K.use(M.zinc, '#9aa1a5').tube([[x, 0, 0, .06], [x, 4.0, 0, .05]], 8, true); K.use(M.rubber, '#15171a').box(.42, .98, .16, x, 3.6, .06); K.use(M.glow, '#ff2a1a').tube([[x, 3.84, .14, .14], [x, 3.84, .17, .13]], 14, true); K.use(M.rubber, '#24282b').tube([[x, 3.38, .14, .13], [x, 3.38, .16, .12]], 12, true); K.at(at(x, 2.35, .08, 0, 0, PI / 4)).use(M.sign, '#f27a1a').box(1.02, 1.02, .04).use(M.sign, '#17171c').box(.94, .94, .01, 0, 0, .022).use(M.sign, '#f27a1a').box(.88, .88, .01, 0, 0, .029); K.at(null).use(M.sign, '#17171c').tri([x - .42, 2.35, .125], [x - .10, 2.10, .125], [x - .10, 2.60, .125]).quad([x - .10, 2.27, .125], [x + .38, 2.27, .125], [x + .38, 2.43, .125], [x - .10, 2.43, .125]); return K.geo(); }),
  toolbox: once(() => { const K = new Kit(); K.use(M.paint, '#c9321f').box(.60, .24, .28, 0, .13, 0).box(.62, .05, .30, 0, .27, 0); K.use(M.zinc, '#d5d9da').box(.09, .07, .02, -.15, .24, .155).box(.09, .07, .02, .15, .24, .155).tube([[-.14, .29, 0, .014], [-.12, .37, 0, .014], [.12, .37, 0, .014], [.14, .29, 0, .014]], 6); K.use(M.paint, '#f0c02a').tube([[.40, .02, .1, .02], [.52, .03, -.25, .02]], 6, true); return K.geo(); }),
  spool: once(() => { const K = new Kit(); K.use(M.wood, '#b98d58').tube([[-.24, .25, 0, .25], [-.19, .25, 0, .25]], 20, true).tube([[.24, .25, 0, .25], [.19, .25, 0, .25]], 20, true).tube([[-.241, .25, 0, .25], [-.242, .25, 0, .01]], 20); K.use(M.rubber, '#e8791f').tube([[-.18, .25, 0, .17], [.18, .25, 0, .17]], 18); K.use(M.rubber, '#1c1e22').tube([[-.25, .25, 0, .05], [.25, .25, 0, .05]], 8, true); return K.geo(); }),
  coconuts: once(() => { const K = new Kit(); for (const [x, z, r, c] of [[-.15, .05, .14, '#6f8a35'], [.14, -.05, .15, '#8a6a3c'], [.02, .22, .125, '#7f9a3e']]) K.add(new THREE.SphereGeometry(1, 14, 10), c, at(x, r * .92, z, .4, x * 9, .3, new THREE.Vector3(r, r * 1.12, r)), M.rubber); K.use(M.rubber, '#8a7440').tube([[.14, .29, -.05, .03], [.17, .33, -.02, .01]], 5); return K.geo(); }),
  lunch: once(() => { const K = new Kit(); K.use(M.paint, '#2466b0').box(.46, .26, .30, 0, .14, 0); K.use(M.sign, '#f3f1ea').box(.49, .08, .33, 0, .31, 0).tube([[-.24, .30, 0, .016], [-.22, .42, 0, .016], [.22, .42, 0, .016], [.24, .30, 0, .016]], 6); return K.geo(); }),
};
// ---- the town, made simple: it is seen from above and in passing
const panes = (K, x0, x1, y, h, z, n, w) => { for (let i = 0; i < n; i++) { const c = mix(x0, x1, (i + .5) / n); K.use(M.paint, '#ece6d8').box(w + .16, h + .16, .04, c, y + h / 2, z, 'f'); K.use(M.paint, '#33434f').box(w, h, .06, c, y + h / 2, z + .01, 'f'); K.use(M.paint, '#8fa4ae').box(w, .05, .07, c, y + h * .5, z + .02, 'f'); } };
const PV = (K, x, y, z, w, d) => { K.use(M.paint, '#1b2b49').box(w, .05, d, x, y, z, 'tfrl'); K.use(M.paint, '#8d9bab'); for (let i = 1; i < w / 1.1; i++) K.box(.04, .01, d, x - w / 2 + i * 1.1, y + .03, z, 't'); };
const bungalow = once(k => { const K = new Kit(), r = rng(40 + k), W = 9 + 3 * r(), D = 7 + 2 * r(), H = 2.8, wall = ['#e9e2cd', '#c9d6cf', '#ead2ae', '#dcd6cc', '#b9cbd0', '#efe6d2'][k % 6], roof = ['#8a7a68', '#a35c40', '#6d7f72', '#8d8d8a', '#b08a63', '#d8d6ce'][(k * 5 + 1) % 6], e = .8, y = H + .1, h = 1.5; K.use(M.plaster, wall).box(W, H, D, 0, H / 2, 0, 'rlfk'); panes(K, -W * .45, W * .45, 1, 1.15, D / 2 + .02, 3, 1.7); const a = [-W / 2 - e, y, D / 2 + e], b = [W / 2 + e, y, D / 2 + e], c = [W / 2 + e, y, -D / 2 - e], d = [-W / 2 - e, y, -D / 2 - e], p = [-W / 2 + D / 2, y + h, 0], q = [W / 2 - D / 2, y + h, 0]; K.use(k % 3 ? M.slate : M.tin, roof).quad(a, b, q, p).quad(c, d, p, q).tri(b, c, q).tri(d, a, p); K.use(M.concrete, '#a9a59a').box(3, .1, 6, W * .3, .06, D / 2 + 3, 't'); return K; });
const shop = once(k => { const K = new Kit(), W = [24, 18, 26, 20][k % 4], D = 13, H = [5, 4.4, 6, 5][k % 4], wall = ['#e6dcc4', '#d9c7a4', '#cdd6d4', '#e8e2d4'][k % 4], band = ['#3f7f86', '#b8593c', '#3c6a48', '#345c8c'][k % 4]; K.use(M.plaster, wall).box(W, H, D, 0, H / 2, 0, 'rlfk').box(W, .9, .2, 0, H + .4, D / 2 - .1).box(W, .9, .2, 0, H + .4, -D / 2 + .1).box(.2, .9, D, W / 2 - .1, H + .4, 0).box(.2, .9, D, -W / 2 + .1, H + .4, 0); K.use(M.concrete, '#cfcabd').box(W, .05, D, 0, H, 0, 't'); panes(K, -W * .46, W * .46, .3, 2.4, D / 2 + .02, Math.round(W / 3.6), 2.9); K.use(M.paint, band).box(W * .94, .16, 1.8, 0, 3.0, D / 2 + .9).box(W * .7, .8, .1, 0, H - .7, D / 2 + .06, 'frlt'); K.use(M.zinc, '#b8bdbd').box(2, 1.1, 1.6, -W * .28, H + .6, -2).box(1.6, 1, 1.4, W * .1, H + .55, -3.4); if (k % 2 === 0) for (let i = 0; i < 3; i++) PV(K, W * .22, H + .3, -3.6 + i * 3.2, W * .42, 2); return K; });
// three floors with open walkways along the front, as half of town lives
const walkup = once(k => { const K = new Kit(), W = 30, D = 10, h = 2.7, n = 3 + k % 2, wall = ['#d9b79a', '#e7dcc2', '#b9c7bd', '#d6cfc4'][k % 4], rail = ['#8a4f3a', '#f1ece0', '#4f7278', '#7a6a55'][k % 4]; K.use(M.plaster, wall).box(W, n * h, D, 0, n * h / 2, 0, 'rlfk'); K.use(M.concrete, '#cbc6b9').box(W + .6, .25, D + 2.6, 0, n * h + .1, .7); for (let f = 0; f < n; f++) { const y = f * h; if (f) { K.use(M.concrete, '#c4beb0').box(W, .16, 1.6, 0, y, D / 2 + .8, 'fbtrl'); K.use(M.paint, rail).box(W, .82, .06, 0, y + .55, D / 2 + 1.55, 'fkt'); } panes(K, -W / 2, W / 2, y + .95, 1.2, D / 2 + .02, 10, 1.5); for (let i = 0; i < 5; i++) K.use(M.paint, rail).box(.95, 2.05, .05, -W / 2 + 3 + i * 6, y + 1.08, D / 2 + .05, 'f'); } for (let i = 0; i < 6; i++) K.use(M.plaster, wall).box(.3, n * h, .3, -W / 2 + .15 + i * (W - .3) / 5, n * h / 2, D / 2 + 1.5, 'rlf'); for (let i = 0; i < 4; i++) PV(K, -10 + i * 6.6, n * h + .5, -.5, 5.4, 5); return K; });
const tower = once(k => { const K = new Kit(), n = [24, 30, 20][k % 3], W = [26, 20, 34][k % 3], D = 17, h = 2.9, wall = ['#e9dcc3', '#d8d9d4', '#e4c9ab'][k % 3], H = n * h; K.use(M.plaster, wall).box(W, H, D, 0, H / 2, 0, 'rlfk'); K.use(M.paint, '#40505c').box(W - 1.6, H - 2, D + .1, 0, H / 2, 0, 'fk').box(W + .1, H - 2, D - 5, 0, H / 2, 0, 'rl'); for (let f = 1; f < n; f++) K.use(M.concrete, '#d9d1c0').box(W + 1.6, 1.15, D + 1.6, 0, f * h + .1, 0, 'rlfkt'); K.use(M.plaster, wall).box(W * .4, 5, D * .5, 0, H + 2.4, 0); for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2 - .5, D / 2 + .5]) K.box(1.4, H, 1.2, x, H / 2, z, 'rlfk'); return K; });
const clump = once(k => { const K = new Kit(), r = rng(70 + k), c = ['#2f5a20', '#3c6a24', '#4a762a', '#2a5024'][k % 4]; for (let i = 0; i < 3; i++) { const g = new THREE.IcosahedronGeometry(1, 1), s = 1 + .5 * r(); K.add(g, c, at((i - 1) * 1.6, 2.6 + r() * .8, (r() - .5) * 2, r(), r() * 6, 0, new THREE.Vector3(2.1 * s, 1.35 * s, 2.0 * s)), M.rubber); } return K; });
// a car of few faces. white where it takes a colour
const SHAPES = [[4.5, 1.76, .80, 1.42, [-.9, 1.0, .55, -.35], 0], [5.3, 1.95, 1.05, 1.90, [-1.2, .35, .05, -.75], 1], [4.7, 1.86, .98, 1.72, [-1.0, 2.1, 1.85, -.45], 0], [6.4, 2.1, 1.0, 2.6, [-2.6, 3.1, 3.05, -2.2], 0]];
const auto = once(k => { const K = new Kit(), [L, W, y, H, [a, b, c, d], bed] = SHAPES[k], w = W / 2, t = w - .14; K.use(M.paint, '#ffffff', 1).box(W, y - .32, L, 0, (y + .32) / 2, 0, 'rltfk'); const P = [[-w + .04, y, a], [w - .04, y, a], [w - .04, y, b], [-w + .04, y, b]], Q = [[-t, H, d], [t, H, d], [t, H, c], [-t, H, c]]; K.quad(Q[3], Q[2], Q[1], Q[0]); for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4], C = Q[(i + 1) % 4], D = Q[i], out = [[0, .01, -.02], [.02, .01, 0], [0, .01, .02], [-.02, .01, 0]][i], g = (u, v) => A.map((_, k) => mix(mix(A[k], B[k], u), mix(D[k], C[k], u), v) + out[k]); K.use(M.paint, '#ffffff', 1).quad(A, B, C, D); K.use(M.paint, '#1d262f', 0).quad(g(.08, .12), g(.92, .12), g(.92, .86), g(.08, .86)); } if (bed) K.use(M.rubber, '#2a2c30', 0).box(W - .3, .02, L * .40, 0, y + .01, L * .27, 't'); K.use(M.rubber, '#1a1b1e', 0); for (const x of [-w + .1, w - .1]) for (const z of [-L * .31, L * .31]) K.tube([[x - .11, .33, z, .33], [x + .11, .33, z, .33]], 8, true); K.use(M.glow, '#e02a1c', 0).box(.34, .16, .03, -w + .24, y - .16, L / 2 + .01, 'f').box(.34, .16, .03, w - .24, y - .16, L / 2 + .01, 'f'); K.use(M.glow, '#fff6dc', 0).box(.34, .15, .03, -w + .24, y - .2, -L / 2 - .01, 'k').box(.34, .15, .03, w - .24, y - .2, -L / 2 - .01, 'k'); return K; });
const PAINT = [[.96, .95, .92], [.80, .80, .78], [.25, .27, .30], [.62, .12, .10], [.18, .33, .55], [.70, .66, .55], [.42, .47, .48], [.93, .92, .88], [.35, .42, .30], [.12, .13, .15]];

// ---------- the viaduct
const CEM = '#aea99d', PALE_ = '#b9b3a6', STEEL = '#c3ccd0';
// one round pier that opens into a rounded head under the girder. y = 0 is the deck. some carry three waves cut into the shaft, as the real ones near the stations do
const pier = once((h, carved) => {
  const K = new Kit(), n = carved ? 28 : 16, r = 1.15, wide = 5.6, top = -2.55, foot = -h, sh = top - min(2.3, (h + top) * .45), band = min(2.9, (sh - foot) * .68); K.use(M.concrete, '#bdb7a9'); let was = null;
  const ring = (y, R, flat = 0, wave = 0) => { const L = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI, c = cos(t), s = sin(t); L.push([mix(R * c, R * Math.sign(c) * abs(c) ** .42, flat), y + (sin(4 * t) + .24 * sin(8 * t + .6)) * wave, mix(R * s, r * 1.08 * Math.sign(s) * abs(s) ** .42, flat)]); } if (was) for (let i = 0; i < n; i++) K.quad(was[i], was[i + 1], L[i + 1], L[i], i / n * 7, y); was = L; };
  ring(foot - 1, r * 1.1); ring(foot + .28, r * 1.1); ring(foot + .34, r); if (carved && band > 1.1) { const a = foot + .6; ring(a, r); for (let j = 0; j < 3; j++) { const y = a + band * (.26 + .229 * j), w = band * .127; ring(y, r, 0, w); ring(y + .05, r - .1, 0, w); ring(y + .14, r - .1, 0, w); ring(y + .19, r, 0, w); } ring(a + band, r); } ring(sh, r); ring(mix(sh, top, .21), r * 1.09, .18); ring(mix(sh, top, .74), wide / 2, 1); ring(top + .1, wide / 2, 1); return K;
});
const outside = (P, a, b, pad = 35.5) => { let L = [[a, b]]; for (const t of P.stations(a, b)) L = L.flatMap(([x, y]) => [[x, min(y, t.s - pad)], [max(x, t.s + pad), y]].filter(q => q[1] - q[0] > .3)); return L; }, inside = (P, a, b, pad = 35.5) => P.stations(a, b).map(t => [max(a, t.s - pad), min(b, t.s + pad)]).filter(q => q[1] > q[0]);
const pull = (B, P, id, col, S, a, b, u = 0, up = 0, step = 5) => { const n = max(1, Math.ceil((b - a) / step - .01)), o = {}; B.use(id, col).pull(S, n, i => { const s = mix(a, b, i / n), p = P.place(s, u, up, o); return at(p.x, p.y, p.z, 0, -p.h, 0); }, (b - a) / n); };
const GIRDER = [[4.9, -.02], [4.9, -.62], [4.5, -.85], [3.2, -1.05], [2.75, -2.6], [-2.75, -2.6], [-3.2, -1.05], [-4.5, -.85], [-4.9, -.62], [-4.9, -.02]], WALL = s => [[s * 4.9, -.02], [s * 4.9, .46], [s * 4.66, .46], [s * 4.66, 0]], HEAD = [[.075, .045], [.075, .060], [.014, .072], [.014, .112], [.036, .120], [.036, .146]], HEADS = [...HEAD, ...HEAD.slice().reverse().map(([x, y]) => [-x, y])], SHINE = [[.030, .1475], [-.030, .1475]], COVER = [[.11, .15], [.12, .31], [-.12, .31], [-.11, .15]], TRAY = [[.19, 0], [.19, .20], [-.19, .20], [-.19, 0]];
function* viaduct(W, B, wires, s0, s1) {
  const { path: P } = W, o = {}, T = (s, u, up = 0) => { const p = P.place(s, u, up, o); return at(p.x, p.y, p.z, -Math.atan(p.g), -p.h, 0); };
  pull(B, P, M.concrete, CEM, GIRDER, s0, s1); for (const [a, b] of outside(P, s0, s1)) for (const e of [-1, 1]) { pull(B, P, M.concrete, PALE_, WALL(e), a, b); pull(B, P, M.concrete, '#999589', TRAY, a, b, e * 4.33); pull(B, P, M.paint, '#cfc6a6', COVER, a, b, e * (TR + 1.66)); } for (const [a, b] of inside(P, s0, s1)) for (const e of [-1, 1]) pull(B, P, M.paint, '#cfc6a6', COVER, a, b, e * (TR - 1.62)); yield;
  // the walkway in the middle, with yellow edges
  pull(B, P, M.concrete, '#a5a094', [[.40, 0], [.40, .13], [-.40, .13], [-.40, 0]], s0, s1); for (const e of [-1, 1]) pull(B, P, M.sign, '#e2b52c', [[.03, .134], [-.03, .134]], s0, s1, e * .36);
  // rails, straight on the concrete: polished on top, brown at the foot, held by a clip on either side
  for (const c of [-TR, TR]) for (const e of [-GAUGE, GAUGE]) { pull(B, P, M.paint, '#6d5546', HEADS, s0, s1, c + e, 0, 4); pull(B, P, M.zinc, '#e6e4de', SHINE, s0, s1, c + e, 0, 4); } yield;
  for (let s = Math.ceil(s0); s < s1; s++) for (const c of [-TR, TR]) for (const e of [-GAUGE, GAUGE]) { B.at(T(s, c + e)).use(M.concrete, '#a9a498').box(.34, .045, .24, 0, .0225, 0, 'tfrl').use(M.paint, '#4c4a4a').box(.21, .035, .10, 0, .062, 0, 'tf'); } B.at(null); yield;
  for (const [a, b] of outside(P, s0, s1)) for (let s = Math.ceil(a / 4) * 4; s < b; s += 4) for (const e of [-1, 1]) B.at(T(s, e * (TR + 1.66))).use(M.paint, '#7a5a48').box(.10, .15, .14, 0, .075, 0, 'rlf').use(M.zinc, '#a8adaf').box(.05, .03, .30, 0, .165, 0, 'rlf'); B.at(null);
  // lids of the cable tray, junction boxes, signals that stand at green
  for (const [a, b] of outside(P, s0, s1, 40)) for (let s = Math.ceil(a / 10) * 10; s < b; s += 10) { const i = Math.round(s / 10), e = i % 2 ? 1 : -1; if (i % 3 === 0) B.at(T(s, e * 4.33, .2)).use(M.paint, '#8f9a98').box(.34, .46, .60, 0, .23, 0, 'rltfk'); if (i % 18 === 9) for (const q of [-1, 1]) { B.at(T(s, q * 4.55, .4)).use(M.zinc, '#9aa1a5').tube([[0, 0, 0, .05], [0, 2.5, 0, .045]], 8, true).use(M.rubber, '#15171a').box(.32, .74, .14, 0, 2.2, .05).use(M.glow, '#2ff08a').tube([[0, 2.0, .12, .095], [0, 2.0, .14, .09]], 12, true).use(M.rubber, '#26292c').tube([[0, 2.4, .12, .095], [0, 2.4, .14, .09]], 12, true); } } B.at(null); yield;
  for (let i = Math.ceil(s0 / SPAN_); i * SPAN_ < s1; i++) { const s = i * SPAN_, h = P.raw(s) - P.lowland(s), p = P.at(s, o), T_ = at(p.x, p.y, p.z, 0, -p.h, 0); B.stamp(pier(Math.round(h * 2) / 2, i % 2 === 0 || !!P.station(s, 30)), T_); B.at(T_).use(M.concrete, '#8f8b80').box(5.5, .04, .10, 0, -2.61, 0, 'b'); B.at(null); }
}
// tall steel poles beside the highway, as along Kamehameha Highway, with their lines at the height of the deck
function pylons(W, B, wires, s0, s1) {
  const { path: P } = W, S = 100, foot = i => { const s = i * S + 30; return { s, p: { ...P.place(s, 16.6, 0, {}) } }; }; for (let i = Math.ceil((s0 - 30) / S); i * S + 30 < s1; i++) { const { s, p } = foot(i); if (P.station(s, 14)) continue; const H = 25; B.at(at(p.x, p.y, p.z, 0, -p.h, 0)).use(M.zinc, '#a7a79f').tube([[0, -1, 0, .52], [0, H * .5, 0, .38], [0, H, 0, .22]], 10, true); for (const [y, d] of [[H - 1, 1], [H - 4, -1], [H - 7, 1]]) B.use(M.zinc, '#a7a79f').tube([[0, y - .5, 0, .10], [d * 1.9, y, 0, .06]], 6).use(M.paint, '#6f4c40').tube([[d * 1.9, y, 0, .09], [d * 1.9, y - 1.1, 0, .09]], 6); B.at(null);
    const q = foot(i + 1), s2 = q.s; if (P.station(s2, 14)) continue; for (const [y, d] of [[H - 2.1, 1.9], [H - 5.1, -1.9], [H - 8.1, 1.9]]) hang(wires, [p.x + cos(p.h) * d, p.y + y, p.z + sin(p.h) * d], [q.p.x + cos(q.p.h) * d, q.p.y + y, q.p.z + sin(q.p.h) * d], 2.2, .022, 14); }
}

// ---------- a station: two platforms with glass gates, a roof of white cloth over each, name boards, lift and stairs. in the numbers of Linekeeper: x from the middle of the track outwards, z along it, the middle at -28
const board = (B, T, w, h, name, col, th) => { B.at(T).use(M.paint, '#14263a').box(w, h, .10).use(M.paint, col).box(w, .10, .13, 0, h / 2 + .03, 0); text(B, name, 0, -th * .52, .058, th, { color: '#f7f4ea', bold: .17 }); B.at(null); };
const lettering = (n, w, h) => min(h, w / ([...n].length * .86));
function* station(W, G, B, t) {
  const { path: P } = W, q = P.at(t.s, {}), T = at(q.x, q.y, q.z, -Math.atan(q.g), -q.h, 0), GL = new Kit(), col = ACCENT[t.n], name = STOPS[t.n], cloth = '#f8f4e8', bone = '#e8e1d2';
  for (const e of [1, -1]) {
    const p = (x, y, z) => [e * (x + TR), y + .1, -(z + 28)], bx = (id, c, x, y, z, w, h, d, f) => B.use(id, c).box(w, h, d, ...p(x, y, z), f), pole = (c, a, b, r, r2 = r, n = 6, id = M.paint) => B.use(id, c).tube([[...p(...a), r], [...p(...b), r2]], n), qd = (a, b, c, d, s = 0, u = 0) => B.quad(p(...a), p(...b), p(...c), p(...d), s, u), glass = (x, y, z, w, h, d) => GL.use(M.paint, '#ffffff').box(w, h, d, ...p(x, y, z), 'rlfk');
    B.at(T); GL.at(T); const down = -P.rise(t.s, e * 13.2) + .1;
    bx(M.concrete, '#aaa69a', 5.43, -.44, -28, 7.18, 2.2, 70); bx(M.concrete, '#c3bcab', 5.43, .67, -28, 7.24, .41, 70); bx(M.sign, '#efc02c', 2.37, .885, -28, .46, .02, 70, 't'); for (let n = -31; n <= 3; n++) bx(M.concrete, '#b1ada1', 5.43, .882, n * 2, 7.1, .006, .03, 't');
    // gates: brushed boxes, glass between them, an opening at each of the twelve doors
    let a = -63; for (let i = 0; i <= 12; i++) { const door = i === 12 ? 8.07 : (i % 3 - 1) * 5 - CAR * (3 - floor(i / 3) + .5), z = door - 1.07, m = (a + z) / 2, l = z - a; if (l > .1) { glass(2.01, 1.49, m, .03, 1.0, l); bx(M.zinc, '#aab3b7', 2.01, 2.04, m, .087, .072, l); bx(M.zinc, '#d1d5d3', 2.01, .99, m, .084, .16, l); for (const k of [a, z]) { bx(M.zinc, '#cfd2cf', 2.01, 1.55, k, .24, 1.36, .5); bx(M.paint, col, 2.01, 2.25, k, .25, .07, .52); } } if (i < 12) { glass(2.03, 1.5, door, .02, .98, 2.0); bx(M.zinc, '#7d868a', 2.03, 1.5, door, .05, 1.06, .07); } a = door + 1.07; } yield;
    // the back rail, benches, and piers of its own
    for (let i = 0; i <= 35; i++) { const z = -63 + i * 2; if (z > -29 && z < -20) continue; bx(M.zinc, '#9da9ac', 8.94, 1.5, z, .1, 1.28, .1, 'rlfkt'); if (i < 35 && z !== -29) { bx(M.zinc, '#9da9ac', 8.94, 2.14, z + 1, .13, .1, 2.05); glass(8.94, 1.45, z + 1, .02, 1.1, 1.9); } } for (const z of [-10, -46, -58]) { for (let k = 0; k < 4; k++) bx(M.wood, '#cdb68a', 6.57 + .14 * k, 1.34, z, .116, .07, 2.86); bx(M.paint, col, 7.07, 1.7, z, .07, .5, 2.86); for (const k of [-1, 1]) bx(M.zinc, '#707e83', 6.83, 1.11, z + k, .36, .46, .1); }
    for (let i = 0; i < 3; i++) B.stamp(pier(Math.round((down + 1.2) * 2) / 2, true), T.clone().multiply(at(...p(5.35, 1.1, -4 - i * 24), 0, 0, 0, new THREE.Vector3(1.08, 1, .9)))); B.at(T); yield;
    roofs[t.k]({ p, bx, pole, col, bone, glass, sail: (a, b, c, d) => GL.use(M.glow, cloth).quad(p(...a), p(...b), p(...c), p(...d)) }); yield;
    // lift and stairs down to the street
    const x = 11, z = -25, h = 4.78 + down; glass(x, 4.78 - h / 2, z, 3.8, h, 5.6); B.use(M.window, '#c9d0cd'); for (const k of [-1, 1]) for (const j of [-1, 0, 1]) bx(M.paint, bone, x + 1.94 * k, 4.78 - h / 2, z + 2.8 * j, .18, h, .2, 'rlfk'); for (let i = 0; i <= 6; i++) bx(M.paint, bone, x, 4.78 - h * i / 6, z, 4.05, .2, 6.0); bx(M.paint, col, x, 5.0, z, 4.3, .24, 6.2);
    const rise = .88 + down, len = rise * 1.45, z0 = -18.9; bx(M.concrete, bone, x, .55, -20.5, 4, .68, 3.3); B.use(M.concrete, '#c9c5b8'); for (const k of [-1.75, 1.75]) qd([x + k, 1.9, z0], [x + k, 1.9 - rise, z0 + len], [x + k, .2 - rise, z0 + len], [x + k, .2, z0]); qd([x - 1.75, .85, z0], [x + 1.75, .85, z0], [x + 1.75, .85 - rise, z0 + len], [x - 1.75, .85 - rise, z0 + len]); B.use(M.tin, ['#e2dfd4', '#7fa39c', '#cfd3d0'][t.k]); qd([x - 2.1, 4.9, z0 - 3], [x + 2.1, 4.9, z0 - 3], [x + 2.1, 4.9, z0], [x - 2.1, 4.9, z0], 0, 0); qd([x - 2.1, 4.9, z0], [x + 2.1, 4.9, z0], [x + 2.1, 4.9 - rise, z0 + len], [x - 2.1, 4.9 - rise, z0 + len], 0, 0); for (let i = 0; i <= 4; i++) for (const k of [-1.9, 1.9]) pole(bone, [x + k, .85 - rise * i / 4, z0 + len * i / 4], [x + k, 4.85 - rise * i / 4, z0 + len * i / 4], .09);
    bx(M.concrete, bone, x + .8, .1 - down, z0 + len + 3, 11, .3, 9); bx(M.tin, '#7fa39c', x + .8, 4 - down, z0 + len + 3, 11, .26, 9); for (const k of [-4.6, 4.6]) bx(M.plaster, bone, x + .8 + k, 2 - down, z0 + len + 3, .42, 3.85, 7);
    // names along the platform, and one across it that whoever comes can read
    for (const zz of [.9, -29.1, -53.1]) { for (const s of [-1, 1]) bx(M.zinc, '#9da9ac', 3.25, 2.53, zz + s * 2.54, .094, 3.31, .093); const c = p(3.24, 3.61, zz); board(B, T.clone().multiply(at(...c, 0, -e * PI / 2, 0)), 5.17, 1.0, name, col, lettering(name, 5.17, .50)); B.at(T); }
    for (const zz of [-60, -34]) { const c = p(3.9, 4.0, zz); for (const s of [-1, 1]) B.use(M.zinc, '#9da9ac').tube([[c[0] + s * 1.9, FLOOR, c[2], .05], [c[0] + s * 1.9, 4.6, c[2], .05]], 6); board(B, T.clone().multiply(at(...c)), 3.9, .74, name, col, lettering(name, 3.9, .38)); B.at(T); }
  } B.at(null); GL.at(null); const g = new THREE.Mesh(GL.geo(), W.pane); g.renderOrder = 54; g.userData.fine = 1; G.add(g); yield;
}
const roofs = [
  // Pouhala: fans of cloth that drain into forks on the street side
  ({ p, bx, pole, sail, col, bone }) => {
    const F = (u, v) => { const t = v - floor(v), sag = 4 * t * (1 - t), end = max(0, -v) + max(0, v - 4), x = 8.26 + (u < 0 ? 7.12 : 1.63) * u - .46 * sag * u, y = 4.85 + (u < 0 ? 1.75 : .76) * Math.sqrt(abs(u)) + sag * (.88 - 1.33 * abs(u)), z = -50 + 11 * v, k = end * (1 - .47 * (1 - end) * (1 - u)); return [mix(x, 10.05, k), mix(y, 6.34, min(1, end)), z + sign(v - 2) * .35 * end * (1 - end) * u]; }, Uu = k => k < 0 ? -k * k / 36 : k * k / 9, low = q => [q[0], q[1] - .09, q[2]];
    for (let j = -6; j < 30; j++) { const a = j / 6, b = (j + 1) / 6; for (let k = -6; k < 3; k++) sail(F(Uu(k), a), F(Uu(k), b), F(Uu(k + 1), b), F(Uu(k + 1), a)); for (const w of [-1, 1]) pole(bone, F(w, a), F(w, b), .055, .055, 4); }
    for (let i = 0; i <= 4; i++) { const hub = F(0, i), z = hub[2]; bx(M.concrete, '#b8ada0', 8.6, 1.1, z, .68, .45, .64); bx(M.paint, col, 8.6, 1.37, z, .56, .1, .54); pole(bone, [8.6, 1.4, z], [8.6, 3.6, z], .26, .19, 8); bx(M.paint, '#796e5f', 8.6, 3.58, z, .61, .18, .5); for (let k = -6; k < 3; k++) pole(bone, low(F(Uu(k), i)), low(F(Uu(k + 1), i)), .16 - .014 * abs(k), .16 - .014 * abs(k + 1)); pole(bone, [8.54, 3.55, z], F(-.35, i), .16, .09); pole(bone, [8.66, 3.55, z], F(.53, i), .16, .1); const h = F(Uu(-5), i); pole('#796e5f', h, [h[0], 5.36, z], .05); bx(M.paint, bone, h[0], 5.34, z, .36, .14, 1.85); bx(M.glow, '#ffefca', h[0], 5.25, z, .28, .055, 1.78); }
    for (const w of [-1, 1]) { const tip = F(1, 2 + w * 3); pole(bone, [8.78, .875, tip[2] - w * 1.85], tip, .16, .105, 8); pole('#796e5f', [8.9, .91, tip[2] + w * 1.35], tip, .038); }
  },
  // Kalauao: four scalloped bays on arches with two legs
  ({ p, bx, pole, sail, col, bone }) => {
    const F = (u, v) => { const t = v - floor(v), bow = 4 * t * (1 - t), tip = max(0, abs(v - 2) - 2), x = 1.22 + 8.54 * u + bow * (.18 - .93 * u), y = 5.37 + .52 * (1 - u) + 4.48 * u * (1 - u) - .52 * bow, k = tip + tip * (1 - tip) * (.86 - 1.55 * u); return [mix(x, 9.62, k), mix(y, 6.16, min(1, tip)), -48 + v * 10]; };
    for (let j = -6; j < 30; j++) { const a = j / 6, b = (j + 1) / 6; for (let k = 0; k < 8; k++) sail(F(k / 8, a), F(k / 8, b), F((k + 1) / 8, b), F((k + 1) / 8, a)); for (const k of [0, 1]) pole('#79888e', F(k, a), F(k, b), .055, .055, 4); }
    for (let i = 0; i <= 4; i++) { const z = F(0, i)[2]; bx(M.paint, bone, 5.49, 4.78, z, 6.22, .17, .21); for (const s of [-1, 1]) { const x = 5.98 + 2.31 * s; bx(M.concrete, '#bfc1bc', x, 1.12, z, .55, .49, .54); bx(M.paint, col, x, 1.41, z, .46, .09, .45); pole(bone, [x, 1.45, z], [x, 4.81, z], .2, .15, 8); bx(M.zinc, '#79888e', x, 4.78, z, .47, .29, .38); pole(bone, [x, 4.78, z], F(.5 + s * .13, i), .11, .075); pole(bone, [x, 4.78, z], F(.5 + s * .5, i), .13, .075); bx(M.glow, '#fff3d6', x - s * .88, 4.6, z, 1.28, .05, .24); } for (let k = 0; k < 8; k++) pole(bone, F(k / 8, i), F((k + 1) / 8, i), .12); }
    for (const s of [-1, 1]) { const tip = F(1, 2 + 3 * s); bx(M.concrete, bone, 8.56, 1.12, tip[2] - 1.65 * s, .56, .48, .56); pole(bone, [8.56, .88, tip[2] - 1.65 * s], tip, .19, .1, 8); pole('#79888e', tip, [8.79, 1, tip[2] + 2.13 * s], .038); }
  },
  // Hālawa: cloth that drops between ribs on single masts, with wind screens behind
  ({ p, bx, pole, sail, col, bone, glass }) => {
    const F = (u, v) => { const bay = clamp(v, 0, 5), end = abs(v - bay), t = bay - floor(bay), sag = 4 * t * (1 - t), ar = 4 * u * (1 - u), x = mix(1.35, 9.61, u) + sag * (.39 - 1.41 * u), y = 5.88 + .75 * ar + .39 * u - sag * (.73 - .31 * ar), z = -53 + 10 * bay + sign(v - bay) * end * (6.7 - 5.4 * (1 - end) * (1 - u)); return [mix(x, 8.69, end * (1 + .55 * (1 - end) * (1 - u))), mix(y, 5.52, end), z]; };
    for (let j = -6; j < 36; j++) { const a = j / 6, b = (j + 1) / 6; for (let k = 0; k < 8; k++) sail(F(k / 8, a), F(k / 8, b), F((k + 1) / 8, b), F((k + 1) / 8, a)); for (const k of [0, 1]) pole('#869697', F(k, a), F(k, b), .048, .048, 4); }
    for (let i = 0; i <= 5; i++) { const z = -53 + 10 * i, n = [8.34, 4.53, z]; bx(M.concrete, '#c7c3b7', 8.34, 1.19, z, .76, .63, .76); bx(M.paint, col, 8.34, 1.55, z, .68, .1, .68); pole(bone, [8.34, 1.57, z], n, .33, .28, 9); for (const u of [1, .5, 0]) pole(bone, n, F(u, i), .19, .09); for (let k = 0; k < 8; k++) pole(bone, F(k / 8, i), F((k + 1) / 8, i), .093); bx(M.zinc, '#869697', 4.08, 5.1, z, .33, .14, 2.52); bx(M.glow, '#fff6d9', 4.08, 5.02, z, .24, .05, 2.4); if (i < 5 && i !== 2 && i !== 3) { glass(8.63, 3.38, z + 5, .04, 2.64, 9.8); bx(M.paint, bone, 8.63, 4.7, z + 5, .18, .14, 10); for (let j = 0; j <= 5; j++) bx(M.paint, bone, 8.63, 2.8, z + j * 2, .12, 3.84, .12, 'rlfk'); } }
    for (const s of [-1, 1]) { const tip = F(1, 2.5 + 3.5 * s); pole(bone, [8.4, .88, tip[2] - 1.1 * s], tip, .15, .085); pole('#869697', tip, [8.75, .91, tip[2] + 2.71 * s], .045); }
  }];
// ---------- start and finish: the portal of a station across both tracks, a lei round its posts
export function gate(B, s) {
  const P = this.path, p = P.at(s, {}), T = at(p.x, p.y, p.z, 0, -p.h, 0), first = !P.endless && s < 100, n = P.endless ? Math.round(s / GATE) % STOPS.length : first ? 0 : P.course.goal, name = STOPS[n], col = ACCENT[n], bone = '#ece5d6'; B.at(T);
  for (const e of [-1, 1]) { const x = e * 5.7; B.use(M.concrete, '#d8d3c6').box(1.5, 1.9, 1.7, e * 5.35, -.9, 0).box(.95, 1.1, 1.1, x, .5, 0); B.use(M.paint, col).box(1.02, .14, 1.16, x, 1.1, 0); B.use(M.paint, bone).tube([[x, 1.1, 0, .34], [x, 5.0, 0, .26], [e * 5.45, 6.1, 0, .24]], 14); B.tube([[x, 4.2, 0, .16], [e * 3.2, 6.6, 0, .11]], 10); for (let i = 0; i < 40; i++) { const a = i * .62, y = 1.35 + i * .085, c = ['#fff6df', '#f7c9d2', '#ffd889'][i % 3]; B.use(M.sign, c).box(.15, .11, .15, x + cos(a) * .37, y, sin(a) * .37); } }
  B.use(M.paint, bone).tube([[-6.6, 6.35, 0, .16], [0, 6.75, 0, .22], [6.6, 6.35, 0, .16]], 12, true); const S = new Kit(), F = (u, w) => { const x = u * 7.6, q = 1 - u * u; return [x, 6.75 + .9 * q - .5 * abs(u) + .55 * w * w, w * (1.2 + 1.5 * q)]; }; for (let i = -8; i < 8; i++) for (let j = -2; j < 2; j++) S.at(T).use(M.glow, '#f8f4e8').quad(F(i / 8, j / 2), F((i + 1) / 8, j / 2), F((i + 1) / 8, (j + 1) / 2), F(i / 8, (j + 1) / 2)); for (const w of [-1, 1]) for (let i = -8; i < 8; i++) B.use(M.zinc, '#8b979b').tube([[...F(i / 8, w), .05], [...F((i + 1) / 8, w), .05]], 5);
  board(B, T.clone().multiply(at(0, 5.75, .28)), 7.6, 1.15, name, col, lettering(name, 7.6, .66)); (this.sails ||= []).push(S); if (first) board(B, T.clone().multiply(at(0, 4.9, .28)), 6.4, .40, 'ONLY IN DAYDREAMS. RIDE THE REAL ONE INSIDE', col, .165); B.at(null);
}

// ---------- the town underneath: the highway follows the line, lots beside it, streets with houses beyond
const LOT = 30, ROW = 26, GRID = 20, STREET = i => ((i % 4) + 4) % 4 === 0;
const what = (P, i, side) => { const s = (i + .5) * LOT; if (STREET(i)) return 'street'; if (P.stations(s, s).some(t => abs(t.s - s) < 62)) return 'ride'; const h = hash(i * 3 + (side > 0 ? 1 : 0), P.seed_ % 97); return h < .30 ? 'shop' : h < .50 ? 'walkup' : h < .80 ? 'homes' : h < .92 ? 'lot' : 'park'; };
const lots = (s0, s1, f) => { for (let i = floor(s0 / LOT) - 1; i * LOT < s1 + LOT; i++) for (const side of [-1, 1]) { const m = (i + .5) * LOT; f(i, side, m, m >= s0 && m < s1); } };
export function settle(W, B, wires, s0, s1, r) {
  const { path: P } = W, out = [], box = (s, u, w, d) => out.push({ s, u, w, d }), Y = (s, u) => P.at(s, {}).y + lie(P, s, u), put = (K, s, u, side, turn = 0, tint = null, of = null) => { const p = P.place(s, u, 0, {}); B.stamp(K, at(p.x, Y(s, u), p.z, 0, -p.h - side * PI / 2 + turn, 0), tint, of); };
  const cars = (i, side, s, u0, n, gap = 2.8) => { for (let j = 0; j < n; j++) { const h = hash(i * 17 + j, side + u0); if (h < .28) continue; put(auto(h * 97 % 3 | 0), s - (n - 1) * gap / 2 + j * gap, side * u0, side, h * 31 % 1 < .5 ? 0 : PI, PAINT[h * 991 % 10 | 0]); } }, slab = (s, u0, u1, w, col) => { const L = []; for (const a of [s - w, s, s + w]) for (const u of [u0, (u0 + u1) / 2, u1]) { const p = P.place(a, u, 0, {}); L.push([p.x, Y(a, u) + .07, p.z]); } B.use(M.concrete, col); for (const k of [0, 1, 3, 4]) B.quad(L[k], L[k + 1], L[k + 4], L[k + 3]); };
  lots(s0, s1, (i, side, s, mine) => {
    const k = what(P, i, side), h = n => hash(i * 7 + n, side + 5), room = P.reach(s, side) > 60; if (k === 'street') { box(s, side * 40, 6.5, 32); return; }
    if (k === 'shop') { box(s, side * 28, 14, 14); if (mine) { slab(s, side * 16.6, side * 30, 14, '#77757a'); put(shop(h(1) * 4 | 0), s, side * 35.5, side); cars(i, side, s, 20.5, 8); } }
    else if (k === 'walkup') { box(s, side * 27, 15, 11); if (mine) { slab(s, side * 16.6, side * 24, 14.6, '#7d7a7c'); put(walkup(h(2) * 4 | 0), s, side * 31.5, side); cars(i, side, s, 20.4, 9); } }
    else if (k === 'homes') { box(s, side * 24, 14, 7); if (mine) for (const d of [-7.4, 7.4]) { put(bungalow(h(3 + d) * 12 | 0), s + d, side * 25, side, 0, null, h(d)); if (h(d + 1) < .7) put(auto(h(d + 2) * 3 | 0), s + d + 4, side * 18.6, side, 0, PAINT[h(d + 3) * 10 | 0]); } }
    else if (k === 'lot' || k === 'ride') { const a = k === 'ride' ? 27 : 17; box(s, side * 30, 15, 14); if (mine) { slab(s, side * a, side * 45, 14.6, '#6f6e73'); for (const u of [31, 41]) cars(i, side, s, u, 10, 2.8); if (k === 'lot') cars(i, side, s, 21, 10, 2.8); } }
    if (room && k !== 'ride') { box(s, side * 56, 13.5, 6); if (mine) for (const d of [-7, 7]) put(bungalow(h(20 + d) * 12 | 0), s + d, side * 56, side, h(25 + d) < .5 ? 0 : PI, null, h(d + 9)); }
  }); return out;
}
export function plant(put, s0, s1, r, P) {
  lots(s0, s1, (i, side, s, mine) => { if (!mine) return; const k = what(P, i, side); for (const d of [-10, 5]) if (!P.station(s + d, 10)) put(k === 'homes' || k === 'park' ? 'tree' : 'coconut', s + d, side * 15.9, k === 'homes' || k === 'park' ? 7 + 2 * r() : 11.5 + 5 * r(), 1); if (k === 'street') return; if (k === 'park') { put('monkeypod', s, side * 27, 11 + 2 * r()); put('monkeypod', s + 8, side * 42, 10); } else if (k !== 'ride') { put('tree', s - 14, side * 46, 7 + 3 * r()); put('tree', s + 4, side * 46.5, 6 + 3 * r()); } });
}
export function* furnish(W, B, wires, s0, s1) { yield* viaduct(W, B, wires, s0, s1); pylons(W, B, wires, s0, s1); if (!W.path.endless && s0 <= 36 && s1 > 36) gate.call(W, B, 36); yield; }
export function* extra(W, G, B, wires, s0, s1) { for (const t of W.path.stations(s0, s1)) if (t.s >= s0 && t.s < s1) yield* station(W, G, B, t); }
// houses in rows along streets that never move, trees between them, and at one place the towers of ʻAiea and Pearlridge. seen from afar only: no shadows
function* suburb(W, Q, s0) {
  const { path: P } = W, za = P.raw === undefined ? 0 : P.z[clamp(Math.round(s0 + P.o), 0, P.n - 1)], zb = P.z[clamp(Math.round(s0 + 100 + P.o), 0, P.n - 1)]; let k = 0;
  for (let j = Math.ceil(-za / ROW); j * ROW < -zb; j++) { const z = -j * ROW, c = P.cross(z), x0 = c.x, near = 74 / max(.55, cos(c.h)), face = ((j % 2) + 2) % 2 ? 0 : PI; for (let i = Math.ceil((x0 - 350) / GRID); i * GRID < x0 + 350; i++) { const x = i * GRID, e = x - x0; if (abs(e) < near || ((i % 8) + 8) % 8 === 0) continue; const h = hash(i, j), h2 = hash(j + 9, i), y = P.town(x, z) - P.oy; if (h < (abs(e) > 220 ? .58 : .36)) { const s = .8 + .7 * h2, g = .85 + .4 * h2; Q.stamp(clump(h * 90 & 3), at(x - P.ox, y, z - P.oz, 0, h2 * 6, 0, s), [g, g, g * .9]); } else if (h > .985 && abs(e) > 110) Q.stamp(walkup(h2 * 4 | 0), at(x - P.ox, y, z - P.oz, 0, face, 0)); else { Q.stamp(bungalow(h * 131 % 12 | 0), at(x - P.ox, y, z - P.oz, 0, face + (h2 - .5) * .1, 0), null, h2); if (h2 < .8) Q.stamp(clump(h2 * 90 & 3), at(x - P.ox + 8, y - .4, z - P.oz - 7, 0, h * 6, 0, .55 + .4 * h), null); } if (++k % 30 === 0) yield; } }
  for (const [s, u, n] of W.C.towers || []) { const q = P.endless ? floor(s0 / 3000) * 3000 + s : s; if (q < s0 || q >= s0 + 100) continue; const p = P.at(q, {}), x = p.x + P.ox + cos(p.h) * u, z = p.z + P.oz + sin(p.h) * u; Q.stamp(tower(n), at(x - P.ox, P.town(x, z) - P.oy - 1, z - P.oz, 0, .4 + n, 0)); }
}

// ---------- paint of its own: the deck, the town's ground, the panes of the stations, cars that drive below, lamps seen from afar
const V_ = 'attribute vec2 aR;attribute float aX;varying vec2 vR;varying float vX;varying vec3 vW,vN;void main(){vR=aR;vX=aX;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}';
const DECK_F = COMMON_F + WETNESS + LIT + CLOUDY + ROLL + /* glsl */`
varying vec2 vR;varying float vX;varying vec3 vW,vN;uniform sampler2D uMir,uStone;uniform vec2 uRes;uniform vec4 uRide;uniform float uFin;
void main(){clipAt(vW);vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;vec3 N=normalize(vN);if(N.y<0.)N=-N;float u=vR.x,s=vR.y,c=abs(abs(u)-2.2),near=smoothstep(40.,6.,dist);
 vec4 na=texture2D(uNoise,vec2(u*.9,s*.10)*.0625),nb=texture2D(uNoise,vR*.13),nc=texture2D(uNoise,vR*vec2(.42,.09));vec3 st=texture2D(uStone,vR/1.7).rgb*2.;float g=dot(st,vec3(.333));
 // cast in short pieces: a seam every three metres, a steel joint over every second pier. between the rails it is darker, from brake dust and rust
 vec3 a=vec3(.335,.318,.285)*(.80+.36*na.r)*mix(1.,.62+.38*g,.75*near);float jt=abs(fract(s/3.03)-.5)*3.03;a*=1.-.45*smoothstep(.022+dist*.0012,.004,1.515-jt)*smoothstep(120.,30.,dist);float big=abs(mod(s,66.6667)-33.3333);a=mix(a,vec3(.10,.10,.105),smoothstep(.11,.09,33.3333-big));a=mix(a,vec3(.50,.50,.49),smoothstep(.05,.04,abs(33.3333-big-.13)));
 float rust=smoothstep(.62,.0,abs(c-1.12));a=mix(a,a*vec3(.70,.52,.40),rust*(.45+.45*nb.g));a=mix(a,a*vec3(.72,.70,.70),smoothstep(1.0,.2,c)*(.35+.5*nc.r));float drip=smoothstep(.58,.78,nc.b)*smoothstep(3.2,4.6,abs(u));a*=1.-.35*drip;
 float fd=s-uFin;if(abs(fd)<.45&&abs(u)<4.6)a=mix(a,mod(floor(u*1.6)+floor(fd*2.2),2.)<.5?vec3(.78,.76,.70):vec3(.05),.9);
 float n0=wetBase(vW.xz)-(1.-wetHere(vW.xz))+(nb.r-.5)*.02,w=smoothstep(-.002,.026,n0),damp=smoothstep(-.10,-.004,n0);a*=1.-.42*damp;
 vec3 n=normalize(N+vec3(nb.r-.5,0.,nb.g-.5)*.20*near);float sh=dapple(vW+N*.05);vec3 x=lit(a,n,sh,mix(1.,.78,smoothstep(.35,.0,abs(c-1.12))));x+=uKey*spark(n,v,mix(.60,.35,damp))*sh*.22;x+=(a*1.4+.03)*roll(vW);vec3 o=film(x);
 if(w>.01){float f=pow(1.-max(dot(v,N),0.),3.3),calm=smoothstep(.5,40.,dist);vec2 rp=vec2(vb(vec2(u*1.6+uTime*.35,s*.55-uTime*.5)),vb(vec2(u*1.3-uTime*.3,s*.42+uTime*.4)))-.5;rp*=.22;vec2 rd=vW.xz-uRide.xy;float rr=length(rd);rp+=sin(rr*15.-uTime*17.)*exp(-rr*1.45)*uRide.z*.75*rd/max(rr,.1);vec3 m=texture2D(uMir,gl_FragCoord.xy/uRes+rp*vec2(.010,.021)*mix(1.6,.35,calm)).rgb;o=mix(o,mix(film(x*.55),m*vec3(.98,.98,1.01),clamp(mix(.24,.92,f),0.,.80)),w);}
 gl_FragColor=vec4(haze(o,vW),1.);}`;
const TOWN_F = COMMON_F + LIT + CLOUDY + /* glsl */`
varying vec2 vR;varying float vX;varying vec3 vW,vN;uniform float uAway;
float bandy(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x);}
void main(){clipAt(vW);vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;vec3 N=normalize(vN);if(N.y<0.)N=-N;float w=.04+dist*.0016;
 vec4 na=texture2D(uNoise,vR*.0041),nb=texture2D(uNoise,vR*.027),nc=texture2D(uNoise,vR*.19);
 vec3 green=mix(vec3(.036,.085,.014),vec3(.092,.170,.030),nb.r),dry=vec3(.36,.27,.115)*(.75+.5*nc.g),a=mix(green,dry,smoothstep(.50,.72,na.g+.28*(nb.b-.5)));a*=.75+.5*nc.r;vec3 tar=vec3(.105,.104,.112)*(.72+.5*nb.r)*(.9+.2*nc.b),walk=vec3(.40,.375,.32)*(.85+.25*nb.g);
 if(uAway<.5){float u=vR.x,s=vR.y,au=abs(u),cr=vX;
  a=mix(a,walk,bandy(au,12.55,15.0,w)*smoothstep(5.9,6.1,cr));a=mix(a,tar,smoothstep(12.5+w,12.5-w,au));a=mix(a,mix(green,walk,.6),smoothstep(1.7+w,1.7-w,au)*smoothstep(8.,8.4,cr));a=mix(a,tar,smoothstep(5.6,5.4,cr)*step(12.,au));a=mix(a,walk,bandy(cr,5.6,7.2,.1)*step(15.,au));
  float ln=0.,thin=.065+dist*.0009;ln=max(ln,(smoothstep(thin+.03,thin,abs(au-5.45))+smoothstep(thin+.03,thin,abs(au-9.0)))*step(fract(s/12.),.27));ln=max(ln,smoothstep(thin+.03,thin,abs(au-12.2)));ln*=smoothstep(8.6,8.9,cr);ln=max(ln,bandy(cr,7.9,8.4,.05)*step(1.9,au)*step(au,12.2)*step(0.,u*sign(s)*0.+1.));ln=max(ln,bandy(cr,5.9,7.5,.05)*step(au,12.3)*step(.5,fract(au/1.3)));a=mix(a,vec3(.62,.61,.57),clamp(ln,0.,1.)*.85);a=mix(a,vec3(.62,.40,.05),smoothstep(thin+.03,thin,abs(au-2.05))*smoothstep(8.6,8.9,cr)*.85);}
 else{float z=abs(mod(vR.y,52.)-26.),x=abs(mod(vR.x+80.,160.)-80.);float st=min(z>13.?26.-z:99.,x);a=mix(a,walk*.8,smoothstep(5.2+w,5.2-w,st));a=mix(a,tar,smoothstep(4.+w,4.-w,st));}
 float sh=dapple(vW+N*.06)*cloudy(vW,dist*.55);vec3 x=lit(a,N,sh,1.);x+=uKey*spark(N,v,.7)*sh*.04;gl_FragColor=vec4(haze(film(x),vW),uAway<.5?1.:smoothstep(520.,330.,dist+90.*(na.b-.5)));}`;
// glass, and the white cloth of the roofs: the sun shines through it, so it is bright from below as well
const paneMat = () => mat({ transparent: true, vertexShader: 'attribute vec3 color;attribute vec4 aM;varying vec3 vW,vN,vC;varying float vK;void main(){vC=color;vK=aM.x;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}', fragmentShader: COMMON_F + LIT + ABOVE + 'varying vec3 vW,vN,vC;varying float vK;void main(){clipAt(vW);vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;if(vK>9.5){vec3 b=lin(vC)*.62;float s=dot(n,uSun);vec3 x=b*(uKey*(max(s,0.)*.75+.8*max(-s,0.)+.10)+dome(n)*.9+uBnc*.4);gl_FragColor=vec4(haze(film(x),vW),1.);return;}float f=pow(1.-max(dot(n,v),0.),3.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 c=mix(vec3(.62,.80,.82),above(r,2.5),.35+.6*f);gl_FragColor=vec4(haze(c,vW),clamp(.16+.55*f,0.,.8));}' });
const moverMat = () => mat({ vertexShader: 'attribute vec3 color,aTint;attribute vec4 aM,aAt;varying vec3 vC,vW,vN;varying float vK;void main(){float c=cos(aAt.w),s=sin(aAt.w);mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vC=color*mix(vec3(1.),aTint,step(.5,aM.w)*step(aM.x,.5));vK=aM.x;vN=r*normal;vec4 w=modelMatrix*vec4(r*position+aAt.xyz,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}', fragmentShader: COMMON_F + LIT + ABOVE + 'varying vec3 vC,vW,vN;varying float vK;void main(){clipAt(vW);vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;if(abs(vK-10.)<.5){gl_FragColor=vec4(haze(vC,vW),1.);return;}vec3 c=film(lit(lin(vC),n,dapple(vW+n*.1),1.)),r=reflect(-v,n);r.y=abs(r.y);if(vK<.5)c=mix(c,above(r,4.),.08+.4*pow(1.-max(dot(n,v),0.),4.));gl_FragColor=vec4(haze(c,vW),1.);}' });
const glowMat = () => mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aAt;attribute vec4 aCol;varying vec2 vQ;varying vec4 vC;void main(){vQ=position.xy*2.;vC=aCol;vec4 c=viewMatrix*modelMatrix*vec4(aAt.xyz,1.);float d=-c.z;c.xy+=position.xy*max(aAt.w,d*.010*aCol.w)*2.;c.z+=.25;gl_Position=projectionMatrix*c;}', fragmentShader: 'precision highp float;varying vec2 vQ;varying vec4 vC;void main(){float r=length(vQ);if(r>1.)discard;float a=pow(1.-r,2.4)+.7*smoothstep(.22,.08,r);gl_FragColor=vec4(vC.rgb*a,a);}' });
const net = (rows, n, pt) => { const X = [], R = [], A = [], I = [], q = {}; for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { pt(r, c, q); X.push(q.x, q.y, q.z); R.push(q.u, q.v); A.push(q.a); const i = r * n + c; if (r && c) I.push(i - n - 1, i - n, i - 1, i - n, i, i - 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2)); g.setAttribute('aX', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
const DECKS = [-4.7, -3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3, 4.7], ACROSS = [2, 7, 12.5, 15, 18, 23, 30, 40, 54, 70], WIDE = [...ACROSS.map(x => -x).reverse(), ...ACROSS], TILE = 156;
export class SkyWorld extends World {
  constructor(...a) { super(...a); this.dry = true; if (!this.path.endless) { this.tiles(0, 1e9); } }
  // made when the first piece of land asks for them, which is while the world itself is still being set up
  own() { if (this.deck) return; const l = this.landMat.uniforms, r = this.roadMat.uniforms, land = away => mat({ transparent: away > .5, vertexShader: V_, fragmentShader: TOWN_F, uniforms: { ...l, uAway: { value: away } } }); this.deck = mat({ vertexShader: V_, fragmentShader: DECK_F, uniforms: { ...l, uFin: r.uFin, uMir: r.uMir, uRes: r.uRes, uRide: r.uRide } }); this.town = land(0); this.plain_ = land(1); this.pane = paneMat(); this.mats.push(this.deck, this.town, this.plain_, this.pane); this.far = new Map(); }
  *piece(s0, r, z = 0) {
    this.own(); const G = yield* super.piece(s0, r, z), P = this.path, o = {}; for (const m of [...G.children]) if (m.material === this.roadMat || m.material === this.landMat) { G.remove(m); m.geometry.dispose(); } yield;
    const deck = new THREE.Mesh(net(41, DECKS.length, (i, c, q) => { const s = s0 + i * 2.5; P.place(s, DECKS[c], 0, o); q.x = o.x; q.y = o.y; q.z = o.z; q.u = DECKS[c]; q.v = s - z; q.a = 0; }), this.deck); deck.userData.road = 1; deck.renderOrder = 10; G.add(deck); yield;
    G.add(new THREE.Mesh(net(21, WIDE.length, (i, c, q) => { const s = s0 + i * 5, e = sign(WIDE[c]), u = e * min(abs(WIDE[c]), P.reach(s, e)); P.at(s, o); q.x = o.x + cos(o.h) * u; q.z = o.z + sin(o.h) * u; q.y = P.town(q.x + P.ox, q.z + P.oz) - P.oy; q.u = u; q.v = s - z; q.a = abs(((s + 45) % 120 + 120) % 120 - 60); }), this.town)); yield;
    for (const S of this.sails?.splice(0) || []) { const m = new THREE.Mesh(S.geo(), this.pane); m.renderOrder = 54; m.userData.fine = 1; G.add(m); } for (const m of [...G.children]) if (m.material === this.wire.cast) G.remove(m);   // the shadow of a wire twenty metres up: nobody would miss it
    const Q = new Kit(); yield* suburb(this, Q, s0); if (Q.count) { const g = yield* Q.made(60000); G.add(new THREE.Mesh(g, this.kit)); } return G;
  }
  // the ground beyond the lots: pieces of a plain that lie still in the world. a street every fifty-two metres
  tile(j) { const P = this.path, c = { ...P.cross(-(j + .5) * TILE) }, x0 = Math.round(c.x / 40) * 40; const g = net(13, 27, (r, i, q) => { const x = x0 + (i - 13) * 40, z = -j * TILE - r * 13, k = P.cross(z), d = abs(x - k.x) * cos(k.h); q.x = x - P.ox; q.z = z - P.oz; q.y = P.town(x, z) - P.oy - .35 - 3 * sst(72, 40, d); q.u = x; q.v = z; q.a = d; }); const m = new THREE.Mesh(g, this.plain_); m.renderOrder = 2; m.userData.j = j; this.far.set(j, m); this.group.add(m); }
  tiles(s, n) { const P = this.path, j0 = floor(-(P.raw ? P.z[clamp(Math.round(s + P.o), 0, P.n - 1)] : 0) / TILE) - 1, front = P.z[P.n - 1]; for (const [k, t] of this.far) if (k < j0 && P.endless) { this.group.remove(t); t.geometry.dispose(); this.far.delete(k); } for (let j = j0; n > 0 && (P.endless ? j < j0 + 6 : true) && -(j + 1) * TILE > front + (P.endless ? 220 : -120); j++) if (!this.far.has(j)) { this.tile(j); n--; } }
  restart() { super.restart(); this.own(); for (const t of this.far.values()) { this.group.remove(t); t.geometry.dispose(); } this.far.clear(); }
  shift(d) { super.shift(d); for (const t of this.far.values()) t.position.add(d); }
  update(s, view) {
    super.update(s, view); const P = this.path; if (P.endless) this.tiles(s, this.far.size ? 1 : 99); { const j = floor(-P.z[clamp(Math.round(s + P.o), 0, P.n - 1)] / TILE), back = stage.game?.()?.done ? 4 : 1; for (const [k, t] of this.far) t.visible = k >= j - back && k <= j + 4; } if (stage.game?.()?.done) for (const c of this.chunks) if (c.s1 > s - 330 && c.s1 <= s - 58) c.G.visible = true;
    // the wet stretches after a shower. js/rain.js tells the graphics chip about those it knows; as long as it does not know this place, that is done here
    if (pools(this.C, P, s - 60, s + 500).length) return; let n = 0; const o = {}, K = U.uPoolK.value, V = U.uPool.value; for (const p of wets(this.C, P, s)) { const m = Math.ceil((p.b - p.a) / 45); for (let i = 0; i < m && n < 6; i++) { P.at(p.a + (p.b - p.a) * i / m, o); V[n].x = o.x; V[n].y = o.z; P.at(p.a + (p.b - p.a) * (i + 1) / m, o); V[n].z = o.x; V[n].w = o.z; K[n++].set(p.k || .52, 15); } } while (n < 6) K[n++].set(0, 15);
  }
  // whoever has fallen stays on the deck, out of the way of trains and in front of what stands there
  hold(rag) {
    const P = this.path, g = stage.game?.(), q = {}; for (const o of [...Object.values(rag.W), rag.B]) { const n = P.near(o.x.x, o.x.z, rag.s), st = P.station(n.s, 1), lim = st ? 3.85 : 4.5; let u = clamp(n.u, -lim, lim), s = n.s; for (const t of g?.runs || []) if (t.on && !t.off && n.s > t.s - 3 && n.s < t.s + TRAIN) u = max(u, -.45); for (const k of g?.blocks || []) if (abs(u - k.lane * TR) < 1.6 && s > k.a - .25 && s < k.b) { if (s < k.a + 3) s = k.a - .25; else u = k.lane * .55; } if (u === n.u && s === n.s) continue; const h = P.at(n.s, q).h, ds = s - n.s, du = u - n.u, X = sin(h) * ds + cos(h) * du, Z = -cos(h) * ds + sin(h) * du, l = hypot(X, Z) || 1, v = (o.v.x * X + o.v.z * Z) / l; o.x.x += X; o.x.z += Z; if (v < 0) { o.v.x -= X / l * v * 1.3; o.v.z -= Z / l * v * 1.3; } }
  }
}
export function wets(C, P, s) { if (!P.endless) return (C.wets || []).filter(p => p.b > s - 50 && p.a < s + 420); const L = []; for (let i = max(0, floor((s - 900) / 800)); i * 800 < s + 420; i++) { const p = P.once('p' + i, () => { const r = rng(P.seed + i * 7919), a = i ? i * 800 + 140 + r() * 380 : 78 + r() * 14; return { a, b: a + 80 + r() * 30 }; }); if (p.b > s - 50 && p.a < s + 420) L.push(p); } return L; }

// ---------- everything that moves or is put down anew for each ride
const NCAR = 13, FOLK = 30, LAMPS = 40;
export class SkyThings extends RailThings {
  constructor(game, path) {
    const L = game.things; game.things = []; super(game, path); game.things = L; this.items = L.map(t => ({ t, d: 0, m: this.model(MADE[t.kind](), this.solid) }));
    this.spare = []; const extra = (g, m) => { const x = this.model(g, m); x.visible = false; return x; }; this.pool = { work: [0, 1, 2].map(() => extra(MADE.work(), this.solid)), cart: [0, 1].map(() => extra(MADE.cart(), this.solid)), warn: [0, 1, 2, 3].map(() => extra(MADE.warn(), this.solid)) };
    // three trains are enough: one that comes, one that has just gone, one that stands
    this.mt = [trainMat('#fff6d8'), trainMat('#ff2c1c')]; this.trains = [0, 1, 2].map(() => ({ of: null, cars: [0, 1, 2, 3].map(i => extra(carriage(i === 0 || i === 3 ? 1 : 0), this.mt[i === 3 ? 1 : 0])) }));
    this.mm = moverMat(); this.movers = [0, 1, 2].map(k => { const a = auto(k).geo(), g = new THREE.InstancedBufferGeometry(); g.index = a.index; for (const n in a.attributes) g.setAttribute(n, a.attributes[n]); const at_ = new THREE.InstancedBufferAttribute(new Float32Array(NCAR * 4), 4), t = new THREE.InstancedBufferAttribute(new Float32Array(NCAR * 3), 3); at_.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NCAR; i++) t.setXYZ(i, ...PAINT[(i * 7 + k * 3) % PAINT.length]); g.setAttribute('aAt', at_); g.setAttribute('aTint', t); const m = new THREE.Mesh(g, this.mm); m.frustumCulled = false; this.group.add(m); return at_; });
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.la = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 4), 4); this.lc = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 4), 4); for (const b of [this.la, this.lc]) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', this.la); g.setAttribute('aCol', this.lc); g.instanceCount = 0; this.lamps = new THREE.Mesh(g, this.gm = glowMat()); this.lamps.frustumCulled = false; this.lamps.renderOrder = 58; this.group.add(this.lamps); this.tm = 0;
  }
  // the people on the platforms are painted ones, like the hikers at Koko Head
  crowd() { super.crowd(); const a = new THREE.InstancedBufferAttribute(this.who = new Float32Array(FOLK * 4), 4); a.setUsage(THREE.DynamicDrawUsage); this.folk.setAttribute('aAt', a); for (const m of this.folks) m.material.uniforms.uMap.value = picture('../skyline/riders'); }
  stand() { return []; }
  waiting(t) { return this.path.once('w' + t.s, () => { const r = rng(t.n * 977 + 3), L = []; for (const e of [-1, 1]) for (let i = 0; i < 12; i++) { const s = t.s - 30 + i * 5.2 + r() * 3, u = e * (TR + 2.75 + 1.5 * r() * r()); L.push({ s, u, id: (r() * 8 | 0) + 8 * i }); } return L; }); }
  fizz(dt) {
    const g = this.game, b = g.b, F = stage.fx, on = b.rail && !b.air && !g.crash; snd.grind?.(!!on && !stage.paused?.(), b.v); if (!F || !on || !(dt > 0)) return; const p = this.path.at(b.s), f = { x: sin(p.h), y: -p.g, z: -cos(p.h) }, r = { x: cos(p.h), z: sin(p.h) }, c = b.lane * TR;
    for (const a of [-.34, .30]) { const q = this.path.place(b.s + a, c + b.rail * GAUGE, RAIL + .015); F.sparks(q, { x: f.x * b.v * .55 + r.x * b.rail * 1.4, y: f.y * b.v * .55 + 1.5, z: f.z * b.v * .55 + r.z * b.rail * 1.4 }, dt * (260 + 420 * b.tip), this.path.place(b.s, c + b.rail * (GAUGE + .3)).y); }
  }
  lamp(x, y, z, size, r, g, b, far = 1) { const n = this.nl; if (n >= LAMPS) return; this.la.setXYZW(n, x, y, z, size); this.lc.setXYZW(n, r, g, b, far); this.nl++; }
  // a train whose nose is at metre s and looks up (dir 1) or down the line (-1)
  roll(tr, s, lane, dir) {
    const P = this.path, a = {}, b = {}; tr.cars.forEach((m, i) => { const c = s - dir * (i + .5) * CAR, e = i === 3 ? -dir : dir; P.place(c + e * 5.2, lane * TR, RAIL, a); P.place(c - e * 5.2, lane * TR, RAIL, b); const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.rotation.set(Math.atan2(dy, hypot(dx, dz)), Math.atan2(-dx, -dz), 0); m.visible = true; });
    for (const [t, col] of [[s - dir * .1, dir > 0 ? 0 : 1], [s - dir * (TRAIN - .1), dir > 0 ? 1 : 0]]) { P.place(t, lane * TR, RAIL + 1.71, a); for (const x of [-.95, .95]) col ? this.lamp(a.x + cos(a.h) * x, a.y, a.z + sin(a.h) * x, dir < 0 && t === s - dir * .1 ? 1.1 : .5, ...(dir < 0 ? [1, .93, .72] : [1, .12, .07]), dir < 0 ? 1.7 : .9) : 0; }
  }
  update(dt) {
    super.update(dt); const g = this.game, s = g.b.s, P = this.path, o = {}; this.tm += dt; this.nl = 0; const beat = this.tm * 1.5 % 1 < .5;
    // people
    let n = 0; for (const t of P.stations(s - 20, s + 190)) for (const w of this.waiting(t)) { if (n >= FOLK || w.s < s - 6) continue; P.place(w.s, w.u, FLOOR, o); this.who.set([o.x, o.y, o.z, w.id], n++ * 4); } this.folk.instanceCount = n; this.folk.attributes.aAt.needsUpdate = true;
    // what closes a track, and the mast that says so
    const left = { work: [...this.pool.work], cart: [...this.pool.cart], warn: [...this.pool.warn] }, stand = (m, q, lane) => { P.place(q, lane * TR, 0, o); m.position.set(o.x, o.y, o.z); m.rotation.set(-Math.atan(o.g), -o.h, 0); m.scale.x = lane; m.visible = true; }, trains = [];
    for (const k of g.blocks || []) { if (k.b < s - 14 || k.a > s + 330) continue; const m = k.kind === 'stop' ? null : left[k.kind].pop(); if (k.kind === 'stop') trains.push([k, k.lane > 0 ? k.b : k.a, k.lane, k.lane > 0 ? 1 : -1]); else if (m) stand(m, k.a + .3, k.lane); const w = k.a - 95 > s - 10 && left.warn.pop(); if (w) { stand(w, k.a - 95, k.lane); P.place(k.a - 95, k.lane * (TR + 2.32), 3.84, o); this.lamp(o.x, o.y, o.z, .5, 1, .14, .08, .8); } if (k.kind !== 'stop' && beat) { P.place(k.a + (k.kind === 'cart' ? 5.6 : 3), k.lane * TR, k.kind === 'cart' ? 2.6 : 2.2, o); this.lamp(o.x, o.y, o.z, .7, 1, .60, .10, .95); } }
    for (const k in left) for (const m of left[k]) m.visible = false;
    for (const t of g.runs || []) if (t.on && !t.off && t.s < s + 470) { trains.push([t, t.s, -1, -1]); this.hear(t, g); } for (const tr of this.trains) if (!trains.some(t => t[0] === tr.of)) { tr.of = null; for (const m of tr.cars) m.visible = false; } for (const [k, a, lane, dir] of trains) { const tr = this.trains.find(x => x.of === k) || this.trains.find(x => !x.of); if (tr) { tr.of = k; this.roll(tr, a, lane, dir); } }
    // traffic on the highway: each car has its own lane and place in a window that travels with her
    const W0 = s - 70, LEN = 480; this.movers.forEach((a, k) => { for (let i = 0; i < NCAR; i++) { const j = i * 3 + k, side = j % 2 ? 1 : -1, l = j % 3, v = 13 + 3.5 * hash(j, 3) + (2 - l) * 1.5, at0 = hash(j, 7) * LEN + side * v * this.tm, q = W0 + (((at0 - W0) % LEN) + LEN) % LEN, u = side * (3.75 + l * 3.5); P.at(q, o); const x = o.x + cos(o.h) * u, z = o.z + sin(o.h) * u; a.setXYZW(i, x, P.town(x + P.ox, z + P.oz) - P.oy + .02, z, -o.h + (side < 0 ? PI : 0)); } a.needsUpdate = true; });
    this.la.needsUpdate = this.lc.needsUpdate = true; this.lamps.geometry.instanceCount = this.nl;
  }
  // it is heard before it is there: the horn, then steel and wind
  hear(t, g) {
    const b = g.b, d = t.s - b.s, k = snd.kit(); if (!k || k.A.state !== 'running' || stage.mode?.() === 'title') return; const T = d / max(4, b.v + t.v); if (T < 2.5 && T > .3 && !t.horn) { t.horn = 1; const p = b.lane < 0 ? .11 : .05, at_ = k.A.currentTime; for (const [w, l] of b.lane < 0 ? [[0, .35], [.45, .9]] : [[0, .6]]) for (const f of [311, 392, 466]) { k.hit('sawtooth', f, f * .995, p, l, k.out, at_ + w); k.hit('square', f / 2, f / 2, p * .5, l, k.out, at_ + w); } }
    if (T < 1.0 && T > -.4 && !t.rush) { t.rush = 1; k.shot('pass', .95, { nth: 2, rate: .74, pan: b.lane > 0 ? -.55 : .4, wild: 0 }); k.shot('gust', .8, { wait: .5, pan: -.4 }); k.puff(160, .6, .5, 1.6, k.out, k.A.currentTime + max(0, T)); for (let i = 0; i < 9; i++) k.shot('crack', .4, { wait: max(0, T) + i * .16, rate: .62, pan: -.5 }); }
  }
  dispose() { for (const m of [...this.mt, this.mm, this.gm]) m.dispose(); super.dispose(); }
}
