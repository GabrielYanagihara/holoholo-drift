// The Koko Crater tramway: a ride between two rusty rails, straight down the hill. Its line, its rules, its land, and what lies and stands on it.
// The real one is some 800 m long and climbs about 300 m on 1,048 ties. Here it is stretched to about twice that, with a few gentle sways and changes of steepness, so that the ride lasts well over a minute and has a life of its own.
import { THREE, U, COMMON_F, NOISE, mat, at, hex, rng, clamp, mix, sst, ease, sin, cos, abs, sign, min, max, floor, exp, atan2, hypot, PI } from './common.js';
import { Path, Endless, START, GATE, SPAN, hard } from './path.js';
import { World } from './world.js';
import { Game, Board, AIR } from './game.js';
import { Things } from './traffic.js';
import { Kit, M } from './kit.js';
import { LIT, caster, castMat, around } from './light.js';
import { hurdles } from './props.js';
import { rockShape } from './roadside.js';
import { stage } from './stage.js';
import * as snd from './audio.js';

export const GAUGE = 1.12, RAIL = .15, TIE = .75;   // from the middle to each rail, how high the rail stands, from tie to tie
const INNER = GAUGE - .22, DECK = 1.75, SHIFT = 2.15;   // how far out she can ride between the rails. the ties count as ground as far as this. the planting rules think of a road, whose edge lies this much further out
const TRAIL = 3.5;                                  // the footpath beside the track, on the right: that is where the rival runs

// ---------- the line
// what both kinds of line share: gulches with a trestle over them, and holes where the ties have gone
const line = Base => class extends Base {
  // { a, b: from rim to rim, d: how deep }
  spans(s0, s1) { if (!this.endless) return this.course.gulches || []; const L = []; for (let n = max(0, floor((s0 - 700) / GATE)); n * GATE < s1; n++) L.push(this.once('g' + n, () => { const r = rng(this.seed + Math.imul(n + 3, 0x51F15E)), a = n * GATE + 360 + r() * 150; return { a, b: a + 80 + r() * 35, d: 9 + r() * 5 }; })); return L; }
  gulch(s) { let y = 0; for (const g of this.spans(s, s)) if (s > g.a && s < g.b) y = max(y, g.d * Math.pow(sin(PI * (s - g.a) / (g.b - g.a)), .72)); return y; }
  hole_(i) { return this.once('h' + i, () => { const r = rng(this.seed_ + Math.imul(i + 7, 0x9E3779B1)), a = i * 150 + 40 + r() * 80, len = (this.endless ? mix(4.5, 7.5, hard(a)) : mix(4.2, 7.0, clamp(a / 1500))) * (.9 + .2 * r()), g = (a + GATE / 2) % GATE - GATE / 2; if (this.endless ? abs(g) < 55 : a > this.finish - 90) return null; return { s: Math.round(a / TIE) * TIE - TIE / 2, len: Math.round(len / TIE) * TIE }; }); }
  holes(s0, s1) { const L = []; for (let i = max(1, floor((s0 - 150) / 150)); i * 150 < s1; i++) { const h = this.hole_(i); if (h && h.s < s1 && h.s + h.len > s0) L.push(h); } return L; }
  // whatever has been thought up once stays so for this road
  once(k, f) { if (this.known?.seed !== this.seed_) this.known = { seed: this.seed_, m: new Map() }; const m = this.known.m; if (!m.has(k)) m.set(k, f()); return m.get(k); }
  get seed_() { return this.endless ? this.seed : this.course.seed; }
  // 1 on the hill, 0 in the park at its foot
  hill(s) { return this.endless ? 1 : 1 - sst(this.finish - 110, this.finish + 25, s); }
  trail(s) { const p = this.ph; let u = TRAIL + .30 * sin(s * .043 + p[0]) + .18 * sin(s * .11 + p[1]); for (const g of this.spans(s, s)) u += 7 * sst(g.a - 26, g.a + 14, s) * sst(g.b + 26, g.b - 14, s); return u; }
};
export class RailPath extends line(Path) {
  constructor(c) { // below the finish the ground is nearly level
    super(c); const i0 = this.o + this.finish + 26 | 0; for (let i = i0; i < this.n; i++) { const g = this.g[i] = mix(this.g[i0 - 1], .010, sst(0, 60, i - i0)); this.y[i] = this.y[i - 1] - g; }
  }
}
export class RailEndless extends line(Endless) {
  put(n, r, g) { super.put(n, r, g < .2 ? .34 : g); }
  // no real bends: the line sways, and grows steeper and flatter in turns
  bend() {
    const s = this.m - this.o, r = this.r, d = hard(s), G = (floor((s - 60) / GATE) + 1) * GATE, room = G > 0 ? G - 70 - s : 1e9, steep = () => (this.up = !this.up) ? mix(.40, .48, d) + r() * .08 : mix(.27, .32, d) + r() * .06;
    if (room < 55) { this.put(G + 60 - s, 0, .34); return; } const L = min(room, 50 + r() * 60); if (r() < .4) { this.put(L, 0, steep()); return; }
    const R = mix(620, 420, d) + r() * 200, q = abs(this.head) > .10 ? -sign(this.head) : -this.last; this.last = q; this.put(L, q * R, steep());
  }
}
// ---------- the land across the track, in metres above the tops of the ties
export function under(P, s, u) {
  const p = P.ph, a = abs(u), side = sign(u) || 1, e = a - 1.7, hill = P.hill(s); let y = -.075 - .035 * sin(s * 1.7 + u * 2.3) * sin(s * .61 - u); if (e < 0) return y - pit(P, s) - P.gulch(s - u * .3);
  const lump = .5 + .5 * sin(s * .021 + p[0] + side) * cos(s * .0083 + p[1]), t = side > 0 ? P.trail(s) : 1e3, w = 1 - sst(.35, 1.1, abs(u - t));
  // channels that the rain has washed out beside the ties
  y -= hill * (side > 0 ? .24 : .42) * sst(0, .6, e) * (1 - sst(side > 0 ? .7 : 1.3, side > 0 ? 1.4 : 3.2, e)) * (.45 + .55 * sin(s * .13 + p[2] + side * 2)) + .05 * sst(0, .5, e);
  // a low bank, then the hill falls away on both sides, furrowed from top to bottom
  y += hill * (sst(1.6, 5.5, e) * mix(.05, side < 0 ? 1.0 : .5, lump) * (1 - w) - sst(6, 62, e) * mix(7, 14, lump) + sst(9, 42, a) * (4.6 * sin(a * .088 + p[2] + side + .7 * sin(s * .006 + p[3])) + 1.7 * sin(a * .23 + p[3] + .8 * sin(s * .017))) - max(0, a - 45) ** 2 * .0004);
  y += (.10 * sin(s * .83 + u * 1.9 + p[0]) * sin(s * .31 - u * .7) + .05 * sin(s * 2.1 + u * 2.7)) * sst(0, 1.4, e) * (1 - w) * mix(.4, 1, hill) + (1 - hill) * -1.9 * sst(40, 66, a);
  const k = side > 0 ? 1 - .72 * exp(-(((u - t) / 5) ** 2)) * sst(5, 9, t) : 1, g = P.gulch(s - u * .3); if (g) y -= g * k * (1 + min(a, 70) / 45) * (1 - sst(90, 240, a)); if (a < 9) y -= pit(P, s) * (1 - sst(2.6, 7, a)) * (1 - .8 * w); return y;
}
// under a hole on solid ground the rain has cut a runnel right through the bed
const pit = (P, s) => { for (const h of P.holes(s, s + .01)) return P.gulch(s) > 1 ? 0 : 2.3 * sin(PI * clamp((s - h.s) / h.len)) ** .5; return 0; };
export const rise = (s, u, P) => abs(u) <= DECK ? -.012 * abs(u) : under(P, s, u);

// ---------- the rider between the rails
export class RailBoard extends Board {
  reset(s, u) { super.reset(s, clamp(u, -INNER, INNER)); Object.assign(this, { rail: 0, tip: 0, lift: 0, on: 0, off: 0, from: 0, rough: 0, jy: 0 }); }
  // what makes the board shiver: the ties, and a rail that is about to throw her
  get strain() { return this.air ? 0 : this.rail ? .10 + .75 * sst(.35, 1, this.tip) : .16 * sst(5, 18, this.v) * (1 - .4 * this.slide); }
  step(dt, inp) {
    const P = this.path, v = this.v, k = P.curve(this.s), ev = [], p = P.at(this.s, this._p ||= {}); this.time += dt; this.need = v * v * k; this.top = max(this.top, v); this.push = 0; const steer = inp.steer;
    if (inp.jump && !this.air && !this.load) { this.load = .001; this.kind = inp.tuck ? 'big' : 'flip'; this.dir = steer > .3 ? 1 : steer < -.3 ? -1 : (this.airs++ % 2 ? 1 : -1); }
    if (this.load) { this.load = min(1, this.load + dt / .11); if (this.load >= 1) { this.load = 0; this.air = { t: 0, kind: this.kind, dir: this.dir, u: this.u }; this.from = this.rail; if (this.rail) { this.vu = steer * 1.3; ev.push(['off']); } this.rail = 0; ev.push(['pop']); } }
    if (this.air) { const a = this.air, T = AIR.T * (a.kind === 'big' ? 1.08 : 1), H = AIR.H * (a.kind === 'big' ? 1.15 : 1); a.t += dt / T; this.jy = 4 * H * a.t * (1 - a.t); this.vy = 4 * H * (1 - 2 * a.t) / T;
      if (a.t >= 1) { this.air = null; this.jy = 0; this.vy = 0; this.landed = 1; const o = abs(this.u); this.wide = o > GAUGE + .34; if (o > GAUGE - .24 && !this.wide) { this.rail = sign(this.u); ev.push(['grind', this.from && this.from !== this.rail]); } ev.push(['land', a]); } }
    this.landed = max(0, this.landed - dt * 2.6); const up = !!this.air, sl = inp.slide && !up && !this.load && v > (this.held ? 5 : 6.5);
    if (sl) { if (!this.held) { this.thrown = this.time; this.held = this.rail || (abs(steer) > .3 ? sign(steer) : this.side); this.side = this.held; ev.push(['slide']); } } else this.held = 0;
    this.slide = ease(this.slide, sl ? 1 : 0, sl ? 9 : 5.5, dt); if (this.slide < .004) this.slide = 0; this.tuck = ease(this.tuck, inp.tuck && !sl && !up && !this.rail ? 1 : 0, 4, dt);
    if (this.rail) { // on the steel: she tips further and further over it. leaning out makes it worse, leaning in brings her down between the rails again
      const R = this.rail, out = steer * R; this.side = R; this.on += dt; this.tip += dt * (out > .3 ? .60 : .32) * (.7 + .3 * v / 22); this.vu = 0; this.u = ease(this.u, R * (GAUGE + .05 * this.tip), 16, dt); this.off = out < -.25 ? this.off + dt : 0;
      if (this.off > .07) { this.rail = 0; this.vu = -R * 1.9; this.u = R * (INNER - .02); ev.push(['off']); } else if (this.tip >= 1) ev.push(['tip']);
    } else {
      this.on = 0; this.tip = max(0, this.tip - dt * .9); let a = up ? steer * 4.6 - this.vu : steer * 10 - this.vu * 3.9 - this.need * .30; if (this.shoveK > 0) { a += this.shove * this.shoveK * 5; this.shoveK = max(0, this.shoveK - dt * 1.6); }
      this.vu += a * dt; this.u += this.vu * dt;
      if (!up && abs(this.u) > GAUGE + .8) { this.wide = true; this.landed = 1; } else if (!up && abs(this.u) > INNER) { const o = sign(this.u); if (steer * o > .3) { this.rail = o; this.vu = 0; ev.push(['grind', false]); } else { this.u = o * INNER; if (abs(this.vu) > .7) ev.push(['nudge']); this.vu *= -.25; } }
    }
    this.lift = ease(this.lift, this.rail ? RAIL + .005 : 0, 18, dt); this.rough = up || this.rail ? 0 : .012 * abs(sin(PI * this.s / TIE)); this.y = this.jy + this.lift + this.rough;
    const drag = up ? .002 : this.rail ? .0066 : mix(.0090, .0060, this.tuck), pull = 9.81 * p.g / hypot(1, p.g);
    this.v = max(4, v + (pull - drag * v * v - (up ? 0 : this.rail ? .1 : .4) - this.slide * (3.2 + .27 * v)) * dt); if (this.time < 3) this.v = max(this.v, min(9, 5 + this.time * 2)); this.s += this.v * dt;
    this.lean = ease(this.lean, this.rail ? this.rail * (.10 + .42 * this.tip) + .05 * sin(this.time * 5.3) : clamp(steer * .30 * (1 - this.slide), -.4, .4) * (up ? .3 : 1), 6.5, dt); this.slip = atan2(this.vu, this.v); this.gaze = ease(this.gaze, clamp(steer * .2, -.3, .3), 3, dt); return ev;
  }
  // on a rail the board lies across it
  pose(shake) { const o = super.pose(shake); o.slide = max(o.slide, this.rail ? .86 * clamp(this.on * 6) : 0); if (this.rail) o.side = this.rail; return o; }
}
// the rival runs down the footpath beside the track, and round the trestle where the hikers go round it
class TrailBoard extends Board {
  step(dt, inp) {
    const P = this.path, p = P.at(this.s, this._p ||= {}), s = this.s, u = P.trail(s), d = (P.trail(s + 4) - P.trail(s - 4)) / 8, k = (P.trail(s + 5) + P.trail(s - 5) - 2 * u) / 25; this.time += dt; this.push = 0;
    const want = abs(d) > .09 || abs(k) > .012 ? 1 : 0; if (want && !this.slide_) this.side = sign(k) || this.side; this.slide_ = want; this.slide = ease(this.slide, want * .9, want ? 7 : 5, dt); if (this.slide < .004) this.slide = 0; this.tuck = ease(this.tuck, want ? 0 : inp.tuck ? 1 : 0, 3, dt);
    this.v = max(4, this.v + (9.81 * p.g / hypot(1, p.g) - .0088 * this.v * this.v - this.slide * 1.5 + (inp.boost || 0)) * dt); this.s += this.v * dt; this.u = u; this.vu = d * this.v; this.slip = atan2(d, 1); this.lean = ease(this.lean, clamp(k * this.v * this.v / 12, -.5, .5), 6, dt); this.landed = max(0, this.landed - dt * 2.6); this.y = 0; return [];
  }
}
// ---------- the rules
const KIT = { cooler: { w: .34, h: .40 }, pack: { w: .27, h: .42 }, rock: { w: .36, h: .42 }, bottle: { w: .17, h: .50 } }, KINDS = Object.keys(KIT), OVER = { cooler: 'Over the cooler', pack: 'Over the backpack', rock: 'Over the rock', bottle: 'Over the bottle' };
export class RailGame extends Game {
  reset() {
    if (!(this.b instanceof RailBoard)) { this.b = new RailBoard(this.path); this.r = new TrailBoard(this.path); this.foe_ = this.r; } super.reset(); this.b.u = 0; this.cam.u = 0; this.grindM = 0; this.r.u = this.path.trail(this.r.s); this.r.push = 0;
  }
  draw(fair) {
    if (window.__seed !== undefined) return window.__seed; const J = fair ? this.judge ||= new RailGame(this.path, this.course) : null; let best = 0, far = -1;
    for (let k = 0; k < 6; k++) { const lot = Math.random() * 2 ** 31 | 0; if (!J) return lot; J.next = lot; J.reset(); for (let i = 0; i < 15000 && !J.done && !J.crash; i++) { J.step(1 / 60, J.pilot(J.b)); J.events.length = 0; } if (J.done) return lot; if (J.b.s > far) { far = J.b.s; best = lot; } } return best;
  }
  make(n) { this.cars = []; this.things ||= Array.from({ length: n * KINDS.length }, (_, i) => ({ kind: KINDS[i % KINDS.length], ...KIT[KINDS[i % KINDS.length]] })); for (const t of this.things) Object.assign(t, { s: -1e6, u: 0, jump: 1, gone: 1, over: 0, hit: 0 }); }
  // may something lie at metre s? not close to a hole, a gate or the way onto a trestle
  room(s) { const P = this.path; for (const h of P.holes(s - 34, s + 30)) return h.s + h.len + 30 - s > 0 ? h.s + h.len + 31 - s : 4; const g = (s + GATE / 2) % GATE - GATE / 2; return P.endless && s > 500 && abs(g) < 45 ? 46 - g : 0; }
  lie(s, r, d = .5) { const free = this.things.filter(t => t.s < 0), t = free[r() * free.length | 0]; if (!t || t.kind === this.last) { const o = free.find(t => t.kind !== this.last); if (!o) return null; return this.lay_(o, s, r); } return this.lay_(t, s, r); }
  lay_(t, s, r) { this.last = t.kind; const o = r() < .5 ? -1 : 1; return Object.assign(t, { s, u: o * (.22 + .32 * r()), turn: (r() - .5) * 1.6, gone: 0, over: 0, hit: 0 }); }
  put(seed) {
    const r = rng(seed), P = this.path, spots = []; this.make(9); this.last = null; for (let s = 125 + r() * 40; s < P.finish - 60;) { const w = this.room(s); if (w) { s += w; continue; } const t = this.lie(s, r); if (!t) break; spots.push([t.kind, s, t.u]); s += (this.course.gap || 52) + r() * 48; }
    this.gaps = P.holes(0, P.finish).map(h => ({ ...h })); return spots;
  }
  open() { this.make(5); this.dice = rng(this.path.seed + 5); this.last = null; this.nextThing = 130 + this.dice() * 40; this.gaps = []; this.more = -1; this.ahead(); }
  ahead() {
    const s0 = this.b.s, P = this.path, r = this.dice; if (s0 < this.more) return; this.more = s0 + 8; P.grow(s0 + 1000, s0); for (const t of this.things) if (t.s > 0 && t.s < s0 - 60) { t.s = -1e6; t.gone = 1; }
    while (this.nextThing < s0 + 620) { const s = this.nextThing, w = this.room(s); if (w) { this.nextThing += w; continue; } if (!this.lie(s, r)) { this.nextThing += 20; continue; } const d = hard(s); this.nextThing += mix(70, 40, d) + r() * mix(52, 36, d); }
    const last = this.gaps.at(-1)?.s ?? 0; this.gaps = this.gaps.filter(h => h.s > s0 - 40); for (const h of P.holes(max(last + 1, s0), s0 + 620)) if (h.s > last) this.gaps.push(h);
  }
  // the steady hand of this place: over the holes, round what lies there, and now and then a rail, because it can
  pilot(b) {
    const v = b.v, o = { steer: 0, slide: v > 28.5, tuck: v < 22, jump: false }; let line = .34 * sin(b.s * .021), clear = 90; const fly = v * (AIR.T * .5 + .11);
    for (const h of this.gaps) { const d = h.s + h.len / 2 - b.s; if (d < -h.len || d > 90) continue; clear = min(clear, h.s - b.s); if (!b.rail && !b.air && d > 0 && d < fly) o.jump = true; if (h.s - b.s < v * 1.2 && !b.rail) line = 0; }
    let hug = !this.rush_ && floor(b.s / 70) % 3 === 1; for (const t of this.things) { const d = t.s - b.s; if (t.gone || d < -1 || d > 90) continue; clear = min(clear, d); if (d < v * 1.5) { const from = t.u > 0 ? -1 : 1; line = from * .70; hug = false; if (abs(b.u - t.u) < t.w + .16 && d < fly * .9 && !b.air && !b.rail) o.jump = true; } }
    if (b.rail) { o.steer = b.tip > .60 && clear > v * .35 ? -b.rail : 0; if (b.tip > .60 && clear <= v * .35 && b.tip > .85) o.jump = true; return o; }
    if (hug && b.tip < .05 && !b.air && clear > 26) { o.steer = floor(b.s / 70) % 2 ? 1 : -1; return o; } o.steer = b.air ? clamp((line * .5 - b.u) * 2 - b.vu * 2, -1, 1) : clamp((line - b.u) * 3.2 - b.vu * .6, -1, 1); if (abs(b.u) > INNER - .12 && o.steer * b.u > 0) o.steer = 0; return o;
  }
  step(dt, inp) {
    const b = this.b, P = this.path, s0 = b.s; if (this.endless) this.ahead(); if (this.crash) { this.crash.t += dt; this.traffic(dt); this.rival(dt); return; }
    this.time += dt; if (this.done) inp = { steer: b.rail ? -b.rail : clamp(-b.u * 2 - b.vu, -.6, .6), slide: false, tuck: false, jump: false }; let tipped = false;
    for (const [n, a] of b.step(dt, inp)) {
      if (n === 'tip') tipped = true; else if (n === 'grind') { this.events.push(['grind']); this.shake = max(this.shake, .4); if (a && !this.done) this.award(300, 'Rail to rail', 'trick'); } else if (n === 'off') this.ground(); else if (n === 'nudge') this.shake = max(this.shake, .3); else this.events.push([n]);
      if (n === 'land') { this.shake = max(this.shake, b.rail ? .35 : .6); if (!this.done && !b.wide) { this.jumps++; this.award(a.kind === 'big' ? 150 : 120, a.kind === 'big' ? (a.dir > 0 ? 'Big varial' : 'Big kickflip') : a.dir > 0 ? 'Varial flip' : 'Kickflip', 'trick'); } } if (n === 'pop') this.shake = max(this.shake, .22);
    }
    if (this.endless) { this.score += (b.s - s0) * 5; if (b.s > (this.gates + 1) * GATE) { this.gates++; this.score += 1000; this.events.push(['gate', this.gates, 1000]); } }
    if (this.done) { b.cheer = ease(b.cheer, this.done.won ? 1 : 0, 2, dt); b.v = ease(b.v, 9, .8, dt); }
    if (!this.done && b.s > P.finish) { const t = this.time - (b.s - P.finish) / b.v; this.done = { t, won: this.r.s < b.s }; const bonus = Math.round(max(0, this.course.par - t) ** 1.5 * 6) * 10; this.score += bonus; this.done.bonus = bonus; this.events.push(['finish']); }
    if (b.rail && !this.done) { const m = b.v * dt; this.grindM += m; this.score += m * 7 * (this.chain || 1); this.grindP = (this.grindP || 0) + m * 7 * (this.chain || 1); if (this.time - this.chainT > 1) this.chainT = max(this.chainT, this.time - 3); }
    if (this.chain && this.time - this.chainT > 4.5) this.chain = 0;
    // ---- the rail throws her when she has leaned over it for too long
    this.edge = b.rail ? sst(.40, 1, b.tip) : 0; if (b.rail && b.tip > .55 && !this.done && (!this.warned || this.time - this.warned > 4)) { this.warned = this.time; this.events.push(['edge']); }
    this.shake = max(this.shake, b.rail ? .12 + .5 * this.edge : b.air ? 0 : .10 * sst(6, 24, b.v));
    if (!this.done && tipped) { b.u += b.rail * .3; this.ground(); this.fall('edge'); return; } if (!this.done && !b.air && b.wide && b.landed > .8) { this.fall('edge'); return; } if (this.done && tipped) { b.rail = 0; b.tip = 0; }
    this.traffic(dt); this.rival(dt); if (this.crash || this.done) return; if (this.net?.ghost > 0) return;
    for (const h of this.gaps) { if (h.past || b.s < h.s) continue; if (b.s > h.s + h.len - .25) { h.past = 1; if (b.s - b.v * dt * 3 < h.s + h.len) { if (b.air) this.award(200, 'Over the gap', 'trick'); else if (b.rail) this.award(220, 'Rode the rail across', 'trick'); } continue; } if (!b.air && !b.rail && b.s > h.s + .45) { this.fall('hole'); return; } if (!b.air && !b.rail && b.load) h.kind_ = 1; }
    for (const t of this.things) { if (t.gone) continue; const d = t.s - b.s; if (d < .25 && d > -.45 - b.v * dt && abs(b.u - t.u) < t.w + .12) { t.gone = 1; if (b.y > t.h * .62) { t.over = 1; this.award(180, OVER[t.kind], 'trick'); } else { t.hit = this.time; t.v = b.v; this.fall(t.kind); return; } } }
    // what a new rider has to be told once
    if (!this.opening && !this.told && !this.endless && this.time > 4.2 && !b.rail) { this.told = 1; try { if (!localStorage.getItem('holo-rails')) { localStorage.setItem('holo-rails', '1'); stage.pop?.('Lean on a rail', 'steer into it to grind, back in before you tip', 'warn'); } } catch (e) { } }
  }
  // she has come off a rail: what it was worth
  ground() { if (this.grindM > 9 && !this.done) { this.link(); this.events.push(['points', this.grindM > 55 ? 'Long grind' : 'Rail grind', Math.round(this.grindP / 10) * 10, 0, 'slide']); } this.grindM = this.grindP = 0; }
  rival(dt) {
    if (this.net) return this.net.rivals(dt); if (this.opening || this.endless) return; const r = this.r, b = this.b, gap = r.s - b.s; if (r.s > this.path.length - 60) return;
    const done = (b.s - START) / (this.path.finish - START), far = mix(17, mix(-7, 10, sst(1.08, 1.24, this.time / (this.course.par * max(.1, done)))), sst(.60, .90, done)), inp = { steer: 0, tuck: true, slide: false, boost: this.crash ? 0 : gap > far ? -clamp((gap - far) / 14, 0, 1) * 3.4 : gap < -14 ? clamp((-gap - 14) / 25, 0, 1) * 3 : .4 };
    if (r.s > this.path.finish) { inp.tuck = false; r.cheer = ease(r.cheer, r.s > b.s && !this.done ? 1 : .2, 2, dt); r.v = ease(r.v, this.done ? clamp(9 + (b.s - r.s) * 1.2, 4, 14) : 7, 1.5, dt); }
    r.step(dt, inp); if (this.crash || this.done) return; if (this.led && gap < -1.5) { this.led = false; if (!this.passed && this.time > 3) { this.passed = true; this.award(250, 'Past Ren', 'near'); } } else if (gap > 1.5) this.led = true;
  }
}

// ---------- pictures: Hawaiʻi Kai from above, and the people beside the track (made for this game, art-src/crater)
const PICS = {}, DIR = new URL('../tex/crater/', import.meta.url).href;
export async function pictures(...names) { await Promise.all(names.map(async n => { if (PICS[n]) return; for (let i = 0; ; i++) try { const t = await new THREE.TextureLoader().loadAsync(DIR + n + '.webp'); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; PICS[n] = t; return; } catch (e) { if (i > 1) throw Error('picture ' + n); await new Promise(r => setTimeout(r, 600)); } })); }
export const picture = n => PICS[n];

// ---------- timber: a beam from p to q, w wide and h high, with the grain running along it
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
export function beam(B, p, q, w, h, r = 0) {
  va.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); vb.set(0, 1, 0); if (abs(va.y) > .95) vb.set(1, 0, 0); vb.crossVectors(va, vb).normalize(); vc.crossVectors(vb, va); const c = (e, a, b) => [e[0] + vb.x * a * w / 2 + vc.x * b * h / 2, e[1] + vb.y * a * w / 2 + vc.y * b * h / 2, e[2] + vb.z * a * w / 2 + vc.z * b * h / 2], S = [[1, -1], [1, 1], [-1, 1], [-1, -1]], t = r * 7;
  for (let i = 0; i < 4; i++) { const [a, b] = S[i], [d, e] = S[(i + 1) % 4]; B.quad(c(p, d, e), c(p, a, b), c(q, a, b), c(q, d, e), .03 + r * .1 + i * .31, t); }
  B.quad(c(p, 1, -1), c(p, -1, -1), c(p, -1, 1), c(p, 1, 1), .02, 0); B.quad(c(q, -1, -1), c(q, 1, -1), c(q, 1, 1), c(q, -1, 1), .02, 0); return B;
}
const STEEL = [[.062, 0], [.062, .014], [.013, .034], [.013, .104], [.036, .118], [.036, .146], [-.036, .146], [-.036, .118], [-.013, .104], [-.013, .034], [-.062, .014], [-.062, 0]], SHINE = [[.028, .1475], [-.028, .1475]];
const OLD = ['#8d7965', '#7b6654', '#9c8b78', '#6d5a49', '#857260', '#a19280'], ROT = '#4c3e33', RUST = '#74381d', CEMENT = '#a8a297';
// everything that belongs to the track itself
export function* track(W, B, s0, s1, r) {
  const { path: P } = W, o = {}, q = {}, end = P.endless ? 1e9 : P.finish + 22, holes = P.holes(s0 - 2, s1 + 2), over = s => holes.find(h => s > h.s && s < h.s + h.len), T = (s, u, up = 0, ro = 0) => { const p = P.place(s, u, up, o); return at(p.x, p.y, p.z, -Math.atan(p.g), -p.h, ro); };
  let gone = 0; for (let i = Math.ceil(s0 / TIE); i * TIE < s1; i++) {
    const s = i * TIE; if (s < -40 || s > end) continue; const a = r(), b = r(), c = r(), d = r(), e = r(); if (over(s)) continue; const h = holes.find(h => abs(s - h.s) < TIE * .8 || abs(s - h.s - h.len) < TIE * .8), high = P.gulch(s) > 1;
    if (!h && a < .02 && !gone) { gone = 1; continue; } gone = 0; const L = 2.95 + .35 * b, x = (c - .5) * .16, dy = -(d * d) * .045, yaw = (e - .5) * .11, k = .78 + .42 * a; B.at(T(s, x, -.085 + dy, (b - .5) * .03)); B.use(M.wood, h ? '#c0713a' : c < .16 ? ROT : OLD[(d * 6) | 0]);
    const l = L / 2, m = sin(yaw) * l, w = .25 + .05 * e, cut = c > .88 ? .35 : 0; beam(B, [-l + cut, 0, m], [l, 0, -m], w, high ? .19 : .17, k - .7);
    if (h) for (const u of [-.62, 0, .62]) B.use(M.sign, '#efe9da').box(.30, .012, w * .92, u, .092, 0);     // the last tie before a hole is painted, so that it is seen from afar
    // plates and spikes
    for (const u of [-GAUGE, GAUGE]) { B.use(M.paint, RUST).box(.20, .016, .17, u - x, .094 - dy, 0, 'rltfk'); if (i % 2) B.box(.026, .05, .026, u - x + .078, .118 - dy, .04, 'rltf'); }
  } B.at(null); yield;
  // the rails: rust below, and a bright line where a century of shoes and boards has polished them
  const a = max(s0, -40), b = min(s1, end), n = Math.ceil((b - a) / 2); if (n > 0) for (const u of [-GAUGE, GAUGE]) { const ring = i => { const s = min(b, a + i * 2), p = P.place(s, u + .012 * sin(s * .9 + u), 0, o); return at(p.x, p.y + .008, p.z, 0, -p.h, 0); }; B.use(M.paint, RUST).pull(STEEL, n, ring, 2); B.use(M.zinc, '#cbb9a6').pull(SHINE, n, ring, 2); for (let s = Math.ceil(a / 11) * 11; s < b; s += 11) { B.at(T(s + (u > 0 ? 4 : 0), u, .07)); B.use(M.paint, '#5d2c18').box(.075, .06, .52); } B.at(null); }
  yield;
  // ---- the trestle
  for (const g of P.spans(s0, s1)) {
    const y0 = s => -P.gulch(s) - .1, W_ = (s, x, y) => { const p = P.place(s, 0, 0, q), c = cos(p.h), n = sin(p.h); return [p.x + c * x, p.y + y, p.z + n * x]; }; if (g.b < s0 || g.a > s1) continue; const dark = () => OLD[(r() * 5) | 0];
    for (const u of [-1, 1]) for (let s = max(s0, g.a + 1); s < min(s1, g.b - 1); s += 5) { const e = min(s + 5, g.b - 1, s1); B.use(M.wood, dark()); beam(B, W_(s, u * GAUGE, -.34), W_(e, u * GAUGE, -.34), .24, .32, r()); }
    for (let s = Math.ceil(max(s0, g.a + 3) / 5.5) * 5.5; s < min(s1, g.b - 2); s += 5.5) { const D = P.gulch(s); if (D < 1.2) continue; const f = -D - .8, k = .16 * D, c = dark(), post = (x0, x1, w = .27) => { B.use(M.wood, dark()); beam(B, W_(s, x0, -.62), W_(s, x1, f), w, w, r()); };
      B.use(M.wood, c); beam(B, W_(s, -1.75, -.56), W_(s, 1.75, -.56), .30, .30, r()); post(-1.35, -1.35 - k); post(1.35, 1.35 + k); if (D > 4) { post(-.45, -.45 - k * .3); post(.45, .45 + k * .3); }
      const lev = D > 9 ? [.42, .80] : D > 4 ? [.62] : []; let was = [-.62, 1.35]; for (const t of [...lev, 1]) { const y = mix(-.62, f, t) + (t === 1 ? .9 : 0), x = 1.35 + k * t; if (t < 1) { B.use(M.wood, dark()); beam(B, W_(s, -x - .3, y), W_(s, x + .3, y), .12, .26, r()); } if (r() < .88) { B.use(M.wood, dark()); beam(B, W_(s - .16, -was[1], was[0]), W_(s - .16, x, y), .09, .20, r()); } if (r() < .82) { B.use(M.wood, dark()); beam(B, W_(s + .16, was[1], was[0]), W_(s + .16, -x, y), .09, .20, r()); } was = [y, x]; }
      if (s + 5.5 < g.b - 2 && D > 5) for (const u of [-1, 1]) { const D2 = P.gulch(s + 5.5), k2 = .16 * D2; if (D2 < 5 || r() < .15) continue; B.use(M.wood, dark()); beam(B, W_(s, u * (1.35 + k * .1), -1.4), W_(s + 5.5, u * (1.35 + k2 * .5), -D2 * .5), .09, .20, r()); }
      B.at(T(s, 0)); B.at(null); for (const u of [-1, 1]) { const p = W_(s, u * (1.35 + k), y0(s) + .1); B.at(at(p[0], p[1], p[2], 0, r(), 0)); B.use(M.concrete, CEMENT).box(.85, .7, .85, 0, -.1, 0); } B.at(null); } yield;
    for (const s of [g.a + 1.5, g.b - 1.5]) if (s >= s0 && s < s1) { B.at(T(s, 0)); B.at(at(...W_(s, 0, -1.0), 0, -P.at(s).h, 0)); B.use(M.concrete, CEMENT).box(4.6, 1.7, 1.1, 0, -.02, 0); B.at(null); } yield;
  }
  // concrete sleepers' blocks that once held the cable rollers, and the rollers that are left
  for (let s = Math.ceil(s0 / 46) * 46; s < s1; s += 46) { if (s < 30 || s > end - 20 || P.gulch(s) > .2 || P.holes(s - 3, s + 3).length) continue; const side = r() < .6 ? -1 : 1; B.at(T(s + r() * 6, side * 2.05, -.12)); B.use(M.concrete, CEMENT).box(.62, .55, .95, 0, -.02, 0); B.use(M.paint, RUST).box(.10, .22, .10, 0, .34, .2); B.tube([[-.16, .38, 0, .07], [.16, .38, 0, .07]], 10, true); } B.at(null); yield;
  // stakes with orange ribbon before each hole
  for (const h of P.holes(s0, s1)) if (h.s >= s0 && h.s < s1) for (const [s, u] of [[h.s - 9, -1.62], [h.s - 9, 1.62], [h.s - .6, -1.62], [h.s - .6, 1.62]]) { const p = P.place(s, u, 0, o); B.at(at(p.x, p.y, p.z, .05 * r(), r() * 6, .05)); B.use(M.wood, '#b79c78').box(.045, 1.0, .045, 0, .38, 0); B.use(M.glow, '#ff7a1e').box(.075, .16, .075, 0, .80, 0); B.quad([.03, .74, 0], [.34, .60, .05], [.34, .66, .05], [.03, .84, 0]); B.quad([.03, .84, 0], [.34, .66, .05], [.34, .60, .05], [.03, .74, 0]); } B.at(null); yield;
}
// what lies beside it, and what the army left at the top
export function* furnish(W, B, wires, s0, s1, r) {
  const { path: P } = W, o = {}, T = (s, u, up = 0, turn = 0) => { const p = P.place(s, u, up, o); return at(p.x, p.y, p.z, 0, -p.h + turn, 0); }; yield* track(W, B, s0, s1, r);
  const S = rockShape(), rock = (s, u, z, k = 1) => { const p = P.place(s, u, z * .1, o), t = .72 + .35 * r(); B.stamp(S[r() * 5 | 0], at(p.x, p.y, p.z, r() - .5, r() * 6, r() - .5, new THREE.Vector3(z * (1 + .6 * r()), z * (.55 + .4 * r()), z * (.9 + .5 * r()))), [1.02 * t * k, .86 * t * k, .68 * t * k]); };
  for (let i = 0; i < 46; i++) { const s = s0 + r() * (s1 - s0), side = r() < .55 ? -1 : 1, u = side * (1.75 + r() * r() * 3.4), z = .05 + .13 * r() * r(); if (side > 0 && abs(u - P.trail(s)) < .5) continue; rock(s, u, z); }
  for (let i = 0; i < 13; i++) { const s = s0 + r() * (s1 - s0), side = r() < .5 ? -1 : 1, u = side * (6 + r() * 34), z = .3 + 1.1 * r() * r(); if (abs(u - P.trail(s)) > 2) rock(s, u, z); } yield;
  for (const g of P.spans(s0, s1)) for (let i = 0; i < 24; i++) { const s = g.a + (g.b - g.a) * (.2 + .6 * r()), u = (r() - .5) * 44, z = .4 + 1.5 * r() * r(); if (s < s0 || s >= s1) continue; const p = under(P, s, u), q = P.at(s, o), t = .6 + .3 * r(); B.stamp(S[r() * 5 | 0], at(q.x + cos(q.h) * u, q.y + p, q.z + sin(q.h) * u, r(), r() * 6, r(), new THREE.Vector3(z, z * .7, z * 1.1)), [t, .86 * t, .7 * t]); } yield;
  if (P.endless) return;
  const box = (T, id, c) => { B.at(T).use(id, c); return B; };
  if (s0 <= 6 && s1 > 6) { // the lookout: a concrete floor on legs with a rail round it, and the old pillbox, its slits towards the sea
    box(T(-3, 0, -.32), M.concrete, '#b0aa9e').box(6.8, .34, 13, 0, 0, 0); for (const x of [-3.2, 3.2]) for (const z of [-6, -2, 2, 6]) { B.use(M.zinc, '#9b8f82').tube([[x, .1, z, .035], [x, 1.25, z, .035]], 7, true); B.use(M.concrete, CEMENT).box(.4, 3, .4, x, -1.6, z); } for (const x of [-3.2, 3.2]) for (const y of [.65, 1.2]) B.use(M.zinc, '#9b8f82').tube([[x, y, -6, .028], [x, y, 6, .028]], 7);
    const p = T(3, -8.4, 1.0, .12); box(p, M.concrete, '#b3ada0').box(5.6, 2.9, 4.6, 0, -.2, 0); B.box(6.3, .34, 5.4, 0, 1.36, 0); B.use(M.rubber, '#1b1a1a').box(3.6, .34, .1, 0, .62, -2.30); B.box(.1, .34, 2.6, 2.81, .62, 0); B.use(M.concrete, '#9d978b').box(3.9, .10, .5, 0, .40, -2.42); B.use(M.concrete, '#a8a295').box(2.2, .5, 1.6, -.6, 1.75, .4);
    const w = T(-6, 4.6, .1); box(w, M.concrete, CEMENT).box(2.0, .8, 2.6, 0, 0, 0); B.use(M.paint, RUST).tube([[-.7, .9, 0, .42], [.7, .9, 0, .42]], 18, true); B.tube([[-.75, .9, 0, .62], [-.68, .9, 0, .62]], 20, true); B.tube([[.68, .9, 0, .62], [.75, .9, 0, .62]], 20, true); B.box(.12, .9, .5, -.95, .7, 0); B.box(.12, .9, .5, .95, .7, 0); B.at(null);   // the winch
  }
  yield; const e = P.finish; const near = s => s >= s0 && s < s1;
  if (near(e + 60)) { // a roof with tables under it
    const t = T(e + 60, -15, .05, .2); box(t, M.concrete, '#c2bcae').box(9, .2, 6, 0, 0, 0); for (const x of [-4, 0, 4]) for (const z of [-2.5, 2.5]) B.use(M.stone, '#8a7a6a').box(.45, 2.7, .45, x, 1.4, z); B.use(M.slate, '#5c7a5a'); const R = [[-5.2, 2.7, 3.7], [5.2, 2.7, 3.7], [5.2, 2.7, -3.7], [-5.2, 2.7, -3.7]], a = [-2.2, 4.5, 0], b = [2.2, 4.5, 0]; B.quad(R[0], R[1], b, a); B.quad(R[2], R[3], a, b); B.tri(R[1], R[2], b); B.tri(R[3], R[0], a); B.use(M.wood, '#a08366'); for (const x of [-2, 2]) { B.box(1.9, .08, .8, x, .85, 0); B.box(1.9, .07, .3, x, .5, .75); B.box(1.9, .07, .3, x, .5, -.75); B.box(.1, .8, 1.5, x - .6, .45, 0); B.box(.1, .8, 1.5, x + .6, .45, 0); } B.at(null);
  } yield;
}
export function settle(W) { const e = W.path.finish || 0, big = s => (s < 0 ? -1 : 1) * SHIFT; return W.path.endless ? [] : [{ s: 3, u: -8.4 + big(-1), w: 5, d: 4.5 }, { s: -5, u: 4.6 + big(1), w: 3, d: 2.4 }, { s: e + 60, u: -15 + big(-1), w: 5, d: 6.5 }]; }
// the start and the finish: a frame of heavy old timber, with the wheel hanging in it over which the cable ran
export function gate(B, s) {
  const P = this.path, p = P.at(s, {}), T = at(p.x, p.y, p.z, 0, -p.h, 0), r = rng(9), put = (a, b, w, h, c = 0) => { B.use(M.wood, OLD[c]); const f = q => { va.set(...q).applyMatrix4(T); return [va.x, va.y, va.z]; }; beam(B, f(a), f(b), w, h, r()); };
  for (const x of [-1, 1]) { put([x * 3.1, -1.2, 0], [x * 2.75, 5.3, 0], .36, .36, 0); put([x * 3.0, -1.0, 2.3], [x * 2.78, 4.5, .15], .24, .24, 3); put([x * 2.8, 3.6, 0], [x * 1.5, 5.0, 0], .20, .24, 4); }
  put([-3.7, 5.35, 0], [3.7, 5.35, 0], .38, .42, 1); put([-3.3, 4.55, .22], [3.3, 4.55, .22], .10, .26, 2); put([-3.3, 4.55, -.22], [3.3, 4.55, -.22], .10, .26, 4); put([-.5, 5.4, .3], [-.5, 6.35, .3], .16, .16, 3); put([.5, 5.4, .3], [.5, 6.35, .3], .16, .16, 3); put([-.9, 6.4, .3], [.9, 6.4, .3], .2, .2, 0);
  B.at(T.clone().multiply(at(0, 5.95, .3))); B.use(M.paint, RUST); const n = 22, ring = (R, t, x0) => { const L = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; L.push([x0, cos(a) * R, sin(a) * R, t]); } B.tube(L, 7); }; ring(.44, .045, -.05); ring(.44, .045, .05); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; B.tube([[0, 0, 0, .03], [0, cos(a) * .42, sin(a) * .42, .025]], 6); } B.tube([[-.42, 0, 0, .05], [.42, 0, 0, .05]], 8, true);
  // a string of ti-leaf green and flower-yellow flags
  const C = ['#e9b93a', '#3f8f56', '#f2efe4', '#d8553a']; for (let i = 0; i < 15; i++) { const x = -2.6 + i * 5.2 / 14, y = 4.38 - .42 * sin(i / 14 * PI); B.at(T.clone().multiply(at(x, y, .3, .15 * sin(i * 2.1), 0, 0))); B.use(M.sign, C[i % 4]); for (const z of [.004, -.004]) z > 0 ? B.tri([-.15, 0, z], [0, -.34, z], [.15, 0, z]) : B.tri([.15, 0, z], [0, -.34, z], [-.15, 0, z]); } B.at(null);
}

// ---------- the ground, from the middle outwards on both sides
const OUT = [0, .7, 1.35, 1.7, 1.95, 2.3, 2.7, 3.1, 3.5, 3.9, 4.3, 4.8, 5.5, 6.5, 7.6, 8.7, 9.6, 10.5, 11.6, 13, 15, 18, 22, 27, 33, 40, 48, 58, 70], COLS = [...OUT.slice(1).map(x => -x).reverse(), ...OUT];
const FAR_ = [60, 72, 86, 104, 126, 152, 184, 222, 270, 330, 400, 480, 580, 700];
function soil(P, s0, s1, ds, cols, z = 0, low = () => 0) {
  const n = cols.length, rows = Math.round((s1 - s0) / ds) + 1, X = new Float32Array(rows * n * 3), N = new Float32Array(rows * n * 3), R = new Float32Array(rows * n * 2), I = [], o = {}, H = [new Float32Array(n), new Float32Array(n)], G = [new Float32Array(n), new Float32Array(n)], e = .4;
  for (let r = 0; r < rows; r++) { const s = s0 + r * ds; P.at(s, o); const c = cos(o.h), m = sin(o.h), g = o.g; for (let k = 0; k < n; k++) { const u = cols[k], h = under(P, s, u), hu = (under(P, s, u + e) - h) / e, hs = (under(P, s + e, u) - h) / e - g, i = r * n + k; X[i * 3] = o.x + c * u; X[i * 3 + 1] = o.y + h - low(abs(u), s); X[i * 3 + 2] = o.z + m * u;
      // the slope across and along, turned the way the track runs
      const l = hypot(hu, 1, hs); N[i * 3] = (-hu * c - hs * m) / l; N[i * 3 + 1] = 1 / l; N[i * 3 + 2] = (-hu * m + hs * c) / l; const t = u > 0 ? abs(u - P.trail(s)) : 9, a = abs(u) - 1.85 + .2 * sin(s * .5 + u), d = mix(a, min(a, t - .45), sst(3.2, 1, t)); R[i * 2] = (u < 0 ? -1 : 1) * (4.35 + d); R[i * 2 + 1] = s - z; } }
  for (let r = 0; r < rows - 1; r++) for (let k = 0; k < n - 1; k++) { if (cols[k] === -FAR_[0] && cols[k + 1] === FAR_[0]) continue; const i = r * n + k; I.push(i, i + 1, i + n, i + 1, i + n + 1, i + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 2)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
const WIDE = [...FAR_.map(x => -x).reverse(), ...FAR_], WHOLE = [...FAR_.map(x => -x).reverse(), -48, -38, -29, -21, -14, -8, -3, 3, 8, 14, 21, 29, 38, 48, ...FAR_], sink = u => 1.7 * sst(80, 64, u);
// ---------- Hawaiʻi Kai at the foot of the hill, as a painting that lies on the ground: the park, the streets and the marina. further out it melts into the painted sky, where the bay, Koko Head and the ridges are. x: metres to the right, z: metres ahead of the finish
function country() {
  const g = new THREE.PlaneGeometry(4600, 2300, 8, 8); g.rotateX(-PI / 2); g.translate(0, 0, -650);
  const m = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, uniforms: { uMap: { value: PICS.hawaiikai } }, vertexShader: 'varying vec3 vW;varying vec2 vL;void main(){vL=vec2(position.x,-position.z);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}',
    fragmentShader: COMMON_F + LIT + /* glsl */`varying vec3 vW;varying vec2 vL;uniform sampler2D uMap;
    void main(){float x=vL.x,z=vL.y,d=length(vW-cameraPosition);vec2 q=vec2(abs(fract((x/2300.+.5)*.5)*2.-1.),(z+190.)/2300.);float n=fbm(vL*.006),n2=fbm(vL*.031+7.);
     vec3 c=textureGrad(uMap,vec2(q.x,clamp(q.y,.004,.985)),dFdx(vL)/2300.,dFdy(vL)/2300.).rgb;c=pow(c,vec3(.94))*1.03;
     vec3 dry=mix(vec3(.62,.52,.29),vec3(.36,.44,.20),smoothstep(.40,.62,n2+.3*(n-.5)));c=mix(c,dry,smoothstep(-130.,-190.,z));
     c*=1.-.16*smoothstep(.50,.62,fbm(vL*.0021+vec2(uTime*.006,3.)));c=mix(c,vec3(.42,.63,.80),(1.-exp(-pow(d/5200.,1.3)))*.75);
     gl_FragColor=vec4(c,(1.-smoothstep(520.,860.,z+260.*(n-.5)))*(1.-smoothstep(1300.,2150.,abs(x)+300.*(n-.5))));}` })); m.renderOrder = 51; m.frustumCulled = false; const G = new THREE.Group(); G.add(m); return G;
}
// ---------- all of it together
export class RailWorld extends World {
  constructor(...a) {
    super(...a); this.dry = true; const P = this.path, L = this.landMat; L.fragmentShader = L.fragmentShader.replace('mix(.62,.16,sn)', 'mix(.30,.16,sn)');   // short dry grass throws less of a shade than a lush meadow
    this.vale = country(); this.group.add(this.vale); if (P.endless) return;
    // the hill as a whole, seen from afar, with the line of the track on it: the near pieces lie a little above it
    const away = (m, near) => { const q = mat({ defines: m.defines, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace('clipAt(vW);', near), uniforms: m.uniforms }); this.mats.push(q); return q; };   // only where the near pieces are not shown
    this.group.add(new THREE.Mesh(soil(P, -58, P.length - 6, 5, WHOLE, 0, (u, s) => sink(u) + 5 * sst(P.finish + 40, P.finish + 90, s)), away(L, 'clipAt(vW);if(abs(vR.x)<66.&&distance(vW,cameraPosition)<270.)discard;'))); const B = new Kit(), o = {}, n = floor((P.finish + 20) / 10), ring = up => i => { const p = P.place(i * 10, 0, up, o); return at(p.x, p.y, p.z, -Math.atan(p.g), -p.h, 0); }; B.use(M.paint, '#7a6350').pull([[1.5, -.95], [-1.5, -.95]], n, ring(0), 10); for (const u of [-GAUGE, GAUGE]) B.use(M.paint, '#5d3020').pull([[u + .12, -.55], [u - .12, -.55]], n, ring(0), 10); this.group.add(new THREE.Mesh(B.geo(), away(this.kit, 'clipAt(vW);if(distance(vW,cameraPosition)<270.)discard;')));
    const f = P.at(P.finish), e = P.at(P.finish + 60); this.vale.position.set(f.x, e.y - 1.1, f.z); this.vale.rotation.y = -f.h;
  }
  // the ordinary planting and grass, only that all of it moves closer: the rules think of a road twice as wide. nothing grows on the footpath
  *piece(s0, r, z = 0) {
    const P = this.path, real = u => { const e = sign(u) || 1; return u - e * SHIFT; }, path = new Proxy(P, { get: (t, k) => k === 'place' ? (s, u, up, o) => { let x = real(u); if (x > 0) { const q = P.trail(s) - .55; if (x > q) x += 1.15; } return P.place(s, x, up, o); } : k === 'reach' ? (s, side) => P.reach(s, side) : typeof t[k] === 'function' ? t[k].bind(t) : t[k] });
    const it = super.piece(s0, r, z); this.path = path; let q; try { q = it.next(); } finally { this.path = P; } while (!q.done) { yield; q = it.next(); } const G = q.value;
    for (const m of [...G.children]) if (m.material === this.roadMat || m.material === this.landMat) { G.remove(m); m.geometry.dispose(); } for (const t of [...G.userData.solid, ...G.userData.built]) t.u = real(t.u); yield;
    G.add(new THREE.Mesh(soil(P, s0, s0 + 100, 1, COLS, z), this.landMat)); yield; if (P.endless) G.add(new THREE.Mesh(soil(P, s0, s0 + 100, 10, WIDE, z, sink), this.landMat)); return G;
  }
  update(s, view) { super.update(s, view); if (stage.game?.()?.done) for (const c of this.chunks) if (c.s1 > s - 330 && c.s1 <= s - 58) c.G.visible = true;   // at the end she looks back up the hill
    const C = stage.C; if (C && C.far < 9000) { C.far = 9500; C.updateProjectionMatrix(); } const P = this.path; if (P.endless) { const p = P.at(s); this.vale.position.set(p.x, p.y - 360, p.z - 1000); } }
  dispose() { this.vale.children[0].material.dispose(); super.dispose(); const C = stage.C; if (C) { C.far = 1500; C.updateProjectionMatrix(); } }
}
// ---------- what lies in the way, and who stands beside it
const cooler = () => { const K = new Kit(); K.use(M.paint, '#c8402f').box(.62, .30, .38, 0, .16, 0); K.use(M.sign, '#f1efe8').box(.65, .10, .41, 0, .355, 0); K.box(.50, .02, .30, 0, .412, 0); K.use(M.rubber, '#e9e6dd').tube([[-.33, .30, -.12, .014], [-.38, .22, -.10, .014], [-.38, .22, .10, .014], [-.33, .30, .12, .014]], 6).tube([[.33, .30, -.12, .014], [.38, .22, -.10, .014], [.38, .22, .10, .014], [.33, .30, .12, .014]], 6); K.use(M.zinc, '#c9cdd0').box(.07, .07, .02, 0, .30, .20); return K.geo(); };
const ball = (K, id, c, x, y, z, sx, sy, sz, rx = 0) => K.add(new THREE.SphereGeometry(1, 16, 12), c, at(x, y, z, rx, 0, 0, new THREE.Vector3(sx, sy, sz)), id);
const pack = () => { const K = new Kit(); ball(K, M.rubber, '#2f7f92', 0, .23, 0, .22, .25, .16); ball(K, M.rubber, '#f0a63a', 0, .16, .11, .16, .13, .09); K.use(M.rubber, '#24303a').tube([[-.12, .42, .05, .018], [0, .47, .06, .018], [.12, .42, .05, .018]], 6); for (const x of [-.1, .1]) K.tube([[x, .40, -.12, .022], [x * 1.2, .30, -.20, .022], [x * 1.1, .08, -.13, .022]], 6); K.use(M.zinc, '#d5d9da').tube([[.23, .06, 0, .04], [.23, .26, 0, .04], [.23, .29, 0, .025]], 10, true); return K.geo(); };
const bottle = () => { const K = new Kit(); K.use(M.paint, '#2ba7b5').tube([[0, 0, 0, .10], [0, .015, 0, .115], [0, .34, 0, .115], [0, .39, 0, .075], [0, .41, 0, .06]], 18, true); K.use(M.rubber, '#1d2226').tube([[0, .40, 0, .066], [0, .47, 0, .066]], 16, true).tube([[-.05, .46, 0, .012], [-.05, .52, 0, .012], [.05, .52, 0, .012], [.05, .46, 0, .012]], 6); K.use(M.sign, '#f6d24a').box(.10, .08, .01, 0, .22, .112); return K.geo(); };
const CROWD = 14;
export class RailThings extends Things {
  constructor(game, path) {
    const L = game.things; game.things = []; super(game, path); game.things = L; const geo = { cooler: cooler(), pack: pack(), bottle: bottle(), rock: hurdles().rock }; this.items = L.map(t => ({ t, d: 0, m: this.model(geo[t.kind], this.solid) })); this.crowd(); this.reset(game);
  }
  // hikers. each of them is a painting with two poses that turns towards whoever is looking
  crowd() {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); q.translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); this.who = new Float32Array(CROWD * 4); const a = new THREE.InstancedBufferAttribute(this.who, 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', a); g.instanceCount = 0; this.folk = g;
    const V = body => `attribute vec4 aAt;uniform vec3 uSun;uniform float uTime;varying vec2 vUv;varying vec3 vW;void main(){vec3 w=(modelMatrix*vec4(aAt.xyz,1.)).xyz;float id=mod(aAt.w,4.),t=uTime*(1.+.13*id)+aAt.w*1.7,f=mod(floor(t*2.1),2.),j=abs(sin(t*6.6))*.09;vec3 e=${body};e.y=0.;e=normalize(e+vec3(1e-4,0.,0.));vec3 r=vec3(e.z,0.,-e.x);float m=step(4.,mod(aAt.w,8.))*2.-1.;w+=r*position.x*1.60*m+vec3(0.,position.y*2.13+j-.03,0.);vUv=(vec2(floor(id),1.-f)+vec2(position.x+.5,position.y)*vec2(.98,.985)+vec2(.01,.008))/vec2(4.,2.);vW=w;gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.));}`, map = { uMap: { value: PICS.hikers } };
    const seen = new THREE.Mesh(g, mat({ alphaToCoverage: true, uniforms: map, vertexShader: V('cameraPosition-w'), fragmentShader: COMMON_F + LIT + 'varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;void main(){vec4 t=texture2D(uMap,vUv);float a=clamp((t.a-.5)/max(fwidth(t.a),1e-4)+.5,0.,1.);if(a<.02)discard;float s=dapple(vW+uSun*.4);gl_FragColor=vec4(haze(t.rgb*mix(uShade*1.15+.12,vec3(1.03,1.01,.97),s),vW),a);}' })), cast = caster(g, castMat(V('uSun'), 'precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;void main(){if(texture2D(uMap,vUv).a<.5)discard;gl_FragColor=vec4(1.);}', { uniforms: { ...map, uSun: U.uSun } })); this.folks = [seen, cast]; for (const m of this.folks) { m.frustumCulled = false; this.group.add(m); }
  }
  // where they stand: { s, u, id }
  stand(i) { const P = this.path; return P.once('w' + i, () => { const r = rng(P.seed_ + i * 7919 + 5), L = [], s = i * 90 + r() * 60, n = 1 + r() * 2.6 | 0, side = r() < .72 ? -1 : 1; for (let j = 0; j < n; j++) { const q = s + j * (1.1 + .5 * r()), g = P.endless ? 0 : P.finish; if (q < 34 || P.gulch(q) > .05 || P.holes(q - 2, q + 2).length || !P.endless && q > g - 8) continue; L.push({ s: q, u: side < 0 ? -(2.75 + .8 * r()) : P.trail(q) + 1.35 + .6 * r(), id: (r() * 8 | 0) + 8 * j }); } return L; }); }
  // sparks from the rail, splinters and dust from the ties when she brakes, and what both of them sound like
  fizz(dt) {
    const g = this.game, b = g.b, F = stage.fx, on = b.rail && !b.air && !g.crash; clatter(g.crash || b.air || b.rail || stage.paused?.() ? 0 : b.v, b.slide); snd.grind?.(!!on && !stage.paused?.(), b.v); if (!F || g.crash || b.air || !(dt > 0)) return; const p = this.path.at(b.s), f = { x: sin(p.h), y: -p.g, z: -cos(p.h) }, r = { x: cos(p.h), z: sin(p.h) };
    if (on) { for (const a of [-.34, .30]) { const q = this.path.place(b.s + a, b.rail * GAUGE, RAIL + .015); F.sparks(q, { x: f.x * b.v * .55 + r.x * b.rail * 1.4, y: f.y * b.v * .55 + 1.5, z: f.z * b.v * .55 + r.z * b.rail * 1.4 }, dt * (260 + 420 * b.tip + 300 * b.slide), this.path.place(b.s, b.rail * (GAUGE + .3)).y); } return; }
    if (b.slide > .3) { this.due = (this.due || 0) + dt * 60 * b.slide; while (this.due > 1) { this.due--; const q = this.path.place(b.s - .2, b.u + (Math.random() - .5) * .7, .03), k = .4 + .5 * Math.random(); F.chips('gravel', q, { x: f.x * b.v * k, y: f.y * b.v * k + 1.6, z: f.z * b.v * k }, 1, 1.6); } }
  }
  update(dt) {
    this.fizz(dt); const g = this.game, s = g.b.s, o = this.o; for (const it of this.items) { const t = it.t, m = it.m; m.visible = t.s > s - 12 && t.s < s + 240; if (!m.visible) { it.fly = null; continue; }
      if (t.hit && t.kind !== 'rock' && !it.fly) { const p = this.path.at(t.s), v = clamp(t.v, 6, 18); it.fly = { v: new THREE.Vector3(sin(p.h) * v * .7 + (Math.random() - .5) * 3, 3 - p.g * v * .5, -cos(p.h) * v * .7), w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 6 - 3, Math.random() * 12 - 6) }; }
      if (it.fly) { const f = it.fly; f.v.y -= 9.8 * dt; m.position.addScaledVector(f.v, dt); m.rotation.x += f.w.x * dt; m.rotation.y += f.w.y * dt; m.rotation.z += f.w.z * dt; const y = this.path.ground(m.position.x, m.position.z, t.s).y + .1; if (m.position.y < y) { m.position.y = y; f.v.y = abs(f.v.y) * .4; f.v.multiplyScalar(.75); f.w.multiplyScalar(.6); } } else { const p = this.path.place(t.s, t.u, .01, o); m.position.set(p.x, p.y, p.z); m.rotation.set(-Math.atan(p.g), -p.h + (t.turn || 0), 0); } }
    let n = 0; const add = w => { if (n >= CROWD || w.s < s - 9 || w.s > s + 220) return; const p = this.path.place(w.s, w.u, 0, o); this.who.set([p.x, p.y, p.z, w.id], n++ * 4); }; const i0 = floor((s - 80) / 90); for (let i = i0; i < i0 + 5; i++) if (i >= 0) this.stand(i).forEach(add);
    if (!this.path.endless) { const f = this.path.finish; for (let i = 0; i < 7; i++) add({ s: f + 5 + i * 3.1, u: (i % 2 ? 1 : -1) * (3.9 + (i * 7 % 3) * .5), id: i * 3 + 1 }); } this.folk.instanceCount = n; this.folk.attributes.aAt.needsUpdate = true;
  }
  dispose() { clatter(0, 0); snd.grind?.(false, 0); for (const m of this.folks) m.material.dispose(); super.dispose(); }
}
// ---------- wheels on ties: one knock of old wood, played again and again, faster the faster she goes
let knock = null;
function clatter(v, slide) {
  const k = snd.kit(); if (!k || !k.A || k.A.state !== 'running') return; const { A } = k; if (!knock) {
    const n = 6, len = .5, R = A.sampleRate, buf = A.createBuffer(1, len * R | 0, R), D = buf.getChannelData(0), r = rng(4); for (let i = 0; i < n; i++) { const at = (i + .10 * (r() - .5)) / n * D.length | 0, f = 120 + 60 * r(), f2 = 420 + 260 * r(), g = .55 + .45 * r(); for (let j = 0; j < R * .07; j++) { const t = j / R, x = ((at + j) % D.length + D.length) % D.length; D[x] += g * (.8 * Math.sin(6.283 * f * t) * Math.exp(-t * 60) + .35 * Math.sin(6.283 * f2 * t) * Math.exp(-t * 110) + .30 * (r() * 2 - 1) * Math.exp(-t * 190)); } }
    const s = A.createBufferSource(), g = A.createGain(), lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; s.buffer = buf; s.loop = true; g.gain.value = 0; s.connect(lp); lp.connect(g); g.connect(k.out); s.start(); knock = { s, g, per: n / len }; }
  const t = A.currentTime; knock.s.playbackRate.setTargetAtTime(clamp(v / TIE / knock.per, .4, 3.2), t, .05); knock.g.gain.setTargetAtTime(v > 2 ? .30 * sst(2, 16, v) * (1 + .5 * slide) : 0, t, .04);
}
