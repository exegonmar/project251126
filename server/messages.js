// Textos del log (chat). Única fuente de las frases y de su tipo (`kind` → clase CSS `log-<kind>` en el cliente).
// Los sistemas emiten eventos con datos; acá se redactan según quién mira (2.ª persona si es uno mismo).
// Para un tipo de evento nuevo basta agregar una entrada a FORMAT. Devolver null = ese espectador no lo ve.
//
// Tipos de log: sys, info, warn, combat, hit, miss, hurt, dodge, kill, death, xp, level.
import { signed, ABILITY_NAMES } from './rules/dnd.js';
import { COMPETENCE_NAMES, SKILLS, FEATS, STUDY_ROUNDS, SKILL_CAP } from './rules/progression.js';
import { ITEMS, itemName, needName, money, LIQUIDS } from './rules/items.js';
import { ORDERS, LOYAL_MAX } from './rules/pets.js';
import { STAGES, stage } from './rules/structures.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const SKY = { despejado: 'despejado', lluvia: 'llueve', nieve: 'nieva' }; // clima, fase 4
// Artículos contraídos de una embarcación o vehículo (e.art: 'el' o 'la'): «al bote», «del bote», «a la canoa», «un bote».
const al = (e) => (e.art === 'el' ? 'al' : `a ${e.art}`);
const del = (e) => (e.art === 'el' ? 'del' : `de ${e.art}`);
const un = (e) => (e.art === 'el' ? 'un' : 'una');
// G4c (#108): las sinergias de Trampero y Juego de manos contra una telaraña, si las hubo.
const synText = (e) => (e.syn ? `, +${e.syn} por Trampero o Juego de manos` : '');
const tirada = (e) => `${e.take10 ? 'toma 10: ' : ''}${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}${e.grade ? `, ${e.grade}` : ''}`; // take10: sin apuro (3.5); grade: lo que es de un grado (grados, fase 5.2b)
// Dirección aproximada (rastrear): "al noreste".
const compass = (dx, dy) => {
  const a = Math.round(Math.atan2(-dy, dx) / (Math.PI / 4));
  return ['al este', 'al noreste', 'al norte', 'al noroeste', 'al oeste', 'al suroeste', 'al sur', 'al sureste'][(a + 8) % 8];
};
// Leer la zona (E): "a unos 6 m al norte". Junto lo visible por rumbo ("al norte, a unos 4 m, un ciervo y Juan").
const near = (w) => (w.d <= 1 ? 'a tu lado' : `${compass(w.dx, w.dy)}, a unos ${w.d} m`);
const NOISE = { diminuto: 'un leve roce', pequeño: 'algo pequeño', mediano: 'algo moverse', grande: 'algo grande' };
// Lo que le queda a la herramienta con usos (ganzúa, desarmador) tras un intento.
const wornText = (e) => (!e.item ? '' : e.left > 0 ? ` A tu ${e.item} le ${e.left === 1 ? 'queda 1 uso' : `quedan ${e.left} usos`}.` : ` ¡Tu ${e.item} se rompe!`);
const counted = (names) => [...new Set(names)].map((n) => { const k = names.filter((m) => m === n).length; return k > 1 ? `${n} (×${k})` : n; }).join(', ');
function aroundText(e) {
  const out = [], by = new Map();
  for (const w of e.seen ?? []) {
    const k = w.d <= 1 ? 'a tu lado' : compass(w.dx, w.dy);
    if (!by.has(k)) by.set(k, { d: w.d, names: [] });
    by.get(k).d = Math.min(by.get(k).d, w.d);
    by.get(k).names.push(w.name);
  }
  const groups = [...by].sort((a, b) => a[1].d - b[1].d).map(([k, g]) => `${k}${g.d > 1 ? ` (desde ${g.d} m)` : ''}: ${counted(g.names)}`);
  out.push(groups.length ? `Ves ${groups.join('; ')}.` : 'No ves a nadie cerca.');
  for (const w of e.found ?? []) out.push(`¡Descubres ${toA(w.name)}, que se ocultaba ${near(w)}!`);
  for (const w of e.heard ?? []) out.push(w.player ? `Oyes pasos de alguien ${near(w)}.` : `Oyes ${NOISE[w.size] ?? 'algo'} ${near(w)}.`);
  return out;
}
const deA = (name) => (name.startsWith('el ') ? `del ${name.slice(3)}` : `de ${name}`); // "de el" → "del"
const toA = (name) => (name.startsWith('el ') ? `al ${name.slice(3)}` : `a ${name}`); // "a el" → "al"

// Autoexplorar: el motivo de detenerse (exploreCheck de systems.js; e.state = índice de exploreState).
const EXPLORE_STATE = ['tienes hambre', 'tienes sed', 'estás cansado', 'te sientes enfermo', 'estás malherido'];
const EXPLORE_STOP = {
  danger: (e) => `${cap(e.bName)} está a la vista: dejas de explorar.`,
  sight: (e) => `Ves ${e.what.slice(0, 3).join(', ')}${e.what.length > 3 ? ` y ${e.what.length - 3} cosas más` : ''}: dejas de explorar.`,
  state: (e) => `${cap(EXPLORE_STATE[e.state])}: dejas de explorar.`,
  steps: () => 'Llevas un buen rato explorando: te detienes (O para seguir).',
  done: () => 'No queda nada por explorar a tu alcance.',
};

const FORMAT = {
  attack(e, v) {
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.total} contra CA ${e.ac}${e.flat ? ' desprevenido' : ''}${e.roll === 20 ? ' (20 natural)' : e.roll === 1 ? ' (1 natural)' : ''}`;
    const dmg = `${e.crit ? '¡Crítico! ' : ''}${e.dmg} de daño${e.sneak ? ` (ataque furtivo +${e.sneak}d6: ${e.sneakDmg})` : ''}${e.cripple ? ` (golpe incapacitante: ${e.crippleHp ? `+${e.cripple} de daño` : `−${e.cripple} de Fuerza`})` : ''}${e.charge ? ` (carga +${e.charge})` : ''}${e.dr ? e.drBy ? ` (RD ${e.dr}: solo el daño ${e.drBy} le hace todo)` : ` (la armadura absorbe ${e.dr})` : ''}`;
    // Combate montado (dotes, D3): el jinete aparta a su montura del golpe.
    const parry = e.parried ? ` ${cap(e.parried.name)} aparta a su montura del golpe (Montar ${e.parried.roll}${signed(e.parried.bonus)} = ${e.parried.roll + e.parried.bonus}).` : '';
    // A distancia: "Disparas con tu arco corto al lobo", "Arrojas tu daga al lobo" (posesivo: sin género).
    const mine = e.ranged === 'fire' ? `Disparas con tu ${e.weapon} ${toA(e.bName)}`
      : e.ranged === 'throw' ? `Arrojas tu ${e.weapon} ${toA(e.bName)}` : `Atacas ${toA(e.bName)} con ${e.weapon}`;
    if (e.lasso) { // lazo (mascotas): ataque de toque que ata al objetivo a tu mano
      if (v === e.a) return e.hit ? { kind: 'hit', text: `Arrojas tu lazo ${toA(e.bName)}: ${tirada}. ¡Lo enlazas! Arrástralo caminando (tiradas de fuerza); se puede soltar.` } : { kind: 'miss', text: `Arrojas tu lazo ${toA(e.bName)}: ${tirada}. Fallas.` };
      if (v === e.b) return e.hit ? { kind: 'hurt', text: `${cap(e.aName)} te echa un lazo: ${tirada}. ¡Te enlaza!` } : { kind: 'dodge', text: `${cap(e.aName)} te echa un lazo: ${tirada}. Lo esquivas.` };
      return { kind: 'info', text: `${cap(e.aName)} echa un lazo ${toA(e.bName)}: ${e.hit ? 'lo enlaza' : 'falla'}.` };
    }
    if (e.net) { // red arrojada (pesca, fase 3): ataque de toque que enreda en vez de dañar
      if (v === e.a) return e.hit ? { kind: 'hit', text: `Arrojas tu red ${toA(e.bName)}: ${tirada}. ¡Queda enredado!` } : { kind: 'miss', text: `Arrojas tu red ${toA(e.bName)}: ${tirada}. Fallas.` };
      if (v === e.b) return e.hit ? { kind: 'hurt', text: `${cap(e.aName)} te arroja una red: ${tirada}. ¡Quedas enredado! Muévete para intentar soltarte.` } : { kind: 'dodge', text: `${cap(e.aName)} te arroja una red: ${tirada}. La esquivas.` };
      return { kind: 'info', text: `${cap(e.aName)} arroja una red ${toA(e.bName)}: ${e.hit ? 'lo enreda' : 'falla'}.` };
    }
    if (v === e.a) {
      return e.hit
        ? { kind: 'hit', text: `${mine}: ${tirada}. Impactas: ${dmg}.` }
        : { kind: 'miss', text: `${mine}: ${tirada}. Fallas.${parry}` };
    }
    const how = e.ranged === 'fire' ? `dispara con su ${e.weapon}`
      : e.ranged === 'throw' ? `arroja su ${e.weapon}` : e.verb ?? `ataca con ${e.weapon}`;
    if (v === e.b) {
      return e.hit
        ? { kind: 'hurt', text: `${cap(e.aName)} te ${how}: ${tirada}. Te impacta: ${dmg} (${e.hp}/${e.hpMax} PG).` }
        : { kind: 'dodge', text: `${cap(e.aName)} te ${how}: ${tirada}. Esquivas.${parry}` };
    }
    return { kind: e.parried ? 'dodge' : 'info', text: `${cap(e.aName)} ${how} ${toA(e.bName)}: ${e.hit ? `impacta (${e.dmg})` : 'falla'}.${parry}` };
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
    if (v === e.b) {
      return { kind: 'death', text: 'Has muerto. Ahora eres un fantasma: atraviesas todo, pero no puedes tocar nada. Tu cadáver quedó donde caíste '
        + 'con lo que llevabas (cualquiera puede registrarlo). Para volver a la vida, ve al altar del templo de la ciudad o de una ermita (mirar x → Enter); pulsa E para sentir hacia dónde queda el más cercano.' };
    }
    if (v === e.a) return { kind: 'kill', text: `¡Matas ${toA(e.bName)}!` };
    return { kind: 'kill', text: `${cap(e.bName)} muere.` };
  },
  // Muerte y resurrección, fase 1: un fantasma vuelve a la vida junto a un altar (handler pray de game.js).
  revive: (e, v) => (v === e.a
    ? { kind: 'info', text: `Vuelves a la vida junto al ${e.where}, desnudo y débil: −${e.weak} a Fuerza, Destreza y Constitución (se recupera `
      + '1 por día de juego, más rápido junto a una fogata), la mitad de tus PG y fatigado. Tu cadáver sigue donde moriste.' }
    : { kind: 'info', text: `${cap(e.aName)} vuelve a la vida junto al ${e.where}.` }),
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
  skillCap: (e) => ({ kind: 'warn', text: `${SKILLS[e.key].name} no puede subir: llegaste al tope total de ${SKILL_CAP} rangos y ya no aprendes nada nuevo.` }),
  spotted: (e, v) => (v === e.b
    ? { kind: 'warn', text: `${cap(e.aName)} te descubre.` }
    : e.quiet ? null // leer la zona (E) ya lo cuenta
      : { kind: 'info', text: `Descubres ${toA(e.bName)}, que intentaba ocultarse.` }),
  steal(e, v) {
    if (v === e.a) {
      const seen = (e.noticed ? ' ¡Se da cuenta!' : '') + (e.seen?.length ? ' ¡Alguien te vio!' : '');
      if (e.empty) return { kind: 'info', text: `${cap(e.bName)} no lleva nada suelto que puedas quitarle.${seen}` };
      // Grados, fase 5.4: lo que intentó quitarle y su grado (si la víctima no lo notó, el ladrón sabe qué tocó).
      if (!e.ok) return { kind: 'miss', text: `No consigues robarle nada ${toA(e.bName)}${e.tried ? ` (tocaste ${e.tried}: ${e.grade}, dificultad ${e.dc})` : ''}.${seen}` };
      if (!e.item) return { kind: 'info', text: `${cap(e.bName)} no lleva nada suelto que puedas quitarle.${seen}` };
      return { kind: 'hit', text: `Le robas ${e.item} ${toA(e.bName)}.${seen}` };
    }
    if (v !== e.b) return { kind: 'warn', text: e.item ? `Ves a ${e.aName} robarle ${e.item} ${toA(e.bName)}.` : `Ves a ${e.aName} intentar robarle ${toA(e.bName)}.` }; // un testigo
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
  title: (e) => ({ kind: 'level', text: `Ahora te conocen como «${e.title}»${e.grade ? ` (${e.grade})` : ''}.` }),
  sweep: (e, v) => (v === e.b // A2 (#137): barrido (después viene el ataque de siempre contra ese blanco)
    ? { kind: 'combat', text: `¡${cap(e.aName)} te barre con su ${e.weapon}!` }
    : v === e.a ? { kind: 'combat', text: `Barres también a ${e.bName} con tu ${e.weapon}.` }
      : { kind: 'combat', text: `${cap(e.aName)} barre a ${e.bName} con su ${e.weapon}.` }),
  tooClose: () => ({ kind: 'warn', text: 'Está demasiado cerca para tu arma de asta: apártate un paso o cambia de arma.' }), // A1 (#136)
  peaceful: (e) => ({ kind: 'warn', text: e.swimming ? 'Nadando no puedes atacar.' : e.running ? 'Corriendo no puedes atacar: pulsa R para parar.' : 'Modo combate desactivado: pulsa ! para atacar.' }),
  // Dotes, D3: Sprint (V). left: ms que faltan para el próximo (un día de juego = 2 h reales).
  sprint: (e) => (e.ok ? { kind: 'combat', text: '» ¡SPRINT! Corres a ×10 durante 3 asaltos.' }
    : e.why === 'feat' ? { kind: 'warn', text: 'No sabes esprintar: hace falta la dote Sprint (Correr 15).' }
      : { kind: 'warn', text: `Ya esprintaste hoy: podrás otra vez en ${Math.ceil(e.left / 60000)} min.` }),
  sprintEnd: () => ({ kind: 'info', text: 'Se acaba el sprint: vuelves a tu carrera de siempre.' }),
  winded: (e, v) => (v === e.b
    ? { kind: 'warn', text: `Te quedas sin aliento (Con ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}): descansa ${e.secs} s antes de volver a correr.` }
    : { kind: 'info', text: `${cap(e.bName)} se detiene, jadeando.` }),
  // Oficios (tecla c). La tirada: d20 + oficio contra la CD del tile.
  workStart: (e, v) => (v === e.a
    ? (e.siege ? { kind: 'warn', text: `Empiezas a demoler (${e.tile}): un golpe cada ${e.secs} s hasta que caiga. No es tuyo: no te deja nada, cansa y se oye de lejos. Moverte o pelear lo interrumpe.` }
      : { kind: 'info', text: `Empiezas a ${e.verb} (${e.tile}): ${e.secs} s. Moverte o pelear lo interrumpe.` })
    : { kind: 'warn', text: `${cap(e.aName)} empieza a demoler: ${e.tile}.` }), // solo se ve demoler (siege)
  // Estructuras: un ciclo de demolición (demolishHit). Lo oyen también los que no lo ven (noise).
  demolish(e, v) {
    const left = e.hp ? `queda ${e.hp}/${e.max} (${STAGES[stage(e.hp, e.max)]})` : '¡se viene abajo!';
    if (v !== e.a) return e.hp ? { kind: 'warn', text: `${cap(e.aName)} golpea ${e.tile}: ${left}.` } : { kind: 'warn', text: `${cap(e.aName)} demuele ${e.tile}.` };
    if (!e.ok) return { kind: 'miss', text: `Golpeas ${e.tile} con tu ${e.tool} sin hacerle mella (${tirada(e)}): queda ${e.hp}/${e.max}.` };
    return { kind: 'hit', text: `Golpeas ${e.tile} con tu ${e.tool} (${tirada(e)}): −${e.dmg}, ${left}` + (e.hp ? '.' : ' No te deja nada.') };
  },
  // Estructuras, fase 2: un ciclo de reparación (repairHit). Lo ven los testigos.
  repair(e, v) {
    const left = e.hp >= e.max ? 'queda entero' : `queda ${e.hp}/${e.max} (${STAGES[stage(e.hp, e.max)]})`;
    if (v !== e.a) return e.ok ? { kind: 'info', text: `${cap(e.aName)} repara ${e.tile}: ${left}.` } : null;
    if (!e.ok) return { kind: 'miss', text: `No logras reparar ${e.tile} (${tirada(e)}): no gastas material.` };
    return { kind: 'hit', text: `Reparas ${e.tile} (${tirada(e)}): +${e.heal}, ${left}.` };
  },
  repairStop: (e) => ({ kind: 'warn', text: `Dejas de reparar ${e.tile}: te falta ${e.need}.` }),
  // Oído automático (stealthSystem): alguien en sigilo se mueve cerca y no lo ves. Solo lo lee quien oye (no se le avisa al otro).
  heard: (e, v) => (v === e.a ? { kind: 'warn', text: e.player ? `Oyes pasos sigilosos ${near(e)}.` : `Oyes ${NOISE[e.size] ?? 'algo'} ${near(e)}.` } : null),
  noise: (e) => ({ kind: 'warn', text: e.what === 'demolish' ? `Oyes golpes ${compass(e.dx, e.dy)}, como si alguien demoliera algo.`
    : e.what === 'lairAlarm' ? `Oyes gritos de alarma ${compass(e.dx, e.dy)}.`
    : e.what === 'lairMine' ? `Oyes golpes de pico ${compass(e.dx, e.dy)}.`
    : e.what === 'lairChop' ? `Oyes hachazos ${compass(e.dx, e.dy)}.`
    : e.what === 'lairRise' ? `Oyes tierra removida y huesos que crujen ${compass(e.dx, e.dy)}: los muertos se levantan.`
    : e.what === 'lairHatch' ? `Oyes un crujido húmedo entre la tela ${compass(e.dx, e.dy)}: algo nace.` : `Oyes ruido ${compass(e.dx, e.dy)}.` }),
  workStop: () => ({ kind: 'warn', text: 'Dejas de trabajar.' }),
  // Ir y hacer (travelSystem): llegar solo avisa si no había acción (la acción tiene su propio texto).
  arrive: (e) => (e.msg ? null : { kind: 'info', text: 'Llegas.' }),
  travelFail: () => ({ kind: 'warn', text: 'No encuentras camino hasta allí (o algo lo tapa): te detienes.' }),
  travelLost: () => ({ kind: 'warn', text: 'Lo pierdes de vista: te detienes.' }),
  travelStop: (e) => ({ kind: 'warn', text: `${cap(e.bName)} te amenaza: te detienes.` }),
  travelHit: () => ({ kind: 'warn', text: 'Te atacan: te detienes.' }),
  // Tareas en un área (mirar + Shift + dirección → Enter).
  areaStart: (e) => ({ kind: 'info', text: `Te pones a ${e.name}: ${e.n} ${e.n === 1 ? 'casilla' : 'casillas'}, la más cercana primero (moverte u otra acción lo corta).` }),
  areaDone: (e) => ({ kind: 'info', text: `Terminas de ${e.name} en el área.` }),
  areaStop: (e) => ({ kind: 'warn', text: `Dejas de ${e.name}${e.left ? `: ${e.left === 1 ? 'queda 1 casilla' : `quedan ${e.left} casillas`}` : ''}.` }),
  // Autoexplorar (tecla O): por qué se detiene.
  exploreStop: (e) => ({ kind: 'warn', text: EXPLORE_STOP[e.why](e) }),
  combatOn: () => ({ kind: 'combat', text: '⚔ MODO COMBATE ACTIVADO para atacar (pulsa ! para desactivarlo).' }),
  workFail: (e) => ({ kind: 'miss', text: `No logras ${e.verb} (${e.tile}): ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}. Puedes volver a intentarlo.` }),
  harvest(e, v) {
    const got = itemName(e.item, e.qty);
    const did = e.verb.endsWith('ir') ? `${e.verb.slice(0, -2)}e` : e.verb.slice(0, -1); // talar → tala, cortar → corta; abrir → abre (G4c #109)
    if (e.sealed) return v === e.a // G4c (#109): abrir un capullo de seda: lo que guardaba cae a los pies
      ? { kind: 'hit', text: `Abres el capullo de seda con tu filo: obtienes ${got}, y lo que guardaba cae a tus pies.` }
      : { kind: 'info', text: `${cap(e.aName)} abre un capullo de seda.` };
    if (v !== e.a) return { kind: 'info', text: `${cap(e.aName)} ${did} (${e.tile}) y obtiene ${got}.` };
    if (e.free) return { kind: 'hit', text: `${cap(did)}s ${got} (${e.tile}).` }; // lo suelto (CD 0): sin tirada, a la mochila
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    const left = e.into ? '' : ' Todavía da más.';
    return { kind: 'hit', text: `${cap(did)}s (${e.tile}, ${tirada}): obtienes ${got}, a tus pies.${left}` };
  },
  // Supervivencia: fabricar (tecla C, rules/recipes.js) y descansar junto a la fogata (tecla z).
  craft(e, v) {
    const what = e.item ? itemName(e.item, e.qty) : e.vehicleName ? `${e.vehicleIndef} ${e.vehicleName}, a tu lado (G para agarrar, o para abrir la carga)` : e.placed;
    const colocar = e.verb === 'colocar';
    if (v !== e.a && e.pit) return null; // guaridas, G3a: el foso es oculto
    if (v !== e.a) return e.placed ? { kind: 'info', text: `${cap(e.aName)} ${e.trap ? 'tiende' : e.fire ? 'enciende' : colocar ? 'coloca' : 'construye'} ${e.art} ${e.placed}.` } : null;
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    return { kind: 'hit', text: e.key?.startsWith('avivar')
      ? `Avivas el fuego (${tirada}): arderá un buen rato más.`
      : e.pit ? `Cavas ${e.art} ${e.placed} (${tirada}): queda oculto (CD ${e.pit.dc} para verlo). Tú lo ves marcado ^ y no caes en él; mirar → Enter para taparlo.`
      : e.trap ? `Tiendes la ${e.placed} (${tirada}). Vuelve en un rato y revísala con c.`
        : e.fire ? `Enciendes ${e.art} ${e.placed} (${tirada}). Pulsa z a su lado para descansar.`
          : e.placed ? `${colocar ? 'Colocas' : 'Construyes'} ${e.art} ${e.placed} (${tirada}).${e.placed === 'cama' ? ' Pulsa z a su lado para descansar.' : ''}`
            : e.verb === 'acuñar' ? `Acuñas ${what} (${tirada}).`
              : e.verb === 'fundir' ? `Fundes y obtienes ${what} (${tirada}).`
                : `Fabricas ${what} (${tirada}).` };
  },
  // Vehículos (fase 1): agarrar y soltar (tecla G), y no poder moverlo. Ojo: `grab` es la presa de las criaturas.
  cartGrab: (e) => (e.led ? { kind: 'info', text: `Llevas ${toA(e.what)} del cabestro: camina contigo (su peso no cuenta); G lo suelta.` } : { kind: 'info', text: `Agarras ${e.what} (${e.lb} lb${e.wheels ? ' con su carga' : ''}). Muévete para ${e.wheels ? 'empujar o tirar' : 'arrastrarlo'}; G suelta.${e.heavy ? ' Pesa demasiado para ti: no se moverá.' : ''}` }),
  cartRelease: (e) => ({ kind: 'info', text: `Sueltas ${e.what}.` }),
  cartHeavy: (e) => ({ kind: 'warn', text: `${cap(e.what)} pesa demasiado (${e.lb} lb): no puedes moverlo. Aligéralo o pide ayuda.` }),
  // Fase 4: tu mascota no se deja llevar (Trato con animales).
  haulFail: (e) => ({ kind: 'miss', text: `${cap(e.bName)} no se deja llevar (Trato con animales ${tirada(e)}).` }),
  // Fase 2: enganchar un animal (Trato con animales) y desengancharlo.
  hitch: (e) => ({ kind: 'hit', text: `Enganchas ${e.bName} a${e.art === 'el' ? 'l' : ` ${e.art}`} ${e.what} (Trato con animales ${tirada(e)}): ahora ${e.art === 'el' ? 'lo' : 'la'} lleva detrás.${e.heavy ? ' Pesa demasiado para el animal: no se moverá hasta que le saques carga.' : ''}` }),
  hitchFail: (e) => ({ kind: 'miss', text: `${cap(e.bName)} no se deja enganchar (Trato con animales ${tirada(e)}).` }),
  unhitch: (e) => ({ kind: 'info', text: `Desenganchas ${e.bName} de${e.art === 'el' ? 'l' : ` ${e.art}`} ${e.what}.` }),
  // Fase 3: el pescante de la carreta (solo la carreta se conduce: "la").
  drive: (e, v) => (v === e.a
    ? { kind: 'hit', text: `Subes al pescante de la ${e.what} (Montar ${tirada(e)}). ${e.hitched ? 'Guía al animal con las direcciones; R para galopar, G para bajar.' : 'No tiene ningún animal enganchado: engánchale uno para que tire (G para bajar).'}` }
    : { kind: 'info', text: `${cap(e.aName)} sube al pescante de una ${e.what}.` }),
  driveFail: (e, v) => (v === e.a ? { kind: 'miss', text: `No consigues subir al pescante (Montar ${tirada(e)}).` } : null),
  undrive: (e, v) => (e.fall
    ? (v === e.a ? { kind: 'hurt', text: `¡Te caes del pescante! Quedas en el suelo un momento.` } : { kind: 'info', text: `${cap(e.aName)} se cae de una ${e.what}.` })
    : (v === e.a ? { kind: 'info', text: `Bajas de la ${e.what}.` } : null)),
  driveStuck: (e) => ({ kind: 'warn', text: e.tired ? `${cap(e.bName)} está agotado: no tira de la ${e.what} hasta descansar.`
    : e.heavy ? `La ${e.what} pesa demasiado para ${e.bName}: sácale carga.` : e.blocked ? `La ${e.what} no puede pasar por ahí (algo le tapa el paso o no es terreno para ruedas).`
    : `La ${e.what} no tiene ningún animal enganchado: no se mueve.` }),
  // Embarcaciones: subir a bordo (Marinero si está en el agua), bajar, remar y volcar. art = 'la' (canoa) o 'el' (bote).
  board: (e, v) => (v === e.a
    ? { kind: 'hit', text: `Subes ${al(e)} ${e.what}${e.dc ? ` (Marinero ${tirada(e)})` : ''}. ${e.rower
      ? (e.oar ? 'Vas en la proa: rema con las direcciones (R para remar a toda fuerza), G para bajar.' : 'Vas en la proa, pero sin remo: empuña uno (w) para remar. G para bajar.')
      : e.oar ? 'Vas de pasajero con un remo: ayudas a remar (más rápido y más fuerza contra la corriente). G para bajar.' : 'Vas de pasajero: rema quien va en la proa (con un remo empuñado, ayudas). G para bajar.'}` }
    : { kind: 'info', text: `${cap(e.aName)} sube a ${un(e)} ${e.what}.` }),
  boardFail: (e, v) => (v === e.a ? { kind: 'miss', text: `${cap(e.art)} ${e.what} se mueve y no consigues subir (Marinero ${tirada(e)}).` } : null),
  unboard: (e, v) => (e.fall
    ? (v === e.a ? { kind: 'hurt', text: `¡Caes ${del(e)} ${e.what}${e.swim ? ' al agua' : ''}!` } : { kind: 'info', text: `${cap(e.aName)} cae de ${un(e)} ${e.what}.` })
    : (v === e.a ? { kind: 'info', text: `Bajas ${del(e)} ${e.what}${e.swim ? ' al agua: ahora nadas' : ''}.` } : null)),
  rowStuck: (e) => ({ kind: 'warn', text: e.seat ? `Vas de pasajero: rema quien va en la proa ${del(e)} ${e.what}. Para bajar, G.`
    : e.oar ? 'Sin remo no se rema: empuña uno (w).'
    : e.held ? `${cap(e.bName)} sujeta ${e.art} ${e.what}: no se mueve.`
    : e.tired ? 'Estás agotado: no puedes remar hasta descansar.'
    : e.land ? `Ahí no hay agua: ${e.art} ${e.what} no avanza (G para bajar a tierra).`
    : e.blocked ? `Algo le tapa el paso ${al(e)} ${e.what} (para ir hacia atrás, gira).`
    : e.heavy ? `${cap(e.art)} ${e.what} va demasiado ${e.art === 'el' ? 'cargado' : 'cargada'} para ti: sácale carga.`
    : e.current ? `La corriente te gana (Fuerza ${tirada(e)}${e.aid ? `, con +${e.aid} de los que reman contigo` : ''}): no avanzas.`
    : `El oleaje te desvía (Marinero ${tirada(e)}): no avanzas.` }),
  capsize: (e, v) => ({ kind: 'hurt', text: v === e.a ? `¡El oleaje vuelca ${e.art} ${e.what}! Todos al agua (la carga sigue a bordo).` : `¡Se vuelca ${un(e)} ${e.what}!` }),
  craftFail(e) {
    const lost = Object.keys(e.lost ?? {}).length ? ` Pierdes ${Object.entries(e.lost).map(([b, n]) => needName(b, n)).join(', ')}.` : ' No pierdes nada.';
    return { kind: 'miss', text: `No logras ${e.name.toLowerCase()}: ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}.${lost}` };
  },
  // Ciudad, fase 4: guardia y justicia.
  wanted: (e, v) => (v === e.a
    ? { kind: 'death', text: e.death ? `¡La guardia te busca por ${e.crime}: pena de muerte! Huye lejos de la ciudad o pelea.`
      : `¡La guardia te busca por ${e.crime === 'agresion' ? 'agresión' : e.crime}! Si te atrapan, a la cárcel (1 día).` }
    : { kind: 'warn', text: `La guardia busca a ${e.aName} por ${e.crime === 'agresion' ? 'agresión' : e.crime}.` }),
  cry: (e, v) => (v === e.a ? { kind: 'warn', text: '¡Gritas pidiendo auxilio a la guardia!' } : { kind: 'warn', text: `${cap(e.aName)} grita: «¡Guardia! ¡Guardia!»` }),
  arrest: (e, v) => (v === e.b ? { kind: 'death', text: `${cap(e.aName)} te encierra en la celda por un día de juego. Empujar la reja o la puerta es intentar fugarte (muy difícil).` }
    : { kind: 'warn', text: `${cap(e.aName)} encierra a ${e.bName} en la celda.` }),
  arrestTry: (e, v) => (v === e.b
    ? e.ok ? { kind: 'death', text: `${cap(e.aName)} te agarra y te pone grilletes (${e.mine} contra tu ${e.theirs}): te lleva a la cárcel. Puedes intentar soltarte.` }
      : { kind: 'hit', text: `${cap(e.aName)} intenta agarrarte y te zafas (${e.mine} contra tu ${e.theirs}).` }
    : { kind: 'warn', text: e.ok ? `${cap(e.aName)} le pone grilletes a ${e.bName}.` : `${cap(e.aName)} intenta agarrar a ${e.bName}, que se zafa.` }),
  jailBreak: (e, v) => (v === e.a
    ? e.open ? { kind: 'hit', text: '¡La puerta de la celda está abierta y sales corriendo! La guardia te busca por fuga.' }
      : e.ok ? { kind: 'hit', text: `¡Fuerzas la reja y te escapas de la celda (${e.roll}${signed(e.bonus)} contra CD ${e.dc})! La guardia te busca por fuga.` }
      : { kind: 'miss', text: `Forcejeas con la reja: no cede (${e.roll}${signed(e.bonus)} contra CD ${e.dc}).` }
    : { kind: 'warn', text: `¡${cap(e.aName)} se escapa de la celda!` }),
  // Arquitectura, fase 3: los avisos que antes escribía game.js (jailSystem, campSystem).
  jailDone: (e, v) => (v === e.a ? { kind: 'info', text: 'Cumpliste tu condena: un guardia viene a abrirte la celda.' } : null),
  campWarn: (e, v) => (v !== e.a ? null : { kind: 'warn', text: e.hungry
    ? 'Tienes hambre y no llevas comida: así el descanso no cura. Asa carne o pescado en la fogata (C) y llévalo.'
    : 'Tienes sed y no llevas agua: así el descanso no cura. Bebe en un río, un lago o una fuente y llena tu odre.' }),
  freed: (e, v) => (v === e.a ? { kind: 'level', text: e.by ? `${cap(e.by)} abre la celda: quedas libre. Al salir la vuelve a cerrar.` : 'Cumpliste tu condena: quedas libre en la calle del portón.' } : null),
  confiscate: (e) => ({ kind: 'death', text: `La guardia confisca tus pertenencias (${e.n}): se venden en el garito de la casa de la guardia.` }),
  // Ciudad, fase 3: comprarle a un vendedor (solo lo ve quien compra).
  barterDone: (e) => ({ kind: 'level', text: `Trueque con ${e.bName}: das ${e.gave || 'nada'} y recibes ${e.got || 'nada'}.` }),
  sell: (e) => ({ kind: 'info', text: `Le vendes ${itemName(e.item, e.qty)} ${toA(e.bName)} por ${money(e.price)}.` }),
  buy: (e) => ({ kind: 'info', text: `Le compras ${itemName(e.item, e.qty)} ${toA(e.bName)} por ${money(e.price)}.` }),
  // Vida de los NPC, fase 5: lo que dice alguien (saludo, consejo); el globo lo manda game.js aparte.
  say: (e) => ({ kind: 'say', text: `${cap(e.aName)} ${e.sung ? 'canta' : 'dice'}: «${e.text}»` }), // sung: el bardo (fase 6)
  tip: (e) => ({ kind: 'info', text: `Le das ${money(e.pc)} de propina a ${e.bName}.` }),
  // Vida de los NPC, fase 4: el cazador despieza su presa y vende lo que trae (se calla si no pudo o no vendió nada).
  hunterButcher: (e) => (e.failed || !e.got?.length ? null : { kind: 'info', text: `${cap(e.aName)} despieza su presa: ${e.got.map(([b, n]) => itemName(b, n)).join(', ')}.` }),
  hunterSell: (e) => (!e.sold?.length ? null
    : { kind: 'info', text: `${cap(e.aName)} le vende ${toA(e.bName)} ${e.sold.map(([b, n]) => itemName(b, n)).join(', ')} por ${money(e.pc)}.` }),
  // Vida de los NPC, fase 3: un vendedor terminó una pieza en su taller (se calla si no pudo: le cambiaron el cofre).
  npcCraft: (e) => (e.failed ? null : { kind: 'info', text: `${cap(e.aName)} termina: ${itemName(e.item, e.qty)}.` }),
  // Vida de los NPC, fase 1: un vendedor come en la taberna (o espera: sin comida o sin monedas; `quiet` = ya lo había dicho).
  npcEat(e) {
    if (e.item) return { kind: 'info', text: `${cap(e.aName)} come en la taberna: ${itemName(e.item, 1)}${e.price ? `, por ${money(e.price)}` : ''}.` };
    if (e.quiet) return null;
    return { kind: 'info', text: `${cap(e.aName)} espera en la taberna: ${e.why === 'bolsa' ? 'no le alcanzan las monedas para comer' : 'no queda comida'}.` };
  },
  craftStop: (e) => ({ kind: 'warn', text: `Dejas de fabricar: ${e.text}` }),
  restStart: (e, v) => (v === e.a
    ? { kind: 'info', text: 'Te pones a descansar: recuperas el aliento y te curas más rápido. El fuego, una silla, un saco, una cama o un refugio entre paredes lo mejoran. Moverte o pelear lo interrumpe.' }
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
  moveOff: (e) => ({ kind: 'warn', text: `${e.what === 'nadar' ? 'Nadar' : 'Trepar árboles'} está desactivado: " para activarlo.` }),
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
  dragUnder: (e, v) => (v === e.b // G4d3: el cocodrilo arrastra bajo el agua
    ? { kind: 'death', text: `¡${cap(e.aName)} te arrastra bajo el agua!${e.air ? ` Te queda aire para ${e.air} asaltos:` : ''} muévete para soltarte.` }
    : { kind: 'info', text: `${cap(e.aName)} arrastra ${toA(e.bName)} bajo el agua.` }),
  released: (e, v) => (v === e.a ? { kind: 'info', text: 'Ya nadie te sujeta.' } : null),
  pounce: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} se abalanza sobre ti!` }
    : { kind: 'info', text: `${cap(e.aName)} se abalanza sobre ${e.bName}.` }),
  trample: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} te arrolla en su estampida! ${e.dmg} de daño${e.saved ? ' (te apartas a medias)' : ''}.` }
    : { kind: 'info', text: `${cap(e.aName)} arrolla ${toA(e.bName)}.` }),
  // G4d1: el veneno (`name`, de POISONS) llega por un golpe, por algo que comiste o bebiste (via 'food'), al beber el veneno mismo (via 'drink') o al untar (via 'coat').
  poison(e, v) {
    const what = `${ABILITY_NAMES[e.ab]}`;
    if (v !== e.b) return e.saved ? null : { kind: 'info', text: `${cap(e.bName)} queda envenenado.` };
    const how = e.via === 'food' ? `¡Lo que comiste tenía ${e.name}!` : e.via === 'drink' ? `Te hace efecto el ${e.name}.` : e.via === 'coat' ? `Te pinchas al untar el ${e.name}.` : `${cap(e.aName)} te envenena (${e.name}).`;
    return e.saved
      ? { kind: 'dodge', text: `${how} Resistes (Fortaleza ${tirada(e)}); puede volver a afectarte en un minuto.` }
      : { kind: 'hurt', text: `${how} (Fortaleza ${tirada(e)}): pierdes ${e.dmg} de ${what}. En un minuto tendrás que resistir otra vez.` };
  },
  antidote: () => ({ kind: 'info', text: 'Bebes antídoto: durante una hora de juego tienes +5 a la Fortaleza contra venenos (también contra el que ya llevas).' }),
  coat: (e) => ({ kind: 'info', text: `Untas ${e.name} con ${e.poison}: se gasta en el primer golpe que acierte (o en el primer bocado o trago).` }),
  uncoat: (e, v) => (v === e.a && !e.quiet ? { kind: 'info', text: `El veneno de ${e.name} se gastó.` } : null),
  taste: (e) => (e.ok
    ? { kind: 'warn', text: `Algo no está bien en ${e.name} (${e.skill} ${tirada(e)}): tiene ${e.poison}. No lo tocas.` }
    : null), // si no lo nota, el mensaje es el del veneno
  // G4b2: el toque del necrófago (Fortaleza o paralizado unos asaltos) y cuando se pasa.
  paralyze(e, v) {
    if (v === e.b) return e.saved
      ? { kind: 'dodge', text: `${cap(e.aName)} te toca y un frío te recorre, pero resistes (Fortaleza ${tirada(e)}).` }
      : { kind: 'hurt', text: `¡${cap(e.aName)} te paraliza! (Fortaleza ${tirada(e)}): no puedes moverte ni actuar durante ${e.rounds} asaltos.` };
    return e.saved ? null : { kind: 'info', text: `${cap(e.bName)} queda paralizado.` };
  },
  paralyzeEnd: (e, v) => (v === e.a ? { kind: 'info', text: 'Se te pasa la parálisis: vuelves a moverte.' } : { kind: 'info', text: `${cap(e.aName)} vuelve a moverse.` }),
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
  // Guaridas de monstruos (épica #70): la alarma (lo oyen también los que no lo ven: noise), el jefe caído y la guarida vacía.
  // G4a2: roles de combate de la tanda 2.
  rage: (e) => ({ kind: 'warn', text: `¡${cap(e.aName)} entra en furia!` }),
  rageEnd: (e) => ({ kind: 'info', text: `${cap(e.aName)} sale de la furia, agotado.` }),
  // G4c (#121): el ettercap (rasgos `lanzared` y `cauto`).
  webOut: (e) => ({ kind: 'info', text: `${cap(toA(e.aName))} se le acabó la seda: ya no arroja redes.` }),
  treeFlee: (e) => ({ kind: 'warn', text: `${cap(e.aName)} trepa a las copas y se pierde entre las ramas.` }),
  // G4c (#122, #123): las arañas. La tejedora cae desde el árbol y teje; la grande salta.
  spiderDrop: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} se descuelga del árbol y cae sobre ti!` }
    : { kind: 'warn', text: `¡${cap(e.aName)} se descuelga del árbol y cae sobre ${e.bName}!` }),
  // G4c (#110): la captura. Envolver (3 asaltos), el capullo, salir, el aviso de la comida, arrastrar y devorar. #124: cortar.
  wrapStart: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} empieza a envolverte en seda! Si nadie la interrumpe, en unos asaltos quedas en un capullo.` }
    : { kind: 'warn', text: `${cap(e.aName)} empieza a envolver a ${e.bName} en seda.` }),
  cocoon: (e, v) => {
    const when = e.meal === null ? '' : ` Te guarda para después: se alimenta a las ${e.meal} h.`;
    if (v === e.b) return { kind: 'hurt', text: `${e.a >= 0 ? `${cap(e.aName)} te envuelve` : 'Estás envuelto'} en un capullo de seda: no puedes hacer nada.${when} Muévete para intentar salir.` };
    return { kind: 'warn', text: e.a >= 0 ? `${cap(e.aName)} envuelve a ${e.bName} en un capullo de seda.` : `${cap(e.bName)} queda envuelto en un capullo de seda.` };
  },
  cocoonClaim: (e) => ({ kind: 'hurt', text: `${cap(e.aName)} encuentra tu capullo: ahora eres suyo. Se alimenta a las ${e.meal} h.` }),
  cocoonWarn: (e) => ({ kind: 'warn', text: `Falta una hora de juego para que ${e.aName} coma: ¡sal del capullo o que alguien te lo corte!` }),
  cocoonFree: (e, v) => (v === e.a
    ? { kind: 'hit', text: `${e.burst ? 'Rompes el capullo' : 'Te zafas del capullo'} (${e.burst ? 'Cuerpo a cuerpo' : 'Juego de manos'} ${tirada(e)}): ¡estás libre!` }
    : { kind: 'info', text: `${cap(e.aName)} sale del capullo.` }),
  cocoonFail: (e) => ({ kind: 'miss', text: `No consigues salir del capullo (${e.burst ? 'Cuerpo a cuerpo' : 'Juego de manos'} ${tirada(e)}).` }),
  cocoonDrag: (e, v) => (v === e.b
    ? { kind: 'warn', text: `${cap(e.aName)} te arrastra envuelto hacia su guarida.` }
    : { kind: 'info', text: `${cap(e.aName)} arrastra a ${e.bName}, envuelto en seda.` }),
  devour: (e, v) => (v === e.b
    ? { kind: 'death', text: `Es la hora de comer de ${e.aName}: te come dentro del capullo.` }
    : { kind: 'death', text: `${cap(e.aName)} se come a ${e.bName} dentro del capullo.` }),
  cutFree: (e, v) => {
    const what = { capullo: 'el capullo', red: 'la red', telarana: 'la telaraña' }[e.what];
    if (v === e.a) return { kind: 'hit', text: `Cortas ${what} de ${e.bName} con tu ${e.tool}: queda libre.` };
    if (v === e.b) return { kind: 'hit', text: `${cap(e.aName)} corta ${what} que te envolvía: ¡estás libre!` };
    return { kind: 'info', text: `${cap(e.aName)} corta ${what} de ${e.bName}.` };
  },
  // G4c (#109): la madriguera. Lo que se adivina en un capullo (e), la araña que dormía en uno y el saco de huevos golpeado.
  cocoonHint: (e) => (e.hints
    ? { kind: 'info', text: `A través de la seda del capullo adivinas (Percepción ${tirada(e)}): ${e.hints.length ? e.hints.join('; ') : e.empty ? 'solo seda: está vacío' : 'algo que no reconoces'}.` }
    : { kind: 'info', text: `Un bulto envuelto en seda: no adivinas qué hay adentro (Percepción ${tirada(e)}).` }),
  cocoonSurprise: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡Al abrir el capullo, ${e.aName} que dormía adentro se despierta y se te echa encima!` }
    : { kind: 'warn', text: `¡Del capullo que abre ${e.bName} sale ${e.aName}!` }),
  eggAlarm: (e, v) => (v === e.a
    ? { kind: 'warn', text: `Golpeas ${e.bName}: toda la tela de la arboleda tiembla. Algo, al fondo, lo sintió.` }
    : { kind: 'warn', text: `${cap(e.aName)} golpea ${e.bName}: la tela tiembla en toda la arboleda.` }),
  spiderWeave: (e) => ({ kind: 'info', text: `${cap(e.aName)} teje entre las ramas: una telaraña queda tendida junto al árbol (marcada en el mapa).` }),
  leap: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `¡${cap(e.aName)} salta sobre ti!` }
    : { kind: 'warn', text: `¡${cap(e.aName)} salta sobre ${e.bName}!` }),
  shove: (e, v) => (v === e.b
    ? { kind: 'hurt', text: `${cap(e.aName)} te empuja ${e.n > 1 ? `${e.n} casillas` : 'una casilla'} hacia atrás.` }
    : { kind: 'info', text: `${cap(e.aName)} empuja ${toA(e.bName)} hacia atrás.` }),
  lairSteal: () => null, // el texto es el del robo (steal); este evento solo mueve el objeto
  lairAlarm: (e, v) => ({ kind: 'warn', text: v === e.b ? `¡${cap(e.aName)} te descubre y da la alarma en ${e.art} ${e.lair}!` : `¡${cap(e.aName)} da la alarma en ${e.art} ${e.lair}!` }),
  rout: (e) => ({ kind: 'info', text: `${cap(e.aName)} pierde el valor: cayó su jefe.` }),
  hoardTake: (e) => ({ kind: 'info', text: `${cap(e.aName)} levanta ${e.n === 1 ? 'algo' : `${e.n} cosas`} del suelo.` }),
  lairHunt: (e) => ({ kind: 'info', text: `${cap(e.aName)} sale a cazar: no queda comida en su despensa.` }), // G3b2
  creatureDrink: (e) => ({ kind: 'info', text: `${cap(e.aName)} bebe del ${e.name}${e.ok ? '.' : e.level >= 2 ? ': se tambalea y se echa a dormir la borrachera.' : ': se le suben los humos (ebrio).'}` }),
  lairStash: (e) => ({ kind: 'info', text: `${cap(e.aName)} guarda ${e.items.length === 1 ? 'algo' : `${e.items.length} cosas`} en su cofre.` }),
  lairMine: (e) => ({ kind: 'info', text: `${cap(e.aName)} ${e.spent ? 'agota la veta a golpes de pico' : 'pica la veta'}.` }), // G2: los mineros
  lairChop: (e) => ({ kind: 'info', text: `${cap(e.aName)} ${e.spent ? 'tala un árbol' : 'da hachazos a un árbol'}.` }), // G4a1: los leñadores
  lairRise: () => ({ kind: 'warn', text: 'La tierra de las tumbas se remueve: los muertos de la cripta se levantan.' }), // G4b1
  lairHatch: (e) => (e.at ? { kind: 'warn', text: 'Un saco de huevos se abre con un crujido húmedo: nacen arañas entre la tela.' } : null), // G4c (#109); agendar no dice nada
  lairWeave: () => null, // G4c (#109): la madriguera se vuelve a tejer (sin aviso: se ve al volver)
  lairClear: (e) => ({ kind: 'info', text: `${cap(e.art)} ${e.lair} queda ${e.art === 'la' ? 'vacía' : 'vacío'}. Volverá a poblarse en unos días.` }),
  eat: (e) => ({ kind: 'info', text: e.name.startsWith('cadáver') ? `${cap(e.aName)} devora el ${e.name}.` : `${cap(e.aName)} se come un ${e.name}${e.chest ? ' del comedero' : ''}.` }),
  // Caza (fauna, fase 5): despiece y comida de campamento.
  butcher(e, v) {
    const got = Object.entries(e.yields).filter(([, n]) => n > 0).map(([b, n]) => itemName(b, n)).join(', ') || 'nada';
    const what = e.tile.startsWith('cadáver') ? `el ${e.tile}` : `un pescado (${e.tile})`; // los peces: el pez entero
    if (v !== e.a) return { kind: 'info', text: `${cap(e.aName)} despieza ${what}.` };
    const tirada = `${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}`;
    return e.ok
      ? { kind: 'hit', text: `Despiezas ${what} (${tirada}): ${got}, a tus pies.${e.extra ? ` Buen corte: ${e.extra} más de carne.` : ''}` }
      : { kind: 'miss', text: `Despiezas mal ${what} (${tirada}): solo sacas ${got}.` };
  },
  // Supervivencia, fase 1: comer y beber (hambre y sed 0–100, rules/needs.js), las etapas y las tiradas de Con.
  meal: (e) => ({
    kind: 'info',
    text: `${e.drink ? 'Bebes' : 'Comes'} ${e.sip ? `un trago de ${e.sip} ${e.bar ? 'en la barra' : `(${e.left ? `le quedan ${e.left}` : 'lo terminas'})`}` : itemName(e.base)}${e.resting ? ' junto al fuego' : ''}: hambre ${e.hunger}, sed ${e.thirst}.`
      + `${e.raw ? ' Estaba crudo…' : ''}${e.hunger < 50 && e.thirst < 50 && e.resting ? ' Descansando así curas rápido.' : ''}`,
  }),
  need: (e) => ({
    kind: e.state === 2 ? 'death' : 'warn',
    text: e.need === 'hunger'
      ? (e.state === 2 ? 'Estás famélico: o comes pronto o empiezas a perder Constitución (con 0, mueres).' : 'Tienes hambre: así no te curas solo y te cansas el doble. Come algo (i → la comida → e).')
      : (e.state === 2 ? 'Estás deshidratado: o bebes pronto o empiezas a perder Constitución (con 0, mueres).' : 'Tienes sed: así no te curas solo y te cansas el doble. Bebe en un río, un lago o una fuente (x → Enter) o de tu odre.'),
  }),
  starve: (e, v) => (v !== e.a ? null : e.ok
    ? { kind: 'warn', text: `Aguantas ${e.need === 'hunger' ? 'el hambre' : 'la sed'} (Con ${tirada(e)}), por ahora.` }
    : { kind: 'death', text: `${e.need === 'hunger' ? 'El hambre' : 'La sed'} te debilita (Con ${tirada(e)}): −1 a la Constitución.` }),
  // Cocina y cerveza (supervivencia y agricultura, fases 5 y 7): cada trago de cerveza o hidromiel pide Fortaleza; si falla, ebrio y luego mareado.
  beer: (e, v) => {
    const st = e.level >= 2 ? 'mareado: no puedes correr y tienes −2 al ataque, además de ebrio' : 'ebrio: −2 a Des, Sab e Int, pero +2 a la Voluntad';
    if (v === e.a) return e.ok ? { kind: 'info', text: `Aguantas bien la bebida (Fortaleza ${tirada(e)}).` } : { kind: 'warn', text: `La bebida se te sube a la cabeza (Fortaleza ${tirada(e)}): estás ${st}.` };
    return e.ok ? null : { kind: 'info', text: `${cap(e.aName)} ${e.level >= 2 ? 'se tambalea' : 'está ebrio'}.` };
  },
  sober: () => ({ kind: 'info', text: 'Se te pasa la borrachera.' }),
  // Animales y cultivos (supervivencia y agricultura, fase 6): un animal se come lo sembrado (testigos) y el aviso al dueño.
  cropEat: (e) => ({ kind: 'warn', text: `${cap(e.aName)} se come lo sembrado.` }),
  // Granja silvestre, fase 3: un animal que venía a comer se enfrenta al espantapájaros o al fuego (Voluntad contra el espanto).
  scare: (e) => ({ kind: 'info', text: e.ok
    ? `${cap(e.aName)} se asusta ${del(e)} ${e.what} y huye (Voluntad ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra ${e.dc}).`
    : `${cap(e.aName)} no le teme ${al(e)} ${e.what} (Voluntad ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra ${e.dc}): por un día no le hará caso.` }),
  cropLost: (e) => ({ kind: 'warn', text: `${cap(e.bName)} se comió tu ${e.name} en (${e.x}, ${e.y}). Cerca el campo.` }),
  // Clima (supervivencia y agricultura, fase 4): cambia el clima donde estás, la tirada contra el frío o el calor, la lluvia
  // sobre una fogata y la helada de un cultivo tuyo.
  weather: (e) => ({ kind: 'info', text: { lluvia: 'Empieza a llover: riega los cultivos y apaga las fogatas que nadie cuida.', nieve: 'Empieza a nevar: hiela los cultivos que no aguantan el frío, y el frío cansa lejos del fuego.', despejado: 'El cielo se despeja.' }[e.kind] }),
  expose: (e) => (e.ok
    ? { kind: 'info', text: `${e.cold ? 'Aguantas el frío' : 'Aguantas el calor'} (Fortaleza ${tirada(e)}).` }
    : { kind: 'warn', text: `${e.cold ? 'El frío te cala: te cansas (busca una fogata)' : 'El calor del desierto te reseca: tienes más sed'} (Fortaleza ${tirada(e)}).` }),
  rainFire: (e, v) => (v === e.a
    ? { kind: e.ok ? 'hit' : 'miss', text: e.ok ? `Llueve: proteges la fogata y sigue encendida (Supervivencia ${tirada(e)}).` : `Llueve: la fogata se apaga (Supervivencia ${tirada(e)}).` }
    : { kind: 'info', text: e.ok ? `${cap(e.aName)} protege la fogata de la lluvia.` : 'La lluvia apaga la fogata.' }),
  frost: (e) => ({ kind: 'warn', text: `La helada mató tu ${e.name} en (${e.x}, ${e.y}).` }),
  // Agricultura (supervivencia y agricultura, fase 3): sembrar, regar y cosechar (privados).
  sow: (e) => ({ kind: e.ok ? 'info' : 'miss', text: `${e.ok ? 'Siembras bien' : 'Siembras sin mucho cuidado'} ${e.name} (Agricultura ${tirada(e)}${e.ok ? ': +1 de cuidado' : ''}).${e.off ? ` Está fuera de su bioma (${e.off}): crecerá a la mitad y costará más cuidarlo.` : ''}${e.irrigated ? ' El agua dulce está cerca: tiene riego y no hace falta regarlo.' : ' Riégalo con un odre de agua: sin agua no crece y, pasados dos días de juego, se seca.'}` }),
  water: (e) => ({ kind: e.roll === undefined || e.ok ? 'info' : 'miss', text: `Riegas ${e.n === 1 ? 'el cultivo' : `${e.n} cultivos`}: tienen agua por un día de juego.${e.roll === undefined ? '' : e.ok ? ` Bien regado (Agricultura ${tirada(e)}): +1 de cuidado a los que tenían sed.` : ` Lo haces con prisa (Agricultura ${tirada(e)}): no suma cuidado.`}` }),
  reap: (e) => ({ kind: e.ok ? 'hit' : 'miss', text: `${e.ok ? 'Cosechas' : 'Cosechas mal'} ${e.name} (Agricultura ${tirada(e)}): ${itemName(e.item, e.qty)}${e.seeds ? ` y ${itemName(e.seed, e.seeds)}` : ''}${e.extra ? ` (y ${e.extra})` : ''}.` }),
  // Supervivencia, fase 2: el remedio de hierbas (Supervivencia de quien lo aplica contra la CD; si sale, una salvación superada) y
  // la cura del sacerdote del templo.
  treat(e, v) {
    const what = e.cured ? `se cura de la ${e.name}` : e.ok ? `mejora (${e.left === 1 ? 'una salvación más' : `${e.left} salvaciones más`} y se cura)` : 'no hace efecto';
    const mine = e.cured ? `te curas de la ${e.name}` : e.ok ? `te sientes mejor (${e.left === 1 ? 'una salvación más' : `${e.left} salvaciones más`}, o otro remedio, y te curas)` : 'no hace efecto';
    const rem = `un ${e.remedy ?? 'remedio de hierbas'}`, roll = e.sure ? 'cura sin tirada' : `Supervivencia ${tirada(e)}`; // grados, fase 5.2b: remedio fuerte y elixir
    if (v === e.a && e.a === e.b) return { kind: e.ok ? 'hit' : 'miss', text: `Te aplicas ${rem} (${roll}): ${mine}.` };
    if (v === e.a) return { kind: e.ok ? 'hit' : 'miss', text: `Le aplicas ${rem} a ${e.bName} (${roll}): ${what}.` };
    if (v === e.b) return { kind: e.ok ? 'hit' : 'miss', text: `${cap(e.aName)} te aplica ${rem}: ${mine}.` };
    return { kind: 'info', text: `${cap(e.aName)} le aplica ${rem} a ${e.bName}.` };
  },
  cure: (e, v) => (v === e.b
    ? { kind: 'hit', text: `Pagas ${money(e.pc)} y ${e.aName} reza sobre ti: ${e.venom ? `el ${e.name} se neutraliza` : `la ${e.name} se va`}. Lo que perdiste de tus características lo recuperas descansando.` }
    : { kind: 'info', text: `${cap(e.aName)} reza sobre ${e.bName} y lo cura.` }),
  drink: (e) => ({ kind: 'info', text: `Bebes ${e.what === 'fuente' ? 'de la' : 'del'} ${e.what} hasta saciarte.` }),
  // Día y noche, fase 3.
  lightOn: (e) => ({ kind: 'info', text: `Enciendes la ${e.name} con el pedernal.` }),
  lightOff: (e) => ({ kind: 'info', text: `Apagas la ${e.name}.` }),
  // Fase 4: luces colocadas.
  // Cerrajería, fase 1.
  locked: (e) => ({ kind: 'warn', text: `${e.what[0].toUpperCase()}${e.what.slice(1)} está cerrad${/^(cofre|torno)/.test(e.what) ? 'o' : 'a'} con llave.` }),
  lockSet: (e) => ({ kind: 'info', text: `${e.old ? `Cambias la ${e.old} por` : 'Pones'} una ${e.lock} en ${/^cofre/.test(e.what) ? 'el' : 'la'} ${e.what}: ${e.bName ? `la llave es para ${e.bName}` : 'te quedas con su llave'}${e.old ? ' (las viejas ya no abren; la cerradura vieja va a tu mochila)' : ''}.` }),
  lockGot: (e) => ({ kind: 'info', text: `${e.aName} pone una ${e.lock} en tu ${e.what}: te llega su llave.` }), // al dueño
  relock: (e, v) => (v === e.a ? { kind: 'info', text: `Trancas la ${e.lock} ${/^cofre/.test(e.what) ? 'del' : 'de la'} ${e.what} con tu llave.` }
    : { kind: 'info', text: `${cap(e.aName)} ve que forzaron ${/^cofre/.test(e.what) ? 'su' : 'la'} ${e.what} y la tranca con su llave.` }), // fase 3: el NPC dueño
  // Fase 2: forzar con ganzúa (los testigos lo ven: en la ciudad es robo).
  pick: (e, v) => (v === e.a
    ? { kind: 'hit', text: `Fuerzas la ${e.lock}: ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}. ${/^cofre/.test(e.what) ? 'El cofre se abre' : 'La puerta se abre'}: la cerradura queda destrancada (cualquiera abre hasta que la tranquen con su llave).` }
    : { kind: 'warn', text: `${cap(e.aName)} fuerza la cerradura de ${/^cofre/.test(e.what) ? 'un' : 'una'} ${e.what}.` }),
  pickFail: (e, v) => (v === e.a
    ? { kind: 'miss', text: `La ${e.lock} no cede: ${e.roll}${signed(e.bonus)} = ${e.roll + e.bonus} contra CD ${e.dc}.${!e.item ? '' : e.left > 0 ? ` A tu ${e.item} le ${e.left === 1 ? 'queda 1 uso' : `quedan ${e.left} usos`}.` : ` ¡Tu ${e.item} se rompe!`}` }
    : { kind: 'warn', text: `${cap(e.aName)} intenta forzar la cerradura de ${/^cofre/.test(e.what) ? 'un' : 'una'} ${e.what}.` }),
  // Guaridas, G3a (#73): fosos (trampas para personas).
  pitFall: (e, v) => (v === e.a
    ? { kind: 'death', text: `¡Caes en un ${e.what}!${e.roll !== undefined ? ` (Reflejos ${tirada(e)})` : ''} ${e.stakes ? 'Las estacas se te clavan: ' : ''}${e.dmg} de daño. Quedas atrapado: muévete para intentar trepar (Trepar).` }
    : { kind: 'warn', text: `${cap(e.aName)} cae en un ${e.what} (${e.dmg} de daño).` }),
  pitDodge: (e, v) => (e.net // G4c (#111): trampa de red
    ? v === e.a
      ? { kind: 'hit', text: `¡Una red salta de entre las hojas! Te apartas a tiempo (Reflejos ${tirada(e)}); la red queda en el suelo.` }
      : { kind: 'info', text: `${cap(e.aName)} esquiva una trampa de red.` }
    : e.web // G4c: telaraña oculta
    ? v === e.a
      ? { kind: 'hit', text: `¡Unos hilos pegajosos te rozan la cara: una telaraña! Te apartas a tiempo (Reflejos ${tirada(e)}${synText(e)}). Ahora está a la vista.` }
      : { kind: 'info', text: `${cap(e.aName)} esquiva una telaraña oculta.` }
    : v === e.a
      ? { kind: 'hit', text: `¡El suelo cede bajo tus pies: un ${e.what}! Saltas a tiempo (Reflejos ${tirada(e)}). Ahora está a la vista.` }
      : { kind: 'info', text: `${cap(e.aName)} esquiva un ${e.what} oculto.` }),
  pitSpot: (e) => ({ kind: 'hit', text: `Descubres ${e.fem ? 'una' : 'un'} ${e.what} ${e.fem ? 'oculta' : 'oculto'} (${tirada(e)}${e.dew ? `; +${e.dew} por la luz o el rocío` : ''}): queda marcad${e.fem ? 'a' : 'o'} en el mapa. Para desarmarl${e.fem ? 'a' : 'o'}, mirar → Enter (con un desarmador).` }),
  // G4c (#108): telarañas. A la vista: entrar pide Reflejos; oculta: pisarla enreda y queda a la vista.
  webStuck: (e, v) => (v === e.a
    ? { kind: 'death', text: `¡Te enredas en la telaraña! (Reflejos ${tirada(e)}${synText(e)}). Muévete para soltarte: Juego de manos (zafarte) o Cuerpo a cuerpo + Fue (romperla).` }
    : { kind: 'warn', text: `${cap(e.aName)} se enreda en una telaraña.` }),
  webPass: (e) => ({ kind: 'info', text: `Pasas entre los hilos de la telaraña sin tocarlos (Reflejos ${tirada(e)}${synText(e)}).` }),
  webHidden: (e, v) => (v === e.a
    ? { kind: 'death', text: `¡Unos hilos invisibles se te pegan al cuerpo: una telaraña oculta! (Reflejos ${tirada(e)}${synText(e)}). Muévete para soltarte.` }
    : { kind: 'warn', text: `${cap(e.aName)} queda enredado en una telaraña que nadie había visto.` }),
  webBreak: (e) => ({ kind: 'miss', text: e.cut ? `Los hilos se pegan al cuchillo y la telaraña se deshace sin dejar seda (${tirada(e)}).` : 'La telaraña se rompe: ya no queda nada de ella.' }),
  netTrap: (e, v) => (v === e.a
    ? { kind: 'death', text: `¡Una red escondida salta y te envuelve! (Reflejos ${tirada(e)}). Muévete para soltarte: Juego de manos (zafarte) o Cuerpo a cuerpo + Fue (romperla).` }
    : { kind: 'warn', text: `Una red escondida salta y envuelve a ${e.aName}.` }),
  webAlarm: () => ({ kind: 'warn', text: 'La telaraña tiembla con tus tirones… Algo, en alguna parte, sabe dónde estás.' }),
  pitOut: (e, v) => (v === e.a
    ? { kind: 'hit', text: `Trepas y sales del ${e.what} (Trepar ${tirada(e)}).` }
    : { kind: 'info', text: `${cap(e.aName)} sale trepando del ${e.what}.` }),
  pitStuck: (e) => ({ kind: 'miss', text: `Resbalas por la pared del ${e.what} (Trepar ${tirada(e)}). Sigue intentando.` }),
  pitDisarm: (e) => ({ kind: 'hit', text: `Desarmas ${e.fem ? 'la' : 'el'} ${e.what} (Juego de manos ${tirada(e)}): ya no es una trampa.${wornText(e)}` }),
  pitDisarmFail: (e) => ({ kind: 'miss', text: `No logras desarmar ${e.fem ? 'la' : 'el'} ${e.what} (Juego de manos ${tirada(e)}).${e.fall ? ' ¡El borde cede y caes dentro!' : ''}${wornText(e)}` }),
  pitCover: (e) => ({ kind: 'info', text: `${e.what.startsWith('foso') ? 'Tapas' : 'Quitas'} tu ${e.what}.${Object.keys(e.back ?? {}).length ? ` Recuperas ${Object.entries(e.back).map(([b, n]) => needName(b, n)).join(', ')}.` : ''}` }),
  hang: (e) => ({ kind: 'info', text: `${e.wall ? 'Cuelgas' : 'Pones'} la ${e.name} ${e.wall ? 'del muro' : 'en el suelo'}${e.lit ? ': sigue encendida' : ' (enciéndela con un pedernal: mirar → Enter)'}.` }),
  lampTake: (e) => ({ kind: 'info', text: `Descuelgas la ${e.name}.` }),
  lampTaken: (e) => ({ kind: 'warn', text: `${e.who} se llevó tu ${e.name} (${e.at[0]}, ${e.at[1]}).` }),
  lampOut: (e) => ({ kind: 'warn', text: e.torch ? `Tu antorcha colocada en (${e.at[0]}, ${e.at[1]}) se consumió.` : `Tu ${e.name} de (${e.at[0]}, ${e.at[1]}) se quedó sin combustible.` }),
  lightOut: (e) => ({ kind: 'warn', text: e.torch ? `Tu ${e.name} se consume y se apaga.` : `Tu ${e.name} se queda sin combustible y se apaga: cárgala con carbón o madera.` }),
  fuel: (e) => ({ kind: 'info', text: `Cargas la ${e.name} con ${e.fuel}: le quedan ${Math.floor(e.min / 60)} h${e.min % 60 ? ` ${e.min % 60} min` : ''} de luz.` }),
  fill: (e) => ({ kind: 'info', text: `Llenas ${e.n === 1 ? 'un recipiente' : `${e.n} recipientes`} en ${e.what === 'fuente' ? 'la' : 'el'} ${e.what}${e.n < e.of ? ` (no puedes con más peso: ${e.of - e.n} sin llenar)` : ''}.` }),
  // Barriles (supervivencia y agricultura, fase 7): echar, sacar y preparar (Cervecería).
  pour: (e) => ({ kind: 'info', text: `Echas ${e.n} trago${e.n === 1 ? '' : 's'} de ${e.liquid} al barril: tiene ${e.total} de ${e.cap}.` }),
  // Fase 7: le compras al tabernero tragos de su barril (en la barra o para tus odres y baldes).
  tavern: (e) => ({ kind: 'info', text: `Le pagas ${money(e.price)} a ${e.bName} por ${e.n === 1 ? 'un trago' : `${e.n} tragos`} de ${e.liquid}${e.sip ? '' : ` (te llena ${e.k === 1 ? 'un recipiente' : `${e.k} recipientes`})`}.` }),
  draw: (e) => ({ kind: 'info', text: `Sacas ${e.n} trago${e.n === 1 ? '' : 's'} de ${e.liquid} del barril (${e.k === 1 ? 'un recipiente' : `${e.k} recipientes`})${e.left ? `: quedan ${e.left}` : ': queda vacío'}.` }),
  brew: (e) => (e.ok
    ? { kind: 'hit', text: `Preparas ${LIQUIDS[e.kind].name} con ${e.n} tragos de agua y ${e.need} (Cervecería ${tirada(e)}): fermenta ${e.pace < 1 ? 'un día y medio' : 'dos días'} de juego.` }
    : { kind: 'miss', text: `Se te arruina la mezcla (Cervecería ${tirada(e)}): ${e.need ? `pierdes ${e.need}` : 'no pierdes nada'}; el agua sigue en el barril.` }),
  // Pesca, fase 1: inspeccionar (tecla e, Supervivencia), atrapar critters (chocando contra ellos, Supervivencia) y leer la zona (tecla E, antes X).
  forage(e) {
    if (e.item) return { kind: 'hit', text: `Inspeccionas (${e.tile}, Supervivencia ${tirada(e)}): encuentras ${itemName(e.item, e.qty ?? 1)}${e.qty > 1 ? ' (buen ojo: más de lo común)' : ''}.` };
    if (e.missed) return { kind: 'miss', text: `Inspeccionas (${e.tile}, Supervivencia ${tirada(e)}): ${e.live ? 'algo se mueve, pero se te escapa' : 'te parece ver algo, pero no lo encuentras'}.` };
    return { kind: 'info', text: `Inspeccionas (${e.tile}): no encuentras nada que sirva.` };
  },
  catch: (e, v) => (v === e.a
    ? { kind: 'hit', text: `Atrapas ${e.bName} (Supervivencia ${tirada(e)}): tienes ${itemName(e.item)} para carnada.` }
    : { kind: 'info', text: `${cap(e.aName)} atrapa ${e.bName}.` }),
  catchFail: (e, v) => (v === e.a
    ? { kind: 'miss', text: `Se te escapa ${e.bName} (Supervivencia ${tirada(e)}).` }
    : null),
  // Fantasmas: sentir el altar más cercano (E; senseAltar de systems.js). Distancia en palabras solo ganando por SENSE_FAR.
  sense(e) {
    if (e.here) return { kind: 'info', text: `El altar está aquí mismo, a tu lado (Percepción ${tirada(e)}).` };
    if (!e.ok) return { kind: 'miss', text: `Sientes un tirón difuso, pero no sabes de dónde viene (Percepción ${tirada(e)}).` };
    const far = e.d == null ? '' : e.d < 100 ? ', muy cerca' : e.d < 500 ? ', no muy lejos' : e.d < 1500 ? ', lejos' : ', muy lejos';
    return { kind: 'info', text: `Sientes el tirón de un altar ${compass(e.dx, e.dy)}${far} (Percepción ${tirada(e)}).` };
  },
  // Leer la zona (tecla E): en prosa, lo que ves, lo oculto que descubres, lo que oyes y, con Supervivencia, la fauna.
  survey(e) {
    const where = `${e.biome ? cap(e.biome) : 'Terreno sin bioma (arena)'}, ${SKY[e.weather] ?? 'despejado'}; agua cerca: ${e.waters.length ? e.waters.join(', ') : 'ninguna'}`;
    const out = [`Lees la zona: ${where}.`, ...aroundText(e)];
    if (!e.ok) out.push(`De la fauna no sacas mucho en claro (Supervivencia ${tirada(e)}).`);
    else {
      const life = e.life.length ? e.life.map(([n, a]) => `${n}: ${a}`).join(', ') : 'nada que se note';
      out.push(`Fauna (Supervivencia ${tirada(e)}): ${life}. Carnada aquí: ${e.bait.length ? e.bait.join(', ') : 'ninguna'}.`);
    }
    // Grados, fase 5.2c: huellas de lo que no ves (la distancia, redondeada a 5 m: es una estimación).
    if (e.tracks?.length) out.push(`Huellas: ${e.tracks.map((t) => `${t.name}${t.danger ? ' (¡peligro!)' : ''} ${compass(t.dx, t.dy)}, a unos ${Math.max(5, Math.round(t.d / 5) * 5)} m`).join('; ')}. Sus pisadas quedan marcadas en el suelo (mira una con x).`);
    return { kind: e.ok ? 'info' : 'miss', text: out.join(' ') };
  },
  // Pesca, fase 2 (caña empuñada + f, o mirar → Enter; antes tecla p): anzuelo, picada y captura. La tirada: d20 + Supervivencia + caña contra la CD del pez.
  cast: (e, v) => (v === e.a
    ? { kind: 'info', text: `Lanzas el anzuelo con ${itemName(e.bait)}. Espera a que algo pique; moverte o pelear recoge el sedal.` }
    : { kind: 'info', text: `${cap(e.aName)} lanza el anzuelo.` }),
  lure: (e) => ({ kind: 'warn', text: `¡Algo se acerca al anzuelo: ${e.bName}!` }),
  reelIn: () => ({ kind: 'info', text: 'Recoges el sedal.' }),
  noBite: () => ({ kind: 'miss', text: 'No pica nada. Recoges el sedal (conservas la carnada). Prueba en otra agua o con otra carnada.' }),
  fishCatch: (e, v) => (v === e.a
    ? { kind: 'hit', text: `¡Pica! Sacas ${e.bName} del agua (Supervivencia ${tirada(e)}). Despiézalo con un cuchillo para sacar pescado.` }
    : { kind: 'info', text: `${cap(e.aName)} saca ${e.bName} del agua.` }),
  fishLost: (e, v) => (v === e.a
    ? { kind: 'miss', text: `¡Pica! Pero ${e.bName} se suelta y se lleva la carnada (Supervivencia ${tirada(e)}).` }
    : null),
  // Pesca, fase 3: trampas tendidas (revisar con c) y red arrojadiza (enredado).
  trapCheck: (e, v) => (v === e.a ? null : { kind: 'info', text: `${cap(e.aName)} recoge una ${e.tile}.` }),
  trapHaul(e) {
    const got = Object.entries(e.got).map(([b, n]) => itemName(b, n)).join(', ');
    return got
      ? { kind: 'hit', text: `Recoges la ${ITEMS[e.trap]?.name ?? e.trap} (${e.mins} min tendida): ${got}.` }
      : { kind: 'miss', text: `Recoges la ${ITEMS[e.trap]?.name ?? e.trap} (${e.mins} min tendida): no cayó nada. Déjala más tiempo.` };
  },
  // Grados, fase 5.2b: las trampas atrapan de verdad (la presa tira Reflejos al pisarla; para soltarse, zafarse o romperla).
  snared: (e) => ({ kind: 'hit', text: `${cap(e.aName)} cae en la ${ITEMS[e.trap]?.name ?? e.trap} (Reflejos ${e.roll}${signed(e.bonus)} contra CD ${e.dc}).` }),
  snareDodge: (e) => ({ kind: 'info', text: `${cap(e.aName)} pisa la ${ITEMS[e.trap]?.name ?? e.trap} y se escabulle (Reflejos ${e.roll}${signed(e.bonus)} contra CD ${e.dc}).` }),
  snareFree: (e) => ({ kind: 'miss', text: `${cap(e.aName)} ${e.burst ? 'rompe' : 'se suelta de'} la ${ITEMS[e.trap]?.name ?? e.trap} y escapa.` }),
  netFree: (e, v) => (v === e.a
    ? { kind: 'hit', text: `${e.burst ? `Rompes la ${e.web ? 'telaraña' : 'red'}` : `Te zafas de la ${e.web ? 'telaraña' : 'red'}`} (${e.burst ? 'Cuerpo a cuerpo' : 'Juego de manos'} ${tirada(e)}).` }
    : { kind: 'info', text: `${cap(e.aName)} se suelta de la ${e.web ? 'telaraña' : 'red'}.` }),
  netFail: (e) => ({ kind: 'miss', text: `No consigues soltarte de la ${e.web ? 'telaraña' : 'red'} (${e.burst ? 'Cuerpo a cuerpo' : 'Juego de manos'} ${tirada(e)}).` }),
  // Mascotas (rules/pets.js): domesticar alimentando, órdenes, hambre y lealtad.
  tame(e, v) {
    if (v !== e.a) return { kind: 'info', text: `${cap(e.aName)} da de comer ${toA(e.bName)}.` };
    const fed = `Le das ${itemName(e.item)} ${toA(e.bName)} (Trato con animales ${tirada(e)}).`;
    if (e.adopted) return { kind: 'level', text: `${fed} ¡Ahora es tuyo! Te sigue; pulsa m para darle órdenes.` };
    if (e.full) return { kind: 'warn', text: `${fed} Ya confía en ti, pero no puedes ocuparte de más animales (sube Trato con animales o libera alguno).` };
    return { kind: 'hit', text: `${fed} ${e.mine ? 'Lealtad' : 'Confianza'} ${e.tame}/${LOYAL_MAX}.` };
  },
  tameFail: (e, v) => (v === e.a
    ? { kind: 'miss', text: `${cap(e.bName)} no acepta ${itemName(e.item)} (Trato con animales ${tirada(e)}).` }
    : null),
  obey: (e) => ({
    kind: 'info',
    text: e.track ? `${cap(e.bName)} olfatea un rastro: ${e.track}, ${compass(e.dx, e.dy)}, a unos ${Math.max(Math.abs(e.dx), Math.abs(e.dy))} m. Te guía hasta él (se detiene cerca y avisa).`
      : e.tie ? `Atas ${toA(e.bName)} con una correa: se queda aquí, también si sales del mundo.`
      : e.order === 'desatar' ? `Desatas ${toA(e.bName)} (recuperas la correa): se queda aquí, libre.`
      : `${e.untied ? `Desatas ${toA(e.bName)} (recuperas la correa). ` : ''}${cap(e.bName)} obedece: ${ORDERS[e.order].name}${e.tName ? ` (${e.tName})` : ''}${e.free ? '' : ` (Trato con animales ${tirada(e)})`}.`,
  }),
  disobey: (e) => ({ kind: 'miss', text: `${cap(e.bName)} no te hace caso (Trato con animales ${tirada(e)}).` }),
  // Comida en el suelo: el animal come mirándote y se acostumbra a ti (confianza hasta GROUND_MAX; el resto, de la mano).
  trust: (e) => ({
    kind: 'hit',
    text: `${cap(e.bName)} se come el ${e.food} sin quitarte el ojo de encima (Trato con animales ${tirada(e)}): confianza ${e.tame}/${LOYAL_MAX}.`
      + (e.calm ? ' Ya no te tiene miedo: acércate y dale de comer de tu mano.' : ''),
  }),
  trustFail: (e) => ({ kind: 'miss', text: `${cap(e.bName)} se come el ${e.food}, pero sigue desconfiando de ti (Trato con animales ${tirada(e)}).` }),
  // Fase 3: trucos (entrenar), traer y rastrear.
  train: (e) => ({
    kind: e.learned ? 'level' : 'hit',
    text: e.learned ? `¡${cap(e.bName)} aprendió a ${e.trick === 'defender' ? 'defenderte' : e.trick} (Trato con animales ${tirada(e)})!`
      : `Buena sesión con ${e.bName} (Trato con animales ${tirada(e)}): ${e.n}/${e.of} para aprender a ${e.trick}. Entrénala otra vez (E en m).`,
  }),
  trainFail: (e) => ({ kind: 'miss', text: `${cap(e.bName)} no termina de entender (Trato con animales ${tirada(e)}): ${e.n}/${e.of} para aprender a ${e.trick}.` }),
  trainStop: (e) => ({ kind: 'warn', text: `Dejas de entrenar: ${e.text}` }),
  fetchTake: (e) => ({ kind: 'info', text: `${cap(e.aName)} agarra ${itemName(e.item, e.qty)}.` }),
  fetchDrop: (e) => ({ kind: e.delivered ? 'hit' : 'info', text: e.delivered ? `${cap(e.bName)} te trae ${itemName(e.item, e.qty)}: lo deja a tus pies.` : `${cap(e.bName)} suelta ${itemName(e.item, e.qty)}.` }),
  fetchFail: (e) => ({ kind: 'miss', text: `${cap(e.bName)} no puede llevar nada de eso: pesa demasiado.` }),
  // Fase 4: montar, equipo, productos y granja.
  mount: (e, v) => (v === e.a ? { kind: 'hit', text: `Montas ${toA(e.bName)} (Montar ${tirada(e)}). Vas a su paso; para bajar, M en el menú m.` } : { kind: 'info', text: `${cap(e.aName)} monta ${toA(e.bName)}.` }),
  mountFail: (e, v) => (v === e.a ? { kind: 'miss', text: `No consigues subir ${toA(e.bName)} (Montar ${tirada(e)}).` } : null),
  dismount: (e, v) => (e.fall
    ? (v === e.a ? { kind: 'hurt', text: `¡Te caes ${deA(e.bName)}! Quedas en el suelo un momento.` } : { kind: 'info', text: `${cap(e.aName)} se cae de su montura.` })
    : (v === e.a ? { kind: 'info', text: `Bajas ${deA(e.bName)}.` } : null)),
  petGear: (e) => ({ kind: 'info', text: `${e.on ? 'Le pones' : 'Le quitas'} ${e.what === 'silla' ? 'la silla de montar' : 'las alforjas'} ${toA(e.bName)}.${e.on && e.what === 'alforjas' ? ' Ábrelas con o (o desde el menú m) para cargarle cosas.' : ''}` }),
  produce: (e, v) => (v === e.a ? { kind: 'hit', text: `${cap(e.verb.slice(0, -2))}as ${toA(e.bName)} (Trato con animales ${tirada(e)}): ${itemName(e.item, e.qty)}.` } : { kind: 'info', text: `${cap(e.aName)} ${e.verb === 'ordeñar' ? 'ordeña' : e.verb === 'esquilar' ? 'esquila' : 'despluma'} ${toA(e.bName)}.` }),
  produceFail: (e, v) => (v === e.a ? { kind: 'miss', text: `${cap(e.bName)} no se deja ${e.verb} (Trato con animales ${tirada(e)}).` } : null),
  lay: (e) => ({ kind: 'info', text: `${cap(e.bName)} pone un huevo.` }),
  birth: (e) => ({ kind: e.wild ? 'info' : 'level', text: e.wild ? `¡${cap(e.mother)} tuvo una cría!` : `¡${cap(e.mother)} tuvo una cría! Es tuya: crece en 3 días de juego.` }),
  grown: (e) => ({ kind: 'info', text: `${cap(e.bName)} ya creció.` }),
  // Lazo.
  lassoFree: (e, v) => {
    if (e.cuffs) { // ciudad, fase 4: los grilletes del guardia
      if (e.why === 'escaped') return v === e.a ? { kind: 'hit', text: '¡Te sueltas de los grilletes! Sigues buscado: corre.' } : { kind: 'warn', text: `¡${cap(e.aName)} se suelta de los grilletes!` };
      return v === e.a ? { kind: 'info', text: 'Ya no te llevan atado.' } : null;
    }
    if (e.why === 'released') return v === e.b ? { kind: 'info', text: `Sueltas ${toA(e.aName)} del lazo.` } : null;
    if (e.why === 'escaped') return v === e.b ? { kind: 'miss', text: `¡${cap(e.aName)} se suelta del lazo!` } : v === e.a ? { kind: 'hit', text: 'Te sueltas del lazo.' } : { kind: 'info', text: `${cap(e.aName)} se suelta del lazo.` };
    return v === e.b ? { kind: 'warn', text: `Se te escapa la cuerda: ${e.aName} queda libre.` } : null;
  },
  dragFail: (e) => ({ kind: 'miss', text: e.blocked ? `No hay por dónde arrastrar ${toA(e.bName)}.` : `${cap(e.bName)} tira de la cuerda: no consigues arrastrarlo.` }),
  // Fase 2: arrear.
  herd: (e) => ({ kind: 'info', text: e.on ? 'Arreas: tus mascotas cercanas se apartan de ti y se quedan donde las dejes. Pulsa H en el menú m para dejar de arrear.' : 'Dejas de arrear.' }),
  herdFail: (e) => ({ kind: 'miss', text: `El rebaño no te hace caso (Trato con animales ${tirada(e)}).` }),
  petHungry: (e) => ({ kind: 'warn', text: `${cap(e.bName)} tiene hambre: dale de comer o irá perdiendo la lealtad.` }),
  wild: (e) => ({ kind: 'warn', text: `${cap(e.bName)} ha pasado demasiada hambre y ya no confía en ti: vuelve a ser salvaje.` }),
  // Grados, fase 5.2b: el vínculo de una mascota sube de etapa (amansada → mansa → domesticada).
  bond: (e) => ({ kind: 'level', text: e.stage === 'domesticada'
    ? `${cap(e.bName)} está domesticada: aunque pase hambre y pierda la lealtad, ya no volverá a ser salvaje.`
    : `${cap(e.bName)} está ${e.stage}: bien cuidada, un tiempo más y quedará domesticada.` }),
  release: (e) => ({ kind: 'info', text: `Liberas ${toA(e.bName)}: vuelve a ser salvaje.${e.untied ? ' Recuperas la correa.' : ''}` }),
  petDied: (e) => ({ kind: 'death', text: `Ha muerto tu mascota: ${e.bName}.` }),
  petName: (e) => ({ kind: 'info', text: e.name ? `Ahora ${e.before} se llama ${e.name}.` : `${cap(e.before)} ya no tiene nombre.` }),
  // Agotamiento (rules/load.js): cambios de estado. Los demás solo ven cuando alguien queda exhausto.
  fatigue(e, v) {
    if (v !== e.a) return e.state === 2 ? { kind: 'info', text: `${cap(e.aName)} se tambalea, exhausto.` } : null;
    if (e.state === 2) return { kind: 'warn', text: 'Estás EXHAUSTO: −6 a Fuerza y Destreza, vas a media velocidad y no puedes correr ni trabajar. Descansa junto a una fogata (z).' };
    if (e.state === 1 && e.prev === 0) return { kind: 'warn', text: 'Estás FATIGADO: −2 a Fuerza y Destreza y no puedes correr. Descansa junto a una fogata (z).' };
    if (e.state === 1) return { kind: 'info', text: 'Ya no estás exhausto, pero sigues fatigado.' };
    return { kind: 'info', text: 'Ya no estás fatigado.' };
  },
  restStop: () => ({ kind: 'warn', text: 'Dejas de descansar.' }),
};

// Mensaje {kind, text} del evento para el jugador `viewer`, o null.
export function describe(ev, viewer) {
  return FORMAT[ev.type]?.(ev, viewer) ?? null;
}
