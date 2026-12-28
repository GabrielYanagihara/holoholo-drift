// What drives on the road and what lies on it.
import { THREE, U, COMMON_F, FLAT_V, mat, paint, ink, shadowMat, hex, sin, cos, clamp, PI } from './common.js';
import { EL0, EL1 } from './sky.js';
import { KINDS } from './game.js';
import { LIT, sunny, caster, castMat } from './light.js';
import { Kit } from './kit.js';
import { hurdles, lookOf, under, cargo, LOADS, Flock } from './props.js';
// ---------- traffic: hatch, coupe and wagon are freely licensed (CC0) models from mint.gg; the lifted pickup, the open 4x4, the old pickup and the army truck were made for this game (art-src/traffic). see cars/. the sky they mirror is the real one above the road
const SHOP = {}, CARS_ = new URL('../cars/', import.meta.url).href;
export async function vehicles(tell) {
  let n = 0; const T = new THREE.TextureLoader(), again = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 600)); } };
  await Promise.all(KINDS.map(async ({ n: k }) => {
    const [d, map] = await Promise.all([again(async () => { const r = await fetch(CARS_ + k + '.json'); if (!r.ok) throw Error(r.status); return r.json(); }), again(() => T.loadAsync(CARS_ + k + '.webp').catch(() => { throw Error('picture ' + k); }))]); map.flipY = false; map.anisotropy = 8; map.colorSpace = THREE.NoColorSpace;
    const g = new THREE.BufferGeometry(), F = (a, c, s) => new THREE.BufferAttribute(Float32Array.from(a, x => x * s), c); g.setAttribute('position', F(d.p, 3, 1e-3)); g.setAttribute('normal', F(d.n, 3, 1 / 127)); g.setAttribute('uv', F(d.uv, 2, 1 / 8192)); g.setAttribute('aHub', F(d.w, 1, 1)); g.setIndex(d.i); SHOP[k] = { g, map, d, hubs: d.wheels.map(w => new THREE.Vector3(...w)) }; tell?.(++n / KINDS.length);
  }));
}
const CAR_V = /* glsl */`
attribute float aHub;uniform vec3 uHub[4];uniform float uSpin,uGrow,uDot,uNod;varying vec3 vP,vW,vN,vNo;varying vec2 vUv;varying float vHub;
#ifdef FLAT
${FLAT_V.replace('varying vec3 vW;', '')}
#endif
void main(){vec3 p=position,n=normal;vUv=uv;vP=p;vNo=n;vHub=aHub;if(aHub>.5){vec3 h=uHub[int(aHub)-1];float c=cos(uSpin),s=sin(uSpin);mat2 r=mat2(c,s,-s,c);p.yz=r*(p.yz-h.xy)+h.xy;n.yz=r*n.yz;}else p.y+=uNod*p.z;
 vec4 w=modelMatrix*vec4(p,1.);vN=normalize(mat3(modelMatrix)*n);{float d=length(w.xyz-cameraPosition);w.xyz+=vN*step(1e-6,uGrow)*max(uGrow*clamp(d*.22,.4,4.),uDot*.62*min(d,40.));}
#ifdef FLAT
 gl_Position=flatten(w.xyz);
#else
 vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);
#endif
}`;
const CAR_F = COMMON_F + LIT + /* glsl */`
varying vec3 vP,vW,vN,vNo;varying vec2 vUv;varying float vHub;uniform float uGrow,uGone,uStop,uDark;uniform vec3 uTint,uSize;uniform vec4 uLamp;uniform sampler2D uMap,uSkyT;
vec3 above(vec3 d,float blur){vec2 q=vec2(atan(d.x,-d.z)/6.2831853,clamp((degrees(asin(clamp(d.y,-1.,1.)))-(${EL0.toFixed(1)}))/${(EL1 - EL0).toFixed(1)},.01,.99));return textureLod(uSkyT,q,blur).rgb;}
void main(){clipAt(vW);float ga=there(uGone);if(ga<.02)discard;vec4 tx=texture2D(uMap,vUv);vec3 n=normalize(vN),v=normalize(cameraPosition-vW),b=tx.rgb;float gl=max(0.,tx.a*1.3351-.3351),hi=max(b.r,max(b.g,b.b)),lo=min(b.r,min(b.g,b.b));
 // paint of another colour: on the white coupe everywhere the panels are, on the red one wherever it is red. lamps keep theirs
 float lamp;if(uLamp.y>0.){vec2 q=abs(vec2(abs(vP.x)-(uLamp.x+uLamp.y)*.5,vP.y-(uLamp.z+uLamp.w)*.5))-vec2(uLamp.y-uLamp.x,uLamp.w-uLamp.z)*.5+.03;float e=length(max(q,0.))+min(max(q.x,q.y),0.)-.03,w=fwidth(e)+1e-4,on=step(uSize.z*LAMPZ,vP.z)*smoothstep(.35,.55,normalize(vNo).z);lamp=(1.-smoothstep(-w,w,e))*on;float rim=(1.-smoothstep(-w,w,e-.016))*on;b=mix(b,vec3(.12,.13,.17),rim);b=mix(b,mix(vec3(.70,.09,.10),vec3(.93,.45,.16),smoothstep(-w,w,(uLamp.w-uLamp.z)*.22-(vP.y-uLamp.z))),lamp);}
 else lamp=smoothstep(.30,.50,b.r-max(b.g,b.b)*1.05)*step(uSize.z*TAILZ,vP.z)*step(uSize.x*.24,abs(vP.x))*step(uSize.y*.24,vP.y);
#if TINT==1
 b=mix(b,uTint*lo*1.04,smoothstep(PALE,PALE+.17,lo)*(1.-smoothstep(.12,.22,hi-lo))*(1.-lamp)*step(vHub,.5));
#elif TINT==2
 b=mix(b,uTint*hi*1.02,smoothstep(.16,.34,hi-lo)*(1.-lamp));
#endif
 float glass=smoothstep(.62,.80,gl)*smoothstep(.62,.40,hi),clear=0.;
#ifdef DARKGLASS
 glass=max(glass,smoothstep(.30,.42,gl)*smoothstep(.40,.26,hi)*step(uSize.y*.48,vP.y)*step(vHub,.5));
#endif
#if TINT==2
 // its panes are painted a pale grey: above the waist line everything without colour is glass
 {float pane=smoothstep(uSize.y*.50,uSize.y*.53,vP.y)*(1.-smoothstep(.11,.17,hi-lo))*smoothstep(.36,.46,hi)*(1.-smoothstep(.80,.88,hi));glass=max(glass,pane);b=mix(b,b*.45,pane);}
#endif
 b=mix(b,vec3(.10,.16,.24)+b*.25,glass);
#ifdef HULL
 b=mix(b,vec3(.05),smoothstep(-.05,-.22,dot(n,v)));   // the inside of a panel, seen through a wheel arch
#endif
 float nv=abs(dot(n,v)),k=dapple(vW+n*.07)*smoothstep(-.02,.10,dot(n,uSun));vec3 c=film(lit(lin(b*mix(1.,.9,step(.8,hi))),n,k,mix(.30,1.,smoothstep(.05,.62,vP.y))*mix(.6,1.,smoothstep(-.8,.3,n.y))));
 vec3 r=reflect(-v,n);float fr=.04+.96*pow(max(0.,1.-nv),4.);vec3 env=r.y>-.05?above(r,4.4-2.6*glass):mix(uShade*.55,uHaze*.6,.4);float shine=mix(.12,1.,smoothstep(.25,.60,gl));   // sun-worn paint and black plastic: only a breath of the sky lies on them, the panes mirror it
 c=mix(c,env,clamp((fr*.42+.04)*shine*(1.-glass)+glass*(.26+.56*fr),0.,.86));float s=max(dot(r,uSun),0.);c+=uLight*(smoothstep(.990,.9985,s)*1.1+pow(s,60.)*.22)*shine*k;
 c+=vec3(1.,.16,.10)*lamp*(.12+uStop*.75)+uLight*clear*.22+uDark*(vec3(1.7,1.5,1.2)*clear+vec3(1.,.10,.06)*lamp*.9);
 if(uGrow>0.)c=b*uShade*.34;gl_FragColor=vec4(haze(c,vW),ga);}`;
// where the brake lamps sit: across from, to, up from, to, in metres. who is not here has them in its picture
const LAMPS = { hatch: [.46, .76, .66, .88], coupe: [.42, .74, .66, .80] };
// TINT 1: a white car takes the colour everywhere the panels are. 2: a red one wherever it is red
const TINT = { coupe: 1, hatch: 2, taco: 1, jeep: 1 }, PAINTS = { coupe: ['#fff6e4', '#f3c25c', '#86c7d6', '#ef8b78'], hatch: ['#e2524e', '#f0b23e', '#3f86c4', '#e9e6dc'],
  taco: ['#fbfaf5', '#d2c4a6', '#9fa5a6', '#6a7350', '#fbfaf5', '#2b2e34', '#b52a22', '#c9ced2'], jeep: ['#fbfaf5', '#c62f26', '#f2b52a', '#3f7fb4', '#8f979a'] };
export class Things {
  constructor(game, path) {
    this.game = game; this.path = path; this.group = new THREE.Group(); this.ground = { value: new THREE.Vector4() }; this.solid = sunny.on ? Kit.bold : paint(.1); this.line = ink(.006); this.plain = castMat(); this.shade = shadowMat(`${FLAT_V}void main(){vec4 w=modelMatrix*vec4(position,1.);gl_Position=flatten(w.xyz);}`, { uGround: this.ground }, .58); this.fine = [];
    this.cars = game.cars.map(c => {
      const k = KINDS[c.kind].n, S = SHOP[k], own = PAINTS[k], u = { uHub: { value: S.hubs }, uSpin: { value: 0 }, uNod: { value: 0 }, uStop: { value: 0 }, uGone: { value: 0 }, uMap: { value: S.map }, uLamp: { value: new THREE.Vector4(...(LAMPS[k] || [0, 0, 0, 0])) }, uTint: { value: hex(own ? own[c.tint * own.length | 0] : '#ffffff') }, uSize: { value: new THREE.Vector3(S.d.wide, S.d.high, S.d.len) }, uGround: this.ground }, defs = { TINT: TINT[k] || 0, LAMPZ: '.36', TAILZ: k === 'jeep' ? '.36' : '.44', PALE: k === 'coupe' ? '.55' : '.26' }; if (LOADS[k] || k === 'army') defs.HULL = 1; if (k !== 'hatch' && k !== 'jeep') defs.DARKGLASS = 1;
      const sm = shadowMat(CAR_V, { ...u, uGrow: { value: 0 } }, .58); sm.defines = { FLAT: 1 }; const m = this.model(S.g, mat({ vertexShader: CAR_V, fragmentShader: CAR_F, side: THREE.DoubleSide, defines: defs, uniforms: { ...u, uGrow: { value: 0 } } }), mat({ vertexShader: CAR_V, fragmentShader: CAR_F, side: THREE.BackSide, defines: defs, uniforms: { ...u, uGrow: { value: .004 } } }), sm); m.visible = false; m.u = u; m.shared = true; if (sunny.on) m.add(under(S.d.body || S.d.wide, S.d.len, S.d.high > 1.9 ? .66 : .80, u.uGone));
      const what = LOADS[k]?.[(c.load || 0) % LOADS[k].length]; if (what) { const g = cargo(what), l = new THREE.Mesh(g, this.solid), q = caster(g, this.plain); l.frustumCulled = q.frustumCulled = false; m.load = new THREE.Group(); m.load.add(l, q); m.add(m.load); } m.wheel = S.hubs[0].z; return m; });
    // things in the way: each kind in the look the land has chosen. things that fly apart when they are hit are several bodies
    const geo = hurdles(); this.items = []; for (const t of game.things) { const L = lookOf(t); for (const [g, d, flat] of L.parts) this.items.push({ t, d, L, flat, m: this.model(geo(g), this.solid) }); }
    this.flock = game.moa ? new Flock((g, m) => this.model(g, m), this.solid) : null; if (this.flock) this.group.add(this.flock.fluff);
    this.o = {}; this.reset(game);
  }
  model(g, m, line = this.line, shade = this.shade) { const G = new THREE.Group(), a = new THREE.Mesh(g, m), b = new THREE.Mesh(g, line), c = new THREE.Mesh(g, shade); c.renderOrder = 20; for (const x of [a, b, c]) x.frustumCulled = false; if (sunny.on) { const k = caster(g, this.plain); k.frustumCulled = false; G.add(a, k); } else { G.add(a, b, c); this.fine.push(b, c); } G.rotation.order = 'YXZ'; this.group.add(G); return G; }
  reset(game) { this.game = game; let i = 0; for (const it of this.items) { it.fly = null; } }
  put(m, s, u, turn = 0) { const p = this.path.place(s, u, 0, this.o); m.position.set(p.x, p.y, p.z); const a = Math.atan(p.g); m.rotation.set(-a * cos(turn), -p.h + turn, -a * sin(turn)); }
  update(dt) {
    const g = this.game, s = g.b.s; g.cars.forEach((c, i) => { const m = this.cars[i]; m.visible = c.on && c.s > s - 14 && c.s < s + 300; if (m.visible) { this.put(m, c.s, c.u, c.dir < 0 ? PI : 0); m.rotation.y += -(c.turn || 0) * c.dir; const now = c.now ?? c.v, a = (now - (m.v ?? now)) / Math.max(dt, 1e-3); m.v = now; const q = 1 - Math.exp(-6 * dt); m.a = (m.a || 0) + (clamp(a, -9, 5) - (m.a || 0)) * q; m.u.uSpin.value = (m.u.uSpin.value - now * dt / m.wheel) % (PI * 2); m.u.uNod.value = clamp(m.a * .0022, -.018, .012); if (m.load) m.load.rotation.x = -m.u.uNod.value; m.u.uStop.value += ((m.a < -.8 || now < .5 ? 1 : 0) - m.u.uStop.value) * q; } });
    for (const it of this.items) { const t = it.t, m = it.m; m.visible = t.s > s - 12 && t.s < s + 240; if (!m.visible) { it.fly = null; continue; } if (t.hit && !it.L.still && !it.fly) { const p = this.path.at(t.s), v = t.v; it.fly = { v: new THREE.Vector3(sin(p.h) * v * .8 + it.d * 5 * cos(p.h), 3 + Math.random() * 3, -cos(p.h) * v * .8 + it.d * 5 * sin(p.h)), w: new THREE.Vector3(Math.random() * 12 - 6, 0, Math.random() * 12 - 6), t: 0 }; if (it.flat) { const c = clamp(v, 6, 18), e = it.d * 1.6; it.fly.v.set(sin(p.h) * c * .62 + e * cos(p.h), it.d ? 1.6 + Math.random() : 2.6, -cos(p.h) * c * .62 + e * sin(p.h)); it.fly.w.set(it.d ? -6 - Math.random() * 3 : -9, it.d ? it.d * 3 : 1.4, it.d ? it.d * 2 : .7); } }
      if (it.fly) { const f = it.fly; f.v.y -= 9.8 * dt; m.position.addScaledVector(f.v, dt); m.rotation.x += f.w.x * dt; m.rotation.y += f.w.y * dt; m.rotation.z += f.w.z * dt; const y = this.path.ground(m.position.x, m.position.z, t.s).y; if (m.position.y < y) { m.position.y = y; f.v.y *= -.4; f.v.multiplyScalar(.7); f.w.multiplyScalar(.6); if (it.flat) { const k = 1 - Math.exp(-14 * dt), lie = -PI / 2 - PI * Math.round((-m.rotation.x - PI / 2) / PI); m.rotation.x += (lie - m.rotation.x) * k; m.rotation.z += -m.rotation.z * k; m.position.y = y + it.flat; } } } else this.put(m, t.s, t.u + it.d, it.L.turn ? (t.s * 7.3 % 1 - .5) * it.L.turn : 0); }
    this.flock?.update(dt, g, this.path);
  }
  dispose() { this.flock?.dispose(); for (const c of this.cars) c.children.forEach(o => o.material?.dispose()); for (const it of this.items) it.m.children.forEach(o => o.geometry.dispose()); for (const m of [this.solid, this.line, this.shade, this.plain]) m.dispose?.(); }
  mirror(on) { for (const m of this.fine) m.visible = !on; }
}
