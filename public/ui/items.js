// Inventario, recoger y soltar (como DCSS). Arma los menús de ui/menu.js sobre el catálogo de objetos
// que manda el servidor en `init`. El cliente solo envía intenciones (`pickup`, `drop`, `equip`, `throw`).
import { menu, letterFor } from './menu.js';
import { esc } from './keys.js';

const GROUPS = { arma: 'Armas', armadura: 'Armaduras', escudo: 'Escudos', municion: 'Munición', comida: 'Comida', carnada: 'Carnada', material: 'Materiales', cadaver: 'Cadáveres' };
const ORDER = ['arma', 'armadura', 'escudo', 'municion', 'comida', 'carnada', 'material', 'cadaver'];
const TOOLS = { hacha: 'talar árboles', pico: 'picar rocas y montaña', cuchillo: 'despiezar cadáveres' };

// Nombre con cantidad ("20 flechas").
const named = (c, qty) => (qty > 1 ? `${qty} ${c.plural ?? c.name}` : c.name);

// [{id, base, equipped, qty}] → filas de menú ordenadas por categoría, nombre e id (así se asignan las letras).
export function rows(items, catalog) {
  const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
  return items
    .map((i) => ({ id: i.id, equipped: !!i.equipped, name: named(catalog[i.base], i.qty), cat: catalog[i.base].cat, base: i.base }))
    .map((r) => ({ ...r, group: GROUPS[r.cat] ?? 'Otros' }))
    .sort((a, b) => rank(a.cat) - rank(b.cat) || a.name.localeCompare(b.name) || a.id - b.id);
}

// Estadísticas D&D del objeto para la ficha.
function stats(it) {
  const crit = (c) => `${c[0] < 20 ? `${c[0]}–20` : '20'}/×${c[1]}`;
  const sg = (n) => (n >= 0 ? `+${n}` : `${n}`);
  if (it.cat === 'arma') {
    const reach = it.ammo ? [`A distancia: incremento ${it.range} pies, alcance ${it.fireTiles} casillas; dispara ${it.ammo}s`]
      : it.thrown ? [`Arrojadiza: incremento ${it.range} pies, alcance ${it.throwTiles} casillas`] : [];
    return [`Arma ${it.prof}, ${it.hands === 2 ? 'a dos manos' : it.light ? 'ligera' : 'a una mano'}`,
      `Daño ${it.dmg} (${it.dmgType}), crítico ${crit(it.crit)}`, ...reach,
      ...(it.tool ? [`Herramienta (${it.tool}): sirve para ${TOOLS[it.tool]} con c, basta con llevarla`] : []),
      `Peso ${it.lb} lb, coste ${it.cost}`];
  }
  const rot = it.rotMin ? [`Se pudre a los ${it.rotMin >= 60 ? `${it.rotMin / 60} h` : `${it.rotMin} min`} (también encima)`] : [];
  if (it.cat === 'material') return [`Material: se obtiene con los oficios (c) o fabricando (C)`, `Peso ${it.lb} lb`];
  if (it.cat === 'carnada') return ['Carnada para pescar: se encuentra inspeccionando (e) o atrapando bichos (chocando contra ellos). No se pudre', `Peso ${it.lb} lb`];
  if (it.cat === 'comida') return ['Comida: se come sola descansando junto a una fogata (z) y te cura más rápido', ...rot, `Peso ${it.lb} lb`];
  if (it.cat === 'cadaver') return ['Cadáver: despiézalo con un cuchillo (c hacia él) para sacar carne, piel y hueso', ...rot, `Peso ${it.lb} lb`];
  if (it.cat === 'municion') return [`Munición (${it.ammo}): se dispara con f`, `Peso ${it.lb} lb, coste ${it.cost}`];
  return [
    it.cat === 'armadura' ? `Armadura ${it.weight}` : 'Escudo',
    `Bono a la CA ${sg(it.ac)}, Des máx. ${it.maxDex ?? '—'}, penalizador ${it.penalty}, fallo arcano ${it.arcane} %`,
    ...(it.speed ? [`Velocidad ${it.speed} pies`] : []),
    `Peso ${it.lb} lb, coste ${it.cost}`,
  ];
}

// ctx: { self(), catalog(), send(msg), open(view) }  (open(null) cierra el panel)
export function inventoryMenu(ctx) {
  const load = () => ctx.self()?.sheet?.load;
  const inv = menu({
    get title() { const l = load(); return l ? `Inventario — ${Math.round(l.lb)} / ${l.heavy} lb (carga ${l.name})` : 'Inventario'; },
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra o Enter: ver objeto · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    onPick: (row) => ctx.open(itemView(ctx, row.id, inv)),
  });
  return inv;
}

// Tecla para equipar/quitar según la categoría (como DCSS): w empuña armas, W se pone armaduras y escudos.
const equipKey = (cat) => (cat === 'arma' ? 'w' : 'W');

// Menú de lo que se puede empuñar (w) o poner (W). Cada objeto conserva su letra del inventario
// (como DCSS). Elegir algo equipado lo quita.
export function equipMenu(ctx, cats, title) {
  return menu({
    title,
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog())
      .map((r, i) => ({ ...r, letter: letterFor(i) }))
      .filter((r) => cats.includes(r.cat)),
    help: 'letra o Enter: equipar / quitar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    onPick: (row) => {
      ctx.send({ t: 'equip', id: row.id });
      return 'close';
    },
  });
}

// Ficha de un objeto del inventario con sus acciones.
function itemView(ctx, id, back) {
  const cat = () => ctx.catalog()[(ctx.self()?.items ?? []).find((i) => i.id === id)?.base]?.cat;
  return {
    onKey: (e) => {
      if (e.key === 'Escape') return void ctx.open(back);
      if (e.key === equipKey(cat()) || e.key === 'Enter') ctx.send({ t: 'equip', id });
      if (e.key === 'd') {
        ctx.send({ t: 'drop', ids: [id] });
        ctx.open(back);
      }
      if (e.key === 'F') ctx.aim('throw', id);
    },
    render: () => {
      const it = (ctx.self()?.items ?? []).find((i) => i.id === id);
      if (!it) return '<div class="menu-empty">(ya no lo tienes)</div><div class="menu-help">Esc: volver</div>';
      const c = ctx.catalog()[it.base];
      return `<div class="menu-title ${it.equipped ? 'eq' : ''}">${esc(c.name)}${it.equipped ? ' (equipado)' : ''}</div>`
        + stats(c).map((l) => `<div>${esc(l)}</div>`).join('')
        + `<div class="menu-help">${c.cat === 'municion' || c.cat === 'material' ? '' : `${equipKey(c.cat)} / Enter: ${it.equipped ? 'quitar' : c.cat === 'arma' ? 'empuñar' : 'ponerse'} · `}F: arrojar · d: soltar · Esc: volver</div>`;
    },
  };
}

// Arrojar (F): cualquier objeto, con su letra del inventario. Elegirlo pasa al apuntado.
export function throwMenu(ctx) {
  return menu({
    title: 'Arrojar (armas arrojadizas: daga, lanza, jabalina; lo demás es improvisado)',
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra o Enter: elegir y apuntar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cancelar',
    onPick: (row) => ctx.aim('throw', row.id),
  });
}

export function dropMenu(ctx) {
  return menu({
    title: 'Soltar',
    multi: true,
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra / Espacio: marcar · , : todos · Enter: soltar · Esc: cancelar',
    onConfirm: (ids) => ctx.send({ t: 'drop', ids }),
  });
}

// pile(): items [{id, base, qty}] del montón donde está el jugador (o []).
export function pickupMenu(ctx, pile) {
  return menu({
    title: 'Recoger',
    multi: true,
    items: () => rows(pile(), ctx.catalog()),
    help: 'letra / Espacio: marcar · , : todos · Enter: recoger · Esc: cancelar',
    onConfirm: (ids) => ctx.send({ t: 'pickup', ids }),
  });
}
