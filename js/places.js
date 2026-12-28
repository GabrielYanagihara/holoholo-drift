// What builds a road. A place may bring classes of its own (lands/*.js: Path, Endless, World, Game, Things); otherwise the ordinary ones are used.
import * as path from './path.js';
import * as sky from './sky.js';
import * as trees from './trees.js';
import * as world from './world.js';
import * as game from './game.js';
import * as traffic from './traffic.js';
import { bakeNight } from './night.js';
export { stage } from './stage.js';
// each of these is called with `new`, and hands back an object of the right class
export function Path(c) { return new (c.Path || path.Path)(c); }
export function Endless(c) { return new (c.Endless || path.Endless)(c); }
export function World(R, p, c, ...a) { return new (c.World || world.World)(R, p, c, ...a); }
export function Game(p, c) { return new (c.Game || game.Game)(p, c); }
export function Things(g, p) { return new (g.course.Things || traffic.Things)(g, p); }
export const bakeSky = (R, c, w) => (c.dark ? bakeNight : sky.bakeSky)(R, c, w);
export const bakePlants = (R, c) => trees.bakeLeaves(R, c);
// what has to be fetched before a course can be built
export async function prepare(c, width) { await Promise.all([sky.preload(c, width), c.prepare?.()]); }
