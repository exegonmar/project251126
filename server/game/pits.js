// Guaridas de monstruos, G3a (#73): efectos de los fosos (trampas para personas). Capa `world.pits` ("x,y" → {kind, owner, lair,
// dc, open, known: Set de id de personaje}) + tabla `pits`; solo este módulo la escribe. Un foso no es un tile: el cliente solo
// recibe los que conoce cada jugador (los suyos, los que descubrió y los abiertos), con el mensaje `pit` y `pits` en cada chunk.
// Lo que se descubre vive en memoria (al reiniciar, cada uno recuerda solo los suyos). Las decisiones (caer, salir, ver,
// desarmar) están en systems.js y las reglas puras en rules/traps.js.
import * as db from '../db.js';
import { entityExists, hasComponent } from 'bitecs';
import { Entangled, Player } from '../ecs/components.js';
import { addToPile } from '../ecs/systems.js';
import { send, sockets, views } from '../game.js';
import { CHUNK } from '../world/map.js';
import { PITS } from '../rules/traps.js';
import { world } from './state.js';

export const pits = (world.pits = new Map());
world.pitTried = new Map(); // índice de systems.js (pitNotice): "charId|x,y" → cuándo puede volver a tirar para verlo

const knows = (p, cid) => p.open || p.owner === cid || p.known.has(cid);
const view = (p, cid) => ({ kind: p.kind, open: !!p.open, mine: !!p.owner && p.owner === cid });
// A cada jugador que tiene el chunk de (x, y), lo que sabe de ese foso (v null = no hay o no lo conoce).
function notify(x, y) {
  const p = pits.get(`${x},${y}`), ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
  for (const [eid, v] of views) {
    if (!v.sent.has(ck)) continue;
    const cid = Player.charId[eid];
    send(sockets.get(eid), { t: 'pit', x, y, v: p && knows(p, cid) ? view(p, cid) : null });
  }
}

export function loadPits() {
  for (const r of db.loadPits()) pits.set(`${r.x},${r.y}`, { kind: r.kind, owner: r.owner, lair: r.lair, dc: r.dc, open: !!r.open, known: new Set() });
}
// Arma un foso nuevo (oculto) en (x, y): owner = id de personaje (0 = de nadie), lair = guarida que lo arma (0 = ninguna).
export function setPit(x, y, kind, owner, lair, dc) {
  const p = { kind, owner, lair, dc, open: false, known: new Set() };
  pits.set(`${x},${y}`, p);
  db.setPit(x, y, p);
  notify(x, y);
}
export function dropPit(x, y) {
  if (!pits.delete(`${x},${y}`)) return;
  db.deletePit(x, y);
  notify(x, y);
}
// Disparado (alguien cayó o lo esquivó): queda abierto, a la vista de todos, y ya no atrapa hasta rearmarse.
export function openPit(x, y) {
  const p = pits.get(`${x},${y}`);
  if (!p || p.open) return;
  p.open = true;
  db.setPit(x, y, p);
  notify(x, y);
}
// G4c (#111): se disparó la trampa de red de (x, y) (eventos `netTrap` y `pitDodge` con `net`): la trampa se va y su red (objeto
// nuevo, en la casilla) envuelve al enredado, como una arrojada (Entangled.item: freeNet la deja a sus pies al soltarse), o queda
// en el suelo si la esquivó.
export function netSprung(ev) {
  if (!pits.has(`${ev.x},${ev.y}`)) return;
  dropPit(ev.x, ev.y);
  const it = { id: db.createItem(null, ev.net, { x: ev.x, y: ev.y }), base: ev.net, qty: 1 };
  if (ev.type === 'netTrap' && entityExists(world, ev.a) && hasComponent(world, ev.a, Entangled) && !Entangled.item[ev.a]) Entangled.item[ev.a] = it;
  else addToPile(world, ev.x, ev.y, [it]);
}
// G4c (#122): la araña tejedora terminó una telaraña oculta en (ev.x, ev.y) junto a su árbol (evento `spiderWeave`). De nadie
// (como las de una guarida, pero suelta: queda hasta que alguien la rompa o la corte). La conocen los que la vieron tejer
// (`ev.know`: ids de personaje). Si mientras tejía la casilla se ocupó con otra trampa, nada.
export function spiderWeave(ev) {
  if (pits.has(`${ev.x},${ev.y}`)) return;
  setPit(ev.x, ev.y, 'telarana', 0, 0, PITS.telarana.spot);
  for (const cid of ev.know ?? []) learnPit(cid, ev.x, ev.y);
}
// El personaje cid descubrió el foso (evento `pitSpot`).
export function learnPit(cid, x, y) {
  const p = pits.get(`${x},${y}`);
  if (!p || knows(p, cid)) return;
  p.known.add(cid);
  notify(x, y);
}
// Los fosos del chunk (cx, cy) que conoce eid: [[x, y, kind, open, mine]].
export function pitsIn(cx, cy, eid) {
  const out = [], cid = Player.charId[eid];
  for (const [k, p] of pits) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) !== cx || Math.floor(y / CHUNK) !== cy || !knows(p, cid)) continue;
    const v = view(p, cid);
    out.push([x, y, v.kind, v.open ? 1 : 0, v.mine ? 1 : 0]);
  }
  return out;
}
