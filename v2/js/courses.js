// The roads, in the order of the opening picture. Each place is a file of its own.
import sandys from './lands/sandys.js';
import northshore from './lands/northshore.js';
import mililani from './lands/mililani.js';
import schofield from './lands/schofield.js';
import pearl from './lands/pearl.js';
import kokohead from './lands/kokohead.js';
import haleakala from './lands/haleakala.js';
import skyline from './lands/skyline.js';
export const COURSES = [sandys, northshore, mililani, schofield, pearl, kokohead, haleakala, skyline];
Object.assign(kokohead, { edge: ['Tipping!', 'lean back in'], motto: 'Longboard the islands. Stay between the rails.' });
// what drives there (a name twice is twice as common) and what lies on the road, unless the place says so itself
const DRIVE = {
  sandys: [['taco', 'jeep', 'taco', 'hatch', 'taco', 'rust'], { barrier: ['tent', 'type3', 'slide', 'chairs', 'log', 'water'], cones: ['cones', 'bars', 'plate', 'tape', 'tubes'], rock: ['boogie', 'lava', 'cooler', 'coconuts', 'slippah'] }],
  northshore: [['taco', 'taco', 'rust', 'jeep', 'taco', 'wagon'], { barrier: ['fronds', 'type3', 'log', 'kiawe', 'sandbags', 'water', 'chairs'], cones: ['cones', 'pothole', 'drums', 'tape'], rock: ['coconuts', 'fishbox', 'boogie', 'cooler', 'tank'] }],
  mililani: [null, { barrier: ['aframe', 'parade', 'type3', 'fronds', 'water'], cones: ['cones', 'manhole', 'tubes', 'bars', 'plate'], rock: ['carpet', 'ricebox', 'microwave', 'mattress', 'opala', 'crates', 'tyre'] }],
  schofield: [['army', 'taco', 'army', 'taco', 'hatch', 'taco'], { barrier: ['sandbags', 'krail', 'type3', 'water', 'aframe', 'kiawe'], cones: ['drums', 'plate', 'cones', 'pothole', 'tubes'], rock: ['tyre', 'lava', 'tank', 'bumper', 'opala'] }],
  pearl: [null, { barrier: ['water', 'type3', 'krail', 'aframe', 'parade', 'fronds'], cones: ['drums', 'cones', 'manhole', 'plate', 'tape'], rock: ['mattress', 'microwave', 'carpet', 'opala', 'bumper', 'fishbox', 'ricebox'] }], haleakala: [null, { rock: ['cinders', 'warned', 'bomb'] }],
};
for (const c of COURSES) { const [cars, things] = DRIVE[c.id] || []; if (cars) c.cars ??= cars; if (things) c.things ??= things; }
