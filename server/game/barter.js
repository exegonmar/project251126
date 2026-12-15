// Trueque entre jugadores (ciudad, fase 6; estilo Divinity: Original Sin).
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { entityExists, hasComponent } from 'bitecs';
import * as db from '../db.js';
import { Actor, Dying, Ghost, Inventory, Look, Position } from '../ecs/components.js';
import { lbOf, tire } from '../ecs/systems.js';
import { INVENTORY_MAX, handleEvents, log, send, sockets } from '../game.js';
import { ITEMS, itemName, priceOf } from '../rules/items.js';
import { FATIGUE, limits } from '../rules/load.js';
import { addToInventory, plain } from './items.js';
import { world } from './state.js';

// ---------- Ciudad, fase 6: trueque entre jugadores (estilo Divinity: Original Sin) ----------
// Dos jugadores al lado abren una ventana compartida; cada uno pone en su oferta objetos de su inventario (las monedas también
// son objetos) con la cantidad que quiera. Se ve el valor de cada oferta (precio de D&D, priceOf; monedas, su valor). Igualar
// (`barterEven`) suma de tus monedas lo que falta para llegar al valor de la otra. Cada uno acepta (`barterOk`); cualquier cambio
// borra las dos aceptaciones; con las dos, se intercambia de una vez (validando que todo siga ahí, el peso y las letras). Se
// cancela con Esc, alejándose (> BARTER_R), muriendo o saliendo. `barters`: eid → sesión {a, b, offer: Map eid → Map id → qty,
// ok: Set}; las dos claves apuntan a la misma sesión (eids: se limpia al cancelar, también en leavePlayer).
export const barters = new Map(), BARTER_R = 2;
export const other = (s, eid) => (s.a === eid ? s.b : s.a);
export const offerList = (s, eid) => [...s.offer.get(eid)].map(([id, qty]) => ({ ...Inventory.items[eid].find((i) => i.id === id), qty })).filter((i) => i.base);
export const unitValue = (base) => ITEMS[base].coin ?? priceOf(base) ?? 0;
export const offerValue = (s, eid) => offerList(s, eid).reduce((t, i) => t + unitValue(i.base) * i.qty, 0);
export function sendBarter(s) {
  for (const me of [s.a, s.b]) {
    const them = other(s, me);
    send(sockets.get(me), {
      t: 'barter', with: Look.name[them],
      mine: offerList(s, me).map(({ id, base, qty }) => ({ id, base, qty })), theirs: offerList(s, them).map(({ base, qty }) => ({ base, qty })),
      value: { me: offerValue(s, me), them: offerValue(s, them) }, ok: { me: s.ok.has(me), them: s.ok.has(them) },
    });
  }
}
export function endBarter(eid, why) {
  const s = barters.get(eid);
  if (!s) return;
  for (const p of [s.a, s.b]) {
    barters.delete(p);
    if (sockets.has(p)) send(sockets.get(p), { t: 'barter', closed: true });
    if (sockets.has(p) && why) log(p, 'warn', `Se cancela el trueque: ${why === 'cancelaste' ? (p === eid ? 'lo cancelaste' : `${Look.name[eid]} lo canceló`) : why}.`);
  }
}
export const barterNear = (s) => [s.a, s.b].every((p) => entityExists(world, p) && sockets.has(p) && !hasComponent(world, p, Ghost) && !hasComponent(world, p, Dying))
  && Math.max(Math.abs(Position.x[s.a] - Position.x[s.b]), Math.abs(Position.y[s.a] - Position.y[s.b])) <= BARTER_R;
export let barterAt = 0;
export function barterCheck(now) { // cada segundo: los que se alejaron o cayeron cancelan
  if (now < barterAt) return;
  barterAt = now + 1000;
  for (const s of new Set(barters.values())) if (!barterNear(s)) endBarter(s.a, 'se separaron');
}
// Cambia la oferta de eid: se borran las dos aceptaciones y se avisa a los dos.
export function setOffer(s, eid, id, qty) {
  if (qty > 0) s.offer.get(eid).set(id, qty);
  else s.offer.get(eid).delete(id);
  s.ok.clear();
  sendBarter(s);
}
// Hace el intercambio (los dos aceptaron). Valida que todo siga en el inventario, que no esté equipado, el peso y las letras.
export function doBarter(s) {
  const give = { [s.a]: offerList(s, s.a), [s.b]: offerList(s, s.b) };
  for (const p of [s.a, s.b]) {
    for (const i of give[p]) {
      const it = Inventory.items[p].find((x) => x.id === i.id);
      if (!it || it.equipped || it.qty < i.qty) return s.ok.clear(), sendBarter(s), log(s.a, 'warn', 'El trueque cambió (algo ya no está): revisen las ofertas.'), log(s.b, 'warn', 'El trueque cambió (algo ya no está): revisen las ofertas.');
    }
  }
  for (const p of [s.a, s.b]) {
    const q = other(s, p), inLb = lbOf(world, give[q]), outLb = lbOf(world, give[p]);
    const rows = give[q].filter((i) => !(ITEMS[i.base].stack && !ITEMS[i.base].rotMin && plain(i) && Inventory.items[p].some((x) => x.base === i.base && plain(x)))).length;
    const freed = give[p].filter((i) => Inventory.items[p].find((x) => x.id === i.id).qty === i.qty).length;
    const why = Inventory.items[p].length - freed + rows > INVENTORY_MAX ? 'no le caben tantas cosas' : lbOf(world, Inventory.items[p]) - outLb + inLb > limits(Actor.stats[p].ab.fue).heavy ? 'no puede cargar tanto peso' : null;
    if (why) {
      s.ok.clear();
      sendBarter(s);
      for (const r of [s.a, s.b]) log(r, 'warn', `No se puede cerrar el trueque: ${Look.name[p]} ${why}.`);
      return;
    }
  }
  const moved = {};
  for (const p of [s.a, s.b]) { // primero se saca todo de los dos inventarios
    moved[p] = give[p].map((i) => {
      const it = Inventory.items[p].find((x) => x.id === i.id);
      if (it.qty === i.qty) {
        Inventory.items[p] = Inventory.items[p].filter((x) => x !== it);
        return { id: it.id, base: it.base, qty: it.qty };
      }
      it.qty -= i.qty;
      db.setQty(it.id, it.qty);
      return { id: db.createItem(null, it.base, { qty: i.qty }), base: it.base, qty: i.qty };
    });
  }
  const events = [];
  for (const p of [s.a, s.b]) {
    const q = other(s, p);
    if (moved[q].length) addToInventory(p, moved[q]);
    world.dirtySelf.add(p);
    tire(world, p, FATIGUE.trade, events);
    events.push({ type: 'barterDone', a: p, bName: Look.name[q], got: moved[q].map((i) => itemName(i.base, i.qty)).join(', '), gave: moved[p].map((i) => itemName(i.base, i.qty)).join(', '), private: true });
  }
  for (const p of [s.a, s.b]) barters.delete(p);
  for (const p of [s.a, s.b]) send(sockets.get(p), { t: 'barter', closed: true });
  handleEvents(events);
}
