// Puts it together: loads a road, draws each picture, listens to the keys.
import { THREE, U, floor, clamp, mix, sst, sin, cos, abs, max, min, exp, hypot, rng, hex, D2R, ease, wob } from './common.js';
import { COURSES } from './courses.js';
import { RHW, START, GATE, SPAN } from './path.js';
import { skyMesh, full, CAM } from './sky.js';
import { CLEAR } from './plants.js';
import { Path, Endless, World, Game, Things, bakeSky, bakePlants, prepare, stage } from './places.js';   // the right ones for each course
import { Rider, people } from './rider.js';
import { autopilot } from './game.js';
import { rideFx, WHITE } from './ridefx.js';
import { vehicles } from './traffic.js';
import * as snd from './audio.js';
import { NAMES, WHO, PAIR, CAST, CUSTOM, LOOKS, sane, dice } from './wardrobe.js';
import { quick } from './cloth.js';
import { Locker } from './locker.js';
import { relight, SunMap } from './light.js';
import { Lens } from './lens.js';
import { fence, aside, clearly } from './roadside.js';
import { bakeGround, pictures } from './ground.js';
import { Glow } from './wheels.js';
import { lamps } from './night.js';
import { Flakes } from './snow.js';
import { Friends, isCode } from './friends.js';
import { Phone } from './phone.js';
import { Replay } from './replay.js';
import { aim } from './rain.js';
import * as keys from './controls.js';
const $ = id => document.getElementById(id), kept = {}, store = { get(k) { try { return kept[k] ?? JSON.parse(localStorage.getItem('holo-' + k)) ?? null; } catch (e) { return kept[k] ?? null; } }, set(k, v) { kept[k] = v; try { localStorage.setItem('holo-' + k, JSON.stringify(v)); } catch (e) { } } };
const coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lite = coarse, FAR = lite ? 300 : 430;
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false;
const C = new THREE.PerspectiveCamera(62, 1, .2, 1500), MC = new THREE.PerspectiveCamera(); MC.matrixAutoUpdate = false; MC.matrixWorldAutoUpdate = false;
const scene = new THREE.Scene(), sky = skyMesh(); scene.add(sky); scene.matrixWorldAutoUpdate = true;
const mirror = { value: null }, res = { value: new THREE.Vector2(1, 1) };
let scale = 1, main, mir, phone = null;   // phone: thumbs, tilting and how fine the picture is, on phones and tablets only
const lens = new Lens(R, lite, calm), VEIL = new THREE.Color();
function size() {
  const w = innerWidth, h = innerHeight, d = phone ? phone.dots(w, h) : min(devicePixelRatio || 1, 1.75) * scale; const out = min(devicePixelRatio || 1, phone ? max(d, min(2, phone.q.d * 1.35)) : 2); R.setPixelRatio(1); R.setSize(Math.round(w * out), Math.round(h * out), false); const W = max(2, Math.round(w * d)), H = max(2, Math.round(h * d)); for (const t of [main, mir]) { t?.depthTexture?.dispose(); t?.dispose(); }
  main = lens.target(W, H, phone ? phone.q.ms : 4); lens.size(W, H, w / h); mir = new THREE.WebGLRenderTarget(W * (phone ? phone.q.mir : .66) | 0, H * (phone ? phone.q.mir : .66) | 0, { samples: coarse ? 0 : 4 }); mirror.value = mir.texture; res.value.set(W, H); C.aspect = w / h; C.updateProjectionMatrix(); frameOffset(); if (game && me && !busy) draw();
}
// who rides (me), who is raced (foe), and what both of them wear
const kept_ = w => w === 'mika' ? 'mika2' : w;   // her first clothes are not brought back
let who = CAST.includes(store.get('who')) ? store.get('who') : CAST.at(-1); const crew = {}, against = w => CUSTOM ? w === 'ren' ? 'girl' : 'ren' : PAIR.find(p => p !== w), other = () => against(who), wearing = Object.fromEntries([...WHO, ...PAIR].map(w => [w, sane(w, store.get('look2-' + kept_(w)))]));
let shop = null, mode = 'load', play = store.get('mode') === 'endless' ? 'endless' : 'race', course = COURSES.find(c => c.id === store.get('course')) || COURSES[0], path, world, game, me, foe, things, skyT, sheetT, busy = false, flash = 0, veil = 0, paused = false, race = null, wild = null;
// everything that flies and every mark on the road (ridefx.js)
const fx = rideFx({ R, C, lite, snd, get path() { return path; }, get world() { return world; }, get game() { return game; }, get me() { return me; }, get course() { return course; } }), specks = fx.specks, glow = new Glow(), flakes = new Flakes(lite); scene.add(fx.group, glow.mesh, flakes.mesh);
// on the opening and closing pictures she stands beside the words, not behind them
const shift = { x: 0, y: 0 }, frameOffset = (dt = 0) => { const w = innerWidth, h = innerHeight, wide = w > h * 1.1, t = shop || net?.lobby && mode === 'title' ? wide ? [(min(452, w * (h > 520 ? .46 : .54)) + 20) / 2 / w, 0] : [0, (min(h * .56, 620) + 10) / 2 / h] : mode === 'title' ? wide ? [-.23, 0] : [0, .15] : mode === 'crash' && (game.endless || h < 520) ? wide ? [-.2, 0] : [0, .24] : mode === 'done' ? wide ? [-.17, .02] : [0, .20] : [0, 0], k = dt ? 1 - exp(-2.4 * dt) : 1; shift.x += (t[0] - shift.x) * k; shift.y += (t[1] - shift.y) * k; if (abs(shift.x) + abs(shift.y) > .001) C.setViewOffset(w, h, w * shift.x, h * shift.y, w, h); else if (C.view?.enabled) C.clearViewOffset(); };
const tell = (t, f) => { $('loadt').textContent = t; $('bar').style.transform = `scaleX(${f})`; };
const rest = () => new Promise(r => setTimeout(r, 16));
let slowT = 0, net = null;
// everybody else on the road: Ren, or friends
const solo = { get rider() { return foe; }, get b() { return game.r; } }, pack = () => net?.racing ? net.riders : net?.on ? net.pack.map(m => ({ rider: m.rider, b: game.b })) : foe ? [solo] : [];
let landT = null, sunMap = null;   // what the land is made of, and what stands in the sun's way
const WHITEN = new THREE.Color(1, 1, 1);
Object.assign(stage, { R, C, lite, calm, coarse, me: () => me, foe: () => foe, pack: () => pack(), game: () => game, things: () => things, world: () => world, mode: () => mode, paused: () => paused, shop: () => shop, pop: (...a) => pop(...a) });
async function load(c, first) {
  if (net?.on && !net.lobby) net.leave(true); busy = true; course = c; store.set('course', c.id); if (first) { $('load').style.setProperty('--p', `url(${still(c)})`); $('load').classList.remove('off'); } tell('Mixing the paint', .05); await rest(); await rest();
  const wore = JSON.stringify(wearing.girl); suit(c);
  if (first) { slowT = setTimeout(() => { if (mode === 'load') $('loadt').textContent = 'Still loading. A slow connection can take a minute.'; }, 30000); let a = 0, b = 0; const on = () => tell('Drawing the skater', .05 + (a * .7 + b * .3) * .4); quick(lite); await Promise.all([people(f => { a = f; on(); }, wearing, [who, other()]), vehicles(f => { b = f; on(); })]); }
  for (const st of [race, wild]) if (st) { scene.remove(st.world.group, st.things.group); st.world.dispose(); st.things.dispose(); st.wet?.drop(); } race = wild = null; skyT?.dispose(); sheetT?.dispose();
  const az = c.sunAz * D2R, el = c.sunEl * D2R; U.uSun.value.set(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); U.uHaze.value.set(c.haze); U.uHazeK.value = c.hazeK; U.uShade.value.set(c.shade); U.uLight.value.set(c.light); U.uWet.value = c.wet; U.uDark.value = U.uAurora.value = c.dark || 0; U.uLampN.value = c.lamps ? 8 : 0; U.uSnow.value = c.snow || 0;
  const wide = min(R.capabilities.maxTextureSize, phone ? phone.level < 2 ? 6144 : 4096 : 8192); await prepare(c, wide); U.uUmbra.value.set(...(c.umbra || [.089, .104, .176]));   // pictures only the sky road needs, and the colour of its shadows
  tell('Piling up the clouds', .5); await rest(); skyT = bakeSky(R, c, wide); sky.material.uniforms.uSky.value = U.uSkyT.value = skyT.texture;
  await pictures(c); landT?.dispose(); landT = bakeGround(R, lite, c); sunMap?.dispose(); sunMap = relight(c) ? new SunMap(lite) : null;
  if (!first && crew.girl && wore !== JSON.stringify(wearing.girl) && await crew.girl.wear(wearing.girl) === false) wearing.girl = { ...crew.girl.outfit };
  tell('Planting the hills', .7); await rest(); sheetT = bakePlants(R, c); const P = new Path(c), w = new World(R, P, c, sheetT.texture, mirror, res, lite, landT), wet = fx.soak(P, w);
  tell('Letting it rain', .9); await rest(); const g = new Game(P, c); if (!me) { for (const w of [who, other()]) arrive(w, P); me = crew[who]; foe = crew[other()]; } use(race = { path: P, world: w, game: g, things: new Things(g, P), wetAt: wet }); drawMap(); busy = false; again(true); if (play === 'endless') ready(); tell('', 1); R.compile(scene, C);
}
// from road to road: the menu stays where it is, and a picture of the next road is wiped across behind it. it is the picture the road opens with, so that it can fade into the real thing.
// everything that moves here is moved by the browser's own compositor: it goes on while the road is being built
let next = null, trip = null, soon = false; const still = c => `stills/${c.id}${innerWidth > innerHeight * 1.1 ? '' : '-t'}.webp`;
function travel(c, way) {
  let was = null; next = c; if (trip) { cards(); return trip; } return trip = (async () => { await null;
    try { while (next && next !== course) {
      const to = next, w = $('wipe'); way ??= COURSES.indexOf(to) < COURSES.indexOf(course) ? -1 : 1; busy = true; cards(); const img = w.querySelector('img'); img.src = still(to); const got = Promise.race([img.decode().catch(() => { }), new Promise(r => setTimeout(r, 900))]);
      ahead(to); await got; w.style.setProperty('--d', way); w.style.background = w.className === 'on' && was ? `url(${still(was)}) 50%/cover` : 'none'; was = to; w.className = ''; w.offsetWidth; w.className = 'on'; way = undefined; await new Promise(r => setTimeout(r, calm ? 60 : 640)); await load(to);
    } } finally { trip = null; next = null; }
  })();
}
// the wheel of roads: it turns at once, however fast it is spun, and only the road it comes to rest on is built
let aimT = 0, aimW = 1, turned = false; const fire = () => { clearTimeout(aimT); aimT = 0; const c = next; if (trip || !c) return; if (c === course) { next = null; cards(); if (soon) { soon = false; start(); } return; } go_(c, aimW); };
function head_(c, way) { if (busy && !trip || mode !== 'title') return; snd.wake(); snd.play('tick'); const n = COURSES.length, d = (COURSES.indexOf(c) - COURSES.indexOf(next || course) + n) % n; aimW = way || (d <= n / 2 ? 1 : -1); next = c; cards(); clearTimeout(aimT); aimT = setTimeout(fire, 330); }
const turn = w => head_(COURSES[(COURSES.indexOf(next || course) + w + COURSES.length) % COURSES.length], w);
{ const E = $('wheel'); $('up').onclick = () => turn(-1); $('down').onclick = () => turn(1); let sum = 0, rest_ = 0, g = null;
  $('title').addEventListener('wheel', e => { if (mode !== 'title' || e.ctrlKey) return; e.preventDefault(); clearTimeout(rest_); rest_ = setTimeout(() => { sum = 0; }, 160); sum += e.deltaMode ? e.deltaY * 34 : e.deltaY; if (abs(sum) >= 60) { turn(Math.sign(sum)); sum = 0; } }, { passive: false });
  E.addEventListener('pointerdown', e => { g = { y: e.clientY, id: e.pointerId }; turned = false; }); addEventListener('pointermove', e => { if (!g || g.id !== e.pointerId) return; const d = e.clientY - g.y, step = $('roads').clientHeight * .17; if (abs(d) > step) { turned = true; turn(-Math.sign(d)); g.y += Math.sign(d) * step; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { g = null; setTimeout(() => { turned = false; }, 60); }); }
// the new road is in the picture for a few frames before the still one is taken away
const lift = () => { let n = 0; const f = () => { if (busy) return; if (++n < 4) return requestAnimationFrame(f); if ($('wipe').className === 'on') $('wipe').className = 'on gone'; }; requestAnimationFrame(f); };
const go_ = (c, way) => travel(c, way).then(() => { if (busy) return; title(); flash = 0; lift(); if (soon) { soon = false; start(); } });
// what the other roads need is fetched while nobody is waiting for it: their first pictures, and then their skies
const had = new Set(); function ahead(c) { const u = c.sky3 && (phone ? c.sky3.replace(/\.webp$/, '-s.webp') : c.sky3); if (!u || had.has(u)) return Promise.resolve(); had.add(u); return fetch(u).then(r => r.blob()).catch(() => had.delete(u)); }
async function idle() { for (const c of COURSES) { new Image().src = still(c); await new Promise(r => setTimeout(r, 150)); } if (phone || navigator.connection?.saveData) return; for (const c of COURSES) { while (busy || mode !== 'title') await new Promise(r => setTimeout(r, 1500)); await ahead(c); } }
// the race and the road without an end are two stages under one sky, and only one of them is in the picture
function use(st) { if (world) scene.remove(world.group, things.group); ({ path, world, game, things } = st); fx.use(st.wetAt); scene.add(world.group, things.group); me.path = foe.path = path; }
// the road without an end is built when it is first asked for, and then used again for every ride: each one gets a road of its own
function ready() {
  if (!race || wild?.set) return; if (!wild) { const P = new Endless(course), w = new World(R, P, course, sheetT.texture, mirror, res, lite, landT), g = new Game(P, course), wet = fx.puddles(P, w); wild = { path: P, world: w, game: g, things: new Things(g, P), wetAt: wet.at, wet }; }
  const { path: P, world: w } = wild, first = !w.chunks.length; P.restart(window.__seed ?? (Math.random() * 2 ** 31 | 0)); w.restart(); w.grow(START, FAR); wild.game.reset(); wild.wet.clear(); if (first) for (const g of [w.group, wild.things.group]) R.compile(g, C, scene); wild.set = true;
}
function again(title) { game.fair = !title; game.reset(); if (title) for (const c of game.cars) c.off = true; things.reset(game); me.reset(); foe.reset(); fx.reset(); hintJ = hintS = false; for (const id of ['end', 'crash', 'hold']) $(id).classList.add('off'); paused = false; pop(''); held = null; veil = 0; shown = 0; best = record(course, 'p'); beaten = 0; flash = title ? 1 : .55; if (!title) { game.opening = false; mode = 'ride'; dress('ride'); phone?.begin(); if (!store.get('rode')) $('tip').classList.remove('off'); } }
function title() { mode = 'title'; snd.place(course.id); if (later) { use(race); choose(later); later = null; } use(race); again(true); game.opening = true; dress('title'); $('tip').classList.add('off'); frameOffset(); cards(); }
function start() { if ((trip || aimT) && mode === 'title') { soon = true; if (aimT) fire(); $('ride').classList.add('wait'); return; } if (busy || shop || net.on) return; $('ride').classList.remove('wait'); if (phone && !phone.first(start)) { snd.wake(); return; } begin(); }
function begin() { snd.wake(); snd.quiet(false); if (play === 'endless') { ready(); wild.set = false; use(wild); } else use(race); again(false); frameOffset(); snd.play('go'); }
// what there is to hear besides her own wheels
const hears = () => ({ ground: fx.ground, loose: fx.loose, snow: course.snow, rag: game.crash && me.rag, cars: game.cars, done: !!game.done, others: net.racing ? net.riders : game.endless || mode === 'title' ? [] : [game.r] });
const dress = n => { document.body.className = n + (n !== 'title' && game?.endless ? ' endless' : '') + (net?.on ? ' friends' : ''); };
// race or endless: chosen on the opening picture, remembered for the next visit
function setMode(m) { play = m === 'endless' ? 'endless' : 'race'; store.set('mode', play); cards(); if (play === 'endless' && !busy && mode === 'title') setTimeout(() => { if (play === 'endless' && mode === 'title' && !busy) ready(); }, 60); }

// ---------- skater & board: the ride goes on behind the screen, and the camera comes close to what is being chosen
// somebody steps in: the third skater is only fetched when she is asked for
// until the player dresses Sora, she wears on each road what suits it
// (a board, wheels, skin or hair of her own choice stay with her from road to road, without the clothes of the road she chose them on)
const OWN = ['skin', 'style', 'hair', 'streak', 'deck', 'wheel', 'glow']; let wish = false; function suit(c) { if (!wish && !store.get('look2-girl')) wearing.girl = sane('girl', { ...(LOOKS.girl.find(l => l.name === c.look) || LOOKS.girl[0]).o, ...store.get('own-girl') }); }
function arrive(w, P = path) { crew[w] = new Rider(w, P, wearing[w]); scene.add(crew[w].group); }
async function call(w) { if (crew[w]) return true; try { await people(() => {}, wearing, [w]); } catch (e) { return false; } if (!crew[w]) { arrive(w); crew[w].group.visible = false; } return true; }
async function pick(w) { if (!await call(w) || !await call(against(w))) return false; if (mode === 'title') choose(w); else later = w; return true; }
let later = null;   // she came while somebody was riding: she steps in when the menu is back
function choose(w) { for (const k in crew) crew[k].group.visible = false; who = w; store.set('who', w); me = crew[who]; foe = crew[other()]; me.path = foe.path = path; me.group.visible = true; me.thin(0); me.reset(); foe.reset(); }
const locker = new Locker($('shop'), { who: () => who, look: w => wearing[w], tick: c => { snd.wake(); snd.play(!c ? 'tick' : 'deck' in c || 'wheel' in c || 'glow' in c ? 'deck' : 'cloth'); }, pick, focus: t => { shop = t; eye.az = null; flipT = 1.6; }, done: () => leave(),
  save: async (w, o) => { const was = wearing[w], now = wearing[w] = sane(w, o), own = w === 'girl' && !wish && !store.get('look2-girl') && Object.keys(now).every(k => OWN.includes(k) || now[k] === was[k]); if (w === 'girl' && !own) wish = true; const ok = await crew[w].wear(now); if (ok) own ? store.set('own-girl', { ...store.get('own-girl'), ...Object.fromEntries(OWN.filter(k => now[k] !== was[k]).map(k => [k, now[k]])) }) : store.set('look2-' + kept_(w), now); else if (ok === false && wearing[w] === now) wearing[w] = { ...crew[w].outfit }; return ok; } });
function enter() { if (busy || mode !== 'title') return; snd.wake(); snd.play('tick'); eye.on = 0; dress('title shop'); locker.open(); }
function leave() { if (!shop) return; snd.play('tick'); shop = null; dress('title'); if (net.on) { net.show(); net.changed(); return; } cards(); $('ride').focus({ preventScroll: true }); }
// what each page of the screen looks at: degrees round from behind, degrees up, metres of height and width to show, metres above the board
const VIEWS = { look: [152, 4, .50, .44, 'head', -.03], hat: [146, 9, .56, .48, 'head', .02], top: [150, 6, 1.30, 1.15, 'pel', .22], leg: [140, 6, 1.20, .95, 'pel', -.36], feet: [128, 13, .62, .80, 'deck', .10], board: [104, 3, 1.15, 1.36, 'deck', .26] };
const eye = { az: null, el: 0, d: 3, spin: 0, on: 0, at: new THREE.Vector3(), grab: null }; let flipT = 0;
function fitting(dt) {
  const [az, el, H, W, at, up] = VIEWS[shop], w = innerWidth, h = innerHeight, wide = w > h * 1.1, tan = Math.tan(17 * D2R), fv = wide ? .90 : (h - min(h * .56, 620) - 10) / h * .92, fh = wide ? (w - min(452, w * (h > 520 ? .46 : .54)) - 20) / w * .9 : .94, d = max(H / (2 * tan * fv), W / (2 * tan * (w / h) * fh));
  if (eye.az === null) { eye.az = az; eye.el = el; eye.spin = 0; } if (!eye.on) { eye.d = d; eye.yaw = eye.az; eye.pitch = eye.el; } const first = !eye.on, k = first ? 1 : 1 - exp(-7 * dt); if (!eye.grab && !eye.spin && !calm && at === 'pel') eye.az += dt * 16;
  eye.d += (d - eye.d) * k; eye.yaw += (eye.az - eye.yaw) * k; eye.pitch += (eye.el - eye.pitch) * k; eye.on = 1;
  const b = game.b, q = path.place(b.s, b.u, 0), c = new THREE.Vector3(q.x, q.y + (b.y || 0) + up, q.z); if (at !== 'deck') { c.copy(at === 'head' ? me.headW : me.pelW); c.y += up; } c.x -= q.x; c.y -= q.y; c.z -= q.z; eye.at.lerp(c, first ? 1 : 1 - exp((at === 'pel' ? -10 : -20) * dt)); c.copy(eye.at).add(q);
  const a = path.at(b.s).h + eye.yaw * D2R, e = eye.pitch * D2R, x = c.x - sin(a) * cos(e) * eye.d, z = c.z + cos(a) * cos(e) * eye.d; C.position.set(x, max(c.y + sin(e) * eye.d, path.ground(x, z, b.s).y + .14), z); C.up.set(0, 1, 0); C.lookAt(c); C.fov = 34; C.updateProjectionMatrix(); C.updateMatrixWorld();
}
$('c').addEventListener('pointerdown', e => { if (!shop) return; eye.grab = { x: e.clientX, y: e.clientY, id: e.pointerId }; eye.spin = 1; try { $('c').setPointerCapture(e.pointerId); } catch (_) { } });
$('c').addEventListener('pointermove', e => { const g = eye.grab; if (!g || g.id !== e.pointerId) return; eye.az -= (e.clientX - g.x) * .45; eye.el = clamp(eye.el + (e.clientY - g.y) * .2, -4, 50); g.x = e.clientX; g.y = e.clientY; });
for (const n of ['pointerup', 'pointercancel']) $('c').addEventListener(n, () => { eye.grab = null; });

// ---------- keys and thumbs
const key = {}; let jumpQ = 0, hintJ = false, hintS = false;
keys.setup({ store, tick: () => { snd.wake(); snd.play('tick'); } });
let goQ = false; const go = () => { if (mode === 'title') start(); else if (mode === 'crash' && crashT > .3) goQ = true; else if (mode === 'done' && doneT > 1.2) start(); };
function pause(v = !paused) { if (net?.on) { if (mode === 'ride' || mode === 'crash') net.menu(!net.held2); return; } if (mode !== 'ride') return; paused = v; $('hold').classList.toggle('off', !v); document.body.classList.toggle('held', v); snd.quiet(v); if (!v) phone?.begin(); }
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (net?.on && !shop && (net.lobby || e.code === 'Enter' || ['a', 'q'].includes(keys.act(e.code)) || mode === 'done')) return; if (e.repeat && e.code === 'Enter') { e.preventDefault(); return; } if (shop) { if (e.code === 'Escape') { e.preventDefault(); leave(); } return; } const k = keys.act(e.code); if (e.metaKey || e.ctrlKey || e.altKey) return; const enter = e.code === 'Enter' || e.code === 'Space'; if (enter && (mode !== 'ride' || paused) && document.activeElement?.matches(':is(button,a):focus-visible:not(#pz)')) return; if (k || enter) e.preventDefault(); if (e.repeat) return;
  if (paused) { if (k === 'p' || enter && !['a', 'q', 'm'].includes(k)) { pause(false); return; } if (!['a', 'q', 'm'].includes(k)) return; }
  if (k) key[k] = true; if (mode === 'title' && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) { snd.play('tick'); setMode(play === 'race' ? 'endless' : 'race'); return; } if (mode === 'title') { const w = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code]; if (w) { turn(w); return; } } if (k === 'j' && mode === 'ride') jumpQ = .25; if (e.code === 'Space' && mode !== 'ride') { if (k) key[k] = false; go(); return; } if (e.code === 'Enter') go(); if (k === 'a' && mode !== 'title' && mode !== 'load') start(); if (k === 'q' && mode !== 'load' && mode !== 'title' && (mode !== 'ride' || paused)) { snd.quiet(false); title(); } if (k === 'p') pause(); if (k === 'm') sound(); });
addEventListener('keyup', e => { const k = keys.act(e.code); if (k) key[k] = false; if (e.key === 'Meta') for (const n in key) key[n] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; if (mode === 'ride' && !window.__keep && !net?.on) pause(true); });
let muted = store.get('mute') || false; const sound = () => { muted = !muted; store.set('mute', muted); tellSnd(); if (!muted) { snd.wake(); snd.play('tick'); } }, tellSnd = () => { snd.mute(muted); $('snd').classList.toggle('off', muted); $('snd').setAttribute('aria-label', muted ? 'Sound is off' : 'Sound is on'); $('snd').title = muted ? 'Turn sound on' : 'Turn sound off'; }; $('snd').onclick = sound; tellSnd();
// what plays, in the pause sheet: another song, or none
if (store.get('music') === false) snd.songsOn(false); snd.changed(() => { const p = snd.playing(); $('song').textContent = p.on ? p.name : 'Music is off'; $('tunes').textContent = p.on ? 'Music off' : 'Music on'; $('nextsong').hidden = !p.on; }); $('nextsong').onclick = () => snd.skip(); $('tunes').onclick = () => { const v = !snd.playing().on; store.set('music', v); snd.songsOn(v); };
addEventListener('click', e => { if (e.detail && document.activeElement?.tagName !== 'INPUT') document.activeElement?.blur?.(); }); $('ride').onclick = start; $('shopb').onclick = enter; $('again').onclick = start; $('retry').onclick = start; for (const b of document.querySelectorAll('.menu')) b.onclick = () => { snd.quiet(false); if (net.on) { net.menu(false); if (net.room?.host) net.home(); else net.leave(); return; } title(); }; $('go').onclick = () => { if (net.on) net.menu(false); else pause(false); }; $('over').onclick = start; $('pz').onclick = () => pause(true); $('pz').onpointerdown = e => { if (e.pointerType !== 'mouse') { e.preventDefault(); pause(true); } };
document.addEventListener('visibilitychange', () => { if (window.__keep) return; if (document.hidden) { if (mode === 'ride' && !net?.on) pause(true); else snd.quiet(true); } else if (!paused) snd.quiet(false); });
$('crash').addEventListener('pointerdown', e => { if (coarse && !e.target.closest('button,a')) go(); });
// Kyla or Gabe: whoever does not ride is the one to race
$('shopb').hidden = !CUSTOM; $('pair').hidden = CUSTOM; for (const b of document.querySelectorAll('#pair button')) b.onclick = () => { if (busy || b.dataset.w === who) return; snd.wake(); snd.play('tick'); pick(b.dataset.w).then(ok => { if (ok) { $('c').animate?.([{ opacity: .55 }, { opacity: 1 }], 260); cards(); } }); };
// how Kyla wears her hair: a pony tail or a braid. it is remembered, and friends see it
$('tail').onclick = () => { if (!crew.kyla) return; const o = wearing.kyla = { ...wearing.kyla, style: wearing.kyla.style === 'braid' ? 'pony' : 'braid' }; store.set('look2-kyla', o); crew.kyla.wear(o); snd.wake(); snd.play('cloth'); net?.changed?.(); cards(); };
for (const b of document.querySelectorAll('#modes button')) b.onclick = () => { snd.wake(); snd.play('tick'); setMode(b.dataset.m); };
// the best time (t) or the best endless score (p) on a road. anything else that was stored there is ignored
const record = (c, f) => { const t = store.get((f === 't' ? 'best2-' : 'endless-') + c.id); return t && Number.isFinite(t[f]) ? t : null; };
function cards() {
  document.querySelector('#title header p').textContent = (next || course).motto || 'Longboard the islands. Stay between the lines.';
  $('tail').hidden = who !== 'kyla'; $('tail').textContent = wearing.kyla.style === 'braid' ? 'Braid' : 'Ponytail';
  for (const b of document.querySelectorAll('#pair button')) b.setAttribute('aria-pressed', b.dataset.w === who); $('mrace').textContent = 'Race ' + NAMES[other()]; for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', b.dataset.m === play); const el = $('roads'), race = play === 'race';
  if (!el.children.length) el.replaceChildren(...COURSES.map(c => { const b = document.createElement('button'), add = (p, t, s) => { const e = document.createElement(t); if (s) e.textContent = s; p.append(e); return e; }; b.type = 'button'; b.style.setProperty('--p', `url(roads/${c.id}.webp)`); const w = add(b, 'div'); add(w, 'b', c.name); add(w, 'span', c.say); add(w, 'em'); b.onclick = () => { if (turned) return; if (c === (next || course)) { start(); return; } head_(c); }; return b; }));
  [...el.children].forEach((b, i) => { const c = COURSES[i], t = record(c, race ? 't' : 'p'), s = t ? 'Best ' + (race ? clock(t.t) : num(t.p)) : race ? (c.turns.reduce((a, q) => a + q[0], 0) / 1000).toFixed(1) + ' km' : 'No score yet'; { const n = COURSES.length, o = (i - COURSES.indexOf(next || course) + n + n / 2) % n - n / 2, was = +b.dataset.o; b.classList.toggle('round', abs(was - o) > 4); b.dataset.o = o; b.tabIndex = abs(o) > 2 ? -1 : 0; } b.setAttribute('aria-pressed', c === (next || course)); b.setAttribute('aria-label', c.name + '. ' + c.say + '. ' + s); b.querySelector('em').textContent = s; });
}
const num = n => Math.round(n).toLocaleString(), far = m => m < 1000 ? floor(max(0, m)) + ' m' : (floor(m / 100) / 10).toFixed(1) + ' km', ridden = s => max(0, s - START * clamp((GATE - s) / (GATE - START)));   // ridden: metres from the start, so that the first gate reads 1.0 km
const clock = t => { t = Math.round(t * 10) / 10; const m = t / 60 | 0, s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

// ---------- words and numbers
let popT = 0, held = null; const pop = (a, b = '', cls = '') => { const p = $('pop'); if (!a) { p.className = 'hud off'; popT = 0; return; } p.firstChild.textContent = a; p.lastChild.textContent = b; p.className = 'hud ' + cls; p.style.animation = 'none'; p.offsetWidth; p.style.animation = ''; popT = 1.5; };
let shown = 0, best = null, beaten = 0, doneT = 0, crashT = 0, mapF; const say = t => { $('say').textContent = t; };
function drawMap() { const P = [], n = 90, a = {}; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i <= n; i++) { path.at(START + (path.finish - START) * i / n, a); P.push([a.x, a.z]); x0 = min(x0, a.x); x1 = max(x1, a.x); z0 = min(z0, a.z); z1 = max(z1, a.z); } const k = min(104 / (x1 - x0), 172 / (z1 - z0)), ox = 60 - (x0 + x1) / 2 * k, oz = 94 - (z0 + z1) / 2 * k; mapF = (s, el) => { path.at(clamp(s, START, path.finish), a); el.setAttribute('cx', a.x * k + ox); el.setAttribute('cy', a.z * k + oz); }; const d = P.map(p => (p[0] * k + ox).toFixed(1) + ',' + (p[1] * k + oz).toFixed(1)).join(' '); for (const e of document.querySelectorAll('#map polyline')) e.setAttribute('points', d); mapF(path.finish, $('mf')); }
const WHY = { edge: ['Off the edge!', 'Cross the white line and you fall'], fast: ['Too fast!', coarse ? 'Let go on the right, or drift through the bend' : 'Let go of {t}, or slide through the bend'], cut: ['Cut it too close!', 'Your wheels caught the inside edge'], landed: ['Bad landing!', 'You came down past the white line'], car: ['Crash!', 'Watch for traffic in both lanes'], barrier: ['Wipeout!', 'Jump over it or go around'], rock: ['Wipeout!', 'Jump over it or go around'] };

function events() {
  for (const e of game.events) { const [n] = e; if (mode === 'title') { continue; }
    if (n === 'points') { let [, name, p, k, kind] = e; if (game.b.air) { held = { name, p: p + (held?.p || 0), kind }; snd.play(kind === 'near' ? 'near' : 'points', k); continue; } if (held && kind === 'trick') { name = held.name; p += held.p; } held = null; if (name === 'Past Ren') name = 'Past ' + NAMES[other()]; pop(name, '+' + p.toLocaleString() + (k > 1 ? '  ×' + k : ''), kind); snd.play(kind === 'near' ? 'near' : 'points', k); } else if (n === 'edge') { if (popT < .4) pop(...(course.edge || ['Careful!', 'that’s the edge']), 'warn'); }
    else if (n === 'gate') { pop('Gate ' + e[1], '+' + num(e[2]), 'trick'); snd.play('gate'); }
    else if (n === 'crash') { const v = game.crash; me.tumble(v.vel, v.spin, v.s); snd.play('crash', { what: v.what, look: game.things.find(t => t.hit && t.kind === v.what && abs(t.s - v.s) < 3)?.look, v: v.vel.length() }); mode = 'crash'; dress('crash'); const w = course.why?.[e[1]] || WHY[e[1]] || WHY.edge; pop(''); $('cw').textContent = w[0]; $('cy').textContent = (course.snow ? w[1].replace('white line', 'orange line') : w[1]).replace('{t}', keys.name('t')); if (game.endless) tally(ridden(v.s)); else if (net.racing) { net.menu(false); $('cs').textContent = 'Back on the board in a moment'; } else $('cs').textContent = num(game.score) + ' points, ' + Math.round(clamp((v.s - START) / (path.finish - START)) * 100) + '% of the way down'; $('tip').classList.add('off'); fx.burst(v); crashT = 0; goQ = false; say(w[0] + ' ' + (game.endless ? num(game.score) + ' points.' : $('cy').textContent)); }
    else if (n === 'finish' && net.racing) { mode = 'done'; doneT = 0; net.menu(false); dress('done'); { const s = net.finish(); snd.play('finish', game.done.won); say(s + ' Your time: ' + clock(game.done.t)); } }
    else if (n === 'finish') { mode = 'done'; doneT = 0; dress('done'); snd.play('finish', game.done.won); const d = game.done, b = record(course, 't'), rec = !b || d.t < b.t; if (rec) store.set('best2-' + course.id, { t: d.t, p: Math.round(game.score) }); $('ew').textContent = d.won ? `You beat ${NAMES[other()]}!` : NAMES[other()] + ' won!'; $('et').textContent = clock(d.t); $('etn').textContent = rec ? 'new best time' : 'best ' + clock(b.t); $('ep').textContent = Math.round(game.score).toLocaleString(); $('epn').textContent = d.bonus ? 'points, ' + d.bonus.toLocaleString() + ' for a fast time' : 'points'; $('en').textContent = game.jumps; $('enn').textContent = game.jumps === 1 ? 'trick landed' : 'tricks landed'; say($('ew').textContent + ' Your time: ' + clock(d.t)); store.set('rode', 1); }
    else snd.play(n, 1); if (n === 'land') fx.splash(1); if (n === 'pop') { fx.splash(.5); hintJ = true; if ($('pop').className.includes('warn')) pop(''); } }
  game.events.length = 0;
}
// the end of a ride without an end: what she made of it, and what there is to beat
function tally(d) {
  const p = Math.round(game.score), old = record(course, 'p'), rec = !old || p > old.p; if (rec) store.set('endless-' + course.id, { p, d: Math.round(d) }); if (d > 600) store.set('rode', 1);
  $('rp').textContent = num(p); $('rpn').textContent = rec ? 'New best!' : 'points'; $('rpn').className = rec ? 'new' : ''; $('rd').textContent = far(d); $('rt').textContent = game.jumps; $('rtn').textContent = game.jumps === 1 ? 'trick landed' : 'tricks landed'; $('rb').textContent = old ? num(old.p) : ''; $('rbn').textContent = rec ? 'best before' : 'best score'; $('rb').parentNode.hidden = !old;
}
// ---------- one picture
const Rf = new THREE.Matrix4(), VP = new THREE.Matrix4(), tmp = new THREE.Vector4(), cp = new THREE.Vector3();
let shot = 0;
function reflect() {
  if (phone && shot++ % phone.q.nth) return;
  if (world.dry && !U.uPoolK.value[0].x) return;   // no water anywhere near: nothing mirrors anything
  const p = path.at(game.crash ? me.rag?.s ?? game.b.s : game.b.s + 2), f = new THREE.Vector3(sin(p.h), -p.g, -cos(p.h)).normalize(), r = new THREE.Vector3(cos(p.h), 0, sin(p.h)), n = new THREE.Vector3().crossVectors(r, f).normalize(), d = -(n.x * p.x + n.y * p.y + n.z * p.z), a = n.x, b = n.y, c = n.z;
  Rf.set(1 - 2 * a * a, -2 * a * b, -2 * a * c, -2 * a * d, -2 * a * b, 1 - 2 * b * b, -2 * b * c, -2 * b * d, -2 * a * c, -2 * b * c, 1 - 2 * c * c, -2 * c * d, 0, 0, 0, 1);
  MC.projectionMatrix.copy(C.projectionMatrix); MC.projectionMatrixInverse.copy(C.projectionMatrixInverse); MC.matrixWorldInverse.multiplyMatrices(C.matrixWorldInverse, Rf); MC.matrixWorld.copy(MC.matrixWorldInverse).invert(); U.uClip.value.set(a, b, c, d + .015); skyInv(MC);
  const all = [world, me, ...pack().map(q => q.rider), things]; for (const o of all) o.mirror(true); fx.group.visible = false; const fl_ = flakes.mesh.visible; flakes.mesh.visible = false; R.setRenderTarget(mir); R.render(scene, MC); for (const o of all) o.mirror(false); fx.group.visible = true; flakes.mesh.visible = fl_; U.uClip.value.set(0, 1, 0, 1e6); skyInv(C);
}
const skyInv = c => sky.material.uniforms.uInv.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert();
let rush = 0;
// how much Ren stands in the way: close to the lens, or on the line from the lens to her
const bw = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
function between(foe) { const { a, b, c } = bw, B = foe.B[foe.at.mid].elements, G = me.B[me.at.mid].elements, K = foe.K.mid, H = me.K.mid; const put = (v, m, k) => v.set(m[0] * k.x + m[4] * k.y + m[8] * k.z + m[12], m[1] * k.x + m[5] * k.y + m[9] * k.z + m[13], m[2] * k.x + m[6] * k.y + m[10] * k.z + m[14]); put(a, B, K); put(b, G, H); const d = a.distanceTo(C.position); c.copy(b).sub(C.position); const L = c.length(), t = a.clone().sub(C.position).dot(c) / (L * L), off = a.distanceTo(C.position.clone().addScaledVector(c, clamp(t))); return max(sst(2.0, 1.25, d), t > .02 && t < .92 ? sst(.95, .50, off) * .92 : 0); }
function draw() {
  if (mode === 'crash' && me.rag) { const t = U.uTime.value, h = draw.held ||= { t: -1, p: C.position.clone(), q: C.quaternion.clone(), o: C.position.clone() }; if (h.t === t && h.o.equals(C.position)) { C.position.copy(h.p); C.quaternion.copy(h.q); } else { h.t = t; h.p.copy(C.position); h.q.copy(C.quaternion); } aside(world, C, me.rag, U.uTime.value); clearly(world, C, me.rag, U.uTime.value); h.o.copy(C.position); }
  if (course.lamps) { const g = game.crash && me.rag; lamps(path, g ? g.s : game.b.s, g ? g.W.pel.x : me.pelW); }
  sunMap?.draw(R, scene, C);
  { const p = mode === 'crash' && me.rag?.W.pel.x; if (p) U.uGap.value.set(p.x, p.y, p.z, CLEAR.value); else U.uGap.value.w = 0; }
  aim(course, path, game.crash ? me.rag?.s ?? game.b.s : game.b.s);   // where the road is a mirror
  R.info.reset(); skyInv(C); world.update(game.crash ? me.rag?.s ?? game.b.s : game.b.s, FAR); if (net.on) { if (foe) foe.group.visible = false; const L = pack(); for (const q of L) { if (q.rider.group.visible) q.rider.thin(max(between(q.rider), q.ghost ? .45 : 0)); q.rider.shine(R); } me.thin(net.racing && net.ghost > 0 ? .4 * (.5 + .5 * sin(U.uTime.value * 22)) : 0); } else if (foe) foe.group.visible = mode !== 'title' && !game.endless && game.r.s - game.b.s < 150 && game.r.s - game.b.s > (mode === 'done' ? -40 : -5); if (!net.on && foe?.group.visible) foe.thin(between(foe)); me?.shine(R); if (!net.on) foe?.shine(R); U.uDot.value = 2 * Math.tan(C.fov * D2R / 2) / 900; U.uCut.value = coarse ? .5 : .02; reflect(); U.uCut.value = .02; R.setRenderTarget(main); R.render(scene, C);
  if (world.finish) { if (calm) WHITEN.copy(U.uHaze.value).lerp(WHITE, .35); world.finish(R, main, { rush: calm ? 0 : rush, flash: max(veil, calm ? 0 : flash), veil: WHITEN }); return; }
  lens.draw(main, C, { me, foe: net.on ? (net.close || net.pack[0])?.rider : foe, course, rush: calm ? 0 : rush, flash: max(veil, calm ? 0 : flash), veil: calm ? VEIL.copy(U.uHaze.value).lerp(WHITE, .35) : VEIL.set(1, 1, 1) });
}
let hopWas = null, hops = 0;
function hud(dt) {
  const b = game.b; $('kmh').textContent = Math.round(b.v * 3.6); shown = game.score < shown ? game.score : shown + (game.score - shown) * (1 - exp(-9 * dt)); $('pts').textContent = Math.round(shown).toLocaleString(); $('mult').textContent = game.chain > 1 ? '×' + game.chain : ''; if (game.endless) { $('sc').textContent = $('pts').textContent; $('sm').textContent = $('mult').textContent; $('sd').textContent = far(ridden(b.s)); const t = beaten ? 'New best!' : best ? 'Best ' + num(best.p) : ''; if ($('sb').textContent !== t) { $('sb').textContent = t; $('sb').className = beaten ? 'new' : ''; } if (best && !beaten && mode === 'ride' && game.score > best.p) beaten = 1; if (beaten === 1 && popT < .6 && mode === 'ride') { beaten = 2; pop('New best!', num(game.score), 'near'); snd.play('points', 2); } }
  else { $('time').textContent = clock(game.time); const gap = game.r.s - b.s, a = $('gap'); a.textContent = net.racing ? net.hud() : abs(gap) < 1.5 ? 'side by side' : NAMES[other()] + ' ' + Math.round(abs(gap)) + ' m ' + (gap > 0 ? 'ahead' : 'behind'); mapF(b.s, $('me')); if (net.racing) { const L = net.riders; ['mr', 'mr2'].forEach((id, i) => { const m = L[i], e = $(id); e.style.display = m ? '' : 'none'; if (m) { mapF(m.s, e); e.style.fill = ['#ffc531', '#ff6b4a', '#3fd8ff'][m.seat]; } }); } else mapF(game.r.s, $('mr')); }
   $('el').style.opacity = mode === 'ride' && b.u < 0 ? game.edge : 0; $('er').style.opacity = mode === 'ride' && b.u > 0 ? game.edge : 0;
  if (popT > 0 && (popT -= dt) <= 0) $('pop').className = 'hud off';
  // a car she could clear from here: said once for each car, for the first few
  if (mode === 'ride' && game.hop && game.hop !== hopWas && popT < .3 && hops < 6) { hopWas = game.hop; hops++; pop(coarse ? 'Swipe up!' : 'Jump: ' + keys.name('j'), 'kickflip over it', 'warn'); }
  if (mode === 'ride' && !store.get('rode')) { if (game.time > 7) $('tip').classList.add('off'); const t = game.things.find(t => !t.gone && t.s > b.s && t.s - b.s < b.v * 1.15 && abs(b.u - t.u) < t.w + .5); if (!hintJ && t) { hintJ = true; pop(coarse ? 'Swipe up!' : 'Press ' + keys.name('j'), 'to flip over it', 'warn'); } const k = abs(path.curve(b.s + b.v * 1.2)); if (!hintS && !b.air && k * b.v * b.v > 7.5 && popT < .5) { hintS = true; pop(coarse ? 'Drift!' : 'Hold ' + keys.name('s'), coarse ? 'hold the left side in the bend' : 'to slide through the bend', 'warn'); } }
}
// the road without an end is kept going: land ahead, puddles ahead, and at every fourth gate the world is measured from a new point. everything in it moves at once, so nothing moves in the picture.
// only the puddles and the colours of the grass, which are painted by place, are other ones from there on: that is what the light under the gate is for
function onward(dt) {
  const s = game.b.s, d = path.turn(s); if (d) {
    world.shift(d); fx.shift(d); for (const it of things.items) if (it.fly) it.m.position.add(d);
    const S = me.fl; if (S) for (const p of [S.head, S.pel, ...(S.s || []).map(q => q.x)]) p?.add?.(d); else me.fresh = true; C.position.add(d); game.cam.l?.add(d); }
  world.grow(s, FAR); wild.wet.step(s); const g = Math.round(s / GATE) * GATE, x = g - s, big = g % SPAN === 0; if (g && x > -1.5) veil = max(veil, big && !game.b.leap ? .94 * sst(calm ? 22 : 13, 0, x) : calm ? 0 : .30 * sst(8, 0, x));
}
export function tick(dt, drawIt = true) {
  if (busy || !game) return; const b = game.b, inp = mode === 'title' ? { ...autopilot(b, game), tuck: false } : { steer: (key.r ? 1 : 0) - (key.l ? 1 : 0), slide: !!key.s, tuck: !!key.t, jump: jumpQ > 0 }; if (phone && mode === 'ride') { inp.steer = clamp(inp.steer + phone.step(dt), -1, 1); inp.hold = phone.hold; } if (window.__bot && mode === 'ride') Object.assign(inp, autopilot(b, game), window.__bot === true ? {} : window.__bot); jumpQ = max(0, jumpQ - dt); if (shop === 'board' && !calm) { flipT += dt; if (flipT > 2.6 && !b.air && b.slide < .1) { flipT = 0; inp.jump = true; } }
  if (mode === 'title' && (b.s > path.finish - 80 || game.crash)) again(true); if (mode === 'done') { const was = doneT; doneT += dt; if (was < 1.3 && doneT >= 1.3) $(net.racing ? 'place' : 'end').classList.remove('off'); if (doneT > 22 && net.racing) { const e = net.tick(net.dt || dt); net.traffic(e); net.tell(e, inp); net.ride(dt, 0); return; } if (doneT > 25 && !net.racing) { snd.ride({ ...b, v: 0, slide: 0, push: 0 }, 0, 'done', hears()); return; } }
  if (mode === 'crash') { const was = crashT; crashT += dt; if (was < .65 && crashT >= .65) $('crash').classList.remove('off'); if (net.racing && crashT > 1.9) { net.rise(); goQ = false; $('crash').classList.add('off'); mode = 'ride'; dress('ride'); flash = .5; } else if (goQ && crashT > .75) { goQ = false; start(); return; } }
  // time thickens a little at the top of a jump, and in the first moment of a fall
  const held_ = net.racing && net.held2; if (held_) { inp.steer = 0; inp.slide = inp.tuck = inp.jump = false; } const want = net.racing ? 1 : b.air && !game.crash ? mix(1, shop === 'board' ? .34 : .62, sst(.10, .34, b.air.t) * (1 - sst(.58, .86, b.air.t))) : game.crash ? mix(.34, 1, sst(.15, 1.0, game.crash.t)) : 1; game.slow = ease(game.slow, want, 11, dt); let d = dt * game.slow; U.uTime.value += d; if (net.racing) { const e = net.tick(net.dt || dt); if (net.waiting) inp.jump = false; d = e; if (!game.done) game.time = max(0, net.clock - d); }
  const still_ = net.racing && net.waiting, dv = net.racing ? min(dt, .05) : d; let left = d; while (left > 1e-5) { const h = min(left, 1 / 90); if (b.air && b.air.t < .82) jumpQ = 0; game.step(h, inp); left -= h; events(); if (mode === 'title') game.shake = 0; } b.edgeNoise = game.edge; if (game.endless && mode === 'ride') onward(dt);
  if (game.crash && me.rag) { fence(world, me.rag); world.hold?.(me.rag); }
  const sh = max(b.strain, game.edge); if (game.crash && me.rag) me.sprawl(dv); else me.ride(mode === 'title' ? { ...b.pose(sh), wind: 13 } : still_ ? { ...b.pose(0), v: 0, push: 0 } : b.pose(sh), dv); if (net.on) { net.ride(d, dv); if (net.racing) net.tell(dt, inp); } else if (!game.endless) foe.ride(game.r.pose(), d); things.ground.value.copy(me.ground.value); world.ground.value.copy(me.ground.value); things.update(dv); glow.step(dt, me, pack().map(q => q.rider), false); if (!still_) fx.fly(dv); if (mode !== 'ride') frameOffset(dt); CLEAR.value = mode === 'crash' ? min(1, CLEAR.value + dt * 2) : 0; fx.step(dv); game.camera(dt, C, me, calm, innerHeight > innerWidth); if (shop) fitting(dt); flakes.step(dt, C, !!course.snow); snd.ride(b, fx.wet, mode, hears()); rush = ease(rush, sst(21, 31, b.v) * (mode === 'ride' ? 1 : 0), 3, dt); flash = max(0, flash - dt * 1.7); veil = max(0, veil - dt * (calm ? 1.1 : 1.8)); hud(dt); if (drawIt) draw(); if (net.on) net.tags(C, (mode === 'ride' || mode === 'title' || mode === 'crash') && !shop);
}
const px = new THREE.Vector3(), replay = new Replay($('c'), () => { const b = game?.b; if (!b || busy) return { mode: 'load', time: 0 }; const at = me.pelW; return { mode, paused, time: game.time, endless: game.endless, still: !!net?.racing, speed: b.v * 3.6, score: game.score, place: course.name, x: at ? px.copy(at).project(C).x * .5 + .5 : .5 }; });
let settled = false, fWas = 0, last = 0, frames = 0, sum = 0;
function loop(t) { requestAnimationFrame(loop); if (phone && !phone.pass(t)) return; const dt = phone ? phone.even(min(.05, (t - last) / 1000 || .016)) : min(.05, (t - last) / 1000 || .016), ms = t - last; if (net) net.dt = min(.25, (t - last) / 1000 || .016); last = t; if (paused) replay.frame(t); if (paused || lost || window.__hold) return; tick(dt); replay.frame(t); if (phone) { if (!busy && document.visibilityState === 'visible') phone.watch(ms); } else if (!busy && document.visibilityState === 'visible') { sum += dt; if (++frames >= 90) { const f = sum / frames; if (f <= .0235) fWas = 0; else if (scale > .5 && !settled) { if (fWas && f > fWas * .93) { scale /= .84; settled = true; } else { fWas = f; scale *= .84; } size(); } sum = frames = 0; } } }
if (coarse) { phone = new Phone({ store, key, jump: () => { if (mode === 'ride' && !paused) jumpQ = .16; }, size: () => size(), mode: () => paused || busy ? '' : mode, pop: (...a) => pop(...a) }); stage.q = () => phone.q; }
addEventListener('resize', size); size();
// a graphics card that was taken away: wait, then paint everything anew
let lost = false; $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (mode === 'ride') pause(true); }); $('c').addEventListener('webglcontextrestored', async () => { while (busy) await rest(); size(); await load(course); snd.quiet(false); title(); if (shop) dress('title shop'); lost = false; });
net = new Friends({ scene, snd, store, path: () => path, game: () => game, world: () => world, me: () => me, course: () => course, busy: () => busy, mode: () => mode, who: () => who, look: () => wearing[who], shopping: () => !!shop, shut: () => { shop = null; }, wardrobe: () => enter(), swap: () => { if (busy) return Promise.resolve(false); snd.wake(); snd.play('tick'); return pick(other()); }, pop: (...a) => pop(...a), load: i => travel(COURSES[i]).then(() => { title(); flash = 0; lift(); if (shop) dress('title shop'); }), ride: () => { snd.wake(); snd.quiet(false); game.net = null; use(race); again(false); $('tip').classList.add('off'); frameOffset(); }, menu: () => { $('mr').style.fill = ''; $('mr').style.display = ''; $('mr2').style.display = 'none'; me.thin(0); shop = null; title(); } });
$('mates').onclick = () => { if (busy) return; snd.wake(); if (phone && !phone.first(() => $('mates').onclick())) return; snd.play('tick'); net.host(); };
const invited = () => { const c = location.hash.match(/^#join=([A-Z0-9]+)$/)?.[1]; if (c && isCode(c) && net.room?.code !== c) { if (busy) return setTimeout(invited, 300); if (mode !== 'title') title(); if (shop) { shop = null; dress('title'); } net.join(c); phone?.meet(); } }; addEventListener('hashchange', invited); addEventListener('pagehide', () => net.room?.close());
window.sora = { get net() { return net; },  tick, pick, enter, leave, get shop() { return shop; }, get who() { return who; }, get crew() { return crew; }, get ren() { return foe; }, scene, THREE, draw, sane, dice, LOOKS, wearing, setMode, get play() { return play; }, get world() { return world; }, get things() { return things; }, get wild() { return wild; }, get veil() { return veil; },  get game() { return game; }, get mode() { return mode; }, get girl() { return me; }, C, R, start, title, load: i => go_(COURSES[i]), travel: go_, get path() { return path; }, specks, get wet() { return fx.wet; }, fx };
Object.assign(window.sora, { get replay() { return replay; }, lens, U, get phone() { return phone; } });
(async () => { try { document.fonts?.load?.('40px "Dela Gothic One"').catch(() => { }); await load(course, true); title(); $('load').classList.add('off'); requestAnimationFrame(loop); invited(); setTimeout(() => snd.load(), 400); setTimeout(idle, 2500); } catch (e) { clearTimeout(slowT); console.error(e); tell(/picture|fetch|network|load|\b\d{3}$/i.test(e.message) ? 'A file could not be loaded. Check the connection and reload the page.' : 'This browser could not start the game. It needs WebGL 2.', 0); } })();
setInterval(() => { if (!busy) $("load").classList.add("off"); }, 200);
