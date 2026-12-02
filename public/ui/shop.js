// Tienda de un vendedor de la ciudad (hoja de ruta de la ciudad, fase 3): en dos columnas, | lo que vende (de su cofre) |
// ficha del objeto, precio y tu bolsa |. Enter compra 1; `+` compra 5 (o lo que quede). Llega del servidor (`shop`) y se
// actualiza tras cada compra. El servidor valida todo (al lado, stock, monedas, peso).
import { menu } from './menu.js';
import { esc } from './keys.js';
import { rows, stats, purse, money } from './items.js';

// ctx: { self(), catalog(), send, shop() → {dx, dy, name, items: [{id, base, qty, price}]} }.
export function shopView(ctx) {
  const s = () => ctx.shop();
  const list = () => rows(s()?.items ?? [], ctx.catalog()).map((r) => {
    const it = s().items.find((i) => i.id === r.id);
    return { ...r, name: `${r.name} — ${money(it.price)} c/u`, price: it.price, qty: it.qty };
  });
  const buy = (r, n) => ctx.send({ t: 'buy', dx: s().dx, dy: s().dy, id: r.id, qty: Math.min(n, r.qty) });
  const m = menu({
    get title() { return `${s()?.name ?? 'Vendedor'} — vende lo de su cofre (tu bolsa: ${money(purse(ctx.self()?.items ?? [], ctx.catalog()))})`; },
    items: list,
    help: 'letra / ↑↓: elegir · Enter: comprar 1 · +: comprar 5 · Esc: cerrar',
    onPick: () => {}, // elegir solo mueve el cursor; Enter compra (onKey)
  });
  return {
    onKey: (e) => {
      if (e.key === 'Escape') return 'close';
      const cur = list()[m.cursor];
      if (e.key === 'Enter') return void (cur && buy(cur, 1));
      if (e.key === '+') return void (cur && buy(cur, 5));
      m.onKey(e);
    },
    render: () => {
      const all = list(), cur = all[Math.min(m.cursor, all.length - 1)], c = cur && ctx.catalog()[cur.base];
      const info = !cur ? 'No le queda nada a la venta: repone cada día.'
        : [`<b>${esc(c.name)}</b>`, `Precio: ${money(cur.price)} c/u · quedan ${cur.qty}`, ...stats(c).map(esc)].join('<br>');
      const html = m.render(), [head, ...rest] = html.split('</div>');
      return `${head}</div><div class="split"><div class="split-list">${rest.join('</div>')}</div><div class="split-info">${info}</div></div>`;
    },
  };
}
