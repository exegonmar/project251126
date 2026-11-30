// Menú de fabricación (tecla C): recetas que manda el servidor en `init` (server/rules/recipes.js).
// Muestra los materiales y cuántos llevas; el servidor valida y tira (d20 + Supervivencia).
import { menu } from './menu.js';

// ctx: { self(), catalog(), open(view) }; list(): recetas [{key, name, needs, place, fire, skill}] (agrupadas por habilidad);
// pick(receta): envía el mensaje y no devuelve nada, o devuelve una ventana a abrir (pedir dirección).
export function craftMenu(ctx, list, pick) {
  const have = (base) => (ctx.self()?.items ?? []).reduce((n, i) => n + (i.base === base ? i.qty : 0), 0);
  const named = (base, n) => {
    const c = ctx.catalog()[base];
    return `${n} ${n > 1 ? c.plural ?? c.name : c.name}`;
  };
  const row = (r) => {
    const needs = Object.entries(r.needs);
    const ok = needs.every(([base, n]) => have(base) >= n);
    const mats = needs.map(([base, n]) => `${named(base, n)} (tienes ${have(base)})`).join(', ');
    return { id: r.key, name: `${r.name}: ${mats}${r.fire ? ' (junto a una fogata)' : ''}${ok ? '' : ' — faltan materiales'}`, group: r.skill ?? 'Supervivencia', recipe: r };
  };
  return menu({
    title: 'Fabricar',
    items: () => list().map(row),
    onPick: (it) => {
      const next = pick(it.recipe);
      if (!next) return 'close';
      ctx.open(next);
    },
    help: 'letra o Enter: fabricar (tirada d20 + la habilidad de su grupo) · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
  });
}
