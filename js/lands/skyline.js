// Skyline. A daydream on Honolulu's elevated rail line, late in the afternoon: two tracks high over the highway, Pearl Harbor on the right, the Koʻolau on the left, town and Lēʻahi ahead.
// The numbers and colours of this place. The line, its rules, the viaduct, stations and trains are in ../skyline.js. The real guideway is nearly flat; this one dips and climbs for the fun of it.
import { SkyPath, SkyEndless, SkyWorld, SkyGame, SkyThings, prepare, settle, plant, furnish, extra, gate } from '../skyline.js';
export default { id: 'skyline', name: 'Skyline', say: 'Grind the elevated rails, in a daydream', motto: 'Longboard the islands. Only in daydreams: the real train is for riding inside.', edge: ['Tipping!', 'lean back in'], seed: 83, wet: 0, sunAz: 128, sunEl: 27, par: 96, wild: { tight: 200, link: 2 },
    // [metres, radius, slope]: long dips, short climbs, sweeping bends, and a straight for each station. 2.3 km
    turns: [[90, 0, .05], [160, 420, .08], [120, -380, .02], [60, 0, -.030], [130, 0, .092], [140, 0, .010], [160, 260, .088], [100, 320, -.035], [140, -230, .098], [80, 0, .02], [150, 0, .010], [70, 0, -.040], [200, -300, .100], [100, 240, .03], [60, 0, -.030], [140, 0, .014], [160, 280, .098], [80, 400, -.022], [120, -260, .085], [80, 0, .05]],
    // s: the middle. n: which one of the line. k: which roof. stop: a train stands there, on the right (1) or the left track (-1)
    stations: [{ s: 632, n: 4, k: 0, stop: -1 }, { s: 1258, n: 7, k: 1, stop: 1 }, { s: 1832, n: 8, k: 2, stop: 0 }], goal: 9, towers: [[1130, -150, 0], [1215, -205, 1], [1330, -170, 2], [1420, -260, 0]],
    wets: [{ a: 84, b: 170 }, { a: 770, b: 860 }, { a: 1475, b: 1560 }, { a: 2030, b: 2115 }],
    half: 3.6, traffic: 0, moa: 0, Path: SkyPath, Endless: SkyEndless, World: SkyWorld, Game: SkyGame, Things: SkyThings, prepare, settle, plant, furnish, extra, gate,
    flora: [{ k: 'tree', n: 5, u: [47, 69], h: [6, 10], clump: .4 }, { k: 'coconut', n: 3, u: [38, 68], h: [9, 14] }],
    props: { bush: 0, tree: 0, pine: 0, sakura: 0, city: 0, flowers: .2 }, bloom: null, lush: { n: 0 },
    haze: '#9fbcc8', hazeK: 1 / 2400, shade: '#5a6cb2', light: '#ffe2b4',
    grass: ['#1f4a4c', '#2f6e4c', '#5f9a4a', '#a9c46a'], asphalt: ['#5f6d88', '#7e8ba2', '#9ba7b6'], water: '#3b5f86', line: '#ffb52b',
    sky: ['#0d2f86', '#1c57bd', '#4f98e2', '#d8e2ee'], cloud: ['#fff4dc', '#f6e6cc', '#c4c0e2', '#9a9fd2', '#6f80c0'], fleck: '#ffeccb', cirrus: '#f6dcae',
    hills: ['#86aede', '#5583bd', '#35689a', '#2f6a5c'], sea: ['#2377c4', '#fff2d0'], turq: '#4fd0c8', town: 1, woods: ['#1d5a78', '#2f8060', '#7fbf62'], mist: '#b8c4dc', high: .66, open: 1, flecks: .35, stars: .1, glow: ['#ffffff', 0], cloudBase: 2, cloudLight: .33, hz: 6, land: [[-1.1, -2.4, -13, -16], [3.2, 2.6, 9, 9.5]],
  ground: { tar: '#67646a', earth: '#83604a', stone: '#8f8c84', grass: ['#1b2f12', '#40651f', '#73933a', '#a6a650'], drain: 0, film: .22 },
  light3: { key: ['#ffd896', 2.75], amb: ['#93a9d8', .80], bnc: ['#a39a78', .34], exp: 1.0, far: [1.3, .3, .12] },
  leaves: { leaf: ['#16280f', '#365420', '#6f8634'], bloom: ['#f0b8cc', '#fff0f2', '#4a63c4', '#a99ae6', '#ece8dc', '#ffffff', '#dba818', '#ffe352', '#b8975f', '#ecd9a8', '#d8583a', '#ff9a6a'], bark: '#6a5440' },
  why: { edge: ['Off the rail!', 'Lean back in before the board tips'], landed: ['Between the tracks!', 'Lean toward the other track as you jump'], fast: ['Off the rail!', 'Slide through the fast bends'], cut: ['Off the rail!', 'Lean back in before the board tips'], train: ['She jumped clear!', 'When you see the lights, jump to the right track'], stop: ['Train at the platform!', 'Red signal: jump across to the free track'], work: ['Track work!', 'The arrow shows which track is free. Jump across'], cart: ['Track work!', 'The arrow shows which track is free. Jump across'], toolbox: ['Wipeout!', 'Hop the toolbox or go around'], spool: ['Wipeout!', 'Hop the cable spool or go around'], coconuts: ['Wipeout!', 'Hop the coconuts or go around'], lunch: ['Wipeout!', 'Hop the lunch cooler or go around'] },
  sky3: 'skies/skyline.webp' };
