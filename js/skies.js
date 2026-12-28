// The painted panoramas (skies/<id>.webp, 8192 x 2048: all the way round, from EL0 to EL1; skies/<id>-s.webp is half that size, for phones).
// Made by tools/sky.py from paintings. Kept out of sky.js so that fetching and hanging a picture is one short file.
import { THREE } from './common.js';

const name = (C, width) => width > 6200 ? C.sky3 : C.sky3.replace(/\.webp$/, '-s.webp');
let kept = null;   // { url, picture }: the last one fetched, waiting to be hung

async function fetched(url) {
  const f = await fetch(url); if (!f.ok) throw Error(f.status + ' ' + url);
  return createImageBitmap(await f.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
// fetch and decode a land's sky before it is built. Never throws: without a picture the clouds are piled up by hand (bakeClouds)
export async function preload(C, width = 8192) {
  if (!C?.sky3) return null; const url = name(C, width); if (kept?.url === url) return kept.picture;
  try { const picture = await fetched(url); kept?.picture.close(); kept = { url, picture }; return picture; } catch (e) { return null; }
}
export function take(C, width) { const url = C.sky3 && name(C, width); if (!url || kept?.url !== url) return null; const p = kept.picture; kept = null; return p; }

// an empty canvas the size of the picture (or of what this device can hold), with everything a mirror needs: it is read blurred
export function canvas(w) { return new THREE.WebGLRenderTarget(w, Math.round(w / 4), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: 4 }); }

// lay the picture into it, and let go of the picture
export function hang(R, picture, target, full, draw) {
  const t = new THREE.Texture(picture); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  draw(R, full('precision highp float;varying vec2 vUv;uniform sampler2D uT;void main(){gl_FragColor=vec4(texture2D(uT,vUv).rgb,1.);}', { uT: { value: t } }), target, false); t.dispose(); picture.close();
}
