// Textos del log (chat). Única fuente de las frases y de su tipo (`kind` → clase CSS `log-<kind>` en el cliente).
// Los sistemas emiten eventos con datos; acá se redactan según quién mira (2.ª persona si es uno mismo).
// Para un tipo de evento nuevo basta agregar una entrada a FORMAT. Devolver null = ese espectador no lo ve.
//
// Tipos de log: sys, info, warn, combat, hit, miss, hurt, dodge, kill, death, xp, level.
import { signed, ABILITY_NAMES } from './rules/dnd.js';
import { COMPETENCES } from './rules/progression.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const toA = (name) => (name.startsWith('el ') ? `al ${name.slice(3)}` : `a ${name}`); // "a el" → "al"

const FORMAT = {
  attack(e, v) {
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.total} contra CA ${e.ac}${e.roll === 20 ? ' (20 natural)' : e.roll === 1 ? ' (1 natural)' : ''}`;
    const dmg = `${e.crit ? '¡Crítico! ' : ''}${e.dmg} de daño`;
    if (v === e.a) {
      return e.hit
        ? { kind: 'hit', text: `Atacas ${toA(e.bName)} con ${e.weapon}: ${tirada}. Impactas: ${dmg}.` }
        : { kind: 'miss', text: `Atacas ${toA(e.bName)} con ${e.weapon}: ${tirada}. Fallas.` };
    }
    const how = e.verb ?? `ataca con ${e.weapon}`;
    if (v === e.b) {
      return e.hit
        ? { kind: 'hurt', text: `${cap(e.aName)} te ${how}: ${tirada}. Te impacta: ${dmg} (${e.hp}/${e.hpMax} PG).` }
        : { kind: 'dodge', text: `${cap(e.aName)} te ${how}: ${tirada}. Esquivas.` };
    }
    return { kind: 'info', text: `${cap(e.aName)} ${how} ${toA(e.bName)}: ${e.hit ? `impacta (${e.dmg})` : 'falla'}.` };
  },
  down(e, v) {
    const state = e.hp === 0 ? 'incapacitado' : 'moribundo';
    return v === e.b
      ? { kind: 'death', text: `¡Caes al suelo! Estás ${state} (${e.hp} PG).` }
      : { kind: 'info', text: `${cap(e.bName)} cae al suelo.` };
  },
  bleed: (e) => ({ kind: 'hurt', text: `Te desangras: ${e.hp} PG.` }),
  stable: (e, v) => (v === e.b ? { kind: 'info', text: 'Dejas de desangrarte.' } : null),
  recover: (e, v) => (v === e.b
    ? { kind: 'info', text: 'Recobras el sentido.' }
    : { kind: 'info', text: `${cap(e.bName)} se levanta.` }),
  death(e, v) {
    if (v === e.b) return { kind: 'death', text: 'Has muerto. Ahora eres un fantasma; tus objetos quedaron en el suelo.' };
    if (v === e.a) return { kind: 'kill', text: `¡Matas ${toA(e.bName)}!` };
    return { kind: 'kill', text: `${cap(e.bName)} muere.` };
  },
  xp: (e) => ({ kind: 'xp', text: `+${e.xp} XP.` }),
  level: (e) => ({
    kind: 'level',
    text: `¡Subes a nivel ${e.level}! +${e.hpGain} PG máximos${e.abilityUp ? `, +1 a ${ABILITY_NAMES[e.abilityUp]}` : ''}.`,
  }),
  practice: (e) => ({ kind: 'level', text: `Tu ${ABILITY_NAMES[e.ab]} sube a ${e.value} por la práctica.` }),
  competence: (e) => ({ kind: 'level', text: `Ganas la competencia: ${COMPETENCES[e.key].name.toLowerCase()}. Ya no tienes penalizador.` }),
  title: (e) => ({ kind: 'level', text: `Ahora te conocen como «${e.title}».` }),
  peaceful: () => ({ kind: 'warn', text: 'Modo combate desactivado: pulsa ! para atacar.' }),
};

// Mensaje {kind, text} del evento para el jugador `viewer`, o null.
export function describe(ev, viewer) {
  return FORMAT[ev.type]?.(ev, viewer) ?? null;
}
