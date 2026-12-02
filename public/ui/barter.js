// Trueque entre jugadores (hoja de ruta de la ciudad, fase 6; estilo Divinity: Original Sin). Dos columnas: | tu inventario
// (lo que ofreces, marcado) | las dos ofertas con su valor y quién aceptó |. El estado llega del servidor (`barter`) y se
// actualiza con cada cambio de cualquiera de los dos; el servidor valida y hace el intercambio cuando los dos aceptan.
//   letra / ↑↓: elegir   Espacio: ofrecer 1 más   +: 10 más   -: 1 menos   0: sacarlo de la oferta   *: ofrecer todo
//   =: igualar con tus monedas el valor de su oferta   Enter: aceptar (o retirar)   Esc: cancelar el trueque (para los dos)
// (las letras eligen objetos, como en todos los menús: por eso las acciones van con signos)
import { menu } from './menu.js';
import { esc } from './keys.js';
import { rows, money } from './items.js';

// ctx: { self(), catalog(), send, barter() → {with, mine, theirs, value: {me, them}, ok: {me, them}} }.
export function barterView(ctx) {
  const b = () => ctx.barter();
  const offered = (id) => b()?.mine.find((i) => i.id === id)?.qty ?? 0;
  const inv = () => (ctx.self()?.items ?? []).filter((i) => !i.equipped);
  const list = () => rows(inv(), ctx.catalog()).map((r) => {
    const n = offered(r.id), it = inv().find((i) => i.id === r.id);
    return { ...r, qty: it.qty, name: n ? `${r.name}  [ofreces ${n}]` : r.name };
  });
  const set = (r, qty) => ctx.send({ t: 'barterSet', id: r.id, qty: Math.max(0, Math.min(qty, r.qty)) });
  const m = menu({
    get title() { return `Trueque con ${b()?.with ?? '…'} — tu inventario (lo equipado no se ofrece)`; },
    items: list,
    help: 'Espacio: +1 · +: +10 · -: −1 · 0: quitar · *: todo · =: igualar · Enter: aceptar · Esc: cancelar',
    onPick: () => {}, // elegir solo mueve el cursor
  });
  const side = (items) => (items.length ? items.map((i) => esc(ctx.catalog()[i.base] ? (i.qty > 1 ? `${i.qty} ${ctx.catalog()[i.base].plural ?? ctx.catalog()[i.base].name}` : ctx.catalog()[i.base].name) : i.base)).join('<br>') : '<i>nada</i>');
  return {
    onKey: (e) => {
      if (e.key === 'Escape') { ctx.send({ t: 'barterCancel' }); return 'close'; }
      const cur = list()[m.cursor];
      if (e.key === 'Enter') return void ctx.send({ t: 'barterOk' });
      if (e.key === '=') return void ctx.send({ t: 'barterEven' });
      if (cur && e.key === ' ') { e.preventDefault?.(); return void set(cur, offered(cur.id) + 1); }
      if (cur && e.key === '+') return void set(cur, offered(cur.id) + 10);
      if (cur && e.key === '-') return void set(cur, offered(cur.id) - 1);
      if (cur && e.key === '0') return void set(cur, 0);
      if (cur && e.key === '*') return void set(cur, cur.qty);
      m.onKey(e);
    },
    render: () => {
      const s = b();
      if (!s) return '';
      const ok = (yes) => (yes ? '<span class="eq">ACEPTA</span>' : 'todavía no acepta');
      const info = [
        `<b>Tu oferta</b> (vale ${money(s.value.me)}) — tú: ${ok(s.ok.me)}`, side(s.mine), '',
        `<b>Oferta de ${esc(s.with)}</b> (vale ${money(s.value.them)}) — ${ok(s.ok.them)}`, side(s.theirs), '',
        s.value.me < s.value.them ? `Le faltan ${money(s.value.them - s.value.me)} a tu oferta para igualar la suya (=).`
          : s.value.me > s.value.them ? `Tu oferta vale ${money(s.value.me - s.value.them)} más que la suya.` : 'Las ofertas valen lo mismo.',
        'Cualquier cambio borra las dos aceptaciones. Aceptar sin pedir nada es regalar.',
      ].join('<br>');
      const html = m.render(), [head, ...rest] = html.split('</div>');
      return `${head}</div><div class="split"><div class="split-list">${rest.join('</div>')}</div><div class="split-info">${info}</div></div>`;
    },
  };
}
