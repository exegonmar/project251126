// Estado compartido del servidor (arquitectura, fase 4): el mundo bitECS. Va en su propio módulo para que los módulos de
// efectos (server/game/*.js) lo puedan usar al cargarse (game.js los importa antes de terminar de evaluarse).
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { createWorld } from 'bitecs';

export const world = createWorld({
  occupancy: new Map(), vision: new Map(), explored: new Map(), lassos: new Map(), piles: new Map(), builds: new Map(), integrity: new Map(), chests: new Map(), spotted: new Map(), study: new Map(), heard: new Map(), clockShift: 0, nextNetId: 1, dirty: new Set(), dirtySelf: new Set(),
});
