// Hoja de personaje (tecla @). Solo muestra lo que calcula el servidor (`self.sheet`, ver sheet() en dnd.js).
import { esc } from './keys.js';

const sg = (n) => (n >= 0 ? `+${n}` : `${n}`);
const pad = (s, n) => String(s).padEnd(n);

export function sheetView(getSelf, name) {
  return {
    onKey: (e) => (e.key === 'Escape' || e.key === '@' ? 'close' : undefined),
    render: () => {
      const s = getSelf()?.sheet;
      if (!s) return '';
      const lines = [
        `<div class="menu-title">${esc(name())}, ${esc(s.title)} — ${esc(s.race)}${s.ghost ? ' <span class="log-death">(fantasma)</span>' : ''}</div>`,
        `Nivel ${s.level}   XP ${s.xp}${s.xpNext ? ` / ${s.xpNext}` : ' (máximo)'}`,
        `PG ${s.hp} / ${s.hpMax}`,
        `CA ${s.ac}  (10 + armadura ${s.acParts.armor} + escudo ${s.acParts.shield} + Des ${sg(s.acParts.dex)})`,
        `Ataque ${sg(s.atk)}  (base ${sg(s.bab)})  con ${esc(s.weapon)}: ${esc(s.dmg)}, crítico ${s.crit[0] < 20 ? `${s.crit[0]}–20` : '20'}/×${s.crit[1]}`,
        `Iniciativa ${sg(s.init)}   Velocidad ${s.speed} pies`,
        `Salvaciones: Fortaleza ${sg(s.saves.fort)}  Reflejos ${sg(s.saves.ref)}  Voluntad ${sg(s.saves.vol)}`,
        '<div class="menu-group">Características</div>',
        ...s.abilities.map((a) => {
          const bar = a.need ? `práctica ${Math.floor((100 * a.practice) / a.need)} %` : 'práctica al máximo';
          return `${pad(a.name, 13)} ${pad(a.score, 3)} (${sg(a.mod)})   ${bar}`;
        }),
        '<div class="menu-group">Competencias</div>',
        ...s.competences.map((c) => {
          const state = c.known ? '<span class="eq">sí</span>'
            : c.locked ? 'requiere la anterior' : `práctica ${Math.floor((100 * c.practice) / c.need)} %`;
          return `${pad(c.name, 17)} ${state}`;
        }),
        `<div class="menu-group">Pendiente de usar</div>Dotes ${s.feats}   Puntos de habilidad ${s.skillPoints}`,
        '<div class="menu-help">Esc o @: cerrar</div>',
      ];
      return lines.map((l) => (l.startsWith('<div') ? l : `<div>${l}</div>`)).join('');
    },
  };
}
