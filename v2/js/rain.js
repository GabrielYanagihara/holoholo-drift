// Water on the road: the stretches of every place that lie under puddles, and where their water comes from.
// Most of the road is dry. Two or three times a ride it is not, and there it shines as a road after rain does.
import { THREE, U, at, sst, max, min, floor, sin, cos, PI, rng } from './common.js';
import { Kit, M } from './kit.js';
import { stone } from './roadside.js';
// a, b: from and to, metres. from: what makes it wet. side: where that stands, -1 left, 1 right. k: how wet (.45 puddles, .52 half of the road, .66 nearly all of it)
// the first one lies within ten seconds of the start, then three more on the way down
const WHERE = {
  sandys: [{ a: 80, b: 165, from: 'spray', side: 1 }, { a: 640, b: 730, from: 'spray', side: 1 }, { a: 1550, b: 1640, from: 'shower', side: 1 }, { a: 2850, b: 2945, from: 'spring', side: -1 }],
  northshore: [{ a: 80, b: 170, from: 'shower', side: 1 }, { a: 1465, b: 1575, from: 'rain', side: 1 }, { a: 2060, b: 2160, from: 'spray', side: 1 }, { a: 2690, b: 2790, from: 'rain', side: 1 }],
  mililani: [{ a: 75, b: 165, from: 'sprinkler', side: 1 }, { a: 1190, b: 1290, from: 'spring', side: -1 }, { a: 1900, b: 1985, from: 'hose', side: -1 }, { a: 2480, b: 2580, from: 'hydrant', side: 1 }],
  schofield: [{ a: 80, b: 175, from: 'sprinkler', side: -1 }, { a: 1480, b: 1580, from: 'rain', side: 1 }, { a: 2185, b: 2285, from: 'spring', side: 1 }, { a: 2900, b: 2990, from: 'rain', side: 1 }],
  pearl: [{ a: 80, b: 165, from: 'hose', side: -1 }, { a: 1330, b: 1425, from: 'hydrant', side: 1 }, { a: 2190, b: 2320, from: 'rain', side: 1 }, { a: 2900, b: 2990, from: 'sprinkler', side: 1 }],
  skyline: [{ a: 84, b: 170, from: 'rain', side: 1 }, { a: 770, b: 860, from: 'rain', side: 1 }, { a: 1475, b: 1560, from: 'rain', side: 1 }, { a: 2030, b: 2115, from: 'rain', side: 1 }],
  haleakala: [{ a: 80, b: 180, from: 'rain', side: 1 }, { a: 960, b: 1070, from: 'rain', side: 1 }, { a: 2205, b: 2320, from: 'spring', side: -1 }, { a: 2700, b: 2800, from: 'rain', side: 1 }],
};
const WET = .52, SOFT = 9, WIDE = 15, SPLIT = 45, MOST = 6;
const none = [], ends = new Map();
// the wet stretches that touch metres s0 to s1. on the road without an end there is one at the start and one in every 800 metres
export function pools(C, path, s0, s1) {
  const L = WHERE[C.id]; if (!L) return none; if (!path.endless) return L.filter(p => p.b > s0 && p.a < s1);
  const out = []; for (let i = max(0, floor((s0 - 900) / 800)); i * 800 < s1; i++) { const id = path.seed + ':' + i; let p = ends.get(id); if (!p) { const r = rng(path.seed + i * 7919), q = L[(i + (path.seed % L.length)) % L.length], a = i ? i * 800 + 140 + r() * 380 : 78 + r() * 14; p = { ...q, a, b: a + 85 + r() * 35 }; if (ends.size > 60) ends.clear(); ends.set(id, p); } if (p.b > s0 && p.a < s1) out.push(p); } return out;
}
// how wet the road is at metre s: the same slopes the picture has
export function level(C, path, s) { let k = C.wet; for (const p of pools(C, path, s - WIDE, s + WIDE)) { const d = max(0, p.a - s, s - p.b); k = max(k, C.wet + ((p.k || WET) - C.wet) * sst(WIDE, WIDE - SOFT, d)); } return k; }
// tells the graphics chip about the nearest ones
const o = {};
export function aim(C, path, s) {
  let n = 0; for (const p of pools(C, path, s - 50, s + 420)) { const m = Math.ceil((p.b - p.a) / SPLIT); for (let i = 0; i < m && n < MOST; i++) { path.at(p.a + (p.b - p.a) * i / m, o); const v = U.uPool.value[n]; v.x = o.x; v.y = o.z; path.at(p.a + (p.b - p.a) * (i + 1) / m, o); v.z = o.x; v.w = o.z; U.uPoolK.value[n++].set(p.k || WET, WIDE); } }
  while (n < MOST) U.uPoolK.value[n++].set(0, WIDE);
}
// where in a stretch its water comes out: metres along, metres to the side, metres up
export function taps(p) {
  const m = (p.a + p.b) / 2; switch (p.from) {
    case 'sprinkler': return [-28, -14, 0, 14, 28].map(d => ({ s: m + d, u: p.side * 6.9, h: .16 }));
    case 'hydrant': return [{ s: m - 18, u: p.side * 5.35, h: .52 }]; case 'hose': return [{ s: m - 12, u: p.side * 5.1, h: .10 }]; case 'shower': return [-9, 9].map(d => ({ s: m + d, u: p.side * 6.7, h: 2.05 })); case 'spring': return [-22, 6, 30].map(d => ({ s: m + d, u: p.side * 6.5, h: 1.25 })); default: return none; }
}
// what stands there. B: the kit of this piece of land
export function* dress(W, B, s0, s1, r) {
  const { path, C } = W, stand = (s, u, turn = 0) => { const p = path.place(s, u, 0, {}); return at(p.x, p.y, p.z, 0, -path.at(s, {}).h + turn, 0); };
  for (const p of pools(C, path, s0, s1)) { for (const t of taps(p)) { if (t.s < s0 || t.s >= s1) continue; const e = p.side, T = stand(t.s, t.u); B.at(T);
    if (p.from === 'sprinkler') { B.use(M.rubber, '#1d1f22').tube([[0, -.1, 0, .035], [0, .05, 0, .035]], 8, true); B.use(M.zinc, '#8d9498').tube([[0, .05, 0, .014], [0, .15, 0, .018]], 7, true); }
    else if (p.from === 'hydrant') { const y = '#e8b21c'; B.use(M.concrete, '#b9b4a8').box(.8, .1, .8, 0, .02, 0); B.use(M.paint, y).tube([[0, 0, 0, .17], [0, .08, 0, .17], [0, .09, 0, .12], [0, .58, 0, .12], [0, .60, 0, .15], [0, .66, 0, .15], [0, .74, 0, .09], [0, .80, 0, .035]], 14, true); B.use(M.paint, '#d9d6cc').tube([[0, .52, 0, .06], [-e * .22, .52, 0, .06]], 10, true); B.use(M.paint, y).tube([[0, .46, -.2, .05], [0, .46, .2, .05]], 10, true); }
    else if (p.from === 'hose') { B.use(M.zinc, '#9aa2a6').tube([[e * 1.5, -.2, 0, .022], [e * 1.5, .72, 0, .022], [e * 1.38, .76, 0, .020], [e * 1.36, .66, 0, .024]], 8); B.use(M.paint, '#c2392f').box(.09, .02, .09, e * 1.5, .80, 0); const g = B.use(M.rubber, '#2f8f4a'), P = [[e * 1.36, .66, 0, .018]]; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI * 4.4; P.push([e * (1.2 - .035 * i * .9) + .16 * cos(a), .05 + .012 * (i % 9), .3 * sin(a) + (i / 26) * .25, .018]); } P.push([0, .08, .1, .018]); g.tube(P, 7); B.use(M.zinc, '#c9a94a').tube([[0, .08, .1, .022], [-e * .14, .11, .08, .02]], 8); B.use(M.paint, '#3f7fc4').tube([[e * .9, 0, -1.1, .15], [e * .9, .32, -1.1, .19], [e * .9, .32, -1.1, .17], [e * .9, .04, -1.1, .13]], 14, true); }
    else if (p.from === 'shower') { B.use(M.concrete, '#c9c4b6').box(1.7, .12, 1.7, 0, .0, 0); B.use(M.concrete, '#d9d4c6').box(.24, 2.3, .24, 0, 1.15, 0); for (const k of [-1, 1]) { B.use(M.zinc, '#aeb6ba').tube([[0, 2.12, 0, .018], [0, 2.18, k * .30, .018], [0, 2.10, k * .38, .018]], 7); B.tube([[0, 2.10, k * .38, .05], [0, 2.06, k * .39, .055]], 10, true); } }
    else if (p.from === 'spring') { B.at(null); for (let i = 0; i < 9; i++) { const q = i / 9 * 6.28, d = .75 * (.4 + r()), z = .34 + .30 * r(), x = path.place(t.s + cos(q) * d * 1.3, t.u + e * (.35 + sin(q) * d * .7), max(0, 1.0 - d) * .8, {}); stone(B, x.x, x.y, x.z, z * 1.2, z, z * 1.1, r() * 6, r); } }
    B.at(null); } yield; }
}
