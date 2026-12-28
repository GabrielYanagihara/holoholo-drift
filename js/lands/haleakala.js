// Haleakalā on Maui: down a packed cinder trail into the summit crater, as on Keoneheʻeheʻe, the Sliding Sands. The numbers and colours are here; the land, the lava tube, the cloud and the rules are in ../crater.js
import { CraterEndless, Crater, CraterGame, CraterThings, prepare, rise, settle, furnish, gate, tubes } from '../crater.js';
const open = (s, P) => !tubes(P, s).some(([a, b]) => s > a - 16 && s < b + 16);
export default { id: 'haleakala', name: 'Haleakalā', say: 'Maui: red cinder cones and silverswords', seed: 83, wet: 0, sunAz: 62, sunEl: 44, par: 138, wild: { tight: 88, link: 2.2 }, traffic: 0, moa: 0,
    // wide sweeps, one flowing into the next. straight only at the start, in the lava tube and under the arch
    turns: [[140, 0, .07], [150, -190, .075], [170, 150, .08], [60, 0, .08], [150, -125, .08], [120, 0, .085], [180, 170, .08], [140, -110, .08], [70, 0, .085], [120, 95, .075], [160, -150, .08], [120, 0, .09], [150, 130, .08], [110, -100, .075], [60, 0, .08], [170, 180, .08], [150, -140, .075], [140, 0, .07], [130, 100, .075], [150, -115, .08], [140, 105, .075], [150, -150, .08], [140, 0, .085], [120, 120, .075], [120, 0, .06]],
    sites: { tubes: [[2236, 2296]], arches: [2954], cabin: [1660, -34] },
    Endless: CraterEndless, World: Crater, Game: CraterGame, Things: CraterThings, prepare, rise, settle, furnish, gate,
    props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: 0 },
    haze: '#7fb0ec', hazeK: 1 / 2300, shade: '#5268ae', light: '#fffdf8',
    grass: ['#24443f', '#3c6139', '#718f38', '#a6b44a'], asphalt: ['#666a7a', '#7d808c', '#94939a'], water: '#154a8e', line: '#ffa31f',
    sky: ['#06509e', '#0869b6', '#14a4de', '#5ad8f2'], cloud: ['#fcf3f0', '#ecd8de', '#bcc0e0', '#88a6da', '#5d8fd0'], fleck: '#eebfca', cirrus: '#4cc3f0',
    hills: ['#4ba3d8', '#2f80a8', '#2a7078', '#357256'], sea: ['#2f97d2', '#dff8fd'], turq: '#43c6cf', town: .85, woods: ['#1f5f78', '#2f8a5e', '#8cc45a'], mist: '#7cc6ea', high: .60, open: .8, flecks: .8, stars: 0, glow: ['#ffffff', 0], cloudBase: 1.6, hz: 7, land: [[-1.2, -2.9, -8.2, -12.4], [2.6, 2.4, 7.2, 8.4]],
  ground: { tar: '#605f62', earth: '#7a4a38', stone: '#5c4a46', grass: ['#3a2420', '#6a3c2c', '#8c5038', '#a8764a'], cover: 'cinder', cover2: 'lava', mix: .12, unpaved: 1, lines: 'none', drain: 0, film: .28 },
  light3: { key: ['#fff6e6', 2.85], amb: ['#7d98cf', .70], bnc: ['#9a6248', .34], exp: 1.0, far: [1.3, .2, .05] },
  lush: { n: 0 },
  leaves: { leaf: ['#172c12', '#35591f', '#6a8736'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#e8e4da', '#ffffff', '#d9a514', '#ffe04a', '#b99a72', '#efe0bd', '#c9549a', '#f7b6d8'], bark: '#5a4a3c' },
  bloom: null,
  // ʻāhinahina stand well off the trail, a few of them in flower. the rest is pūkiawe, kūpaoa and bare cinder
  flora: [{ k: 'silversword', n: 26, u: [6.2, 24], h: [.38, .75], clump: .35, near: 1.5, when: open }, { k: 'silverbloom', n: 1.4, u: [7, 20], h: [.5, .7], when: open }, { k: 'cratershrub', n: 16, u: [7.5, 44], h: [.4, .9], clump: .5, when: open }],
  why: { edge: ['Into the cinders!', 'Stay on the packed trail'], fast: ['Too fast!', 'Let go of {t}, or slide through the bend'], cut: ['Cut it too close!', 'Your wheels caught the loose edge'], landed: ['Bad landing!', 'You came down off the trail'], rock: ['Wipeout!', 'Jump the lava rock or go around'] },
  sky3: 'skies/haleakala.webp' };
