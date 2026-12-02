// Tienda de un vendedor de la ciudad (hoja de ruta de la ciudad, fases 3 y 5): en dos columnas, | lista | ficha del objeto,
// precio y las bolsas |. Tab alterna entre comprar (lo de su cofre) y vender (lo de tu inventario que le interesa, a la mitad
// del precio de D&D, si le alcanza su bolsa). Enter compra o vende 1; `+` 5 (o lo que quede). Llega del servidor (`shop`) y se
// actualiza tras cada operación. El servidor valida todo (al lado, stock, monedas, peso, su bolsa).
import { menu } from './menu.js';
import { esc } from './keys.js';
import { rows, stats, purse, money } from './items.js';

// ctx: { self(), catalog(), send, shop() → {dx, dy, name, items, buys, purse} }.
export function shopView(ctx) {
  const s = () => ctx.shop();
  let selling = false;
  const list = () => {
    const src = (selling ? s()?.buys : s()?.items) ?? [];
    return rows(src, ctx.catalog()).map((r) => {
      const it = src.find((i) => i.id === r.id);
      return { ...r, name: `${r.name} — ${money(it.price)} c/u`, price: it.price, qty: it.qty };
    });
  };
  const deal = (r, n) => ctx.send({ t: selling ? 'sell' : 'buy', dx: s().dx, dy: s().dy, id: r.id, qty: Math.min(n, r.qty) });
  const m = menu({
    get title() {
      return `${s()?.name ?? 'Vendedor'} — ${selling ? 'VENDER (Tab: comprar)' : 'COMPRAR (Tab: vender)'} · tu bolsa ${money(purse(ctx.self()?.items ?? [], ctx.catalog()))}`
        + ` · la suya ${money(s()?.purse ?? 0)}`;
    },
    items: list,
    help: `letra / ↑↓: elegir · Enter: ${selling ? 'vender' : 'comprar'} 1 · +: 5 · Tab: ${selling ? 'comprar' : 'vender'} · Esc: cerrar`,
    onPick: () => {}, // elegir solo mueve el cursor; Enter compra o vende (onKey)
  });
  return {
    onKey: (e) => {
      if (e.key === 'Escape') return 'close';
      if (e.key === 'Tab') {
        e.preventDefault?.();
        selling = !selling;
        m.cursor = 0;
        return;
      }
      const cur = list()[m.cursor];
      if (e.key === 'Enter') return void (cur && deal(cur, 1));
      if (e.key === '+') return void (cur && deal(cur, 5));
      m.onKey(e);
    },
    render: () => {
      const all = list(), cur = all[Math.min(m.cursor, all.length - 1)], c = cur && ctx.catalog()[cur.base];
      const info = !cur ? (selling ? 'No llevas nada que le interese (compra lo de su oficio; lo equipado no se vende).' : 'No le queda nada a la venta: repone cada día.')
        : [`<b>${esc(c.name)}</b>`, `${selling ? 'Te paga' : 'Precio'}: ${money(cur.price)} c/u · ${selling ? 'tienes' : 'quedan'} ${cur.qty}`, ...stats(c).map(esc)].join('<br>');
      const html = m.render(), [head, ...rest] = html.split('</div>');
      return `${head}</div><div class="split"><div class="split-list">${rest.join('</div>')}</div><div class="split-info">${info}</div></div>`;
    },
  };
}
