// Guaridas de monstruos (épica #70): las decisiones (capa 2), fuera de systems.js para que escale (pedido del usuario, como
// town.js). La regla `guarida` de BEHAVIOR llama a lairDecide; lairSystem (aparecer, llenar el cofre, repoblar, vetas, fosos)
// lo corre game.js. Devuelven eventos: el estado persistente (world.lairState) solo lo escribe server/game/lairs.js.
import { query, addComponent, hasComponent } from 'bitecs';
import { Position, Creature, Lair, Hoarder, Miner, Sentry, Leader, Pile, Drunk, Dying, Prone, Resting, Venom, Cocooned } from './components.js';
import { label, darkness, freeTileNear, isOccupied, spawnCreature, activeAreas, attacker, nearest, dist, isPlayer, targetable, edible, lineOfSight, stealStep, sleeping, boozy, downed, cocoonStep } from './systems.js';
import { world as gameMap, isWalkable, tileAt, CHUNK } from '../world/map.js';
import { LAIRS, lairSlots, lairSpots, structureOf, lairVeinSpots, lairPits, stores, storeSpot, storeSpots } from '../world/lairs.js';
import { REPOP_MS, ALARM_MS, LAIR_LEASH, ALARM_NOISE, MORALE_DC, relief, mealTime, MEAL_H, MEAL_NOTICE, DOZE_DC, DOZE_EVERY, hoardable, pantryFood, riseTime, LAIR_HUNT_R, HUNT_MS, VEIN_REGROW_MS, TRAP_REARM_MS, LAMP_EVERY, HATCH_MS } from '../rules/lairs.js';
import { TILES } from '../world/tiles.js';
import { ITEMS, LIQUIDS, PERSON_CORPSE } from '../rules/items.js';
import { HUNGRY } from '../rules/needs.js';
import { LURE_HUNGER } from '../rules/pets.js';
import { CREATURES } from '../rules/creatures.js';
import { TRAITS, hasTrait, WATER, TREES, mindless } from '../rules/traits.js';
import { poisonOfTier } from '../rules/poisons.js';
import * as dnd from '../rules/dnd.js';
import { hourOf, DAY_MS } from '../rules/time.js';

// ---------- Guaridas de monstruos (épica #70, G1; world/lairs.js, rules/lairs.js) ----------
// Intruso de una guarida: una persona o la mascota de alguien.
const intruder = (world, o) => isPlayer(world, o) || (hasComponent(world, o, Creature) && Creature.owner[o] > 0);
// ¿(x, y) está a ≤ r casillas del rectángulo de la guarida l?
const nearLair = (l, x, y, r) => { const st = structureOf(l); return x >= l.x - r && y >= l.y - r && x < l.x + st.w + r && y < l.y + st.h + r; };
// G4b1: la correa de la guarida l (cuánto se aleja persiguiendo, juntando o robando): `leash` de su tipo (la cripta, corta) o
// LAIR_LEASH.
const leashOf = (l) => LAIRS[l.kind]?.leash ?? LAIR_LEASH;
// ¿Son sus horas de descanso? Las de `active: 'noche'` (kobolds) descansan de día; las demás, de noche. G4b1: un no muerto, nunca.
const restHours = (world, info, now) => !hasTrait(info, 'no_muerto') && (info.active === 'noche' ? darkness(world, now) === 0 : darkness(world, now) === 2);
// Su sitio junto al fogón (comida y relevo): una casilla transitable a ≤ 2 del punto `fogon`, repartidas por eid.
function fireSeat(l, c) {
  const [f] = lairSpots(l, 'fogon');
  if (!f) return null;
  const ring = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && isWalkable(f.x + dx, f.y + dy)) ring.push({ x: f.x + dx, y: f.y + dy });
  return ring.length ? ring[c % ring.length] : null;
}
// Acumular (componente Hoarder): con carga, al cofre (punto `cofre`; act `hoardStash` a su lado); sin carga, al montón más cercano
// a ≤ LAIR_LEASH de la guarida que tenga algo que no se pudre (act `hoardTake` encima). Los montones junto al cofre no cuentan:
// son el tesoro que no entró (o, sin cofre, el que quedó en su punto); si no, lo llevarían y traerían sin fin. null = nada que juntar.
function hoardStep(k, l) {
  const { world, c } = k, load = Hoarder.load[c], all = storeSpots(l);
  if (!all.length) return null;
  if (load.length) { // G4c (#109): la comida, a la despensa si la tiene (storeSpot); lo demás, al cofre
    const spot = storeSpot(l, Position.x[c], Position.y[c], load.every((i) => pantryFood(i.base)));
    if (!spot) return null;
    const near = Math.max(Math.abs(Position.x[c] - spot.x), Math.abs(Position.y[c] - spot.y)) <= 1;
    return near ? { state: 'guardar_botin', mood: 'cargando', act: 'hoardStash' } : { state: 'guardar_botin', x: spot.x, y: spot.y, mood: 'cargando', act: 'go' };
  }
  let best = -1, bd = Infinity;
  for (const [, p] of world.piles) {
    const x = Position.x[p], y = Position.y[p];
    if (all.some((s) => Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) <= 1) || !nearLair(l, x, y, leashOf(l)) || !Pile.items[p]?.some((i) => hoardable(i.base))) continue;
    const d = Math.max(Math.abs(Position.x[c] - x), Math.abs(Position.y[c] - y));
    if (d < bd) [best, bd] = [p, d];
  }
  if (best < 0) return null;
  return bd === 0 ? { state: 'juntar', target: best, mood: '', act: 'hoardTake' } : { state: 'juntar', x: Position.x[best], y: Position.y[best], mood: '', act: 'go' };
}
// Picar o talar (componente Miner, G2; G4a1: también los leñadores): el recurso del plano de su guarida más cercano (veta o
// árbol, lairVeinSpots) que siga en pie y tenga una casilla transitable al lado; va al lado (A*) y lo trabaja el `ms` de su `work`
// (act `stay` mientras tanto); al terminar, act `mine`. null = nada que trabajar.
function mineStep(k, l) {
  const { world, c, now } = k, x = Position.x[c], y = Position.y[c];
  const veins = lairVeinSpots(l).filter((v) => tileAt(v.x, v.y) === v.id);
  const verb = (v) => (TILES[v.id].work?.skill === 'lenador' ? ['talar', 'talando'] : ['picar', 'picando']);
  if (Miner.until[c] > 0) {
    const v = veins.find((o) => o.x === Miner.x[c] && o.y === Miner.y[c]);
    if (v && Math.max(Math.abs(v.x - x), Math.abs(v.y - y)) <= 1) return { state: verb(v)[0], mood: verb(v)[1], act: now >= Miner.until[c] ? 'mine' : 'stay' };
    Miner.until[c] = 0;
  }
  const open = (v) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isWalkable(v.x + dx, v.y + dy));
  const v = veins.filter(open).sort((a, b) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) - Math.max(Math.abs(b.x - x), Math.abs(b.y - y)))[0];
  if (!v) return null;
  if (Math.max(Math.abs(v.x - x), Math.abs(v.y - y)) > 1) return { state: verb(v)[0], x: v.x, y: v.y, mood: '', act: 'go', near: 1 };
  [Miner.x[c], Miner.y[c], Miner.until[c]] = [v.x, v.y, now + (TILES[v.id].work?.ms ?? dnd.ROUND_MS)];
  return { state: verb(v)[0], mood: verb(v)[1], act: 'stay' };
}
// ---------- G3b2 (#81): despensa, salir a cazar y distraer (decisión del usuario: reusar el hambre, `comer` y Hoarder) ----------
// Comida de la despensa en el cofre del jefe (lo lee; lo escribe game/lairs.js: lairMeal, lairStash).
function pantry(world, l) { // G4c (#109): en los capullos de la despensa, si la guarida los tiene (stores)
  return stores(l, true).reduce((t, ch) => t + (world.chests.get(`${ch.x},${ch.y}`) ?? []).reduce((n, i) => n + (pantryFood(i.base) ? i.qty : 0), 0), 0);
}
// El montón más cercano a la vista, a ≤ LAIR_LEASH de la guarida, que tenga algo que cumpla `test` (los de junto al cofre no:
// son el tesoro que no entró). -1 si no hay.
function pileNear(k, l, test, r = leashOf(l)) {
  const { world, c, info } = k, all = storeSpots(l);
  let best = -1, bd = Infinity;
  for (const [, p] of world.piles) {
    const x = Position.x[p], y = Position.y[p], d = Math.max(Math.abs(Position.x[c] - x), Math.abs(Position.y[c] - y));
    if (d >= bd || d > info.perception || !nearLair(l, x, y, r) || all.some((s) => Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) <= 1)) continue;
    if (!Pile.items[p]?.some(test) || !lineOfSight(c, p)) continue;
    [best, bd] = [p, d];
  }
  return best;
}
const goOrDo = (k, p, state, act, extra = {}) => (dist(k.c, p) === 0 ? { state, target: p, mood: '', act, ...extra } : { state, x: Position.x[p], y: Position.y[p], mood: '', act: 'go' });
// Distraer con comida: con hambre (≥ LURE_HUNGER) va por la comida de su dieta que ve tirada y se la come (act `eat`).
function foodStep(k, l) {
  const p = pileNear(k, l, (i) => edible(k.info.diet, i.base));
  return p < 0 ? null : goOrDo(k, p, 'comer', 'eat');
}
// Alcohol: los de `drinks` no se resisten; van y beben un trago (act `drinkPile`: Fortaleza; game.js gasta el trago). `boozy` es
// de systems.js (G4b2: también beben fuera de la guarida, regla `beber`).
function drinkStep(k, l) {
  const p = pileNear(k, l, boozy);
  return p < 0 ? null : goOrDo(k, p, 'beber', 'drinkPile', { item: Pile.items[p].find(boozy).id });
}
// Salir a cazar: con hambre (≥ HUNGRY) y sin comida en la despensa, uno a la vez (Lair.hunt) sale de batida a ≤ LAIR_HUNT_R del
// fogón por HUNT_MS. No sale el jefe ni un centinela que acumula (las bestias de la entrada sí). Ataca la primera presa de su
// `prey` que ve; muerta, un acumulador carga el cadáver y lo lleva al cofre (hoardTake/hoardStash) y una bestia se lo come.
// Termina al haber comida en la despensa o al quitarse el hambre. null = no caza (sigue su rutina).
function huntStep(k, l, sentry, free) {
  const { world, c, info, now } = k, hoarder = hasComponent(world, c, Hoarder);
  if (!info.prey?.length || hasComponent(world, c, Leader) || (sentry && hoarder)) return null;
  if (!(Lair.hunt[c] > now)) {
    if (!free || k.hunger < HUNGRY || pantry(world, l) || (k.lairs.get(l.id) ?? []).some((m) => m !== c && Lair.hunt[m] > now)) return null;
    Lair.hunt[c] = now + HUNT_MS;
    Lair.hx[c] = -1;
    k.events.push({ type: 'lairHunt', a: c, aName: label(world, c) });
  }
  const load = hoarder && Hoarder.load[c].length;
  if (!load && (k.hunger < HUNGRY || pantry(world, l))) { Lair.hunt[c] = 0; return null; }
  if (load) return hoardStep(k, l);
  const corpse = pileNear(k, l, (i) => ITEMS[i.base]?.cat === 'cadaver' && info.prey.includes(ITEMS[i.base].kind), LAIR_HUNT_R);
  if (corpse >= 0) return hoarder ? goOrDo(k, corpse, 'cazar', 'hoardTake') : goOrDo(k, corpse, 'comer', 'eat');
  const t = nearest(world, c, k.seen.filter((o) => hasComponent(world, o, Creature) && info.prey.includes(Creature.kind[o]) && !Creature.owner[o] && targetable(world, o)));
  if (t >= 0) return { state: 'cazar', target: t, mood: 'hostil', act: 'attack' };
  const [f] = lairSpots(l, 'fogon'), hx = f?.x ?? Creature.homeX[c], hy = f?.y ?? Creature.homeY[c];
  if (Lair.hx[c] < 0 || Math.max(Math.abs(Position.x[c] - Lair.hx[c]), Math.abs(Position.y[c] - Lair.hy[c])) <= 2) {
    for (let i = 0; i < 10; i++) {
      const x = hx + Math.round((Math.random() * 2 - 1) * LAIR_HUNT_R), y = hy + Math.round((Math.random() * 2 - 1) * LAIR_HUNT_R);
      if (isWalkable(x, y)) { [Lair.hx[c], Lair.hy[c]] = [x, y]; break; }
    }
  }
  return Lair.hx[c] < 0 ? null : { state: 'batida', x: Lair.hx[c], y: Lair.hy[c], near: 2, mood: '', act: 'go' };
}

// La decisión de quien vive en una guarida: (1) si cayó el jefe, tira Voluntad una vez y, si falla, huye de los intrusos;
// (2) quien despierto ve a un intruso, o recibe un golpe, da la alarma a todos los suyos (evento `lairAlarm`, con ruido); el
// que come o está en el relevo (distraído) solo ve a los que están a ≤ MEAL_NOTICE; (3) con alarma, va por el intruso (el que lo
// atacó, el de la alarma o el más cercano) mientras esté a ≤ LAIR_LEASH de la guarida; si no lo ve pero lo sabe cerca, va a
// buscarlo; (4) sin alarma, su rutina (pedido del usuario: ventanas para colarse): el relevo de los centinelas y la comida
// alrededor del fogón (rules/lairs.js); si no, vuelve a su puesto y ahí duerme en sus horas de descanso (el centinela, solo si
// se durmió: Voluntad contra DOZE_DC) o espera de guardia. El dormido no ve: lo despierta la alarma o un golpe.
// G3b2: sin alarma ni intrusos a la vista, antes que la rutina: beber el alcohol tirado (`drinks`), comer la comida tirada (con
// hambre), salir a cazar (sin despensa), acumular, picar. En el fogón, si hubo comida (st.fed, lairMeal), se le quita el hambre.
// Ebrio (Drunk 1) solo nota a ≤ MEAL_NOTICE; mareado (2) duerme la borrachera (solo lo despierta un golpe).
// G4a2, rasgo `ladron` (el osgo): despierto, sin alarma y fuera de la espera de TRAITS.ladron.every, va en sigilo hacia el
// jugador que duerme (descansa con z) cerca de la guarida y, a su lado, le roba (act `steal`). null = nada que robar.
function thiefStep(k, l, sleeps, all) {
  const { world, c, now } = k;
  if (sleeps || hasComponent(world, c, Sentry) || Lair.alarm[c] > now || hasComponent(world, c, Hoarder) && Hoarder.load[c].length) return null;
  return stealStep(k, all.filter((o) => nearLair(l, Position.x[o], Position.y[o], leashOf(l)))); // G4b2: la regla común (systems.js)
}
// G4b2, rasgo `come_muertos` (el necrófago): el cadáver más cercano a la vista cerca de la guarida (de animal o de persona); va y
// se lo come (act `eat`, mood `comiendo`: el % en el mapa). null = no hay.
const corpseOf = (i) => ITEMS[i.base]?.cat === 'cadaver' || i.base === PERSON_CORPSE;
function corpseStep(k, l) {
  const p = pileNear(k, l, corpseOf);
  if (p < 0) return null;
  return dist(k.c, p) === 0 ? { state: 'comer', target: p, mood: 'comiendo', act: 'eat' } : { state: 'comer', x: Position.x[p], y: Position.y[p], mood: 'comiendo', act: 'go' };
}
// G4c (#108): alguien se enredó en una telaraña de la guarida `id`: la tela tiembla y todos los suyos saben dónde está (alarma con
// eid de intruso, como la del centinela; los despierta). Devuelve cuántos la sintieron (0: no hay nadie de la guarida en el mundo).
export function webAlarm(world, id, eid, now) {
  const all = query(world, [Lair, Creature]).filter((c) => Lair.id[c] === id && targetable(world, c));
  for (const c of all) { Lair.alarm[c] = now + ALARM_MS; Lair.foe[c] = eid; Lair.doze[c] = 0; Creature.nextThink[c] = 0; }
  return all.length;
}
export function lairDecide(k) {
  const { world, c, info, now } = k, l = gameMap.lairs.find((o) => o.id === Lair.id[c]), st = l && world.lairState?.get(l.id);
  if (!st) return null;
  const sentry = hasComponent(world, c, Sentry), h = hourOf(now, world.clockShift), rest = restHours(world, info, now);
  // G4b1: un no muerto no tiene moral (no tira Voluntad ni huye al caer el jefe). G4c (#122): ningún sin mente (`mindless`).
  if (!hasComponent(world, c, Leader) && !mindless(info) && !Lair.morale[c] && lairSlots(l).some((p) => p.leader && st.dead.has(p.slot))) {
    const chief = lairSlots(l).find((p) => p.leader), dc = MORALE_DC + parseInt(CREATURES[chief.kind].hd, 10), roll = dnd.d20();
    Lair.morale[c] = roll + info.saves.vol >= dc ? 1 : 2;
    if (Lair.morale[c] === 2) k.events.push({ type: 'rout', a: c, aName: label(world, c) });
  }
  // G4a2: para una especie ladrona (rasgo `ladron`) el jugador dormido no es un intruso (no da la alarma): es a quien robarle.
  const sleeper = hasTrait(info, 'ladron') ? (o) => sleeping(world, o) : () => false;
  const all = k.seen.filter((o) => intruder(world, o) && !sleeper(o));
  if (Lair.morale[c] === 2) {
    const t = nearest(world, c, all);
    return t < 0 ? null : { state: 'huir', target: t, mood: 'huye', act: 'flee' };
  }
  const a = attacker(k), drunk = hasComponent(world, c, Drunk) ? Drunk.level[c] : 0;
  if (drunk >= 2 && a < 0) return { state: 'dormir', mood: 'durmiendo', act: 'stay' }; // la `z` (y el `¿` de Drunk) en el mapa
  if (a >= 0 || Lair.alarm[c] > now || (sentry && relief(h))) Lair.doze[c] = 0; // lo despiertan un golpe, la alarma o el relevo
  if (sentry && rest && !Lair.doze[c] && now >= Lair.dozeAt[c]) { // (rest es falso para un no muerto: nunca se duerme)
    Lair.dozeAt[c] = now + DOZE_EVERY;
    if (dnd.d20() + info.saves.vol < DOZE_DC) Lair.doze[c] = 1;
  }
  const sleeps = sentry ? !!Lair.doze[c] : rest;
  // G4b1: un no muerto no tiene rutina (ni relevo ni comida): siempre en su puesto, sin ventanas para colarse. G4c: ni un sin mente.
  const routine = mindless(info) ? null : sentry ? (relief(h) ? 'relevo' : null) : !sleeps && mealTime(info.active, h) ? 'comiendo' : null;
  // G4b2: el necrófago comiendo un cadáver también está distraído (solo nota a ≤ MEAL_NOTICE).
  const eating = hasTrait(info, 'come_muertos') && Creature.state[c] === 'comer';
  const foes = routine || drunk || eating ? all.filter((o) => dist(c, o) <= MEAL_NOTICE) : all;
  const asleep = Creature.state[c] === 'dormir' && a < 0;
  const thief = a < 0 && thiefStep(k, l, sleeps, k.seen.filter(sleeper)); // antes de la alarma: al dormido no lo delata, le roba
  if (thief) return thief;
  if (Lair.alarm[c] <= now && !asleep) {
    const t = a >= 0 ? a : nearest(world, c, foes);
    if (t >= 0) {
      for (const m of k.lairs.get(l.id) ?? []) { Lair.alarm[m] = now + ALARM_MS; Lair.foe[m] = t; }
      k.events.push({ type: 'lairAlarm', a: c, b: t, aName: label(world, c), lair: LAIRS[l.kind].name, art: LAIRS[l.kind].art, at: [Position.x[c], Position.y[c]], noise: ALARM_NOISE });
    }
  }
  if (Lair.alarm[c] > now) {
    // G4c (#109, arreglo): un enemigo ya envuelto no cuenta para los de `nido` (lo llevan a la despensa, no lo vigilan).
    const foe = Lair.foe[c], known = targetable(world, foe) && hasComponent(world, foe, Position) && !(hasTrait(info, 'nido') && hasComponent(world, foe, Cocooned));
    const down = hasTrait(info, 'rematador') ? downed(world, c, all) : -1; // G4a2: el gnoll va primero por el caído
    const t = down >= 0 ? down : a >= 0 ? a : known && k.seen.includes(foe) ? foe : nearest(world, c, all);
    // G4a2, rasgo `furtivo` (el osgo): con la alarma se acerca en sigilo (emboscar) y pega desde lo oculto.
    if (t >= 0 && nearLair(l, Position.x[t], Position.y[t], leashOf(l))) return { state: 'guarida', target: t, mood: 'hostil', act: 'attack', sneak: hasTrait(info, 'furtivo') && dist(c, t) > 1 };
    if (t < 0 && known && nearLair(l, Position.x[foe], Position.y[foe], leashOf(l))) return { state: 'alerta', x: Position.x[foe], y: Position.y[foe], mood: 'alerta', act: 'go' };
  }
  // G4c (#109, arreglo): lo que envuelve (rasgo `envolver`, regla `capullo`) arrastra a sus envueltos a la despensa y se los come
  // a su hora también en la guarida (la regla general va después de `guarida`, que siempre decide algo para los suyos).
  const wrap = hasTrait(info, 'envolver') && !Creature.owner[c] && cocoonStep(k);
  if (wrap) return wrap;
  // G4b2: sin alarma ni nadie que note (comiendo, solo lo que esté muy cerca), el necrófago come cadáveres antes que nada.
  const ghoul = !sleeps && !foes.length && Lair.alarm[c] <= now && hasTrait(info, 'come_muertos') && corpseStep(k, l);
  if (ghoul) return ghoul;
  const free = !sleeps && !all.length && Lair.alarm[c] <= now;
  const drink = free && info.drinks && drinkStep(k, l);
  if (drink) return drink;
  const food = free && k.hunger >= LURE_HUNGER && !mindless(info) && foodStep(k, l); // G4c: al sin mente no lo distrae la comida tirada
  if (food) return food;
  const hunt = huntStep(k, l, sentry, free);
  if (hunt) return hunt;
  const hoard = hasComponent(world, c, Hoarder) && !sentry && free && hoardStep(k, l);
  if (hoard) return hoard;
  const mine = hasComponent(world, c, Miner) && !sentry && !sleeps && !routine && !all.length && Lair.alarm[c] <= now && mineStep(k, l);
  if (mine) return mine;
  if (hasComponent(world, c, Miner)) Miner.until[c] = 0; // lo interrumpieron (alarma, comida, sueño): el golpe vuelve a empezar
  const seat = routine && fireSeat(l, c), to = seat ?? { x: Creature.homeX[c], y: Creature.homeY[c] };
  if (Position.x[c] !== to.x || Position.y[c] !== to.y) return { state: routine ?? 'volver', x: to.x, y: to.y, mood: routine ?? '', act: 'go' };
  if (routine === 'comiendo' && st.fed) Creature.hunger[c] = 0; // la olla del fogón (lairMeal sacó comida del cofre)
  if (routine) return { state: routine, mood: routine, act: 'stay' };
  return sleeps ? { state: 'dormir', mood: 'durmiendo', act: 'stay' } : { state: 'guardia', mood: '', act: 'stay' };
}


// Guaridas de monstruos (épica #70, G1): cada LAIR_EVERY, en cada guarida de un área activa (activeAreas, como la fauna) que no
// está vacía, aparecen los de los puestos que faltan (ni vivos ni muertos: world.lairState.dead) en su punto del plano; si es la
// primera vez desde que se pobló, evento `lairStock` (game.js llena el cofre y le pone cerradura). Una guarida vacía
// (`cleared`) pasados REPOP_MS devuelve `lairRepop` con el tipo nuevo (misma tanda, bioma y estructura; puede ser otro).
// Los de la guarida son criaturas como las demás: faunaSystem las quita si su área deja de estar activa (no cuentan como
// muertas) y no ocupan el cupo de la fauna. world.lairState: Map id → {dead: Set de puestos, cleared, stocked}, lo escribe
// solo game/lairs.js.
const LAIR_EVERY = 2000;
export function lairSystem(world, now) {
  if (!world.lairState || now < (world.lairEvery ?? 0)) return [];
  world.lairEvery = now + LAIR_EVERY;
  const events = [], active = activeAreas(world), alive = new Map();
  for (const c of query(world, [Lair])) (alive.get(Lair.id[c]) ?? alive.set(Lair.id[c], new Set()).get(Lair.id[c])).add(Lair.slot[c]);
  for (const l of gameMap.lairs) {
    const st = world.lairState.get(l.id);
    if (!st) continue;
    if (st.cleared) {
      if (now - st.cleared >= REPOP_MS) events.push({ type: 'lairRepop', id: l.id, kind: repopKind(l) });
      continue;
    }
    const s = structureOf(l);
    if (!active.has(`${Math.floor((l.x + s.w / 2) / CHUNK)},${Math.floor((l.y + s.h / 2) / CHUNK)}`)) continue;
    const here = alive.get(l.id);
    let spawned = false;
    for (const p of lairSlots(l)) {
      if (st.dead.has(p.slot) || here?.has(p.slot)) continue;
      // G4c (#109): lo que eclosionó (lairHatch: st.hatched) nace junto al saco (st.hatchFrom) y camina a su puesto.
      const sac = st.hatched?.has(p.slot) && now < st.hatchFrom.until && st.hatchFrom;
      const pos = sac ? freeTileNear(world, sac.x, sac.y, 3) : standsAt(p.kind, p.x, p.y) && !isOccupied(world, p.x, p.y) ? p : freeTileNear(world, p.x, p.y, 4);
      if (!pos) continue;
      spawnLairMember(world, l, p, pos);
      spawned = true;
    }
    if (spawned && !st.stocked) events.push({ type: 'lairStock', id: l.id });
    // G4b1: los muertos se levantan (cripta, `rise`): a la hora de levantarse, una vez por noche, si vive el jefe y falta alguno
    // (game/lairs.js: lairRise los borra de st.dead y fija riseAt; arriba, el próximo paso los vuelve a poner en su punto).
    if (LAIRS[l.kind].rise && riseTime(hourOf(now, world.clockShift)) && now >= (st.riseAt ?? 0)) {
      const slots = lairSlots(l);
      if (!slots.some((p) => p.leader && st.dead.has(p.slot)) && slots.some((p) => st.dead.has(p.slot))) {
        events.push({ type: 'lairRise', id: l.id, next: now + DAY_MS / 2, at: [l.x + (s.w >> 1), l.y + (s.h >> 1)], noise: ALARM_NOISE });
      }
    }
    // G3b2: al empezar cada comida de su especie, la olla sale de la despensa (game/lairs.js: lairMeal fija mealAt y fed). G4b1:
    // no en las guaridas sin despensa (`pantry: false`: los no muertos no comen).
    if (LAIRS[l.kind].pantry !== false && mealTime(CREATURES[LAIRS[l.kind].roles[0].kind]?.active, hourOf(now, world.clockShift)) && now - (st.mealAt ?? 0) > (MEAL_H * DAY_MS) / 24) events.push({ type: 'lairMeal', id: l.id, at: now });
    // G2: las vetas del plano rebrotan una vez por VEIN_REGROW_MS (game/lairs.js: lairVeins las vuelve a poner y fija veinsAt).
    if (now >= (st.veinsAt ?? 0) && lairVeinSpots(l).length) events.push({ type: 'lairVeins', id: l.id, next: now + VEIN_REGROW_MS });
    // G3a: los fosos frente a la entrada se rearman una vez por TRAP_REARM_MS (game/lairs.js: lairTraps; fija trapsAt). G4c (#109):
    // en una guarida que teje (`weave`, la madriguera) es lairWeave (también las telarañas a la vista), y solo mientras viva el jefe.
    const k = LAIRS[l.kind], slots = lairSlots(l), chief = !slots.some((p) => p.leader && st.dead.has(p.slot));
    if (now >= (st.trapsAt ?? 0) && (k.weave ? chief : lairPits(l).length)) events.push({ type: k.weave ? 'lairWeave' : 'lairTraps', id: l.id, next: now + TRAP_REARM_MS });
    // G4c (#109): eclosión. Mientras quede un saco de huevos (puesto `huevos` vivo) y falte alguno de los roles con `hatch`, se
    // agenda (lairHatch con `schedule`) y a los HATCH_MS nacen (lairHatch con `at`, ruido). Sin sacos o sin caídos, se cancela.
    if (slots.some((p) => p.hatch)) {
      const egg = slots.find((p) => p.role === 'huevos' && !st.dead.has(p.slot)), fallen = slots.some((p) => p.hatch && st.dead.has(p.slot));
      if (!(egg && fallen)) { if (st.hatchAt) events.push({ type: 'lairHatch', id: l.id, schedule: 0 }); }
      else if (!st.hatchAt) events.push({ type: 'lairHatch', id: l.id, schedule: now + HATCH_MS });
      else if (now >= st.hatchAt) events.push({ type: 'lairHatch', id: l.id, x: egg.x, y: egg.y, at: [egg.x, egg.y], noise: ALARM_NOISE });
    }
    // G4a1: de noche, las lámparas de la aldea (puntos `luz`) que faltan o se apagaron se vuelven a colgar encendidas
    // (game/lairs.js: lairLights; fija lampsAt: a lo sumo una vez por LAMP_EVERY).
    if (darkness(world, now) > 0 && now >= (st.lampsAt ?? 0) && lairSpots(l, 'luz').some((p) => !(world.lights?.get(`${p.x},${p.y}`)?.until > now))) {
      events.push({ type: 'lairLights', id: l.id, next: now + LAMP_EVERY });
    }
  }
  return events;
}
// El tipo con el que se repuebla la guarida l: uno al azar de su tanda que viva en su bioma y use su misma estructura (el plano
// ya está estampado); si no hay otro, el mismo.
function repopKind(l) {
  const same = Object.keys(LAIRS).filter((k) => LAIRS[k].tier === l.tier && LAIRS[k].biomes.includes(l.b) && LAIRS[k].structure === LAIRS[l.kind].structure);
  return same.length ? same[Math.floor(Math.random() * same.length)] : l.kind;
}
// G4d2: ¿puede estar una criatura de `kind` en (x, y)? Lo transitable, y el agua si nada (los puntos en el agua de la aldea
// lagarto: guerreros sumergidos y cocodrilos). G4c (#109): y un árbol si trepa (las arañas vigías de la madriguera, en la copa).
const standsAt = (kind, x, y) => isWalkable(x, y) || (WATER[tileAt(x, y)] !== undefined && hasTrait(CREATURES[kind], 'nadar'))
  || (TREES.has(tileAt(x, y)) && hasTrait(CREATURES[kind], 'trepar'));
// Un habitante de la guarida l en el puesto p (de lairSlots), en pos: su sitio es el punto del puesto.
function spawnLairMember(world, l, p, pos) {
  const c = spawnCreature(world, p.kind, pos.x, pos.y);
  addComponent(world, c, Lair);
  Lair.id[c] = l.id;
  Lair.slot[c] = p.slot;
  Lair.alarm[c] = 0;
  Lair.foe[c] = -1;
  Lair.morale[c] = 0;
  Lair.doze[c] = 0;
  Lair.dozeAt[c] = 0;
  Lair.hunt[c] = 0;
  Lair.hx[c] = -1;
  Lair.hy[c] = -1;
  if (p.sentry) addComponent(world, c, Sentry);
  if (p.leader) addComponent(world, c, Leader);
  // G4d2: rol con el arma envenenada (`venom` en LAIRS): el veneno del anillo de la guarida (attack() envenena con cada golpe).
  if (p.venom) {
    addComponent(world, c, Venom);
    Venom.kind[c] = poisonOfTier(l.tier);
  }
  // Su sitio es el punto del puesto; G4b1: si no se pisa (una tumba: el muerto sale a su lado), la casilla donde apareció.
  const walk = standsAt(p.kind, p.x, p.y);
  Creature.homeX[c] = walk ? p.x : pos.x;
  Creature.homeY[c] = walk ? p.y : pos.y;
  return c;
}

