// The roads, in the order of the opening picture. Each place is a file of its own.
import sandys from './lands/sandys.js';
import northshore from './lands/northshore.js';
import mililani from './lands/mililani.js';
import schofield from './lands/schofield.js';
import pearl from './lands/pearl.js';
import kokohead from './lands/kokohead.js';
import haleakala from './lands/haleakala.js';
export const COURSES = [sandys, northshore, mililani, schofield, pearl, kokohead, haleakala];
Object.assign(kokohead, { edge: ['Tipping!', 'lean back in'], motto: 'Longboard the islands. Stay between the rails.' });
// what drives there (a name twice is twice as common) and what lies on the road, unless the place says so itself
const DRIVE = {
  sandys: [['taco', 'jeep', 'taco', 'hatch', 'taco', 'rust'], { rock: ['lava', 'cooler'], barrier: ['log', 'sawhorse'] }],
  northshore: [['taco', 'taco', 'rust', 'jeep', 'taco', 'wagon'], { barrier: ['log', 'sawhorse'], rock: ['coconuts', 'cooler'] }],
  mililani: [null, { barrier: 'sawhorse', rock: ['coconuts', 'cooler'] }],
  schofield: [['army', 'taco', 'army', 'taco', 'hatch', 'taco'], { barrier: ['sandbags', 'sawhorse'], rock: ['lava'] }],
  pearl: [null, { barrier: 'sawhorse', rock: ['lava', 'coconuts'] }], haleakala: [null, { rock: 'lava' }],
};
for (const c of COURSES) { const [cars, things] = DRIVE[c.id] || []; if (cars) c.cars ??= cars; if (things) c.things ??= things; }
