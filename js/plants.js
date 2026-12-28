// What grows in Hawaiʻi: how each leaf and flower is drawn on the sheet, how the plants are put together from twigs, fronds and wood, and what colours they have.
import { rng, mix, clamp, sin, cos, abs, max, min, sqrt, PI } from './common.js';
import { M } from './kit.js';
// leaves right in front of the camera let the light through; after a fall also those between the camera and the skater
export const CLEAR = { value: 0 };

// ---------- the sheet has GX x GY cells. twigs are small pictures that turn to the eye, fronds are long strips that bend (the foot of the frond is at the left edge of its cell)
export const GX = 6, GY = 6;
export const CELL = { broad: [0, 1], small: [2], needle: [3], koa: [4], koaflower: [5], ball: [6], fine: [7], daisy: [8], rape: [9], plume: [10], cosmos: [11], koapod: [12], kiawe: [13], ironwood: [14], plumeria: [15], plumerialeaf: [16], naupaka: [17], hibiscus: [18], bract: [19], gum: [20], heart: [21], pohuehue: [22], ilima: [23], silverflower: [24], coconut: [25], banana: [26], blade: [27], elephant: [28], brush: [29], buffel: [30], cook: [31], monstera: [32], straw: [33], hedge: [34], deadfrond: [35] };
// these always stand upright, whatever the wind does
export const UPRIGHT = new Set([8, 9, 10, 11, 12, 14, 20, 30]);

// what the strokes on the sheet look like, beyond those trees.js knows. x runs from the foot (0) to the tip (1), y across (-1 to 1), t is the tone, g the slant, K: petal, twig, yellow heart. BEND: how far the stroke curves
export const STROKES = /* glsl */`
else if(k==8){float w=sqrt(max(0.,1.-pow(abs(x*2.-1.),2.4)));if(abs(y)>w)discard;t+=.10*y;}
else if(k==9){float w=.80*smoothstep(0.,.10,x)*smoothstep(1.,.90,x);if(abs(y)>w)discard;t+=.16*sin(x*42.)*smoothstep(.8,.1,abs(y))-.12*smoothstep(.5,.8,abs(y));K=vec3(0.,1.,0.);}
else if(k==10){float a=atan(vQ.y,vQ.x),r=length(vQ);float f=abs(sin(a*17.+vC.z*9.));if(r>.55+.45*f)discard;t=mix(t-.25,t+.2,smoothstep(.1,.8,r));g+=vQ*.6;K=vec3(1.,0.,0.);}
else if(k==11){float q=x,w=q<.30?sqrt(max(0.,1.-pow((q-.30)/.30,2.)))*.96:.96*pow(max(0.,1.-(q-.30)/.70),.72);if(abs(y)>w||(q<.13&&abs(y)<.30*(1.-q/.13)))discard;float mid=smoothstep(.06,.02,abs(y)),v=smoothstep(.40,.5,abs(fract(q*4.5-abs(y)*1.6)-.5));t+=mid*.14-v*.05+.12*y*sign(vC.x)-.12*smoothstep(.55,1.,abs(y)/max(w,.01));g.y+=y*.7;}
else if(k==12){float a=atan(vQ.y,vQ.x)+.55*length(vQ),r=length(vQ),s=6.2832/5.,q=fract(a/s+vC.z),e=.60+.38*pow(sin(3.1416*pow(q,.62)),.6);if(r>e)discard;t+=.16-.34*smoothstep(.30,.0,q)*smoothstep(.1,.5,r);g+=vQ*.5;K=vec3(1.,0.,smoothstep(.58,.12,r));}
else if(k==13){float w=.98*pow(sin(3.1416*pow(clamp(x,0.,1.),1.55)),.62)+.10*(1.-x);if(abs(y)>w)discard;t+=smoothstep(.10,.03,abs(y))*.08+.16*y*sign(vC.x)+.10*x-.10;g.y+=y*.9;}
else if(k==14){float r=length(vec2((x-.52)*2.02,y)),nt=smoothstep(.0,.30,abs(y)-(x-.72)*1.1);if(r>.97||(x>.72&&nt<.5))discard;t+=smoothstep(.07,.02,abs(y))*.12+.10*y*sign(vC.x)-.10*smoothstep(.6,1.,r);g.y+=y*.6;}
else if(k==15){float w=.94*pow(sin(3.1416*pow(x,.62)),.80);if(abs(y)>w)discard;float v=smoothstep(.36,.5,abs(fract(x*4.-abs(y)*1.5)-.5));t+=.12*y*sign(vC.x)-v*.10-smoothstep(.07,.02,abs(y))*.08+.10*x;g.y+=y*.7;K=vec3(1.,0.,0.);}
else if(k==16){float a=atan(vQ.y,vQ.x),r=length(vQ),p=abs(cos(a*2.5+vC.z*3.));if(r>.74+.24*pow(p,.40)-.03*sin(a*23.))discard;t+=.14-.20*smoothstep(.30,.0,p)*smoothstep(.2,.6,r)-.55*smoothstep(.34,.05,r)-.06*sin(a*40.)*r;g+=vQ*.5;K=vec3(1.,0.,0.);}
else if(k==17){float a=atan(vQ.y,vQ.x),r=length(vQ),p=abs(cos(a*2.5));if(r>.93+.05*cos(a*5.))discard;t+=mix(-.45,.18,smoothstep(.0,.55,r))+.16*smoothstep(.90,1.,p);g+=vQ*.7;K=vec3(1.,0.,0.);}
else if(k==18){float w=pow(sin(3.1416*pow(x,.55)),.70)*(1.-.10*x);if(abs(y)>w)discard;float v=vn(vec2(x*2.,y*24.+vC.z*7.));t+=(v-.5)*.16+smoothstep(.12,.03,abs(y))*.10+.10*y*sign(vC.x)+.14*x-.10-.10*smoothstep(.75,1.,abs(y)/max(w,.01));g.y+=y*.9;}
else if(k==19){float q=(x-.10)/.90;if(q<0.){if(abs(y)>.035)discard;}else{float w=q<.34?sqrt(max(0.,1.-pow((q-.34)/.36,2.)))*.97:.97*pow(max(0.,1.-(q-.34)/.66),.66);if(abs(y)>w)discard;
 float c=q*5.2-abs(y)*1.25+.2,f=abs(fract(c)-.5),deep=.34+.16*h21(vec2(floor(c),sign(y)+vC.z));if(f>.33&&abs(y)>deep&&abs(y)>.10&&q>.10)discard;if(f>.40&&abs(y)>.16&&abs(y)<.25&&q<.72)discard;
 t+=smoothstep(.05,.015,abs(y))*.18+smoothstep(.06,.0,f)*.06-.10*smoothstep(.20,.36,f)+.10*y;g.y+=y*.5;}}
else if(k==20){float w=x<.07?.05:.97*pow(sin(3.1416*pow((x-.07)/.93,.70)),.42);if(abs(y)>w)discard;float c=x*15.+abs(y)*1.1+vC.z*3.,r=h21(vec2(floor(c),sign(y)*3.+7.)),f=fract(c);if(abs(y)>.14+.8*r*r&&f<.05+.16*(abs(y)-.1)&&r<.72)discard;
 t+=smoothstep(.055,.02,abs(y))*.35+(vn(vec2(x*90.+abs(y)*7.,y*2.))-.5)*.16+.10*y+(r-.5)*.10-.16*smoothstep(.88,1.,abs(y)/max(w,.01));g.y+=y*.5+(f-.5)*.35;}
else if(k==21){if(abs(y)>1.-x*.75)discard;t+=.10-.2*abs(y);}
else if(k==22){float q=y-BEND*x*x,w=.15*pow(sin(3.1416*pow(clamp(x*.94+.05,0.,1.),.42)),.8);if(abs(q)>w)discard;t+=smoothstep(.030,.010,abs(q))*.14+.12*sign(vC.x)*q/.15+.20*x-.12;g.y+=q*4.;if(vC.z>9.)K=vec3(0.,1.,0.);}
else if(k==23){if(abs(y)>.9)discard;t=.8;K=vec3(1.,0.,1.);}
else if(k==24){float p=pow(sin(3.1416*pow(x,.80)),.50),f=vn(vec2(x*70.-abs(y)*9.,vC.z*9.+sign(y)*3.));if(abs(y)>p*(.36+.64*f))discard;t+=.26*(f-.5)-.18*smoothstep(.0,.5,abs(y)-.2)+.14*y;g.y+=y;K=vec3(1.,0.,0.);}
else if(k==25){float q=y-BEND*x*x,w=.15*pow(sin(3.1416*pow(clamp(x*.94+.05,0.,1.),.42)),.8);if(abs(q)>w)discard;t+=.20*x-.1+.5*q;K=vec3(0.,1.,0.);}`;

export function strokes(P, r, spread, twigs) {
  // a stroke by its foot instead of its middle
  const S = (cell, x, y, a, len, wide, kind, tone, z, bend = 0) => P(cell, x + cos(a) * len / 2, y + sin(a) * len / 2, a, len, wide, kind, tone, z, bend), R = (a, b) => a + (b - a) * r();
  // a leaf twice feathered: a rib, side ribs in pairs, and on each a double row of tiny leaflets
  const feather = (cell, x, y, a, L, pairs, side, n, size, thin, z, curl = 0) => {
    const tone = R(.34, .60); let px = x, py = y, b = a; const step = L / (pairs + 1);
    for (let i = 0; i <= pairs; i++) { S(cell, px, py, b, step * 1.1, .014, 21, tone - .06, z); px += cos(b) * step; py += sin(b) * step; b += curl; const l = side * L * (.62 + .50 * sin(PI * (i + 1) / (pairs + 1.6)));
      for (const w of [-1, 1]) { const c = b + w * (1.05 - .25 * i / pairs) + R(-.08, .08); S(cell, px, py, c, l, .009, 21, tone, z + .002); for (let j = 0; j < n; j++) { const t = (j + .6) / n * l, X = px + cos(c) * t, Y = py + sin(c) * t, k = size * (.78 + .4 * sin(PI * (j + 1) / (n + 1))), T = clamp(tone + R(-.10, .16)); for (const q of [-1, 1]) S(cell, X, Y, c + q * 1.02, k, thin, 8, T, z + .004 + .004 * r()); } } }
  };
  // haole koa: grey-green feathers around a twig, some with white puffs; and the brown pods, in bunches
  for (const [c, n] of [[4, 6], [5, 5]]) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.3, .3), d = R(.05, .25); feather(c, cos(a) * d, sin(a) * d, a + R(-.3, .3), R(.62, .80), 5, .42, 13, .029, .0125, .1 + i / n * .7, R(-.10, .10)); } }
  for (let i = 0; i < 8; i++) { const a = r() * 6.3, d = R(.1, .62), s = R(.13, .18); P(5, cos(a) * d, sin(a) * d, r() * 6, s, s, 10, .62, .97); }
  for (let i = 0; i < 6; i++) { const x = R(-.45, .45), y = R(.35, .8), n = 5 + r() * 8 | 0; S(12, x * .4, .95, Math.atan2(y - .95, x * .6), Math.hypot(y - .95, x * .6), .02, 3, .3, .2); for (let j = 0; j < n; j++) S(12, x, y, -PI / 2 + R(-.55, .55), R(.62, .98), R(.075, .10), 9, R(.35, .85), .3 + .6 * r()); }
  for (let i = 0; i < 5; i++) feather(12, R(-.3, .3), R(.5, .8), R(-2.9, -.2), .55, 5, .40, 9, .055, .02, .1);
  // kiawe: the same, but thin and thirsty, on thorny zigzag twigs
  for (let i = 0; i < 6; i++) { let a = i / 6 * 6.283 + r(), x = 0, y = 0; for (let k = 0; k < 7; k++) { const l = .125; S(13, x, y, a, l * 1.1, .022, 3, .3, .2); x += cos(a) * l; y += sin(a) * l; a += (k % 2 ? 1 : -1) * R(.2, .6); for (const w of [-1, 1]) if (r() < .55) feather(13, x, y, a + w * R(.6, 1.3) - .15 * sin(a), R(.17, .27), 2, .85, 8, .030, .0105, .3 + .6 * r()); } }
  // ironwood: long hanging needles
  for (let i = 0; i < 9; i++) { let x = R(-.35, .35), y = R(.45, .92), a = R(-.5, .3) + (x < 0 ? PI : 0); if (x < 0) a = PI - R(-.3, .5); for (let k = 0; k < 8; k++) { S(14, x, y, a, .1, .024, 3, .3, .15); x += cos(a) * .09; y += sin(a) * .09; a += (x < 0 ? 1 : -1) * .17; for (let j = 0; j < 3; j++) { const a2 = -PI / 2 + R(-.22, .22) + x * .35; S(14, x, y, a2, min(R(.35, 1.3), y + .95 - .5 * x * x), .021, 1, R(.18, .66), .2 + .7 * r()); } } }
  // plumeria: a whorl of long leaves at the end of a thick twig, in its middle the flowers
  for (const c of [15, 16]) { for (let q = 0; q < 2; q++) { const n = q ? 7 : 11; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.15, .15) + q * .3; S(c, cos(a) * .06, sin(a) * .06, a, (q ? .62 : .90) * R(.88, 1.04), q ? .23 : .28, 0, R(.30, .55) + q * .14 + (sin(a) > 0 ? .06 : 0), .1 + q * .3 + r() * .2); } } if (c === 15) for (let i = 0; i < 17; i++) { const d = sqrt(i / 17) * .44, a = i * 2.4; P(c, cos(a) * d, sin(a) * d + .06, r() * 6, .29, .29, 12, R(.62, .86), .75 + .2 * r()); } }
  // naupaka: rosettes of fleshy spoon-shaped leaves
  for (let i = 0; i < 10; i++) { const a0 = i * 2.4, d = sqrt(i / 10) * .66, x = cos(a0) * d, y = sin(a0) * d, z = r() * .5, n = 10; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + r() * .4, q = j % 2; S(17, x, y, a, (q ? .28 : .40) * R(.9, 1.1), q ? .13 : .17, 13, R(.36, .62) + q * .12, .1 + z + q * .15 + r() * .08); } if (i % 2) for (let j = 0; j < 4; j++) P(17, x + R(-.12, .12), y + R(-.12, .12), r() * 6, .075, .075, 4, .8, .9); }
  // a hedge: broad leaves, without (34) and with (18) hibiscus flowers
  for (const c of [18, 34]) { twigs(c, 3, .4); spread(c, 120, .27, .17, 0, { R: .80, wild: 3 }); } for (const [x, y] of [[-.36, .30], [.40, .12], [-.05, -.42]]) { const a = r() * 6; P(18, x, y, a, .52, .52, 16, .66, .96); S(18, x, y, a, .26, .035, 23, .8, .99); }
  // bougainvillea: papery bracts, hardly a leaf to be seen
  twigs(19, 4, .5); spread(19, 44, .20, .12, 0, { R: .84, wild: 3 }); for (let i = 0; i < 74; i++) { const t = sqrt((i + .5) / 74) * .78, a = i * 2.4 + r(), x = cos(a) * t, y = sin(a) * t, b = r() * 6, z = .3 + .6 * r(), n = R(.50, .82); for (let j = 0; j < 3; j++) S(19, x, y, b + j * 2.094, R(.13, .17), .13, 15, n + R(-.08, .08), z + j * .005); if (i % 3 === 0) P(19, x, y, r() * 6, .035, .035, 4, .95, z + .02); }
  // gum tree: sickle leaves, hanging
  for (let i = 0; i < 9; i++) { let x = R(-.25, .25), y = R(.5, .9), a = i / 9 * PI + PI * .98; for (let k = 0; k < 7; k++) { S(20, x, y, a, .12, .02, 3, .4, .2); x = clamp(x + cos(a) * .11, -.8, .8); y += sin(a) * .11 + .03; for (let j = 0; j < 3; j++) S(20, x, y, -PI / 2 + R(-.7, .7), R(.34, .56), .34, 22, R(.28, .66), .2 + .7 * r(), R(-.6, .6)); } }
  // a wall of heart-shaped leaves
  for (let i = 0; i < 44; i++) { const t = sqrt((i + .5) / 44) * .74, a = i * 2.4 + r() * .5; S(21, cos(a) * t, sin(a) * t + .13, -PI / 2 + R(-.55, .55), R(.27, .44), R(.25, .38), 11, R(.26, .66) + .06 * sin(a), .1 + .85 * r()); }
  // pōhuehue, the beach morning glory: round leaves notched at the tip, funnels between them. ʻilima: small grey-green leaves, thin orange-gold flowers
  for (let i = 0; i < 9; i++) S(22, R(-.7, .7), R(-.6, .6), r() * 6.3, .7, .022, 3, .4, .05); for (let i = 0; i < 120; i++) { const t = sqrt((i + .5) / 120) * .84, a = i * 2.4; S(22, cos(a) * t, sin(a) * t, r() * 6.3, R(.14, .20), R(.13, .19), 14, R(.32, .66), .1 + .7 * r()); } for (let i = 0; i < 6; i++) { const t = sqrt((i + .4) / 6) * .70, a = i * 2.4 + 1; P(22, cos(a) * t, sin(a) * t, r() * 6, .17, .17, 17, .66, .95); }
  twigs(23, 5, .6); spread(23, 210, .15, .105, 0, { R: .84, wild: 3.4 }); for (let i = 0; i < 26; i++) { const t = sqrt((i + .5) / 26) * .74, a = i * 2.4 + 2; P(23, cos(a) * t, sin(a) * t, r() * 6, .15, .15, 16, .7, .95); }
  // silversword in flower: maroon daisies between silver bracts
  for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = R(.1, .6); S(24, cos(a) * d, sin(a) * d, a + R(-.6, .6), R(.22, .34), .035, 18, R(.35, .8), .1 + .5 * r()); } for (let i = 0; i < 17; i++) { const t = sqrt((i + .5) / 17) * .72, a = i * 2.4; P(24, cos(a) * t, sin(a) * t, r() * 6, .42, .40, 6, R(.25, .6), .7 + .2 * r()); }
  // ---- fronds, foot at the left
  // coconut palm: a rib and its long leaflets, slanting forward; and one that has died and hangs on
  for (const c of [25, 35]) { S(c, -1, 0, 0, 1.98, c === 25 ? .075 : .06, c === 25 ? 21 : 3, .82, .6); const n = 54; for (let i = 0; i < n; i++) { const t = .10 + .895 * i / n, l = .98 * pow(sin(PI * pow(t, .62) * .97 + .03), .55) * (c === 25 ? 1 : .8); for (const w of [-1, 1]) { if (c === 35 && r() < .25) continue; const a = w * mix(1.18, .30, pow(t, 1.4)) + R(-.05, .05) * (c === 35 ? 5 : 1), L = min(l / max(abs(sin(a)), .5), 1.05) * R(.92, 1.03); S(c, -1 + 2 * t, 0, a, L, c === 25 ? .026 : .022, c === 25 ? 8 : 3, R(.30, .62) + .10 * t, .2 + .3 * r()); } } }
  S(26, -1, 0, 0, 2, 1.94, 20, .46, .3); S(27, -1, 0, 0, 2, 1.96, 18, .50, .3); S(32, -1, 0, 0, 2, 1.94, 19, .44, .3);
  // elephant grass: a bundle of long blades from one stalk; the bristly plumes; and what dries at its foot
  for (const [c, n, k] of [[28, 13, 22], [33, 12, 25]]) for (let i = 0; i < n; i++) { const q = (i / (n - 1) - .5) * 2, a = q * .30 + R(-.05, .05); S(c, R(-1, -.86), q * .16, a, R(1.35, 1.9) * (1 - .22 * abs(q)), k === 22 ? .50 : .42, k, R(.26, .64), .1 + .8 * r(), clamp(q * .5 + R(-.35, .35), -.75, .75)); }
  for (let i = 0; i < 4; i++) { const y = (i - 1.5) * .42, e = R(.30, .52), a = (y * .8 + .02) / 1.4; S(29, -1, y * .22, a, .95 + e, .028, 21, .5, .3); const X = -1 + cos(a) * (.90 + e), Y = y * .22 + sin(a) * (.90 + e); S(29, X, Y, a + R(-.04, .04), .46, .15, 24, .60, .6); for (let j = 0; j < 3; j++) S(29, -1 + .35 * j + R(0, .3), y * .22 + .1 * y * j, a + (j % 2 ? 1 : -1) * .16, R(.6, .9), .36, 22, R(.3, .6), .2 * r(), (j % 2 ? 1 : -1) * .45); }
  // buffel grass: dry bunches with little foxtails
  for (let i = 0; i < 120; i++) { const q = R(-1, 1); S(30, q * .07, -.97, PI / 2 - q * .85 + R(-.15, .15), R(.7, 1.55), .30, i % 3 ? 25 : 22, R(.25, .8), r() * .6, clamp(-q * .7 + R(-.3, .3), -.8, .8)); } for (let i = 0; i < 24; i++) { const q = R(-1, 1), a = PI / 2 - q * .62, l = R(1.05, 1.55); S(30, q * .12, -.97, a, l, .013, 3, .7, .65); S(30, q * .12 + cos(a) * l * .98, -.97 + sin(a) * l * .98, a - q * .3, .30, .085, 24, R(.45, .8), .8); }
  // Cook pine: ropes of tight scales along a branch, all pointing forward and up
  S(31, -1, 0, 0, 1.9, .05, 3, .3, .4); for (let i = 0; i < 34; i++) { const t = i / 34; for (const w of [-1, 1]) { const a = w * mix(.95, .35, t) + R(-.10, .10), l = .98 * pow(sin(PI * (.10 + .84 * pow(t, .8))), .5); S(31, -1 + 1.86 * t, 0, a, l, .44, 22, R(.28, .60), .2 + .3 * r(), -w * .35); } }
}

// ---------- colours: leaf dark, light and at the tips; blossom dark and light; wood (or whatever is dry). shine: how strongly it mirrors the sky. a kind may come in several colours
const col = (leaf, bloom, bark, shine = 0) => ({ leaf, bloom, bark, shine });
export const COLOURS = {
  haolekoa: { a: col(['#263a1a', '#527234', '#889c54'], ['#d9d6bc', '#fffdf0'], '#4c3220') },
  elephant: { a: col(['#2b3f16', '#5b7a27', '#9aa646'], ['#86705e', '#d6c09a'], '#b3955a') },
  kiawe: { a: col(['#28341a', '#52642e', '#76823f'], ['#d8c878', '#efe2a0'], '#5a4838') },
  ironwood: { a: col(['#23301f', '#4c6040', '#7a8a5e'], ['#8a6a4c', '#b08a60'], '#6a5748') },
  coconut: { a: col(['#24380f', '#557a20', '#a0a83c'], ['#d8c878', '#efe2a0'], '#a07a48', .5) },
  cookpine: { a: col(['#142416', '#2f4d2a', '#54703c'], ['#8a6a4c', '#b08a60'], '#5e4c40') },
  monkeypod: { a: col(['#1c3012', '#416424', '#789038'], ['#e88aa0', '#ffd0d8'], '#5a4a3e') },
  plumeria: { white: col(['#1f3a16', '#46702a', '#86a046'], ['#f3e6c4', '#ffffff'], '#8c8478', .3), pink: col(['#1f3a16', '#46702a', '#86a046'], ['#c9355e', '#ff9ab0'], '#8c8478', .3) },
  naupaka: { a: col(['#26480f', '#558424', '#8eb044'], ['#e8e4d8', '#ffffff'], '#8a7a60', .5) },
  hibiscus: { red: col(['#16300f', '#32601e', '#6a8a34'], ['#8f0c12', '#ee2c22'], '#6a5040', .4), yellow: col(['#16300f', '#32601e', '#6a8a34'], ['#d98a12', '#ffdf3a'], '#6a5040', .4), pink: col(['#16300f', '#32601e', '#6a8a34'], ['#c93c6c', '#ff9cb8'], '#6a5040', .4) },
  bougainvillea: { magenta: col(['#24401a', '#4a7028', '#80963c'], ['#a01060', '#f03c9c'], '#6a5040'), orange: col(['#24401a', '#4a7028', '#80963c'], ['#c8401c', '#ff9050'], '#6a5040'), purple: col(['#24401a', '#4a7028', '#80963c'], ['#6a1c90', '#c060e0'], '#6a5040') },
  ti: { red: col(['#4a0a1c', '#90163a', '#d84a5c'], ['#e8c0d0', '#ffffff'], '#7a6a58', .6), green: col(['#1c4012', '#3f7a22', '#86b03c'], ['#e8c0d0', '#ffffff'], '#7a6a58', .6) },
  banana: { a: col(['#2c5014', '#64962a', '#aac048'], ['#c8b030', '#f0dc60'], '#a07c4c', .4) },
  monstera: { a: col(['#12301a', '#2a5c28', '#5c8a38'], ['#e8e4d8', '#ffffff'], '#6a5a40', .6) },
  heartvine: { a: col(['#16300f', '#33601f', '#64882f'], ['#e8e4d8', '#ffffff'], '#6a5a40', .5) },
  eucalyptus: { a: col(['#22331f', '#4a6440', '#7f9060'], ['#e8e4d8', '#ffffff'], '#8a6a50') },
  albizia: { a: col(['#20360f', '#4a7022', '#8aa23c'], ['#e8e4c8', '#ffffff'], '#8f8878') },
  buffel: { a: col(['#3e3618', '#7c6a30', '#a89050'], ['#7e6038', '#c4a46c'], '#a08448') },
  ilima: { a: col(['#2a3a1c', '#526a3a', '#7e9058'], ['#e08a10', '#ffc832'], '#7a6850') },
  pohuehue: { a: col(['#1f4014', '#4a7a26', '#8aa83c'], ['#a8327c', '#ee86c4'], '#7a4a3c', .4) },
  silversword: { a: col(['#46585a', '#7f948e', '#c6d6d0'], ['#30030d', '#6c1428'], '#8a8478', 1) },
  cratershrub: { a: col(['#2c3824', '#56663f', '#848f62'], ['#a08a34', '#d8bc58'], '#5a4438') },
};
COLOURS.silverbloom = COLOURS.silversword;

// ---------- how they grow. every one stands on the point 0 with its TALL height. H: the helpers of trees.js
// cards: twigs that turn to the eye. fronds: strips that bend: foot x y z, length, width, way it points, how steeply it starts, how far it bends over (all angles in radians), cell, and { roll, fold: how far the sides are raised, ao, tint, face: 1 always turns its broad side to the eye, lift: how much the wind moves it, loyal: 1 is never left out far away }
// thin: wood that is only drawn for plants near the road
export const GROW = H => {
  const { grow, puff, limb, bough, F } = H, twig = (T, P, id = M.bark, sides = 4) => T.thin.use(id, T.bark).tube(P, sides), R = (r, a, b) => a + (b - a) * r();
  const card = (T, r, x, y, z, size, out, open, cell, tint = 0) => T.cards.push([x, y, z, size, out[0], out[1], out[2], open, cell, tint]);
  const hedge = (cells, size, o = {}) => (T, r) => { const n = o.n || 6; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), d = i ? .50 + .32 * r() : 0, s = (i ? .60 + .2 * r() : .80) * (o.s || 1); puff(T, r, cos(a) * d, .40 + .30 * r(), sin(a) * d, s, s * .74, s, o.m || 15, size, cells, { half: 1, tint: r() * .5 }); } };
  const rosette = (T, r, x, y, z, n, len, wide, cell, o) => { for (let i = 0; i < n; i++) { const t = i / n; F(T, x, y + t * len * .25, z, len * R(r, .85, 1.1), wide, i * 2.4 + r() * .4, mix(o.low ?? .1, o.high ?? 1.3, t), mix(o.bend ?? 1.1, .35, t), cell, { fold: .35, ao: mix(.55, 1, t), tint: mix(0, .5, t) + r() * .3, roll: R(r, -.3, .3), lift: .3, ...o }); } };
  return {
    haolekoa: grow(4, 6, '#7d7062', (T, r) => { // many thin stems from one foot, bare below, feathery above
      const n = 4 + r() * 4 | 0; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), d = R(r, .35, 1.25), h = i ? R(r, 2.1, 3.5) : 3.6, E = [cos(a) * d, h, sin(a) * d], P = bough(r, [cos(a) * .10, -.2, sin(a) * .10], E, .036, .012, 5, .07); (i < 3 ? limb : twig)(T, P, M.bark, 4);
        for (let j = 0; j < 4; j++) { const q = P[2 + j] || E, b = a + (r() - .5) * 3.2, k = R(r, .35, .85), e = [q[0] + cos(b) * k, q[1] + R(r, .05, .5), q[2] + sin(b) * k]; if (j < 3) twig(T, [[q[0], q[1], q[2], .012], [...e, .006]], M.bark, 3); puff(T, r, e[0], e[1], e[2], .46, .30, .46, 6, .92, r() < .25 ? CELL.koaflower : CELL.koa, { tint: r() * .4, airy: 1 }); if (r() < .42) card(T, r, e[0] + (r() - .5) * .3, e[1] - .32, e[2] + (r() - .5) * .3, R(r, .55, .8), [cos(b) * .6, .5, sin(b) * .6], .85, 12); } } }),
    elephant: grow(3, 6, '#b3955a', (T, r) => { // a clump of canes, taller than a person; long blades arching out, plumes above, straw below
      for (let i = 0; i < 13; i++) { const a = i * 2.4 + r() * .6, d = R(r, .05, .42), t = i / 13; F(T, cos(a) * d, -.05, sin(a) * d, R(r, 2.3, 3.1), R(r, .85, 1.15), a, R(r, 1.22, 1.5), mix(1.55, .7, t) * R(r, .8, 1.2), 28, { ao: mix(.6, .85, t), tint: r() * .5, face: .7, lift: 1 }); }
      for (let i = 0; i < 11; i++) { const a = i * 2.4 + r(), d = R(r, .1, .5), y = R(r, .7, 1.5); F(T, cos(a) * d, y, sin(a) * d, R(r, 1.3, 1.9), R(r, .75, 1.0), a, R(r, 1.0, 1.4), R(r, 1.2, 2.0), 28, { ao: 1, tint: .15 + r() * .6, face: .7, lift: 1.2 }); }
      for (let i = 0; i < 3; i++) { const a = i * 2.4 + r(), d = R(r, .05, .35); F(T, cos(a) * d, .2, sin(a) * d, R(r, 2.4, 3.2), R(r, .75, 1.0), a, R(r, 1.38, 1.54), R(r, .15, .5), 29, { ao: 1, tint: .3 + r() * .4, face: .85, lift: 1.1 }); }
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), d = R(r, .15, .5); F(T, cos(a) * d, -.05, sin(a) * d, R(r, .9, 1.6), R(r, .7, 1.0), a, R(r, .8, 1.35), R(r, 1.0, 2.0), 33, { ao: .8, tint: r(), face: .6, lift: .5 }); } }),
    kiawe: grow(6, 4, '#5a4838', (T, r) => { // crooked and thorny; the crown spreads like a torn umbrella
      const n = 3, L = (r() - .5) * 1.2; limb(T, bough(r, [0, -.4, 0], [L, 1.1, .3 * L], .26, .19, 4, .16)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), d = R(r, 2.0, 3.4), E = [L + cos(a) * d, R(r, 3.5, 4.3), sin(a) * d], P = bough(r, [L, 1.0, .3 * L], E, .16, .05, 7, .26); limb(T, P);
        for (let j = 0; j < 6; j++) { const q = P[2 + j % 6], b = a + (r() - .5) * 3.4, k = R(r, .8, 1.9), e = [q[0] + cos(b) * k, q[1] + R(r, .3, 1.1), q[2] + sin(b) * k]; twig(T, bough(r, q, e, .045, .012, 4, .28)); puff(T, r, e[0], e[1], e[2], 1.15, .30, 1.15, 12, 1.0, [13, 4, 13], { tint: r() * .5, airy: 1 }); } } }),
    ironwood: grow(14, 4, '#6a5748', (T, r, k) => { // tall and soft, needles hanging like hair
      const lean = (r() - .5) * 1.6, P = []; for (let i = 0; i <= 9; i++) { const t = i / 9; P.push([lean * t * t + .25 * sin(t * 6 + k), -.4 + 13.6 * t, .25 * cos(t * 5 + k * 2) * t, mix(.26, .03, t)]); } limb(T, P);
      for (let i = 0; i < 24; i++) { const t = .20 + .78 * i / 23, q = P[min(9, Math.round(t * 9))], a = i * 2.4 + r(), d = mix(3.0, .5, pow(t, 1.5)) * R(r, .6, 1.1), E = [q[0] + cos(a) * d, mix(-.4, 13.2, t) + d * R(r, .25, .6), q[2] + sin(a) * d]; (i % 2 ? limb : twig)(T, bough(r, [q[0], mix(-.4, 13.2, t), q[2]], E, .06, .014, 4, .10), M.bark, 4);
        const m = 7; for (let j = 0; j < m; j++) { const f = .35 + .75 * j / m, x = mix(q[0], E[0], f), z = mix(q[2], E[2], f), y = mix(mix(-.4, 13.2, t), E[1], f); card(T, r, x + (r() - .5) * 1.1, y - .2 + (r() - .5) * .9, z + (r() - .5) * 1.1, R(r, 1.1, 1.9), [cos(a) * .8, .35 + .5 * t, sin(a) * .8], mix(.45, 1, f) * mix(.75, 1, t), 14, r() * .8); } } }),
    coconut: grow(10, 5, '#96897a', (T, r, k) => { // a ringed trunk that bends up into the light, a big head of drooping fronds, and the nuts
      const lean = R(r, .6, 2.6), H = 9, P = []; for (let i = 0; i <= 12; i++) { const t = i / 12; P.push([lean * (1 - pow(1 - t, 1.9)), -.4 + H * t, .3 * sin(t * 3 + k) * t, mix(.155, .10, t) + (t < .1 ? .10 * (1 - t / .1) : 0)]); } T.wood.use(M.concrete, T.bark).tube(P, 8); for (let i = 1; i < 26; i++) { const t = i / 26 * 12, j = t | 0, f = t - j, A = P[j], B = P[min(12, j + 1)], q = m => mix(A[m], B[m], f), w = q(3) * 1.07; T.thin.use(M.concrete, '#6c6256').tube([[q(0), q(1) - .02, q(2), w], [q(0), q(1) + .02, q(2), w]], 7); }
      const e = P[12], n = 24; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = i * 2.4 + R(r, -.2, .2); F(T, e[0] + cos(a) * .10, e[1] + .05 + t * .35, e[2] + sin(a) * .10, mix(4.2, 3.4, t) * R(r, .92, 1.1), R(r, 1.45, 1.75), a, mix(-.35, 1.35, pow(t, .9)), mix(.85, 1.25, t) * R(r, .8, 1.15), 25, { fold: -.45, ao: mix(.62, 1, t), tint: (t < .15 ? .7 : .1) + r() * .3, roll: R(r, -.25, .25), lift: .8, loyal: 1 }); }
      for (let i = 0; i < 3; i++) F(T, e[0], e[1], e[2], R(r, 2.2, 3.0), .9, r() * 6.3, R(r, -.7, -.45), .75, 35, { ao: .7, tint: r(), lift: .6, loyal: 1 });
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + k, d = R(r, .20, .32), s = R(r, .11, .15); T.wood.use(M.paint, i % 3 ? '#6f8a2c' : '#b08a3c').tube([[e[0] + cos(a) * d, e[1] - .34 - s - .12 * (i % 3), e[2] + sin(a) * d, s * .3], [e[0] + cos(a) * d, e[1] - .34 - .12 * (i % 3), e[2] + sin(a) * d, s], [e[0] + cos(a) * d, e[1] - .34 + s * 1.2 - .12 * (i % 3), e[2] + sin(a) * d, s * .25]], 6); } }),
    cookpine: grow(18, 4, '#6a5a50', (T, r) => { // a green column, tier above tier, leaning a little as they do
      const lean = R(r, .5, 1.6), H = 17.4, P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([lean * pow(t, 1.4), -.4 + H * t, 0, mix(.27, .03, t)]); } limb(T, P);
      const n = 36; for (let i = 0; i < n; i++) { const t = .10 + .895 * i / (n - 1), y = -.4 + H * t, x = lean * pow(t, 1.4), m = 6, l = (t < .2 ? mix(1.3, 2.0, (t - .1) / .1) : mix(2.0, .5, pow((t - .2) / .8, 1.6))) * R(r, .78, 1.15), a0 = r() * 6; for (let j = 0; j < m; j++) { const a = a0 + j / m * 6.283 + R(r, -.2, .2); F(T, x, y, 0, l * R(r, .9, 1.15), R(r, .8, 1.1), a, R(r, -.28, .02) + t * .35, -R(r, .5, 1.0), 31, { fold: .30, ao: mix(.70, 1, t), tint: r() * .4, lift: .25, loyal: .25 }); } } }),
    monkeypod: grow(13, 3, '#5a4a3e', (T, r) => { // a huge flat umbrella on limbs like arms
      const W = 11; limb(T, bough(r, [0, -.5, 0], [.2, 2.9, .1], .58, .46, 4, .04)); const n = 7; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(r, -.25, .25), d = W * R(r, .58, .78), E = [cos(a) * d, R(r, 8.6, 10), sin(a) * d], P = bough(r, [.2, 2.7, .1], E, .30, .08, 7, .09); limb(T, P); for (let j = 0; j < 4; j++) { const q = P[3 + j], b = a + (j % 2 ? 1 : -1) * R(r, .5, 1.1), k = R(r, 1.6, 3.2); limb(T, bough(r, q, [q[0] + cos(b) * k, q[1] + R(r, 1.0, 2.2), q[2] + sin(b) * k], .09, .025, 4, .12)); } }
      const m = 260; for (let i = 0; i < m; i++) { const f = sqrt((i + .5) / m), a = i * 2.39996, low = i % 5 === 4, y = 9.6 + 2.6 * sqrt(max(0, 1 - f * f)) + .5 * sin(a * 3 + f * 9) - (low ? 1.0 : 0), d = f * W * (1 + .06 * sin(a * 5)); card(T, r, cos(a) * d, y, sin(a) * d, R(r, 2.1, 2.9), [cos(a) * f * .9, low ? -.2 : 1 - .5 * f, sin(a) * f * .9], low ? .35 : R(r, .75, 1), 2, r() * .6); } }),
    plumeria: grow(4.5, 5, '#8c8478', (T, r) => { // thick blunt branches that fork again and again, and at every end a whorl
      const fork = (q, a, up, l, w, deep) => { const E = [q[0] + cos(a) * cos(up) * l, q[1] + sin(up) * l, q[2] + sin(a) * cos(up) * l]; (deep < 2 ? limb : twig)(T, bough(r, q, E, w, w * .78, 3, .10), M.bark, 6); if (deep === 3 || deep === 2 && r() < .15) { const o = [cos(a) * .6, .8, sin(a) * .6], c = r() < .55 ? 15 : 16; card(T, r, E[0], E[1] + .06, E[2], R(r, .95, 1.2), o, R(r, .8, 1), c, r() * .4); card(T, r, E[0] - o[0] * .2, E[1] - .12, E[2] - o[2] * .2, R(r, .9, 1.1), o, .5, 16, r() * .3); return; } const n = deep ? 2 + (r() < .55) : 3, b = r() * 6; for (let i = 0; i < n; i++) fork(E, deep ? a + (i - (n - 1) / 2) * 1.15 + R(r, -.25, .25) : b + i * 2.1, clamp(up * .72 + R(r, -.12, .3), .35, 1.3), l * R(r, .72, .9), w * .72, deep + 1); };
      fork([0, -.3, 0], r() * 6, 1.45, 1.35, .15, 0); }),
    naupaka: grow(1.35, 4, '#8a7a60', hedge(CELL.naupaka, .58, { m: 17 })),
    hibiscus: grow(1.35, 4, '#6a5040', hedge([18, 34, 34], .52)),
    bougainvillea: grow(1.5, 4, '#6a5040', (T, r) => { hedge([19, 19, 19, 19, 34], .55, { n: 6 })(T, r); for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), d = .55, k = R(r, .5, .95); for (let j = 0; j < 4; j++) { const t = (j + 1) / 4; card(T, r, cos(a) * (d + k * t), .85 + .75 * t - .85 * t * t, sin(a) * (d + k * t), mix(.42, .26, t), [cos(a), .6, sin(a)], 1, 19, r() * .4); } } }),
    ti: grow(1.6, 5, '#7a6a58', (T, r) => { const n = 4 + r() * 3 | 0; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), d = i ? R(r, .2, .5) : 0, h = R(r, .35, 1.2), x = cos(a) * d, z = sin(a) * d; twig(T, [[x * .6, -.1, z * .6, .022], [x, h, z, .016]], M.bark, 5); rosette(T, r, x, h - .12, z, 13, .56, .135, 27, { low: -.1, high: 1.4, bend: 1.2 }); } }),
    banana: grow(4, 4, '#7c8a48', (T, r) => { const n = 3 + r() * 2 | 0; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), d = i ? R(r, .5, .95) : 0, h = i ? R(r, 1.1, 2.0) : 2.3, x = cos(a) * d, z = sin(a) * d, m = i ? 7 : 9; T.wood.use(M.bark, T.bark).tube([[x * .8, -.2, z * .8, .15], [x * .9, h * .5, z * .9, .12], [x, h, z, .075]], 7); for (let j = 0; j < m; j++) { const t = j / (m - 1); F(T, x, h - .1 + .1 * t, z, R(r, 1.7, 2.2) * mix(.8, 1, h / 2.3), R(r, .50, .62), j * 2.4 + a, mix(.35, 1.42, t), mix(1.5, .5, t) * R(r, .8, 1.1), 26, { fold: -.22, ao: mix(.6, 1, t), tint: mix(.15, .5, t) + r() * .25, roll: R(r, -.35, .35), lift: .8, loyal: .8 }); } for (let j = 0; j < 3; j++) F(T, x, h - .2, z, R(r, 1.0, 1.4), .3, r() * 6.3, -.9, .55, 35, { ao: .6, tint: r(), loyal: .4 }); } }),
    monstera: grow(1.2, 4, '#4a5a30', (T, r) => { for (let i = 0; i < 22; i++) { const a = i * 2.4 + r() * .5, t = i / 22, d = mix(.75, .1, t) * R(r, .8, 1.1), h = mix(.15, .85, t); if (i % 2) twig(T, [[cos(a) * d * .3, -.05, sin(a) * d * .3, .012], [cos(a) * d, h, sin(a) * d, .008]], M.paint, 3); F(T, cos(a) * d, h, sin(a) * d, R(r, .55, .80), R(r, .55, .75), a, R(r, .15, .7), R(r, .9, 1.5), 32, { fold: .12, ao: mix(.6, 1, t), tint: r() * .6, roll: R(r, -.3, .3), lift: .3, loyal: .3 }); } }),
    heartvine: grow(1.5, 4, '#4a5a30', hedge(CELL.heart, .85, { m: 13, s: 1.1 })),
    eucalyptus: grow(18, 4, '#cdbca8', (T, r, k) => { // a pale smooth pole, a fork high up, and loose heads of hanging leaves
      const lean = (r() - .5) * 1.8, P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([lean * t + .16 * sin(t * 5 + k), -.4 + 12.4 * t, .2 * sin(t * 4 + k * 2), mix(.36, .17, t) + (t === 0 ? .1 : 0)]); } T.wood.use(M.concrete, T.bark).tube(P, 9); for (let i = 0; i < 7; i++) { const t = r() * .8, q = P[t * 8 | 0], h = R(r, .5, 1.3); T.thin.use(M.bark, '#8a5e44').tube([[q[0] + .02, q[1] + .3, q[2] + .02, q[3] * .98], [q[0] + .02, q[1] + .3 + h, q[2], q[3] * .99]], 7); }
      for (let i = 0; i < 9; i++) { const t = i / 8, q = P[5 + min(3, t * 4 | 0)], a = i * 2.4 + r() * .6, d = mix(3.0, 1.2, t) * R(r, .7, 1.1), E = [q[0] + cos(a) * d, mix(11, 17, t) + R(r, -.5, .5), q[2] + sin(a) * d]; T.wood.use(M.concrete, T.bark).tube(bough(r, q, E, .10, .03, 5, .10), 5); for (let c = 0; c < 2; c++) { const s = R(r, 1.0, 1.5); puff(T, r, E[0] + (r() - .5) * 1.6, E[1] - c * 1.0 + .3, E[2] + (r() - .5) * 1.6, s * 1.15, s * .72, s * 1.15, 11, 1.7, CELL.gum, { tint: r() * .5, airy: 1 }); } } }),
    albizia: grow(20, 3, '#a29a8a', (T, r) => { // the giant of the gulches: pale forks, and flat clouds of feathery leaves one above another
      limb(T, bough(r, [0, -.6, 0], [.4, 6, .2], .52, .36, 4, .05), M.concrete); const n = 6; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(r, -.3, .3), d = R(r, 4.0, 6.5), y = 13 + 5.6 * i / 5, E = [cos(a) * d * (22 - y) / 6, y, sin(a) * d * (22 - y) / 6], P = bough(r, [.4, 5.8, .2], E, .24, .06, 7, .10); limb(T, P, M.concrete); for (let j = 0; j < 4; j++) { const q = P[4 + min(3, j)], b = a + (j - 1.5) * .9, k = j === 3 ? 0 : R(r, 1.4, 3.2), e = [q[0] + cos(b) * k, q[1] + R(r, .6, 1.5), q[2] + sin(b) * k]; if (k) limb(T, bough(r, q, e, .07, .02, 3, .12), M.concrete); puff(T, r, e[0], e[1], e[2], 3.0, .42, 3.0, 15, 2.0, [4], { tint: r() * .5, airy: 1 }); } } }),
    buffel: grow(.75, 5, '#d0b06a', (T, r) => { for (let i = 0; i < 4; i++) { const a = r() * 6.3, d = i * .11; card(T, r, cos(a) * d, .39, sin(a) * d, R(r, .76, .9), [0, 1, 0], .95, 30, r()); } }),
    ilima: grow(.35, 4, '#7a6850', (T, r) => { T.hug = 1; for (let i = 0; i < 16; i++) { const a = i * 2.4, d = sqrt(i / 16) * .75; card(T, r, cos(a) * d, .12 + .10 * r(), sin(a) * d, R(r, .34, .46), [cos(a) * d * .7, 1, sin(a) * d * .7], R(r, .7, 1), 23, r() * .6); } }),
    pohuehue: grow(.3, 4, '#7a4a3c', (T, r) => { T.hug = 1; for (let i = 0; i < 7; i++) { const a = i * .9 + r() * .5; F(T, cos(a) * R(r, -.2, .5), R(r, .05, .12), sin(a) * R(r, -.2, .5), R(r, .9, 1.4), R(r, .8, 1.1), a, R(r, .02, .16), R(r, .06, .25), 22, { ao: 1, tint: r() * .5, lift: .1, loyal: .5 }); } for (let i = 0; i < 9; i++) { const a = i * 2.4, d = sqrt(i / 9) * 1.0; card(T, r, cos(a) * d, .13, sin(a) * d, R(r, .30, .42), [0, 1, 0], .9, 22, r() * .5); } }),
    silversword: grow(.6, 5, '#8a8478', (T, r, k) => { sword(T, r, k === 4); }),
    silverbloom: grow(.6, 3, '#8a8478', (T, r) => sword(T, r, true)),
    cratershrub: grow(.8, 4, '#5a4438', (T, r) => { hedge([2], .34, { n: 5, m: 13, s: .62 })(T, r); for (let i = 0; i < 5; i++) { const a = r() * 6.3; twig(T, bough(r, [0, -.1, 0], [cos(a) * .45, .45, sin(a) * .45], .02, .008, 3, .3), M.bark, 3); } }),
  };
  // ʻāhinahina: a ball of narrow silver swords; once in its life it sends up a stalk full of flowers, and dies
  function sword(T, r, bloom) {
    const n = 150; for (let i = 0; i < n; i++) { const t = (i + .5) / n, up = Math.asin(mix(-.50, 1, t)), a = i * 2.39996; F(T, cos(a) * .03 * cos(up), .27 + .03 * sin(up), sin(a) * .03 * cos(up), R(r, .27, .34), .029, a + R(r, -.1, .1), up + R(r, -.08, .08) - .25 * cos(up), -.55 * cos(up), 27, { fold: .4, ao: mix(.42, 1, t), tint: r() * .9, face: .75, lift: .04, loyal: .15 }); }
    if (!bloom) return; const h = R(r, 1.15, 1.7); T.wood.use(M.paint, '#8d9a86').tube([[0, .2, 0, .035], [.02, h * .6, 0, .028], [.03, h, .01, .012]], 6); const m = 46; for (let i = 0; i < m; i++) { const t = i / (m - 1), a = i * 2.4, d = .135 * pow(sin(PI * (.12 + .84 * t)), .7); T.cards.push([cos(a) * d + .02, mix(.55, h, t), sin(a) * d, R(r, .20, .27), cos(a), .45, sin(a), 1, 24, r() * .6]); }
  }
};
const { pow } = Math;
// how thick the trunk is that stops a fall, for one metre of height
export const TRUNK = { kiawe: .045, ironwood: .02, coconut: .018, cookpine: .016, monkeypod: .045, plumeria: .035, eucalyptus: .021, albizia: .027, banana: .035 };
