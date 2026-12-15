// Efectos de las mascotas (rules/pets.js): guardar, aparecer, soltar lo que llevan y reaccionar a sus eventos.
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { entityExists, hasComponent } from 'bitecs';
import * as db from '../db.js';
import * as ecology from '../ecology.js';
import { Actor, Creature, Inventory, Player, Position } from '../ecs/components.js';
import { addToPile, gear, petGear, petsOf, saddleOf, setNick, spawnCreature } from '../ecs/systems.js';
import { despawn } from '../game.js';
import { ITEMS } from '../rules/items.js';
import { STAYS } from '../rules/pets.js';
import { consume, giveOrDrop, noteFill } from './items.js';
import { world } from './state.js';

// ---------- Mascotas (rules/pets.js) ----------
// Fila de la tabla `pets` de la mascota c. La orden atacar no se guarda (vuelve siguiendo); quedarse o atada (STAYS) = queda en el mundo.
export function petData(c) {
  const s = Actor.stats[c], order = Creature.order[c] === 'atacar' ? 'seguir' : Creature.order[c];
  return {
    owner: Creature.owner[c], kind: Creature.kind[c], tame: Creature.tame[c], hp: s.hp, hpMax: s.hpMax, hunger: Creature.hunger[c],
    order, x: Position.x[c], y: Position.y[c], loose: STAYS.includes(order), tricks: Creature.tricks[c],
    extra: { sex: Creature.sex[c], born: Creature.born[c], bred: Creature.bred[c], prod: Creature.prod[c], gear: Creature.gear[c], // fase 4
      name: Creature.nick[c], // vida de los NPC, fase 2: el nombre que le puso su dueño (va en `extra`: sin migración)
      bond: Creature.bond[c] }, // grados, fase 5.2b: días de vínculo (domesticada con BOND_DAYS de su grado)
  };
}
export const storePet = (c) => Creature.petId[c] && db.savePet(Creature.petId[c], petData(c));
// Recrea en (x, y) la mascota guardada `row` (fila de db.loadPets/loosePets, con owner_name).
export function spawnPet(row, x, y) {
  const c = spawnCreature(world, row.kind, x, y), s = Actor.stats[c];
  s.hp = row.hp;
  s.hpMax = row.hp_max;
  Creature.owner[c] = row.owner;
  Creature.ownerName[c] = row.owner_name;
  Creature.tame[c] = row.tame;
  Creature.hunger[c] = row.hunger;
  Creature.order[c] = row.ord;
  Creature.petId[c] = row.id;
  Creature.tricks[c] = JSON.parse(row.tricks ?? '{}');
  const ex = JSON.parse(row.extra ?? '{}'); // fase 4 (las viejas, sin datos: sexo al azar de spawnCreature, adultas, sin equipo)
  if (ex.sex) Creature.sex[c] = ex.sex;
  Creature.born[c] = ex.born ?? 0;
  Creature.bred[c] = ex.bred ?? 0;
  Creature.prod[c] = ex.prod ?? {};
  Creature.gear[c] = ex.gear ?? {};
  Creature.bond[c] = ex.bond ?? 0;
  if (ex.name) setNick(world, c, ex.name);
  Creature.bag[c] = db.loadBag(row.id).filter((i) => ITEMS[i.base]).map((r) => (noteFill(r), { id: r.id, base: r.base, qty: r.qty }));
  return c;
}
// Lo que una mascota lleva puesto y en las alforjas queda en el suelo donde está (muere, se asilvestra o se libera).
export function dropPetGear(c) {
  const x = Position.x[c], y = Position.y[c], out = Creature.bag[c].splice(0);
  if (out.length) db.groundItems(out.map((i) => i.id), x, y);
  for (const [what, base] of [['silla', saddleOf(Creature.gear[c])], ['alforjas', 'alforjas']]) {
    if (Creature.gear[c][what]) out.push({ id: db.createItem(null, base, { x, y }), base, qty: 1 });
  }
  Creature.gear[c] = {};
  addToPile(world, x, y, out);
}
// Lo que una mascota llevaba en la boca (traer) queda en el suelo donde está (muere o se va con su dueño).
export function dropCarry(c) {
  const it = Creature.carry[c];
  if (!it) return;
  Creature.carry[c] = null;
  addToPile(world, Position.x[c], Position.y[c], [it]);
  db.groundItems([it.id], Position.x[c], Position.y[c]);
}
// Borra las mascotas de un personaje (borrado o recreado): de la DB y las que estén en el mundo.
export function dropPets(charId) {
  for (const c of petsOf(world, charId)) despawn(c);
  db.deletePetsOf(charId);
}

// Eventos de mascotas (feedAnimal, orderPet, aiSystem): adoptar crea su fila (y es una menos en la ecología de su área);
// asilvestrarse o liberarla la borra; la comida aceptada se gasta.
export function petEvent(ev, now) {
  const c = ev.b;
  if (ev.type === 'tame' && ev.a >= 0 && entityExists(world, ev.a) && hasComponent(world, ev.a, Player)
    && Inventory.items[ev.a].some((i) => i.id === ev.itemId)) consume(ev.a, { [ev.item]: 1 });
  if ((ev.type === 'tame' || ev.type === 'tameSet') && ev.adopted && entityExists(world, c)) {
    if (Creature.areaX[c] >= 0) ecology.kill(Creature.areaX[c], Creature.areaY[c], Creature.kind[c], now);
    Creature.areaX[c] = Creature.areaY[c] = -1;
    Creature.petId[c] = db.createPet(petData(c));
  } else if (ev.type === 'tame' && ev.mine && entityExists(world, c)) storePet(c);
  else if (ev.type === 'obey' || ev.type === 'tameSet' || ev.type === 'train') storePet(c);
  else if (ev.type === 'fetchTake' && ev.empty) despawn(ev.pile); // traer (fase 3): se llevó lo último del montón
  else if (ev.type === 'fetchDrop') db.groundItems([ev.itemId], ev.x, ev.y); // lo dejó en el suelo
  else if ((ev.type === 'wild' || ev.type === 'release') && ev.petId) {
    if (entityExists(world, c) && hasComponent(world, c, Creature)) dropPetGear(c); // antes de borrar la fila (las alforjas van en cascada)
    db.deletePet(ev.petId);
  }
  else if (ev.type === 'birth' && entityExists(world, c) && Creature.owner[c]) Creature.petId[c] = db.createPet(petData(c)); // fase 4: nace una cría (la de ganado sin dueño no se guarda)
  else if (ev.type === 'grown' || ev.type === 'produce' || ev.type === 'bond') storePet(c); // bond: grados, fase 5.2b
  else if (ev.type === 'lay') addToPile(world, ev.x, ev.y, [{ id: db.createItem(null, ev.item, { x: ev.x, y: ev.y }), base: ev.item, qty: 1 }]);
  // Correa (fase 2): atar la gasta; desatar (otra orden o liberarla) la devuelve.
  const owner = ev.a >= 0 && entityExists(world, ev.a) && hasComponent(world, ev.a, Player) ? ev.a : -1;
  if (owner >= 0 && ev.tie && Inventory.items[owner].some((i) => i.base === 'correa')) consume(owner, { correa: 1 });
  if (owner >= 0 && ev.untied) giveOrDrop(owner, 'correa', 1);
  // Fase 4: poner la silla o las alforjas gasta el objeto y quitarlas lo devuelve; ordeñar gasta el odre vacío; lo sacado, al dueño.
  if (owner >= 0 && ev.type === 'petGear') {
    if (ev.on && Inventory.items[owner].some((i) => i.base === ev.item)) consume(owner, { [ev.item]: 1 });
    else if (!ev.on) giveOrDrop(owner, ev.item, 1);
    storePet(c);
  }
  if (owner >= 0 && ev.type === 'produce') {
    if (ev.needs && Inventory.items[owner].some((i) => i.base === ev.needs)) consume(owner, { [ev.needs]: 1 });
    giveOrDrop(owner, ev.item, ev.qty);
  }
}
