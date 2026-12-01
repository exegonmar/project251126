// Ventana del cofre (industria, fase 2): dos listas, lo que hay en el cofre (sacar) y tu inventario (guardar); Tab cambia
// de lista. Se marcan varias cosas como al recoger. El contenido llega del servidor (`chest`) y se actualiza tras cada cambio.
import { menu } from './menu.js';
import { rows } from './items.js';

// ctx: { self(), catalog(), send, chest() → {dx, dy, items, max} }.
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); // el cofre o el comedero (mascotas, fase 2: `name` del mensaje chest)

export function chestView(ctx) {
  const c = () => ctx.chest();
  // Alforjas (mascotas, fase 4): lo que aguanta el animal (maxLb).
  const lbText = () => (c()?.maxLb ? ` · ${Math.round((c().items ?? []).reduce((t, i) => t + (ctx.catalog()[i.base]?.lb ?? 0) * i.qty, 0))}/${c().maxLb} lb` : '');
  const take = menu({
    get title() { return `${cap(c()?.name ?? 'cofre')} — ${c()?.items.length ?? 0} / ${c()?.max ?? 0}${lbText()} (Tab: guardar de tu inventario)`; },
    multi: true,
    items: () => rows(c()?.items ?? [], ctx.catalog()),
    help: 'letra / Espacio: marcar · , : todos · Enter: sacar · Tab: guardar · Esc: cerrar',
    onConfirm: (ids) => ctx.send({ t: 'unstash', ids, dx: c().dx, dy: c().dy }),
  });
  const put = menu({
    title: 'Guardar en el cofre (Tab: ver el cofre)',
    multi: true,
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra / Espacio: marcar · , : todos · Enter: guardar · Tab: ver el cofre · Esc: cerrar',
    onConfirm: (ids) => ctx.send({ t: 'stash', ids, dx: c().dx, dy: c().dy }),
  });
  let cur = take;
  return {
    onKey: (e) => {
      if (e.key === 'Tab') {
        e.preventDefault?.();
        cur = cur === take ? put : take;
        return;
      }
      if (e.key === 'Escape') return 'close';
      if (e.key === 'Enter') { // confirmar no cierra: se sigue guardando o sacando
        cur.onKey(e);
        return;
      }
      return cur.onKey(e);
    },
    render: () => cur.render(),
  };
}
