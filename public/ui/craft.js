// Menús de construir (B) y fabricar (C) al estilo CDDA (industria, fase 4): pestañas por lo que se obtiene, lista de la
// pestaña y, a su derecha (| lista | info |), el detalle de la receta del cursor (habilidad, dificultad, estación, herramienta y materiales con lo que
// llevas y lo que hay cerca). Las recetas llegan en `init` (server/rules/recipes.js, con `tab`); lo cercano (montones y
// cofres a la vista a ≤ 6 casillas) lo manda el servidor en `near` al abrir. El servidor valida y lo hace como un trabajo.
import { menuDir, esc } from './keys.js';
import { letterFor } from './menu.js';

// ctx: { self(), catalog(), near() → {base: n}, tabs() → {craft: [...], build: [...]} }; mode: 'craft' | 'build';
// list(): recetas a mostrar; pick(receta): manda el mensaje o devuelve una ventana a abrir (pedir dirección).
export function craftMenu(ctx, mode, list, pick) {
  const cat = () => ctx.catalog();
  const counts = (items, need) => items.reduce((n, i) => n + (i.base === need || cat()[i.base]?.is === need ? i.qty : 0), 0);
  const nearCount = (need) => Object.entries(ctx.near() ?? {}).reduce((n, [b, q]) => n + (b === need || cat()[b]?.is === need ? q : 0), 0);
  const carried = (need) => counts(ctx.self()?.items ?? [], need);
  const have = (need) => carried(need) + nearCount(need);
  const named = (base, n) => {
    const c = cat()[base];
    return `${n} ${c.group?.[n > 1 ? 1 : 0] ?? (n > 1 ? c.plural ?? c.name : c.name)}`;
  };
  // ¿Hay una herramienta de tipo `tool` encima o cerca?
  const hasTool = (tool) => [...(ctx.self()?.items ?? []).map((i) => i.base), ...Object.keys(ctx.near() ?? {})].some((b) => cat()[b]?.tool === tool);
  // Grados (épica #44): no hay rango mínimo; «imposible» = ni con un 20 llega a la CD (bono de la hoja + 20 < CD).
  const bonus = (r) => ctx.self()?.sheet?.skills?.find((k) => k.key === r.skillKey)?.total ?? 0;
  const locked = (r) => bonus(r) + 20 < r.dc;
  const sg = (n) => (n >= 0 ? `+${n}` : `${n}`);
  // Supervivencia, fase 7: tragos de `l` en los odres y baldes que llevas (el agua del pan).
  const tragos = (l) => (ctx.self()?.items ?? []).reduce((t, i) => t + (cat()[i.base]?.holds === l ? i.fill ?? cat()[i.base].cap : 0), 0);
  const wet = (r) => Object.entries(r.liquid ?? {}).every(([l, n]) => tragos(l) >= n);
  const ready = (r) => !locked(r) && Object.entries(r.needs).every(([b, n]) => have(b) >= n) && wet(r) && (!r.tool || hasTool(r.tool));

  let tab = 0, cursor = 0;
  const tabs = () => ctx.tabs()[mode].filter((t) => list().some((r) => r.tab === t));
  // La pestaña actual: primero lo que puedes hacer ya, luego lo que te falta, al final lo bloqueado por rango.
  const rows = () => {
    const t = tabs()[tab];
    const score = (r) => (ready(r) ? 0 : locked(r) ? 2 : 1);
    return list().filter((r) => r.tab === t).sort((a, b) => score(a) - score(b));
  };
  const choose = (r) => {
    if (!r) return;
    const next = pick(r);
    if (!next) return 'close';
    ctx.open(next); // pedir dirección (construir)
  };

  const view = {
    onKey: (e) => {
      if (e.key === 'Escape') return 'close';
      const n = tabs().length;
      if (e.key === 'Tab') { // Tab / Shift+Tab: pestaña siguiente / anterior (como CDDA)
        e.preventDefault?.();
        tab = (tab + (e.shiftKey ? n - 1 : 1)) % Math.max(1, n);
        cursor = 0;
        return;
      }
      const dir = menuDir(e);
      if (dir) {
        if (dir[0] && !dir[1]) { // ← → / numpad 4 6 / Ctrl+h l: cambiar de pestaña
          tab = (tab + dir[0] + n) % Math.max(1, n);
          cursor = 0;
        } else if (dir[1]) {
          const len = rows().length;
          if (len) cursor = (cursor + dir[1] + len) % len;
        }
        return;
      }
      const list2 = rows();
      if (e.key === 'Enter') return choose(list2[cursor]);
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
      const i = list2.findIndex((r, idx) => letterFor(idx) === e.key);
      if (i >= 0) return choose(list2[i]);
    },
    render: () => {
      const ts = tabs();
      tab = Math.min(tab, Math.max(0, ts.length - 1));
      const list2 = rows();
      cursor = Math.max(0, Math.min(cursor, list2.length - 1));
      let html = `<div class="menu-title">${mode === 'build' ? 'Construir' : 'Fabricar'}</div>`;
      html += `<div class="craft-tabs">${ts.map((t, i) => `<span class="${i === tab ? 'tab-cur' : 'tab'}">${esc(t)}</span>`).join(' ')}</div>`;
      // Dos columnas (regla de los menús): | lista | info de lo seleccionado |.
      let left = list2.length ? '' : '<div class="menu-empty">(nada)</div>', info = '';
      list2.forEach((r, i) => {
        const cls = [i === cursor ? 'cur' : '', ready(r) ? 'craft-ok' : locked(r) ? 'craft-locked' : 'craft-missing'].join(' ');
        left += `<div class="${cls}">${letterFor(i)} - ${esc(r.name)} <span class="craft-skill">(${esc(r.skill)}, ${esc(r.grade)})</span></div>`;
      });
      const r = list2[cursor];
      if (r) {
        const line = (ok, text) => `<div class="${ok ? 'craft-ok' : 'craft-missing'}">${esc(text)}</div>`;
        let d = '<div class="menu-group">Detalle</div>';
        d += line(!locked(r), `Habilidad: ${r.skill} · grado ${r.grade} · CD ${r.dc} · tu bono ${sg(bonus(r))}${locked(r) ? ' (imposible: ni con un 20)' : ''}`);
        if (Object.keys(r.lose ?? {}).length) d += line(true, `Si fallas pierdes: ${Object.entries(r.lose).map(([b, n]) => named(b, n)).join(', ')}`);
        if (r.item) d += line(true, `Obtienes: ${cat()[r.item]?.name ?? r.item}`);
        if (r.vehicle) d += line(true, `Obtienes: ${r.vehicle} (aparece a tu lado; G la agarra)`);
        if (r.place) d += line(true, 'Se construye en una casilla vecina (pide la dirección)');
        if (r.fire) d += line(true, 'Junto a una fogata encendida');
        if (r.stationName) d += line(true, `Junto a: ${r.stationName}`);
        if (r.tool) d += line(hasTool(r.tool), `Herramienta: ${r.tool}${hasTool(r.tool) ? '' : ' (no tienes ni hay cerca)'}`);
        for (const [b, n] of Object.entries(r.needs)) {
          d += line(have(b) >= n, `${named(b, n)} — llevas ${carried(b)}, cerca ${nearCount(b)}`);
        }
        for (const [l, n] of Object.entries(r.liquid ?? {})) d += line(tragos(l) >= n, `${n} trago${n === 1 ? '' : 's'} de ${l} (en un odre o balde) — llevas ${tragos(l)}`);
        info = d;
      }
      html += `<div class="split"><div class="split-list">${left}</div><div class="split-info">${info}</div></div>`;
      return html + '<div class="menu-help">letra o Enter: hacer · ←→ / Tab / numpad 4 6 / Ctrl+h l: pestaña · ↑↓ / numpad 8 2 / Ctrl+j k: mover · Esc: cerrar</div>';
    },
  };
  return view;
}
