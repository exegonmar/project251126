// Mascotas (tecla m, rules/pets.js en el servidor): | lista de tus mascotas | info y órdenes de la seleccionada |.
// La lista llega en `self.pets` (se pide al día al abrir: mensaje `pets`). Letras: elegir mascota; ↑↓ / numpad /
// Ctrl+j k: mover. Órdenes con mayúsculas: S seguir, Q quedarse, T atar (a su lado, con una correa; desatar = otra orden a su
// lado), A atacar (apuntar al objetivo), L liberar (dos veces). H arrea (alterna; no depende de la mascota elegida).
// Fase 3 (trucos): G guardar, R rastrear, F traer (apuntar a un montón), E entrenar (menú de los trucos que puede aprender);
// atacar, guardar, rastrear y traer exigen haber aprendido el truco (la info lo muestra con su progreso).
// Dar una orden, arrear o elegir qué entrenar cierra el menú (liberar pide confirmar antes). El servidor valida y tira Trato con animales.
import { menuDir, esc } from './keys.js';
import { letterFor } from './menu.js';

const ORDER_NAMES = { seguir: 'te sigue', quedarse: 'quieta aquí', atar: 'atada', atacar: 'atacando', guardar: 'guardando', traer: 'trayendo', rastrear: 'rastreando' };
const KEYS = new Set(['S', 'Q', 'T', 'A', 'G', 'R', 'F', 'L', 'E', 'M', 'N']); // las filas con `key` de PET_ACTIONS (ui/actions.js)

// ctx: { self(), catalog(), send(msg), petActions(pet) (Enter: todas sus acciones), petKey(pet, tecla) (la acción de esa
// mayúscula: la misma fila de PET_ACTIONS que en Enter; lo que pide estar a su lado va hasta ella) }
export function petsView(ctx) {
  let cursor = 0, freeing = null; // freeing = id de la mascota a la que se pidió liberar (confirmar con otra L)
  const pets = () => ctx.self()?.pets ?? [];

  const order = (p, key) => {
    if (!p) return;
    if (key === 'L' && freeing !== p.id) { freeing = p.id; return; } // liberar pide confirmar
    freeing = null;
    return ctx.petKey(p, key); // dada la orden, el menú se cierra (o queda la ventana que abrió: apuntar, entrenar)
  };

  return {
    onKey(e) {
      if (e.key === 'Escape') return 'close';
      const list = pets();
      const dir = menuDir(e);
      if (dir) {
        if (list.length && dir[1]) cursor = (cursor + dir[1] + list.length) % list.length;
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'H') return (ctx.send({ t: 'herd' }), 'close');
      if (e.key === 'Enter' && list[cursor]) return ctx.petActions(list[cursor]); // la "ficha" de la mascota: todas sus acciones
      if (e.key.length !== 1) return; // Shift, Tab…: nada (flechas y numpad ya movieron el cursor arriba)
      if (KEYS.has(e.key)) return order(list[cursor], e.key);
      const i = list.findIndex((p, idx) => letterFor(idx) === e.key);
      if (i >= 0) { cursor = i; freeing = null; return; }
      return 'pass'; // tecla que el menú no usa: se cierra y va al mapa (client.js)
    },
    render() {
      const list = pets(), lim = ctx.self()?.petLimit;
      cursor = Math.max(0, Math.min(cursor, list.length - 1));
      const used = list.reduce((t, p) => t + p.hd, 0);
      let html = `<div class="menu-title">Mascotas${lim ? ` — ${list.length}/${lim.count} (DG ${used}/${lim.hd})` : ''}${ctx.self()?.herding ? ' · ARREANDO' : ''}</div>`;
      let left = list.length ? '' : '<div class="menu-empty">(ninguna: domestica un animal dándole de comer)</div>', info = '';
      list.forEach((p, i) => {
        left += `<div class="${i === cursor ? 'cur' : ''}">${letterFor(i)} - <span style="color:${esc(p.color)}">${esc(p.glyph)}</span> ${esc(p.name)} <span class="craft-skill">(${esc(ORDER_NAMES[p.order] ?? p.order)})</span></div>`;
      });
      const p = list[cursor];
      if (p) {
        const line = (cls, text) => `<div class="${cls}">${esc(text)}</div>`;
        info = '<div class="menu-group">Estado</div>'
          + line(p.hp < p.hpMax / 3 ? 'craft-missing' : 'craft-ok', `PG ${p.hp}/${p.hpMax} · DG ${p.hd}`)
          + line(p.tame < 25 ? 'craft-missing' : 'craft-ok', `Lealtad ${p.tame}/100${p.tame >= 75 ? ' (obedece sin dudar)' : ''}`)
          + line(p.bond === 'domesticada' ? 'craft-ok' : '', `${p.bond === 'domesticada' ? 'Domesticada: ya no vuelve a ser salvaje' : `${p.bond[0].toUpperCase()}${p.bond.slice(1)}: ${p.bondDays}/${p.bondMax} días de vínculo (sin hambre y con lealtad 75 o más)`} · grado ${p.grade}, con hambre pierde ${p.loss} de lealtad por día`)
          + line(p.hunger >= 50 ? 'craft-missing' : 'craft-ok', `Hambre ${p.hunger}/100${p.hunger >= 50 ? ': ¡dale de comer o perderá la lealtad!' : ''}`)
          + line('', `${p.sex === 'h' ? 'Hembra ♀' : 'Macho ♂'}${p.young ? ' · cría' : ''}${p.gear?.silla ? ` · ensillada${p.gear.silla === 'silla_depredador' ? ' (de depredador)' : ''}` : ''}${p.gear?.alforjas ? ` · alforjas ${p.bag} cosas, ${Math.round(p.bagLb)}/${p.packLb} lb` : ''}${p.ridden ? ' · la montas' : ''}`)
          + line('', `Orden: ${ORDER_NAMES[p.order] ?? p.order} · en (${p.x},${p.y})`)
          + (p.carry ? line('', `Lleva: ${ctx.catalog()[p.carry]?.name ?? p.carry}`) : '')
          + '<div class="menu-group">Trucos</div>'
          + p.tricks.map((t) => line(t.known ? 'craft-ok' : t.can ? 'craft-missing' : 'craft-locked',
            `${t.name}: ${t.known ? 'lo sabe' : t.can ? `${t.n}/${t.of} sesiones (CD ${t.dc})` : 'no puede aprenderlo'}`)).join('')
          + '<div class="menu-group">Órdenes</div>'
          + line('', 'S - seguirme')
          + line('', 'Q - quedarse aquí (sigue en el mundo si sales)')
          + line('', p.order === 'atar' ? 'T - (ya está atada: otra orden a su lado la desata)' : 'T - atarla con una correa (va hasta ella)')
          + line('', 'A - atacar (elige el objetivo; truco)')
          + line('', 'G - guardar este sitio (truco)')
          + line('', 'R - rastrear (truco)')
          + line('', 'F - traer algo de un montón (truco)')
          + line('', 'E - entrenar un truco (va hasta ella)')
          + line('', p.ridden ? 'M - bajarte' : p.mountable && !p.young ? 'M - montarla (con silla; va hasta ella)' : '')
          + line('', `N - ${p.nick ? 'cambiarle el nombre' : 'ponerle nombre'}`)
          + line('', 'Enter - todas sus acciones (silla, alforjas, ordeñar, esquilar…; si está lejos, vas hasta ella)')
          + line(freeing === p.id ? 'log-warn' : '', freeing === p.id ? 'L - ¿seguro? pulsa L otra vez para liberarla' : 'L - liberar (vuelve a ser salvaje)');
      }
      html += `<div class="split"><div class="split-list">${left}</div><div class="split-info">${info}</div></div>`;
      html += `<div class="menu-group">Rebaño</div><div>H - ${ctx.self()?.herding ? 'dejar de arrear' : 'arrear: tus mascotas cercanas se apartan de ti y se quedan donde las dejes (para meterlas en un corral)'}</div>`;
      return html + '<div class="menu-help">letra: elegir · ↑↓ / numpad / Ctrl+j k: mover · S Q T A G R F L: órdenes · E: entrenar · M: montar · N: nombre · Enter: más · H: arrear · Esc: cerrar</div>';
    },
  };
}
