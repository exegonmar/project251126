// Textos del log (chat). Única fuente de las frases y de su tipo (`kind` → clase CSS `log-<kind>` en el cliente).
// Los sistemas emiten eventos con datos; acá se redactan según quién mira (2.ª persona si es uno mismo).
// Para un tipo de evento nuevo basta agregar una entrada a FORMAT. Devolver null = ese espectador no lo ve.
//
// Tipos de log: sys, info, warn, combat, hit, miss, hurt, dodge, kill, death, xp, level.
import { signed, ABILITY_NAMES } from './rules/dnd.js';
import { COMPETENCES, SKILLS, FEATS, STUDY_ROUNDS, SKILL_CAP } from './rules/progression.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const toA = (name) => (name.startsWith('el ') ? `al ${name.slice(3)}` : `a ${name}`); // "a el" → "al"

const FORMAT = {
  attack(e, v) {
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.total} contra CA ${e.ac}${e.flat ? ' desprevenido' : ''}${e.roll === 20 ? ' (20 natural)' : e.roll === 1 ? ' (1 natural)' : ''}`;
    const dmg = `${e.crit ? '¡Crítico! ' : ''}${e.dmg} de daño${e.sneak ? ` (ataque furtivo +${e.sneak}d6: ${e.sneakDmg})` : ''}`;
    // A distancia: "Disparas con tu arco corto al lobo", "Arrojas tu daga al lobo" (posesivo: sin género).
    const mine = e.ranged === 'fire' ? `Disparas con tu ${e.weapon} ${toA(e.bName)}`
      : e.ranged === 'throw' ? `Arrojas tu ${e.weapon} ${toA(e.bName)}` : `Atacas ${toA(e.bName)} con ${e.weapon}`;
    if (v === e.a) {
      return e.hit
        ? { kind: 'hit', text: `${mine}: ${tirada}. Impactas: ${dmg}.` }
        : { kind: 'miss', text: `${mine}: ${tirada}. Fallas.` };
    }
    const how = e.ranged === 'fire' ? `dispara con su ${e.weapon}`
      : e.ranged === 'throw' ? `arroja su ${e.weapon}` : e.verb ?? `ataca con ${e.weapon}`;
    if (v === e.b) {
      return e.hit
        ? { kind: 'hurt', text: `${cap(e.aName)} te ${how}: ${tirada}. Te impacta: ${dmg} (${e.hp}/${e.hpMax} PG).` }
        : { kind: 'dodge', text: `${cap(e.aName)} te ${how}: ${tirada}. Esquivas.` };
    }
    return { kind: 'info', text: `${cap(e.aName)} ${how} ${toA(e.bName)}: ${e.hit ? `impacta (${e.dmg})` : 'falla'}.` };
  },
  missile: (e, v) => (v === e.a
    ? { kind: 'miss', text: e.ranged === 'fire' ? `Disparas con tu ${e.weapon}: no alcanza a nadie.` : `Arrojas tu ${e.weapon}: no alcanza a nadie.` }
    : null),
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
    text: `¡Subes a nivel ${e.level}! +${e.hpGain} PG máximos${e.abilityPoint ? ' y 1 punto de característica (pulsa @ y luego +)' : ''}.`,
  }),
  raise: (e) => ({ kind: 'level', text: `Tu ${ABILITY_NAMES[e.ab]} sube a ${e.value}.` }),
  competence: (e) => ({ kind: 'level', text: `Ganas la competencia: ${COMPETENCES[e.key].name.toLowerCase()} Ya no tienes penalizador.` }),
  skill: (e) => ({ kind: 'level', text: `Tu habilidad ${SKILLS[e.key].name} sube a ${e.value} ${e.value === 1 ? 'rango' : 'rangos'}.` }),
  skillDown: (e) => ({ kind: 'warn', text: `Tu habilidad ${SKILLS[e.key].name} baja a ${e.value} ${e.value === 1 ? 'rango' : 'rangos'} (tope total de ${SKILL_CAP} rangos; bloquéala en la hoja con L para conservarla).` }),
  skillCap: (e) => ({ kind: 'warn', text: `${SKILLS[e.key].name} no puede subir: llegaste al tope total de ${SKILL_CAP} rangos y las demás están bloqueadas. Desbloquea alguna en la hoja (@, L).` }),
  spotted: (e, v) => (v === e.b
    ? { kind: 'warn', text: `${cap(e.aName)} te descubre.` }
    : { kind: 'info', text: `Descubres ${toA(e.bName)}, que intentaba ocultarse.` }),
  steal(e, v) {
    if (v === e.a) {
      const seen = e.noticed ? ' ¡Se da cuenta!' : '';
      if (!e.ok) return { kind: 'miss', text: `No consigues robarle nada ${toA(e.bName)}.${seen}` };
      if (!e.item) return { kind: 'info', text: `${cap(e.bName)} no lleva nada suelto que puedas quitarle.${seen}` };
      return { kind: 'hit', text: `Le robas ${e.item} ${toA(e.bName)}.${seen}` };
    }
    if (!e.noticed) return null;
    return e.item
      ? { kind: 'hurt', text: `¡${cap(e.aName)} te roba ${e.item}!` }
      : { kind: 'warn', text: `${cap(e.aName)} intenta robarte.` };
  },
  feat: (e) => (e.lost
    ? { kind: 'warn', text: `Pierdes la dote ${FEATS[e.key].name}: ya no cumples sus requisitos.` }
    : {
      kind: 'level',
      text: e.key === 'golpe_mortal'
        ? `Ganas la dote Golpe mortal: estudia a tu objetivo ${STUDY_ROUNDS} asaltos oculto y sin que te descubra, y atácalo cuerpo a cuerpo.`
        : `Ganas la dote ${FEATS[e.key].name}: ${FEATS[e.key].text}`,
    }),
  deathblow(e, v) {
    const tirada = `Fortaleza ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    if (v === e.a) {
      return e.saved
        ? { kind: 'miss', text: `${cap(e.bName)} resiste tu golpe mortal (${tirada}).` }
        : { kind: 'kill', text: `¡Golpe mortal! ${cap(e.bName)} no lo resiste (${tirada}).` };
    }
    if (v === e.b) {
      return e.saved
        ? { kind: 'dodge', text: `${cap(e.aName)} intenta asestarte un golpe mortal y lo resistes (${tirada}).` }
        : { kind: 'death', text: `¡${cap(e.aName)} te asesta un golpe mortal! (${tirada})` };
    }
    return e.saved ? null : { kind: 'kill', text: `${cap(e.aName)} asesta un golpe mortal ${toA(e.bName)}.` };
  },
  title: (e) => ({ kind: 'level', text: `Ahora te conocen como «${e.title}».` }),
  peaceful: (e) => ({ kind: 'warn', text: e.running ? 'Corriendo no puedes atacar: pulsa R para parar.' : 'Modo combate desactivado: pulsa ! para atacar.' }),
  winded: (e, v) => (v === e.b
    ? { kind: 'warn', text: `Te quedas sin aliento (Con ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}): descansa ${e.secs} s antes de volver a correr.` }
    : { kind: 'info', text: `${cap(e.bName)} se detiene, jadeando.` }),
};

// Mensaje {kind, text} del evento para el jugador `viewer`, o null.
export function describe(ev, viewer) {
  return FORMAT[ev.type]?.(ev, viewer) ?? null;
}
