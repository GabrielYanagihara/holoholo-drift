// Koko Head Rails. Everything that makes this place what it is: the numbers and colours. The track, its land and its rules are in ../rails.js
import { RailPath, RailEndless, RailWorld, RailGame, RailThings, pictures, rise, furnish, settle, gate } from '../rails.js';
export default { id: 'kokohead', name: 'Koko Head Rails', say: 'Grind the old tramway, 1,048 ties down', seed: 71, gap: 52, wet: 0, sunAz: 74, sunEl: 46, par: 86, wild: { tight: 48, link: 2.8 },
    // [metres, radius, slope]. a straight line down the hill that sways a little; steep and less steep in turns. 1,820 m and some 640 m down
    turns: [[60, 0, .12], [60, 0, .40], [70, 620, .50], [60, -620, .29], [80, 0, .46], [70, -520, .33], [90, 520, .50], [60, 0, .28], [120, 0, .35], [70, -560, .52], [60, 0, .30], [90, 560, .48], [80, -620, .35], [80, 0, .54], [60, 0, .27], [100, 520, .45], [80, -520, .36], [90, 0, .48], [60, 0, .30], [100, 620, .42], [80, -620, .30], [80, 0, .20], [100, 0, .10], [60, 0, .05]],
    // gulches the track crosses on a trestle: from rim to rim, and how deep
    gulches: [{ a: 566, b: 668, d: 13 }, { a: 1296, b: 1338, d: 5.5 }], half: 1.12, traffic: 0,
    Path: RailPath, Endless: RailEndless, World: RailWorld, Game: RailGame, Things: RailThings, prepare: () => pictures('hawaiikai', 'hikers'), rise, furnish, settle, gate,
    props: { bush: .6, tree: .1, pine: 1, sakura: 0, city: 0, flowers: .5 },
    haze: '#7cb8f0', hazeK: 1 / 4200, shade: '#4660ac', light: '#fffcf4',
    grass: ['#1f4a4c', '#2f6e4c', '#5f9a4a', '#a9c46a'], asphalt: ['#5f6d88', '#7e8ba2', '#9ba7b6'], water: '#1d55a0', line: '#ffc23a',
    sky: ['#0d2f86', '#1c57bd', '#4f98e2', '#c8e8f8'], cloud: ['#ffffff', '#e9f1fb', '#b4cbea', '#7ea6da', '#5a88cb'], fleck: '#dfeefb', cirrus: '#a9d3f5',
    hills: ['#86aede', '#5583bd', '#35689a', '#2f6a5c'], sea: ['#2377c4', '#f2fdff'], turq: '#4fd0c8', town: 1, woods: ['#1d5a78', '#2f8060', '#7fbf62'], mist: '#86b8ea', high: .66, open: 1, flecks: .35, stars: .15, glow: ['#ffffff', 0], cloudBase: 2, cloudLight: .33, hz: 8.5, land: [[-1.1, -2.4, -13, -16], [3.2, 2.6, 9, 9.5]],
  ground: { tar: '#6b655e', earth: '#80634a', stone: '#8f8c84', grass: ['#5c4f26', '#7f7236', '#a5924c', '#c9ae6a'], cover: 'dirt', cover2: 'grass', mix: .62, dirt: '#8f6f4e', unpaved: 1, drain: 0, film: .27 },
  light3: { key: ['#fff4dd', 3.00], amb: ['#90a9cf', .76], bnc: ['#86905c', .30], exp: 1.0, far: [1.4, .9, .08] },
  lush: { tall: .22, dry: 1.5, n: .8, gold: .8 },
  leaves: { leaf: ['#182b13', '#39581e', '#6f8234'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#ece8dc', '#ffffff', '#dba818', '#ffe352', '#b8975f', '#ecd9a8', '#d8583a', '#ff9a6a'], bark: '#6a5040' },
  bloom: null,
  // dry grass and thorn trees close beside the track. u counts as beside a road: 2.15 m less is where it really stands
  flora: [{ k: 'buffel', n: 110, u: [4.3, 13], h: [.5, 1.0], clump: .8, near: 1.6 }, { k: 'haolekoa', n: 22, u: [5.6, 16], h: [1.4, 3.0], clump: .8 }, { k: 'haolekoa', n: 26, u: [16, 60], h: [1.8, 3.6], clump: .9 }, { k: 'kiawe', n: 5, u: [8.5, 30], h: [3.6, 6.0], wide: 1.25 }, { k: 'kiawe', n: 5, u: [28, 66], h: [4, 7], wide: 1.3 }, { k: 'elephant', n: 7, u: [7, 20], h: [1.6, 2.4], clump: .9 }],
  why: { edge: ['Over the rail!', 'Lean back in before the board tips'], landed: ['Missed the track!', 'Come down between the rails, or on one'], hole: ['Missing ties!', 'Jump the gap, or ride a rail across it'], cooler: ['Wipeout!', 'Jump the cooler or go around'], pack: ['Wipeout!', 'Jump the backpack or go around'], bottle: ['Wipeout!', 'Jump the bottle or go around'], rock: ['Wipeout!', 'Jump the rock or go around'] },
  sky3: 'skies/kokohead.webp' };
