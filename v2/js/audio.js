// What the game sounds like. Wheels, wind, water, cars and falls are real recordings (sound/, all CC0, see README), chosen and mixed by what happens on the road. The band and the little rewards are made here.
import { clamp, sst, abs } from './common.js';
let A = null, out, sfx, air, music, comp, on = true, N = {};
// ---------- the recordings. how many of each there are: one is drawn at a time, never the same twice in a row
const MANY = { pop: 3, land: 3, board: 3, crack: 3, push: 3, step: 4, splash: 4, body: 3, dirt: 2, grass: 2, snow: 3, metal: 2, stone: 2, cone: 3, car: 3, pass: 3, horn: 2, whoosh: 3, cloth: 2 }, ONE = ['bite', 'gust', 'squeal', 'click', 'cheer'];
// loops: how long one round is, in seconds. the file runs on into the next round, so it does not matter where a browser begins
const LOOPS = { roll: 11, slide: 1.9, wind: 15, gale: 12.5, snow: 6, wet: 7, hiss: 10, brush: 5, flap: 8.4 }, PLACES = { 'a-meadow': 26, 'a-city': 26, 'a-sea': 30, 'a-night': 26, 'a-snow': 26, 'a-sky': 22 }, WHERE = { sandys: ['a-sea', .85], mililani: ['a-meadow', .5], schofield: ['a-meadow', .45], pearl: ['a-sea', .5], northshore: ['a-sea', .95], kokohead: ['a-meadow', .35], haleakala: ['a-snow', .45], skyline: ['a-city', .5] };
const files = [...Object.keys(LOOPS), ...Object.entries(MANY).flatMap(([n, k]) => Array.from({ length: k }, (_, i) => n + (i + 1))), ...ONE], miss = [], told = {}, raw = new Map(), B = {}, L = {}, last = {};
const get = n => { if (!raw.has(n)) raw.set(n, fetch('sound/' + n + '.m4a').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => null)); return raw.get(n); };
// the files are fetched when the picture stands, a few at a time, so that nothing has to wait for them
export async function load() { const q = [...files]; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await get(q.shift()); })); }
const decode = b => new Promise((ok, no) => { const p = A.decodeAudioData(b, ok, no); p?.catch?.(no); });
// where a recording does not arrive or cannot be read, noise of about the same shape stands in for it
const DARK = { roll: .12, wind: .10, gale: .04, slide: .35, land: .15, body: .05, dirt: .05, car: .2, stone: .2, board: .2 };
function stand(n) { const k = n.replace(/\d$/, ''), s = LOOPS[n] || PLACES[n] ? (LOOPS[n] || PLACES[n]) + .4 : k === 'pass' ? 3 : k === 'car' || k === 'splash' ? 1.2 : .3, b = A.createBuffer(1, A.sampleRate * s | 0, A.sampleRate), d = b.getChannelData(0), c = DARK[k] || .6, long = s > 3.1; let y = 0; for (let i = 0; i < d.length; i++) { y += (Math.random() * 2 - 1 - y) * c; d[i] = y * (long ? .3 : k === 'pass' ? .5 * Math.sin(Math.PI * i / d.length) ** 3 : .8 * Math.exp(-6 * i / d.length)) / Math.sqrt(c); } return b; }
async function make(n) { if (B[n]) return B[n]; const b = await get(n); let a = null; if (b) try { a = await decode(b.slice(0)); } catch (e) { } if (!a) miss.push(n); return B[n] = B[n] || a || stand(n); }
const noise = (a, s = 2) => { const b = a.createBuffer(1, a.sampleRate * s, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
const gain = (v, to) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; }, side = (x, to) => { if (!A.createStereoPanner) return null; const p = A.createStereoPanner(); p.pan.value = clamp(x, -1, 1); p.connect(to); return p; };
export function wake() {
  if (A) { A.resume?.(); if (!juke.held && juke.el?.paused) go(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { A = new C({ latencyHint: 'interactive' }); } catch (e) { return; }
  comp = A.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18; comp.connect(A.destination); out = gain(on ? .9 : 0, comp); sfx = gain(1, out); air = gain(1, out); N.buf = noise(A);
  music = A.createGain(); music.gain.value = 0; const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; music.connect(lp); lp.connect(out); const dl = A.createDelay(1), fb = A.createGain(), wet = A.createGain(); dl.delayTime.value = .417; fb.gain.value = .34; wet.gain.value = .32; music.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out); band(); songs();
  (async () => { const q = [...files]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await make(q.shift()); })); })(); if (road) place(road);
}
const QUIET = .15, SONG = .78;   // the band and the songs play behind the wheels: the songs a little, the band further
// ---------- the songs: Gabriel's own, and now and then a round of the band that is made here (it also plays when a song cannot be fetched)
export const SONGS = [{ name: 'Pacific Glide', file: 'song-pacific-glide' }, { name: 'Carving Through Palms', file: 'song-carving-through-palms' }, { name: 'Pacific Downhill Run', file: 'song-pacific-downhill-run' }, { name: 'Holoholo beat', file: null }];
const juke = { i: Math.random() * SONGS.filter(s => s.file).length | 0, el: null, g: null, on: true, held: false, since: 0, bad: new Set(), hear: null }, BAND = 74;
function songs() { const e = juke.el = new Audio(); e.preload = 'auto'; e.addEventListener('ended', () => skip()); e.addEventListener('error', () => { if (!e.getAttribute('src')) return; juke.bad.add(juke.i); skip(); }); juke.g = gain(0, out); A.createMediaElementSource(e).connect(juke.g); put(); }
const song = () => juke.bad.has(juke.i) ? null : SONGS[juke.i].file;
// the song that is chosen now is laid on, and set going unless the game is paused
function put() { if (!A) return; const f = song(), e = juke.el; juke.since = A.currentTime; if (f) { e.src = 'sound/' + f + '.m4a'; go(); } else e.pause(); level(1, .6); juke.hear?.(); }
const go = () => { if (juke.on && !juke.held && song()) juke.el?.play()?.catch?.(() => { }); };
function level(k, slow) { const t = A.currentTime, f = juke.on && song(); juke.g.gain.setTargetAtTime(f ? SONG * k : 0, t, slow); music.gain.setTargetAtTime(juke.on && !f ? QUIET * k : 0, t, slow); }
export function skip() { do juke.i = (juke.i + 1) % SONGS.length; while (juke.bad.has(juke.i)); if (A) put(); else juke.hear?.(); }
export const playing = () => ({ name: SONGS[juke.i].name, on: juke.on }), changed = f => { juke.hear = f; f(); };
export function songsOn(v) { juke.on = v; if (A) { v ? go() : juke.el.pause(); level(1, .1); } juke.hear?.(); }
export const mute = v => { on = !v; if (out) out.gain.setTargetAtTime(on ? .9 : 0, A.currentTime, .05); };
export const quiet = q => { juke.held = q; if (!A) return; if (q) { juke.el?.pause(); A.suspend(); } else { A.resume(); go(); } };
// ---------- one sound. o: pan, rate, wait (seconds), low (nothing above this many Hz), wild (how much one differs from the next)
export function shot(n, g = 1, o = {}) {
  if (!A || A.state !== 'running') return null; const k = MANY[n]; let f = n; if (k) { let i = 1 + (Math.random() * k | 0); if (k > 1 && i === last[n]) i = i % k + 1; last[n] = i; f = n + i; } if (o.nth) f = n + o.nth; const b = B[f]; if (!b || g < .004) return null;
  told[n] = (told[n] || 0) + 1; const t = A.currentTime + (o.wait || 0), s = A.createBufferSource(), w = o.wild ?? .07; s.buffer = b; s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * w); let to = sfx; if (o.pan) to = side(o.pan, to) || to; const pan = to; to = gain(g * (1 - Math.random() * 1.6 * w), to); if (o.low) { const q = A.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.low; q.connect(to); to = q; } s.connect(to); s.start(t); return { s, pan, t };
}
// ---------- steel on steel: noise that sets a rail ringing, reckoned here once. it goes round without a seam, as the noise itself comes back to its beginning
const RUB = 2.3, RING = [[172, .9965, 1.0], [415, .9972, .75], [931, .9976, .62], [1630, .9968, .50], [2570, .9955, .40], [3890, .990, .32], [5600, .975, .26]];
function rub() {
  const R = A.sampleRate, n = R * RUB | 0, pad = R * .3 | 0, x = new Float32Array(n), y = new Float32Array(n), b = A.createBuffer(1, n + pad, R), d = b.getChannelData(0); let c = 0, top = 0;
  for (let i = 0; i < n; i++) { if (Math.random() < .004) c = 1; c *= .996; x[i] = (Math.random() * 2 - 1) * (.35 + c); }
  for (const [f, r, k] of RING) { const a = 2 * r * Math.cos(6.28318 * f / R), q = r * r, g = k * Math.sqrt(1 - q) * 1.4, m = 2 + (f % 5 | 0), ph = f % 6; let u = 0, v = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const w = x[i] + a * u - q * v; v = u; u = w; if (j) y[i] += w * g * (.75 + .25 * Math.sin(6.28318 * m * i / n + ph)) * Math.sin(6.28318 * f / R); } }
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(y[i])); for (let i = 0; i < n + pad; i++) d[i] = Math.tanh(y[i % n] / top * 2.2) * .62; return b;
}
let held = false;
// on: whether board or trucks slide along a rail just now. v: metres a second. called once for every picture
export function grind(on, v = 0) {
  if (!A || A.state !== 'running') { held = false; return; } const k = clamp(v / 24); if (on && !B.grind) B.grind = rub();
  if (on && !held) { shot('metal', .50 + .25 * k, { rate: 1.15, wild: .08 }); shot('board', .35, { rate: .9, wait: .01 }); } else if (!on && held) shot('metal', .20, { rate: 1.45, wild: .1 }); held = !!on;
  if (B.grind) set('grind', on ? .16 + .40 * k : 0, .74 + .46 * k, 2200 + 7600 * k);
}
// ---------- what goes on and on
function loop(n, src = n, to = sfx) { if (L[n]) return L[n]; if (!B[src]) return null; const len = LOOPS[src] || PLACES[src] || RUB, s = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(); s.buffer = B[src]; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + len; q.type = 'lowpass'; q.frequency.value = 18000; g.gain.value = 0; s.connect(q); q.connect(g); const p = n.endsWith('2') ? side(0, to) : null; g.connect(p || to); s.start(0, .1 + Math.random() * len); return L[n] = { s, q, g, p }; }
const set = (n, g, rate, low, src, pan) => { const l = L[n] || (g > .001 ? loop(n, src) : null); if (!l) return; const t = A.currentTime; l.g.gain.setTargetAtTime(g, t, .055); if (rate) l.s.playbackRate.setTargetAtTime(rate, t, .09); if (low) l.q.frequency.setTargetAtTime(low, t, .09); if (l.p && pan !== undefined) l.p.pan.setTargetAtTime(clamp(pan, -1, 1), t, .1); };
// the air of the place: birds, surf, crickets, wind over snow. the same recording twice, from the left and, half a round later, from the right
let road = null, here = null;
export async function place(id) {
  road = id; if (!A) { get((WHERE[id] || WHERE.sandys)[0]); return; } const [n, v] = WHERE[id] || WHERE.sandys; if (here?.n === n) return; const b = await make(n); if (road !== id || here?.n === n) return; const t = A.currentTime, was = here;
  if (was) { was.g.gain.setTargetAtTime(0, t, .6); for (const s of was.s) s.stop(t + 4); for (const k in PLACES) if (k !== n) delete B[k]; }
  const g = gain(0, air), len = PLACES[n]; g.gain.setTargetAtTime(v * .5, t, .9); here = { n, v, g, s: [-.75, .75].map((x, i) => { const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + len; s.connect(side(x, g) || g); s.start(0, .1 + (i ? len / 2 : 0)); return s; }) };
}
// ---------- the ride, once for every picture. now: what the last picture was like, for the single sounds
const now = { v: 0, wet: 0, snow: 0, loose: 0, sky: 0, soft: false, dead: false }, M = { run: 0, crack: 9, push: 0, drip: 0, ago: 0, grit: 0 }, rnd_ = () => Math.random() * 2 - 1;
export function ride(b, wet, mode, o = {}) {
  if (!A || A.state !== 'running') return; const t = A.currentTime, dt = clamp(t - M.ago, 0, .1); M.ago = t; const crash = mode === 'crash', idle = mode === 'title', v = b.v, k = clamp(v / 30), g = crash || b.air ? 0 : 1, all = idle ? .35 : 1, w = o.snow || o.sky ? 0 : sst(.15, .5, wet), snow = o.snow ? 1 - .45 * sst(.2, .6, wet) : 0, s = b.slide * sst(5, 15, v), rag = crash ? o.rag : null, soft = !!rag && abs(rag.u) > 4.35, rv = rag ? sst(1.2, 11, rag.v) : 0;
  // on sand, dirt and cinder the wheels no longer hum: they plough. sand is softer, cinder harder
  const loose = o.snow || o.sky ? 0 : o.loose || 0, on = o.ground, hard = on === 'cinder' || on === 'gravel' || on === 'lava' ? 1 : on === 'dirt' ? .55 : .12;
  Object.assign(now, { v, wet: w, snow, loose, sky: o.sky ? 1 : 0, soft, dead: crash });
  // wheels: deeper and slower at a walk, brighter and louder at speed. they fall silent the moment they leave the road
  set('roll', g * all * (.10 + .54 * k) * (1 - .55 * snow) * (1 - .25 * w) * (1 - .45 * s) * (1 - .55 * loose) * (b.rail ? .3 : 1) * (v > 1 ? 1 : 0), .50 + .46 * k, (650 + 5600 * k) * (1 - .5 * snow) * (1 - .55 * loose));   // big soft wheels: lower and rounder than small hard ones
  set('crunch', g * all * loose * (.05 + .30 * k + .42 * s) * (.75 + .35 * hard) + (rag && loose ? rv * .5 : 0), .62 + .30 * k + .42 * hard, 1500 + 2600 * k + 4200 * hard, 'snow');
  if (g && loose && !idle && (M.grit -= dt * (1 + 9 * k * (.25 + hard) + 16 * s * hard)) < 0) { M.grit = .5 + Math.random(); shot('dirt', (.05 + .13 * k) * (1 + s), { rate: 1.15 + .5 * hard + Math.random() * .3, pan: rnd_() * .5, wild: .2, low: 2600 + 4000 * hard }); } set('snow', all * (g * snow * (.10 + .50 * k + .45 * s) + (snow && rag ? rv * .7 : 0)), .8 + .45 * k); 
  set('hiss', all * g * w * (.04 + .27 * k + .30 * s), .75 + .5 * k, 5000 + 9000 * k); set('wet', all * (g * w * (.08 + .31 * k + .42 * s) + (rag && !soft && !o.snow ? w * rv * .8 : 0)), .85 + .35 * k);
  set('slide', g * s * (1 - .45 * w) * (1 - .7 * snow) * (1 - .72 * loose) * .68 + (rag && !soft && !o.snow ? rv * (1 - .5 * w) * .35 : 0), (.62 + .24 * k) * (1 + .025 * Math.sin(b.time * 13)), 2300 + 4300 * k);
  set('brush', idle ? 0 : g * (b.edgeNoise || 0) * .55 + (soft && !o.snow ? rv * .9 : 0), .8 + .5 * k); 
  // air: a breath at first, then a roar in the ears, and the clothes that flap in it
  const up = b.air ? 1.35 : 1; set('wind', crash ? .05 : all * (.03 + .50 * k * k) * up, .8 + .45 * k, 1200 + 9000 * k); set('gale', crash ? 0 : all * .42 * sst(.45, 1, k) * up, .85 + .3 * k); set('flap', crash ? .10 * rv : all * (b.air ? .34 : .20 * sst(.35, 1, k)), .85 + .45 * k);
  level(crash ? .35 : idle ? .8 : 1, crash ? .08 : .8); if (juke.on && !song() && t - juke.since > BAND) skip(); if (here) here.g.gain.setTargetAtTime(here.v * (idle ? .62 : .5 - .22 * k), t, .4);
  if (idle || crash || mode === 'done' && v < 1) { set('roll2', 0); return; }
  // the joints of the road: first the front wheels, then the back ones
  if (g && !o.snow && !o.sky && !loose && !b.rail) { M.run += v * dt; if (M.run > M.crack) { M.run = 0; M.crack = 7 + Math.random() * 26; const p = (.10 + .26 * k) * (1 - .5 * w), r = .85 + .3 * k; shot('crack', p, { rate: r }); shot('crack', p * .8, { rate: r * .94, wait: .56 / Math.max(5, v) }); } }
  // her foot on the road: it lands, and sweeps back
  const f = b.push > 0 ? b.push % 1 : 0; if (f > .06 && M.push <= .06) { shot(o.snow ? 'snow' : 'push', o.snow ? .34 : .62 - .25 * w, { rate: .9 + .25 * k, pan: .12 }); if (w > .4) shot('step', .5, { pan: .12 }); } M.push = f;
  // water thrown up by the wheels, a handful at a time
  if (g && w > .5 && (M.drip -= dt * (1.2 + 4 * k + 7 * s)) < 0) { M.drip = .6 + Math.random(); shot('step', (.10 + .22 * k) * (1 + .6 * s), { pan: (Math.random() - .5) * .9, wild: .16 }); }
  // whoever rides beside her
  let near = null, far = 26; for (const q of o.others || []) { const d = Math.hypot(q.s - b.s, (q.u - b.u) * 2); if (d < far) { far = d; near = q; } } set('roll2', near ? .30 * (1 - far / 26) ** 2 * clamp((near.v ?? v) / 22) : 0, near ? .72 + .5 * clamp((near.v ?? v) / 30) : 0, 7000, 'roll', near ? clamp((near.u - b.u) / 2.5) * .8 : 0);
  if (!o.done) for (const c of o.cars || []) traffic(b, c, w, o.sky);
}
// ---------- cars. each is started early enough for its loudest moment to fall together with its passing
const PEAK = [1.38, 1.46, 1.98];
function traffic(b, c, wet, sky) {
  if (!c.on || c.off) { c.told = 0; return; } const d = c.s - b.s, cv = c.now ?? c.v, w = b.v - cv * c.dir; if (d < 0 || w < 2) return; const T = d / w, du = c.u - b.u; if (T > 6) { c.told = 0; return; }
  const n = wet > .4 ? 3 : 1 + (c.kind || 0) % 2, r = (c.dir < 0 ? 1.18 : .98) * (sky ? .8 : 1); if (!(c.told & 1) && T < PEAK[n - 1] / r) { c.told |= 1; const q = shot('pass', (.30 + .55 * clamp(cv / 11)) * (c.dir < 0 ? 1 : .75), { nth: n, rate: r, wild: 0, pan: clamp(du / 3) * .25 || .01, wait: 0 }); if (q?.pan?.pan) { const at = A.currentTime + T; q.pan.pan.setValueAtTime(clamp(du / 3) * .25, Math.max(A.currentTime, at - .5)); q.pan.pan.linearRampToValueAtTime(clamp(du / 2.2) * .9, at + .15); } }
  if (sky || b.air) return; const close = abs(du) < 1.25; if (c.dir < 0 && close && T < 1.7 && T > .5 && !(c.told & 2) && cv > 3) { c.told |= 2; shot('horn', .42, { pan: du * .2, wild: .03, rate: .94 + (c.kind || 0) * .025 }); } if (c.dir < 0 && abs(du) < 1.0 && T < .62 && !(c.told & 4) && cv > 3) { c.told |= 4; shot('squeal', .34, { pan: du * .2, rate: 1.05 }); }
}
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
const hit = (type, f0, f1, p, d, to = out, t = A.currentTime) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, .004, p, d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .05); };
const puff = (f, q, p, d, to = out, t = A.currentTime, type = 'bandpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = N.buf; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, .003, p, d); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + d + .05); };
const bells = (list, p, d, gap) => list.forEach((s, i) => { const f = 659 * 2 ** (s / 12), t = A.currentTime + i * gap; hit('sine', f, f, p, d, out, t); hit('sine', f * 3, f * 3, p * .16, d * .4, out, t); });
let knockT = 0;
export function play(n, x = 0) {
  if (!A || A.state !== 'running') return; const { v, wet, snow } = now, k = clamp(v / 28), t = A.currentTime;
  if (n === 'pop') { shot('pop', .95); shot('whoosh', .20, { nth: 1 + (Math.random() * 2 | 0), rate: .8, wait: .07 }); shot('cloth', .30, { wait: .10 }); if (wet > .4) shot('step', .8); if (snow) shot('snow', .4, { rate: 1.3 }); }
  else if (n === 'land') { shot('land', (.80 + .15 * k) * (1 - .4 * snow), { rate: .97 }); hit('sine', 95, 42, .34, .13, sfx); shot('cloth', .26, { wait: .03 }); if (wet > .4) { shot('splash', .62 + .3 * k, { rate: 1.12, wild: .1 }); shot('step', .7, { wait: .09, pan: .4 }); shot('step', .5, { wait: .17, pan: -.4 }); } if (snow) shot('snow', .95, { rate: .92 }); if (now.loose) shot('dirt', .75, { rate: .95 }); }
  else if (n === 'slide') { if (v > 6) { shot('bite', .5 * (1 - .5 * wet) * (1 - .6 * snow) * (1 - .6 * now.loose), { rate: .74 + .16 * k }); if (now.loose) shot('dirt', .6, { rate: 1.05 }); if (wet > .4) shot('splash', .30 + .25 * k, { rate: 1.3, wild: .12 }); if (snow) shot('snow', .7); } }
  else if (n === 'near') { shot('whoosh', .75, { rate: 1.05 }); bells([0, 7], .035, .3, .06); }
  else if (n === 'points') bells([0, 4, 7, 12].slice(0, 2 + (x | 0)), .05, .32, .06);
  else if (n === 'crash') fall(x || {});
  else if (n === 'knock') { if (t < knockT) return; knockT = t + .085; const p = .25 + .75 * x; if (snow) shot('snow', p, { rate: .85 }); else if (now.soft || now.loose) { shot('dirt', p); shot('grass', p * .8, { wait: .02 }); } else { shot('body', p); if (x > .45) shot('board', p * .4, { wait: .05, rate: 1.1 }); if (wet > .4) shot('splash', p * .75, { rate: 1.05 + (1 - x) * .5, wild: .12 }); } }
  else if (n === 'cones') { shot('cone', .95); shot('cone', .7, { wait: .09, pan: .5, rate: .9 }); shot('cone', .45, { wait: .24, pan: -.5, rate: 1.1 }); shot('body', .25); }
  else if (n === 'bump') { shot('body', .5, { rate: 1.2 }); shot('cloth', .45); shot('board', .35, { wait: .03 }); }
  else if (n === 'finish') { bells([0, 4, 7, 12, 16, 19], .085, 1, .09); if (x) { shot('cheer', .85, { wait: .25, wild: 0 }); shot('cheer', .4, { wait: .6, rate: .9, pan: -.6, wild: 0 }); } }
  else if (n === 'gate') { bells([0, 7, 12], .075, .8, .07); shot('whoosh', .5, { nth: 3 }); }
  else if (n === 'go') { shot('board', .75, { rate: 1.05 }); shot('push', .4, { wait: .16 }); }
  else if (n === 'cloth') { shot('cloth', .8); shot('click', .16); }
  else if (n === 'deck') { shot('board', .5, { rate: 1.1 }); shot('click', .16); }
  else if (n === 'tick') { if (t < tickT) return; tickT = t + .04; if (!shot('click', .30, { wild: .02 })) hit('triangle', 880, 880, .06, .06); }
}
let tickT = 0;
// off the board: first whatever she met, then the board that goes its own way. every bounce after that is a knock of its own
const SOFT = new Set('fronds kiawe tent chairs sandbags mattress carpet opala boogie fishbox ricebox slippah coconuts'.split(' ')), WOOD = new Set('log type3 aframe parade sawhorse crates'.split(' '));   // what does not ring when it is hit
function fall({ what, look, v = now.v }) {
  const { wet, snow } = now, k = clamp(v / 26, .35, 1); if (what === 'car') { shot('car', .95, { rate: .96 }); shot('metal', .55, { nth: 2, rate: .8 }); hit('sine', 78, 32, .55, .30, sfx); } else if (SOFT.has(look)) { shot('body', .85); shot(look === 'fronds' || look === 'kiawe' ? 'grass' : 'dirt', .8, { rate: .85 }); shot('cloth', .7, { wait: .05 }); } else if (WOOD.has(look)) { shot('crack', .7, { rate: .75 }); shot('board', .8, { rate: .8 }); shot('body', .5, { wait: .04 }); } else if (what === 'barrier') { shot('metal', .9); shot('metal', .5, { wait: .12, rate: .82 }); shot('body', .6, { wait: .03 }); } else if (what === 'rock') { shot('stone', .95, { rate: .92 }); shot('body', .55, { wait: .05 }); } else { shot('bite', .8, { rate: .85 }); shot('whoosh', .4, { nth: 2, rate: .8 }); }
  shot('board', .75 * k * (1 - .4 * snow), { wait: .10, pan: .3 }); shot('board', .50 * k * (1 - .4 * snow), { wait: .42 + Math.random() * .1, pan: .5, rate: 1.08 }); shot('board', .28 * k * (1 - .4 * snow), { wait: .78 + Math.random() * .2, pan: .6, rate: 1.15 }); shot('cloth', .45, { wait: .06 }); if (wet > .4) { shot('splash', .95 * k, { wait: .04, nth: 1 }); shot('step', .6, { wait: .5, pan: .5 }); } if (snow) { shot('snow', .9 * k, { wait: .05, rate: .8 }); shot('snow', .6 * k, { wait: .3 }); }
}
// IV V iii vi: the turn of chords half of all opening songs are built on
const CH = [[53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [48, 55, 59, 64], [48, 55, 60, 64]], BASS = [41, 43, 40, 45, 41, 43, 36, 48], TUNE = [[76, 0, 79, 0, 81, 79, 0, 76], [74, 0, 0, 79, 0, 74, 72, 0], [71, 0, 74, 0, 79, 0, 76, 74], [72, 0, 0, 76, 0, 72, 69, 0], [76, 0, 79, 0, 84, 83, 0, 79], [81, 0, 79, 0, 74, 0, 79, 0], [76, 0, 0, 72, 0, 0, 67, 0], [0, 0, 0, 0, 79, 81, 83, 0]];
function band() {
  const f = m => 440 * 2 ** ((m - 69) / 12), step = 60 / 104 / 2; let i = 0, next = A.currentTime + .15;
  const tone = (m, t, d, p, type, cut = 2400) => { const o = A.createOscillator(), o2 = A.createOscillator(), g = A.createGain(), b = A.createBiquadFilter(); o.type = o2.type = type; o.frequency.value = f(m); o2.frequency.value = f(m); o2.detune.value = 9; b.type = 'lowpass'; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(cut * .35, t + d); env(g, t, .012, p, d); o.connect(b); o2.connect(b); b.connect(g); g.connect(music); o.start(t); o2.start(t); o.stop(t + d + .1); o2.stop(t + d + .1); };
  setInterval(() => { if (A.state !== 'running') { next = Math.max(next, A.currentTime + .1); return; } while (next < A.currentTime + .25) { const bar = (i >> 3) % 8, e = i % 8, loud = (i >> 6) % 4 > 0, t = next + (e % 2 ? step * .12 : 0); if (e === 0 || e === 3 || e === 6 && bar % 2) for (const m of CH[bar]) tone(m, t, .55, .085, 'triangle', 2600); if (e === 0 || e === 3 || e === 5) tone(BASS[bar], t, .42, .30, 'triangle', 700); const m = TUNE[bar][e]; if (m && loud) tone(m, t, .5, .11, 'sine', 5000); if (!loud && e % 2 === 0) tone(CH[bar][(i >> 1) % 4] + 12, t, .4, .07, 'sine', 4000);
    if (e === 0 || e === 5) hit('sine', 135, 44, .75, .17, music, t); if (e === 2 || e === 6) puff(1900, .7, .32, .13, music, t); puff(8200, .8, e % 2 ? .10 : .055, .035, music, t, 'highpass'); i++; next += step; } }, 60);
}
// the tools above, for whoever makes sounds of their own (skysound.js)
export const kit = () => A && { A, out, hit, puff, env, N, shot };
// for the checks: what is there, and how loud it is
// everything that is heard, as a stream for the recording of a ride
let reel = null; export const tape = () => { if (!A) return null; if (!reel) { reel = A.createMediaStreamDestination(); comp.connect(reel); } return reel.stream; };
export const state = () => ({ on: !!A && A.state, have: Object.keys(B).length, want: files.length, loops: Object.fromEntries(Object.entries(L).map(([k, l]) => [k, +l.g.gain.value.toFixed(3)])), here: here?.n, miss, told, A, comp });
