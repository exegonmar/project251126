// Hoja de personaje (tecla @). Muestra lo que calcula el servidor (`self.sheet`, ver sheet() en dnd.js).
// Flechas / numpad / Ctrl+j/k eligen una habilidad; L bloquea o desbloquea su aprendizaje (bloqueada no sube); M cambia el entrenamiento (automático / manual) y T habilita o no la elegida en manual; + gasta un punto de
// característica (si hay).
import { esc, menuDir } from './keys.js';
import { menu } from './menu.js';

const sg = (n) => (n >= 0 ? `+${n}` : `${n}`);
const pad = (s, n) => String(s).padEnd(n);

// ui: el de client.js ({self, send, open}); name(): nombre del jugador.
export function sheetView(ui, name) {
  let cursor = 0;

  const raiseMenu = (s) => menu({
    title: `Punto de característica (te quedan ${s.abilityPoints})`,
    items: () => (ui.self()?.sheet.abilities ?? []).map((a) => ({ id: a.key, name: `${a.name} ${a.score} → ${a.score + 1}`, group: 'Sube +1' })),
    onPick: (it) => { ui.send({ t: 'raise', ab: it.id }); return 'close'; },
    help: 'letra o Enter: subir · Esc: cancelar',
  });

  const view = {
    onKey(e) {
      const s = ui.self()?.sheet;
      if (e.key === 'Escape' || e.key === '@') return 'close';
      if (!s) return;
      const dir = menuDir(e);
      if (dir) {
        const rows = s.skills.length + s.feats.length; // el cursor baja también por las dotes (para verlas con el teclado)
        cursor = (cursor + dir[1] + rows) % rows;
        return;
      }
      if (e.key === 'L' && s.skills[cursor]) return void ui.send({ t: 'lock', skill: s.skills[cursor].key });
      if (e.key === 'M') return void ui.send({ t: 'trainMode' });
      if (e.key === 'T' && s.trainMode === 'manual' && s.skills[cursor]) return void ui.send({ t: 'trainSkill', skill: s.skills[cursor].key });
      if (e.key === '+' && s.abilityPoints > 0) {
        const m = raiseMenu(s);
        // Al cerrar el menú se vuelve a la hoja.
        ui.open({ ...m, onKey: (ev) => (m.onKey(ev) === 'close' ? void ui.open(view) : undefined) });
      }
    },
    render() {
      const s = ui.self()?.sheet;
      if (!s) return '';
      cursor = Math.min(cursor, s.skills.length + s.feats.length - 1);
      const lines = [
        `<div class="menu-title">${esc(name())}, ${esc(s.title)} — ${esc(s.race)}${s.ghost ? ' <span class="log-death">(fantasma)</span>' : ''}</div>`,
        `Nivel ${s.level}   XP ${s.xp}${s.xpNext ? ` / ${s.xpNext}` : ' (máximo)'}`,
        s.style
          ? `Estilo: ${esc(s.style.name)}, ${esc(s.style.grade)} (${esc(s.style.skill)} ${s.style.rank}${s.style.next ? `; siguiente título con rango ${s.style.next}` : ', título máximo'})`
          : 'Sin estilo todavía: el título sale de tu característica más alta',
        `PG ${s.hp} / ${s.hpMax}`,
        `CA ${s.ac}  (10 + armadura ${s.acParts.armor} + escudo ${s.acParts.shield} + Des ${sg(s.acParts.dex)})${s.dr ? `  · reducción de daño ${s.dr}` : ''}`,
        `Ataque ${sg(s.atk)}  (Cuerpo a cuerpo ${s.base})  con ${esc(s.weapon)}: ${esc(s.dmg)}, crítico ${s.crit[0] < 20 ? `${s.crit[0]}–20` : '20'}/×${s.crit[1]}`,
        ...(s.ranged ? [`A distancia ${sg(s.ranged.atk)} con ${esc(s.ranged.weapon)}: ${esc(s.ranged.dmg)}, crítico ${s.ranged.crit[0] < 20 ? `${s.ranged.crit[0]}–20` : '20'}/×${s.ranged.crit[1]}, incremento ${s.ranged.range} pies (−2 por cada uno), alcance ${s.ranged.max} casillas`] : []),
        `Iniciativa ${sg(s.init)}   Velocidad ${s.speed} pies   Percepción ${sg(s.perception)}`,
        `Carga ${Math.round(s.load.lb)} lb: ${esc(s.load.name)}   (ligera hasta ${s.load.light}, media hasta ${s.load.medium}, máximo ${s.load.heavy} lb)`,
        `Agotamiento ${s.fatigue.value} / 100: ${esc(s.fatigue.name)}${s.fatigue.penalty ? ` (−${s.fatigue.penalty} Fue y Des, no corres${s.fatigue.state === 2 ? ', media velocidad, no trabajas' : ''})` : ''}   fatigado desde 50, exhausto desde 90`,
        ...(s.needs && !s.ghost ? [`Hambre ${s.needs.hunger} / 100   Sed ${s.needs.thirst} / 100   con hambre o sed desde 50 (no te curas, te cansas el doble), famélico o deshidratado desde 80 (pierdes Con)`] : []),
        `Salvaciones: Fortaleza ${sg(s.saves.fort)}  Reflejos ${sg(s.saves.ref)}  Voluntad ${sg(s.saves.vol)}`,
        `<div class="menu-group">Características</div>${s.abilityPoints ? `<span class="log-level">Tienes ${s.abilityPoints} punto${s.abilityPoints > 1 ? 's' : ''} para repartir: pulsa +</span>` : 'Se ganan puntos en los niveles 4, 8, 12, 16 y 20'}`,
        ...s.abilities.map((a) => `${pad(a.name, 13)} ${pad(a.score, 3)} (${sg(a.mod)})${a.eff !== a.score ? `  <span class="log-warn">${a.eff} efectiva${a.damage ? ` (−${a.damage} de daño: veneno, enfermedad, hambre o sed; se recupera descansando sin hambre ni sed)` : ' (agotamiento)'}</span>` : ''}`),
        `<div class="menu-group">Habilidades</div>Rangos ${s.totalRanks} / ${s.skillCap} en total (al llegar, no aprendes nada más) · grados: novato 0–4, aprendiz 5–9, experto 10–14, maestro 15–20`,
        s.trainMode === 'manual'
          ? 'Entrenamiento: <span class="eq">manual</span> (solo suben las habilitadas; T habilita o no la elegida · M: automático)'
          : 'Entrenamiento: automático (sube todo lo que haces · M: manual, para elegir cuáles)',
        ...s.skills.map((k, i) => {
          const bar = k.progress === null ? 'máximo' : k.waiting ? 'esperando: tope total' : `${k.progress} %`;
          const row = `${pad(k.name, 16)} ${pad(k.ranks, 3)} ${pad(k.grade ?? '', 8)} (${pad(sg(k.total), 3)})   ${bar}${s.trainMode === 'manual' ? (k.train ? '   <span class="eq">entrena</span>' : '   no entrena') : ''}${k.locked ? '   <span class="log-warn">no aprende</span>' : ''}`;
          return `<div class="${i === cursor ? 'cur' : ''}">${row}</div>`;
        }),
        `<div class="menu-group">Dotes</div>Ataque furtivo ${s.sneak ? `+${s.sneak}d6` : '—'} (½ de Apuñalar)`,
        ...s.feats.map((f, i) => `<div class="${s.skills.length + i === cursor ? 'cur' : ''}">${f.has
          ? `${pad(f.name, 14)} <span class="eq">sí</span>${f.key === 'golpe_mortal' ? ` (CD ${s.deathDC})` : ''}`
          : `${pad(f.name, 14)} requiere: ${esc(f.requires)}`}</div>`),
        '<div class="menu-help">Flechas / numpad / Ctrl+j/k: elegir habilidad (bajando, también las dotes) · L: bloquear/desbloquear el aprendizaje · M: entrenamiento automático/manual · T: entrenar o no (manual) · +: subir característica · Esc o @: cerrar</div>',
      ];
      return lines.map((l) => (l.startsWith('<div') ? l : `<div>${l}</div>`)).join('');
    },
  };
  return view;
}
