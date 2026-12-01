// Textos del log (chat). Única fuente de las frases y de su tipo (`kind` → clase CSS `log-<kind>` en el cliente).
// Los sistemas emiten eventos con datos; acá se redactan según quién mira (2.ª persona si es uno mismo).
// Para un tipo de evento nuevo basta agregar una entrada a FORMAT. Devolver null = ese espectador no lo ve.
//
// Tipos de log: sys, info, warn, combat, hit, miss, hurt, dodge, kill, death, xp, level.
import { signed, ABILITY_NAMES } from './rules/dnd.js';
import { COMPETENCE_NAMES, SKILLS, FEATS, STUDY_ROUNDS, SKILL_CAP } from './rules/progression.js';
import { itemName, needName } from './rules/items.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tirada = (e) => `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
const toA = (name) => (name.startsWith('el ') ? `al ${name.slice(3)}` : `a ${name}`); // "a el" → "al"

const FORMAT = {
  attack(e, v) {
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.total} contra CA ${e.ac}${e.flat ? ' desprevenido' : ''}${e.roll === 20 ? ' (20 natural)' : e.roll === 1 ? ' (1 natural)' : ''}`;
    const dmg = `${e.crit ? '¡Crítico! ' : ''}${e.dmg} de daño${e.sneak ? ` (ataque furtivo +${e.sneak}d6: ${e.sneakDmg})` : ''}`;
    // A distancia: "Disparas con tu arco corto al lobo", "Arrojas tu daga al lobo" (posesivo: sin género).
    const mine = e.ranged === 'fire' ? `Disparas con tu ${e.weapon} ${toA(e.bName)}`
      : e.ranged === 'throw' ? `Arrojas tu ${e.weapon} ${toA(e.bName)}` : `Atacas ${toA(e.bName)} con ${e.weapon}`;
    if (e.net) { // red arrojada (pesca, fase 3): ataque de toque que enreda en vez de dañar
      if (v === e.a) return e.hit ? { kind: 'hit', text: `Arrojas tu red ${toA(e.bName)}: ${tirada}. ¡Queda enredado!` } : { kind: 'miss', text: `Arrojas tu red ${toA(e.bName)}: ${tirada}. Fallas.` };
      if (v === e.b) return e.hit ? { kind: 'hurt', text: `${cap(e.aName)} te arroja una red: ${tirada}. ¡Quedas enredado! Muévete para intentar soltarte.` } : { kind: 'dodge', text: `${cap(e.aName)} te arroja una red: ${tirada}. La esquivas.` };
      return { kind: 'info', text: `${cap(e.aName)} arroja una red ${toA(e.bName)}: ${e.hit ? 'lo enreda' : 'falla'}.` };
    }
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
  competence: (e) => (e.lost
    ? { kind: 'warn', text: `Ya no eres competente con ${COMPETENCE_NAMES[e.key]}: su penalizador vuelve a restar a tu ataque.` }
    : { kind: 'level', text: `Ahora eres competente con ${COMPETENCE_NAMES[e.key]}: su penalizador ya no resta a tu ataque.` }),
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
  peaceful: (e) => ({ kind: 'warn', text: e.swimming ? 'Nadando no puedes atacar.' : e.running ? 'Corriendo no puedes atacar: pulsa R para parar.' : 'Modo combate desactivado: pulsa ! para atacar.' }),
  winded: (e, v) => (v === e.b
    ? { kind: 'warn', text: `Te quedas sin aliento (Con ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}): descansa ${e.secs} s antes de volver a correr.` }
    : { kind: 'info', text: `${cap(e.bName)} se detiene, jadeando.` }),
  // Oficios (tecla c). La tirada: d20 + oficio contra la CD del tile.
  workStart: (e, v) => (v === e.a
    ? { kind: e.siege ? 'warn' : 'info', text: `Empiezas a ${e.verb} (${e.tile}): ${e.secs} s.${e.siege ? ' No es tuyo: derribarlo no te deja nada y hace ruido.' : ''} Moverte o pelear lo interrumpe.` }
    : { kind: 'warn', text: `${cap(e.aName)} empieza a derribar: ${e.tile}.` }), // solo se oye derribar (siege)
  workStop: () => ({ kind: 'warn', text: 'Dejas de trabajar.' }),
  workFail: (e) => ({ kind: 'miss', text: `No logras ${e.verb} (${e.tile}): ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}. Puedes volver a intentarlo.` }),
  harvest(e, v) {
    if (e.siege) return v === e.a // derribar lo de otro: no deja nada
      ? { kind: 'hit', text: `Derribas (${e.tile}, ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}).` }
      : { kind: 'warn', text: `${cap(e.aName)} derriba: ${e.tile}.` };
    const got = itemName(e.item, e.qty);
    const did = e.verb.slice(0, -1); // talar → tala, picar → pica, cortar → corta
    if (v !== e.a) return { kind: 'info', text: `${cap(e.aName)} ${did} (${e.tile}) y obtiene ${got}.` };
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    const left = e.into ? '' : ' Todavía da más.';
    return { kind: 'hit', text: `${cap(did)}s (${e.tile}, ${tirada}): obtienes ${got}, a tus pies.${left}` };
  },
  // Supervivencia: fabricar (tecla C, rules/recipes.js) y descansar junto a la fogata (tecla z).
  craft(e, v) {
    const what = e.item ? itemName(e.item, e.qty) : e.placed;
    const colocar = e.verb === 'colocar';
    if (v !== e.a) return e.placed ? { kind: 'info', text: `${cap(e.aName)} ${e.trap ? 'tiende' : e.fire ? 'enciende' : colocar ? 'coloca' : 'construye'} ${e.art} ${e.placed}.` } : null;
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    return { kind: 'hit', text: e.key === 'avivar'
      ? `Avivas el fuego (${tirada}): arderá un buen rato más.`
      : e.trap ? `Tiendes la ${e.placed} (${tirada}). Vuelve en un rato y revísala con c.`
        : e.fire ? `Enciendes una ${e.placed} (${tirada}). Pulsa z a su lado para descansar.`
          : e.placed ? `${colocar ? 'Colocas' : 'Construyes'} ${e.art} ${e.placed} (${tirada}).${e.placed === 'cama' ? ' Pulsa z a su lado para descansar.' : ''}`
            : `Fabricas ${what} (${tirada}).` };
  },
  craftFail(e) {
    const lost = e.lost ? ` Pierdes ${Object.entries(e.lost).map(([b, n]) => needName(b, n)).join(', ')}.` : ' No pierdes nada.';
    return { kind: 'miss', text: `No logras ${e.name.toLowerCase()}: ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}.${lost}` };
  },
  craftStop: (e) => ({ kind: 'warn', text: `Dejas de fabricar: ${e.text}` }),
  restStart: (e, v) => (v === e.a
    ? { kind: 'info', text: 'Te pones a descansar: te curas más rápido. Moverte o pelear lo interrumpe.' }
    : { kind: 'info', text: `${cap(e.aName)} se pone a descansar.` }),
  // Industria, fase 2: puertas (chocar abre, tecla o cierra) y cofres.
  door: (e) => ({ kind: 'info', text: e.into === 'O' ? 'Abres la puerta.' : 'Cierras la puerta.' }),
  // Rasgos (fauna, fase 4): agua, árboles, ataques especiales, veneno y enfermedad.
  sink: (e, v) => (v === e.a
    ? { kind: 'death', text: `¡Te hundes! (Nadar ${tirada(e)}). Te queda aire para ${e.air} asaltos: muévete para intentar salir.` }
    : { kind: 'info', text: `${cap(e.aName)} se hunde en el agua.` }),
  surface: (e, v) => (v === e.a ? { kind: 'hit', text: `Sales a la superficie (Nadar ${tirada(e)}).` } : { kind: 'info', text: `${cap(e.aName)} sale a la superficie.` }),
  swimFail: (e) => ({ kind: 'miss', text: `No consigues avanzar nadando (${tirada(e)}).` }),
  climbFail: (e) => ({ kind: 'miss', text: `No consigues trepar (${tirada(e)}).` }),
  fall: (e, v) => (v === e.a
    ? { kind: 'hurt', text: `Te caes al trepar (${tirada(e)}): ${e.dmg} de daño.` }
    : { kind: 'info', text: `${cap(e.aName)} se cae de un árbol.` }),
  drown: (e, v) => (v === e.a
    ? { kind: 'hurt', text: `¡Te ahogas! (Con ${tirada(e)}): ${e.dmg} de daño. Muévete para salir.` }
    : { kind: 'info', text: `${cap(e.aName)} se está ahogando.` }),
  trip: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `${cap(e.aName)} te derriba: no puedes moverte ni atacar este asalto.` }
    : { kind: 'info', text: `${cap(e.aName)} derriba ${toA(e.bName)}.` }),
  grab: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} te agarra! Muévete para intentar soltarte.` }
    : { kind: 'info', text: `${cap(e.aName)} agarra ${toA(e.bName)}.` }),
  crush: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `${cap(e.aName)} te sigue apresando: ${e.dmg} de daño.` }
    : { kind: 'info', text: `${cap(e.aName)} apresa ${toA(e.bName)} (${e.dmg}).` }),
  escape: (e, v) => (v === e.a ? { kind: 'hit', text: `Te sueltas de ${e.bName}.` } : { kind: 'info', text: `${cap(e.aName)} se suelta.` }),
  escapeFail: (e) => ({ kind: 'miss', text: `No consigues soltarte de ${e.bName}.` }),
  released: (e, v) => (v === e.a ? { kind: 'info', text: 'Ya nadie te sujeta.' } : null),
  pounce: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} se abalanza sobre ti!` }
    : { kind: 'info', text: `${cap(e.aName)} se abalanza sobre ${e.bName}.` }),
  trample: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} te arrolla en su estampida! ${e.dmg} de daño${e.saved ? ' (te apartas a medias)' : ''}.` }
    : { kind: 'info', text: `${cap(e.aName)} arrolla ${toA(e.bName)}.` }),
  poison(e, v) {
    const what = `${ABILITY_NAMES[e.ab]}`;
    if (v !== e.b) return e.saved ? null : { kind: 'info', text: `${cap(e.bName)} queda envenenado.` };
    return e.saved
      ? { kind: 'dodge', text: `${cap(e.aName)} te inyecta veneno, pero resistes (Fortaleza ${tirada(e)}). Puede volver a afectarte en un minuto.` }
      : { kind: 'hurt', text: `¡Veneno! (Fortaleza ${tirada(e)}): pierdes ${e.dmg} de ${what}. En un minuto tendrás que resistir otra vez.` };
  },
  poison2: (e) => (e.saved
    ? { kind: 'dodge', text: `El veneno remite (Fortaleza ${tirada(e)}).` }
    : { kind: 'hurt', text: `El veneno sigue actuando (Fortaleza ${tirada(e)}): pierdes ${e.dmg} de ${ABILITY_NAMES[e.ab]}.` }),
  infect: () => ({ kind: 'warn', text: 'La mordedura tiene mal aspecto.' }),
  disease(e) {
    if (e.cured) return { kind: 'hit', text: `Te recuperas de la ${e.name} (Fortaleza ${tirada(e)}).` };
    if (e.saved) return { kind: 'dodge', text: `Resistes la ${e.name} hoy (Fortaleza ${tirada(e)}). Una vez más y te curas.` };
    return { kind: 'hurt', text: `La ${e.name} te debilita (Fortaleza ${tirada(e)}): pierdes ${e.lost.map(([ab, n]) => `${n} de ${ABILITY_NAMES[ab]}`).join(' y ')}.` };
  },
  abilityHeal: (e) => ({ kind: 'info', text: `Te recuperas un poco: +1 a ${e.abs.map((ab) => ABILITY_NAMES[ab]).join(', ')}.` }),
  // Fauna (aiSystem): avisos de intención y comida.
  growl: (e, v) => (v === e.b
    ? { kind: 'warn', text: `${cap(e.aName)} gruñe: te estás metiendo en su territorio. Aléjate o te atacará.` }
    : { kind: 'info', text: `${cap(e.aName)} gruñe.` }),
  flee: (e) => ({ kind: 'info', text: `${cap(e.aName)} huye.` }),
  eat: (e) => ({ kind: 'info', text: `${cap(e.aName)} devora ${e.name.startsWith('cadáver') ? 'el' : 'un'} ${e.name}.` }),
  // Caza (fauna, fase 5): despiece y comida de campamento.
  butcher(e, v) {
    const got = Object.entries(e.yields).filter(([, n]) => n > 0).map(([b, n]) => itemName(b, n)).join(', ') || 'nada';
    const what = e.tile.startsWith('cadáver') ? `el ${e.tile}` : `un pescado (${e.tile})`; // los peces: el pez entero
    if (v !== e.a) return { kind: 'info', text: `${cap(e.aName)} despieza ${what}.` };
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    return e.ok
      ? { kind: 'hit', text: `Despiezas ${what} (${tirada}): ${got}, a tus pies.` }
      : { kind: 'miss', text: `Despiezas mal ${what} (${tirada}): solo sacas ${got}.` };
  },
  meal: (e) => ({
    kind: 'info',
    text: e.resting
      ? `Comes ${itemName(e.base)} junto al fuego: ${e.mins} min de descanso de campamento (curas más rápido).${e.raw ? ' Estaba crudo…' : ''}`
      : `Comes ${itemName(e.base)}: vas comido ${e.mins} min (descansando junto a una fogata, curas más rápido).${e.raw ? ' Estaba crudo…' : ''}`,
  }),
  // Pesca, fase 1: inspeccionar (tecla e, Buscar), atrapar critters (chocando contra ellos, Pesca) y leer la zona (tecla X).
  forage(e) {
    if (e.item) return { kind: 'hit', text: `Inspeccionas (${e.tile}, Buscar ${tirada(e)}): encuentras ${itemName(e.item)}.` };
    if (e.missed) return { kind: 'miss', text: `Inspeccionas (${e.tile}, Buscar ${tirada(e)}): ${e.live ? 'algo se mueve, pero se te escapa' : 'te parece ver algo, pero no lo encuentras'}.` };
    return { kind: 'info', text: `Inspeccionas (${e.tile}): no encuentras nada que sirva.` };
  },
  catch: (e, v) => (v === e.a
    ? { kind: 'hit', text: `Atrapas ${e.bName} (Pesca ${tirada(e)}): tienes ${itemName(e.item)} para carnada.` }
    : { kind: 'info', text: `${cap(e.aName)} atrapa ${e.bName}.` }),
  catchFail: (e, v) => (v === e.a
    ? { kind: 'miss', text: `Se te escapa ${e.bName} (Pesca ${tirada(e)}).` }
    : null),
  survey(e) {
    const where = `${e.biome ? cap(e.biome) : 'Terreno sin bioma (arena)'}; agua cerca: ${e.waters.length ? e.waters.join(', ') : 'ninguna'}`;
    if (!e.ok) return { kind: 'miss', text: `Lees la zona. ${where}. No sacas mucho más en claro (Supervivencia ${tirada(e)}).` };
    const life = e.life.length ? e.life.map(([n, a]) => `${n}: ${a}`).join(', ') : 'nada que se note';
    return { kind: 'info', text: `Lees la zona (Supervivencia ${tirada(e)}). ${where}. Fauna: ${life}. Carnada aquí: ${e.bait.length ? e.bait.join(', ') : 'ninguna'}.` };
  },
  // Pesca, fase 2 (tecla p): anzuelo, picada y captura. La tirada: d20 + Pesca + caña contra la CD del pez.
  cast: (e, v) => (v === e.a
    ? { kind: 'info', text: `Lanzas el anzuelo con ${itemName(e.bait)}. Espera a que algo pique; moverte o pelear recoge el sedal.` }
    : { kind: 'info', text: `${cap(e.aName)} lanza el anzuelo.` }),
  lure: (e) => ({ kind: 'warn', text: `¡Algo se acerca al anzuelo: ${e.bName}!` }),
  reelIn: () => ({ kind: 'info', text: 'Recoges el sedal.' }),
  noBite: () => ({ kind: 'miss', text: 'No pica nada. Recoges el sedal (conservas la carnada). Prueba en otra agua o con otra carnada.' }),
  fishCatch: (e, v) => (v === e.a
    ? { kind: 'hit', text: `¡Pica! Sacas ${e.bName} del agua (Pesca ${tirada(e)}). Despiézalo con un cuchillo para sacar pescado.` }
    : { kind: 'info', text: `${cap(e.aName)} saca ${e.bName} del agua.` }),
  fishLost: (e, v) => (v === e.a
    ? { kind: 'miss', text: `¡Pica! Pero ${e.bName} se suelta y se lleva la carnada (Pesca ${tirada(e)}).` }
    : null),
  // Pesca, fase 3: trampas tendidas (revisar con c) y red arrojadiza (enredado).
  trapCheck: (e, v) => (v === e.a ? null : { kind: 'info', text: `${cap(e.aName)} recoge una ${e.tile}.` }),
  trapHaul(e) {
    const got = Object.entries(e.got).map(([b, n]) => itemName(b, n)).join(', ');
    return got
      ? { kind: 'hit', text: `Recoges la ${e.trap} (${e.mins} min tendida): ${got}.` }
      : { kind: 'miss', text: `Recoges la ${e.trap} (${e.mins} min tendida): no cayó nada. Déjala más tiempo.` };
  },
  netFree: (e, v) => (v === e.a
    ? { kind: 'hit', text: `${e.burst ? 'Rompes la red' : 'Te zafas de la red'} (${e.burst ? 'Fue' : 'Des'} ${tirada(e)}).` }
    : { kind: 'info', text: `${cap(e.aName)} se suelta de la red.` }),
  netFail: (e) => ({ kind: 'miss', text: `No consigues soltarte de la red (${e.burst ? 'Fue' : 'Des'} ${tirada(e)}).` }),
  // Agotamiento (rules/load.js): cambios de estado. Los demás solo ven cuando alguien queda exhausto.
  fatigue(e, v) {
    if (v !== e.a) return e.state === 2 ? { kind: 'info', text: `${cap(e.aName)} se tambalea, exhausto.` } : null;
    if (e.state === 2) return { kind: 'warn', text: 'Estás EXHAUSTO: −6 a Fuerza y Destreza, vas a media velocidad y no puedes correr ni trabajar. Descansa junto a una fogata (z).' };
    if (e.state === 1 && e.prev === 0) return { kind: 'warn', text: 'Estás FATIGADO: −2 a Fuerza y Destreza y no puedes correr. Descansa junto a una fogata (z).' };
    if (e.state === 1) return { kind: 'info', text: 'Ya no estás exhausto, pero sigues fatigado.' };
    return { kind: 'info', text: 'Ya no estás fatigado.' };
  },
  restStop: (e) => ({ kind: 'warn', text: e.fireOut ? 'Ya no hay fuego ni cama cerca: dejas de descansar.' : 'Dejas de descansar.' }),
};

// Mensaje {kind, text} del evento para el jugador `viewer`, o null.
export function describe(ev, viewer) {
  return FORMAT[ev.type]?.(ev, viewer) ?? null;
}
