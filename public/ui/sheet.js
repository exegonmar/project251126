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
        s.style
          ? `Estilo: ${esc(s.style.name)}   maestría ${s.style.score}${s.style.next ? ` / ${s.style.next} para el siguiente título` : ' (máxima)'}`
          : 'Sin estilo todavía: el título sale de tu característica más alta',
        `PG ${s.hp} / ${s.hpMax}`,
        `CA ${s.ac}  (10 + armadura ${s.acParts.armor} + escudo ${s.acParts.shield} + Des ${sg(s.acParts.dex)})`,
        `Ataque ${sg(s.atk)}  (base ${sg(s.bab)})  con ${esc(s.weapon)}: ${esc(s.dmg)}, crítico ${s.crit[0] < 20 ? `${s.crit[0]}–20` : '20'}/×${s.crit[1]}`,
        ...(s.ranged ? [`A distancia ${sg(s.ranged.atk)} con ${esc(s.ranged.weapon)}: ${esc(s.ranged.dmg)}, crítico ${s.ranged.crit[0] < 20 ? `${s.ranged.crit[0]}–20` : '20'}/×${s.ranged.crit[1]}, incremento ${s.ranged.range} pies (−2 por cada uno), alcance ${s.ranged.max} casillas`] : []),
        `Iniciativa ${sg(s.init)}   Velocidad ${s.speed} pies`,
        `Salvaciones: Fortaleza ${sg(s.saves.fort)}  Reflejos ${sg(s.saves.ref)}  Voluntad ${sg(s.saves.vol)}`,
        `<div class="menu-group">Características</div>Subidas por práctica ${s.trained.used} / ${s.trained.max} (tope por nivel: 1 + 1 cada 4 niveles)`,
        ...s.abilities.map((a) => {
          const bar = !a.need ? 'práctica al máximo' : a.waiting ? 'práctica llena: tope por nivel' : `práctica ${Math.floor((100 * a.practice) / a.need)} %`;
          return `${pad(a.name, 13)} ${pad(a.score, 3)} (${sg(a.mod)})   ${bar}`;
        }),
        `<div class="menu-group">Dotes</div>Dotes libres ${s.feats} (las gastan competencias nuevas, Correr, Aguante y golpe mortal)`,
        '<div class="menu-group">Competencias</div>',
        ...s.competences.map((c) => {
          const state = c.known ? '<span class="eq">sí</span>' : c.locked ? 'requiere la anterior'
            : c.waiting ? 'práctica llena: sin dotes' : `práctica ${Math.floor((100 * c.practice) / c.need)} %`;
          return `${pad(c.name, 17)} ${state}`;
        }),
        `<div class="menu-group">Habilidades</div>Puntos de habilidad libres ${s.skillPoints}   (máximo ${s.maxRanks} rangos)`,
        ...s.skills.map((k) => {
          const bar = k.waiting ? `práctica llena: ${k.waiting}` : `práctica ${Math.floor((100 * k.practice) / k.need)} %`;
          return `${pad(k.name, 22)} ${pad(sg(k.total), 4)} (${k.ranks} rangos)   ${bar}`;
        }),
        '<div class="menu-group">Talentos</div>',
        ...s.talents.map((k) => {
          if (k.learned !== undefined) {
            if (k.learned) return `${pad(k.name, 22)} <span class="eq">aprendido</span> (CD ${k.dc})`;
            return `${pad(k.name, 22)} ${k.meets ? 'requisitos cumplidos: falta una dote' : `requiere: ${esc(k.requires)}`}`;
          }
          const bar = k.waiting ? `práctica llena: ${k.waiting}` : `práctica ${Math.floor((100 * k.practice) / k.need)} %`;
          if (!k.dice) return `${pad(k.name, 22)} ${k.tier ? '<span class="eq">aprendido</span>' : bar}`;
          return `${pad(k.name, 22)} ${k.tier ? `+${k.tier}d6` : '—'} (máx. ${k.max})   ${bar}`;
        }),
        '<div class="menu-help">Esc o @: cerrar</div>',
      ];
      return lines.map((l) => (l.startsWith('<div') ? l : `<div>${l}</div>`)).join('');
    },
  };
}
