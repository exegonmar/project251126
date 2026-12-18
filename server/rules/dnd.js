// Reglas de D&D 3.5 adaptadas a tiempo real. Funciones puras sobre objetos de datos (sin ECS ni red).
//
// Personaje (se guarda como JSON en users.stats):
// { v: 2, race, ab: {fue,des,con,int,sab,car}, level, hdHp, hp, xp,
//   skillXp: {habilidad: XP}, skillLock: [habilidades que no aprenden (L en la hoja)],
//   trainMode ('auto': entrena todo lo que hace | 'manual': solo skillTrain), skillTrain: [habilidades habilitadas en manual],
//   abilityPoints (puntos de característica sin gastar), ghost, fatigue (agotamiento 0–100, rules/load.js),
//   abDamage: {car: puntos} (daño temporal de característica: veneno, enfermedad), poison: {at, dc, ab, dmg} | null
//   (salvación secundaria pendiente), disease: {key, next, streak} | null, abHealAt (ms de la próxima curación) }
// xp = bolsa de experiencia: la XP ganada en habilidades hasta su rango máximo, más la de /xp; da el nivel (xpForLevel, ~4 habilidades al máximo = nivel 20).
// hdHp = suma de los dados de golpe tirados (sin Con): los PG máximos se recalculan si cambia la Con.
// Personajes sin `v: 2` (formato anterior) se vuelven a crear (needsCharacter).
//
// Criatura (no se guarda): { kind, hp, hpMax } + su entrada de CREATURES.
import {
  CLASS, ARMOR_RANKS, SHIELD_RANKS, TRAINING_EVERY, SKILLS, SKILL_CAP, FEATS, ARCHETYPES, MARTIAL_RANKS, EXOTIC_RANKS,
} from './progression.js';
import { UNARMED, rangeIncrement, isImprovised } from './items.js';
import { titleOf, styleOf, STYLES, TIER_AT } from './titles.js';
import { LOADS, FATIGUE_PENALTY, FATIGUE_NAMES, fatigueState, limits } from './load.js';

export const VERSION = 2;
export const ROUND_MS = 1500;          // 1 asalto en tiempo real (D&D: 6 s). Base de ataques y velocidades.
export const REGEN_MS = 60_000;        // curación natural: +nivel PG cada REGEN_MS sin combatir
export const CALM_MS = 10_000;         // sin atacar ni ser atacado durante esto = fuera de combate
export const MAX_LEVEL = 20;
const BASE_SPEED = 30;                 // pies (humano)

export const ABILITIES = ['fue', 'des', 'con', 'int', 'sab', 'car'];
export const ABILITY_NAMES = { fue: 'Fuerza', des: 'Destreza', con: 'Constitución', int: 'Inteligencia', sab: 'Sabiduría', car: 'Carisma' };

// ---------- Dados ----------
export const die = (n) => 1 + Math.floor(Math.random() * n);
export const d20 = () => die(20);
// 'NdM', 'NdM+K', 'NdM-K' o un número.
export function roll(expr) {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(expr));
  if (!m) return Number(expr) || 0;
  let t = Number(m[3] ?? 0);
  for (let i = 0; i < Number(m[1]); i++) t += die(Number(m[2]));
  return t;
}
export const mod = (score) => Math.floor((score - 10) / 2);
export const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);
const withBonus = (dice, b) => (b ? `${dice}${signed(b)}` : dice);
const roll4d6 = () => [die(6), die(6), die(6), die(6)].sort((a, b) => a - b).slice(1).reduce((a, b) => a + b, 0);

// ---------- Experiencia y nivel ----------
export const level = (s) => s.level;
// Bolsa de experiencia (decisión del usuario): el nivel 20 pide ~LEVEL_SKILLS habilidades al máximo. La curva del
// nivel es LEVEL_SKILLS × la del rango (rankXp), y cada habilidad aporta a la bolsa solo hasta su rango MAX_LEVEL
// (gainSkill): una sola habilidad al 20 deja en nivel ~10.
export const LEVEL_SKILLS = 4;
export const xpForLevel = (n) => LEVEL_SKILLS * 500 * n * (n - 1); // XP total para llegar al nivel n (4000, 12000, 24000…)

// XP por derrotar algo de VD `cr` siendo de nivel `lvl` (aproximación de la tabla del DMG). Se suma a la
// habilidad con la que se dio el golpe final.
export function xpForKill(lvl, cr) {
  const base = (c) => (lvl <= 3 ? 300 * c : 300 * lvl * 2 ** ((c - lvl) / 2));
  if (cr < 1) return Math.round(base(1) * cr);
  if (cr < lvl - 7) return 0;
  return Math.round(base(cr));
}

// XP de una tirada (antigrind): need = lo que necesitaba el d20 (CD o CA − bono). Lo que no podía fallar
// (need ≤ 1) no enseña nada; cuanto más difícil, más XP (hasta 20); un fallo da la mitad.
// Lo imposible (need > 20: ni un 20 alcanza) tampoco: fallarlo a propósito no entrena (sin rango mínimo, issue #34).
export function rollXp(need, ok) {
  if (need <= 1 || (!ok && need > 20)) return 0;
  const x = Math.min(20, need);
  return ok ? x : Math.ceil(x / 2);
}

// ---------- Habilidades ----------
// Rango de habilidad: curva 500·r·(r−1) (la del nivel ÷ LEVEL_SKILLS). La primera XP da el rango 1. Tope
// MAX_LEVEL; la XP de la habilidad sigue sumando por encima, pero ya no va a la bolsa del nivel (RANK_CAP_XP).
export const rankXp = (r) => (r <= 0 ? 0 : Math.max(1, 500 * r * (r - 1)));
const RANK_CAP_XP = 500 * MAX_LEVEL * (MAX_LEVEL - 1);
export function rankOf(xp) {
  let r = 0;
  while (r < MAX_LEVEL && xp >= rankXp(r + 1)) r++;
  return r;
}
export const ranks = (s, key) => rankOf(s.skillXp[key] ?? 0);
// Grados del rango (decisión del usuario, cerrajería fase 2; las demás habilidades en el issue #34): novato 0–4, aprendiz
// 5–9, experto 10–14, maestro 15–20. No se exige un grado: lo que «es de» un grado lleva CD ≈ su inicio + 12 (GRADE_DC), así
// que por debajo es casi imposible (o imposible) y con más rango, más fácil.
export const GRADES = [{ name: 'novato', from: 0 }, { name: 'aprendiz', from: 5 }, { name: 'experto', from: 10 }, { name: 'maestro', from: 15 }];
export const gradeOf = (rank) => GRADES.findLast((g) => rank >= g.from).name;
export const GRADE_DC = { novato: 10, aprendiz: 17, experto: 22, maestro: 27 };
// El grado de una CD (lo que «es de» un grado): recetas sin `grade`, la doma de un animal (grados, fase 5.2b), peces.
export const gradeOfDc = (dc) => GRADES.findLast((g) => dc >= GRADE_DC[g.name])?.name ?? 'novato';
export const totalRanks = (s) => Object.keys(SKILLS).reduce((t, k) => t + ranks(s, k), 0);
const rankFn = (s) => (key) => ranks(s, key);

// Suma XP a una habilidad. Respeta el tope total (SKILL_CAP, grados fase 0: sin olvido): un rango nuevo que lo
// pasaría no sube y la barra se queda llena esperando; la XP de más se pierde (no se desaprende).
// Devuelve { up: rango nuevo o null, capped: true si acaba de quedarse esperando, levels: subidas de nivel }.
// Una habilidad que no aprende (bloqueada con L, o no habilitada en modo manual) no gana nada (ni suma a la bolsa);
// `force` lo saltea (/hab de la arena).
export function gainSkill(s, key, xp, force = false) {
  const out = { up: null, capped: false, levels: [] };
  if (xp <= 0 || (!force && !learns(s, key))) return out;
  const old = s.skillXp[key] ?? 0, before = rankOf(old);
  let next = old + xp, r = before;
  while (r < rankOf(next)) {
    s.skillXp[key] = rankXp(r);   // para que totalRanks cuente el rango actual
    if (totalRanks(s) + 1 > SKILL_CAP) {
      next = rankXp(r + 1) - 1;
      out.capped = old < next;
      break;
    }
    r++;
  }
  s.skillXp[key] = next;
  if (r > before) out.up = r;
  out.levels = gainXp(s, Math.min(next, RANK_CAP_XP) - Math.min(old, RANK_CAP_XP)); // pasado el rango máximo, no suma al nivel
  return out;
}

// Entrenamiento (decisión del usuario): automático = entrena todo lo que hace; manual = solo las habilitadas
// (skillTrain). Además, una bloqueada (L) no aprende en ningún modo: learns = las dos cosas.
export const trains = (s, key) => s.trainMode !== 'manual' || s.skillTrain.includes(key);
export const learns = (s, key) => !s.skillLock.includes(key) && trains(s, key);
// Cambia de modo. Al pasar a manual sin ninguna habilitada, habilita las que ya tienen rangos (no cortar todo de
// golpe). Devuelve el modo nuevo.
export function toggleTrainMode(s) {
  s.trainMode = s.trainMode === 'manual' ? 'auto' : 'manual';
  if (s.trainMode === 'manual' && !s.skillTrain.length) s.skillTrain = Object.keys(SKILLS).filter((k) => ranks(s, k) > 0);
  return s.trainMode;
}
// Habilita o deshabilita una habilidad para el modo manual. Devuelve si quedó habilitada.
export function toggleTrain(s, key) {
  const i = s.skillTrain.indexOf(key);
  if (i >= 0) s.skillTrain.splice(i, 1);
  else s.skillTrain.push(key);
  return i < 0;
}

// Bloquea o desbloquea el aprendizaje de una habilidad (una bloqueada no sube, en ningún modo). Devuelve si quedó bloqueada.
export function toggleLock(s, key) {
  const i = s.skillLock.indexOf(key);
  if (i >= 0) s.skillLock.splice(i, 1);
  else s.skillLock.push(key);
  return i < 0;
}

// ---------- Dotes ----------
export function hasFeat(s, key) {
  const r = FEATS[key].requires;
  return Object.entries(r.skills ?? {}).every(([k, n]) => ranks(s, k) >= n)
    && Object.entries(r.ab ?? {}).every(([a, n]) => s.ab[a] >= n)
    && level(s) >= (r.level ?? 0);
}
export const featsOf = (s) => Object.keys(FEATS).filter((k) => hasFeat(s, k));
// Dotes, D2 (#65): suma el campo `field` de las dotes que tiene `s` para `sub` (el modo: melee/fire/throw, o armor/shield,
// engaged/str). tiles: la distancia, para las que llevan `within`. Único lugar que lee los efectos de FEATS como dato.
export const featSum = (s, field, sub, tiles = 1) => Object.entries(FEATS).reduce((t, [k, f]) =>
  t + (f[field]?.[sub] && tiles <= (f.within ?? Infinity) && !featOff(s, k) && hasFeat(s, k) ? f[field][sub] : 0), 0);
// ¿Apagó el jugador la dote `key` (solo las que tienen `toggle`)? Y apagarla o encenderla: devuelve si quedó encendida.
export const featOff = (s, key) => !!FEATS[key].toggle && (s.featOff ?? []).includes(key);
export function toggleFeat(s, key) {
  s.featOff ??= [];
  const i = s.featOff.indexOf(key);
  if (i >= 0) s.featOff.splice(i, 1);
  else s.featOff.push(key);
  return i >= 0;
}
// Amenaza de crítico doble (dotes `keen`): 20 → 19, 19 → 17, 18 → 15.
const keen = (s, crit, mode) => (featSum(s, 'keen', mode) ? [21 - 2 * (21 - crit[0]), crit[1]] : crit);
// Dos tiros por asalto (Disparo rápido, Lanzamiento rápido).
export const rapidShot = (s, mode) => featSum(s, 'rapid', mode) > 0;
// Multiplicador de una dote (`air`, `sense.hear`): el valor de la fila o 1 sin la dote.
export const featMult = (s, field, sub) => featSum(s, field, sub) || 1;
// Alcance máximo al arrojar `it` (catálogo), en casillas: Brazo fuerte suma incrementos (no a la red ni al lazo).
export const throwMax = (s, it) => it.throwTiles + (it.entangle || it.lasso ? 0 : featSum(s, 'reach', 'throw') * rangeIncrement(it, 'throw'));
export function featRequires(key) {
  const r = FEATS[key].requires;
  return [
    ...Object.entries(r.skills ?? {}).map(([k, n]) => `${SKILLS[k].name} ${n}`),
    ...Object.entries(r.ab ?? {}).map(([a, n]) => `${ABILITY_NAMES[a]} ${n}`),
    ...(r.level ? [`nivel ${r.level}`] : []),
  ].join(', ');
}
// Lo que le falta a `s` para tener la dote (vacío si la tiene), con lo que tiene: "Apuñalar 8 (tienes 3)". Para la hoja.
export function featMissing(s, key) {
  const r = FEATS[key].requires;
  return [
    ...Object.entries(r.skills ?? {}).filter(([k, n]) => ranks(s, k) < n).map(([k, n]) => `${SKILLS[k].name} ${n} (tienes ${ranks(s, k)})`),
    ...Object.entries(r.ab ?? {}).filter(([a, n]) => s.ab[a] < n).map(([a, n]) => `${ABILITY_NAMES[a]} ${n} (tienes ${s.ab[a]})`),
    ...(r.level && level(s) < r.level ? [`nivel ${r.level} (tienes ${level(s)})`] : []),
  ].join(', ');
}

// ---------- Personaje ----------
export const hpMax = (s) => Math.max(level(s), s.hdHp + level(s) * mod(eff(s, 'con')));

export function saves(s) {
  const base = CLASS.save(s.level);
  // Cocina y cerveza (supervivencia, fase 5): ebrio = +2 a la Voluntad (coraje de taberna), aunque la Sab baje.
  return { fort: base + mod(s.ab.con), ref: base + mod(eff(s, 'des')), vol: base + mod(eff(s, 'sab')) + (s.drunk ? 2 : 0) };
}

// ¿Competente con ese peso de armadura (o 'escudo')? Sale de los rangos de Armadura / Escudo.
// Escudos: la clave es `escudo_<weight>` (grados, fase 3: ligero 0, pesado 5, torre 10).
const knows = (s, key) => (key.startsWith('escudo_') ? ranks(s, 'escudo') >= SHIELD_RANKS[key.slice(7)] : ranks(s, 'armadura') >= ARMOR_RANKS[key]);
const SHIELD_KEYS = Object.keys(SHIELD_RANKS).map((w) => `escudo_${w}`);
// Competencias que da el personaje ahora (para avisar al cruzar un umbral).
export const competencesOf = (s) => [...Object.keys(ARMOR_RANKS), ...SHIELD_KEYS].filter((k) => knows(s, k));
// Entrenamiento: cada TRAINING_EVERY rangos, −1 al penalizador y +1 a la Des máxima del equipo.
const training = (s, key) => Math.floor(ranks(s, key) / TRAINING_EVERY);
// El equipo ajustado por el entrenamiento en Armadura y Escudo (penalizador hasta 0; Des máxima de la armadura).
function fitted(s, eq) {
  const a = training(s, 'armadura') + featSum(s, 'gear', 'armor'), sh = training(s, 'escudo'); // Segunda piel (dotes, D2)
  return {
    ...eq,
    armor: eq.armor && { ...eq.armor, penalty: Math.min(0, eq.armor.penalty + a), maxDex: eq.armor.maxDex + a },
    shield: eq.shield && { ...eq.shield, penalty: Math.min(0, eq.shield.penalty + sh), ac: eq.shield.ac + featSum(s, 'gear', 'shield') }, // Escudo mejorado
  };
}

// Humano nivel 1 del arquetipo `key` (ARCHETYPES): 6 × 4d6 descartando el menor, de mayor a menor en el
// orden del arquetipo; PG máximos del dado; rango 1 en sus habilidades. Devuelve { s, rolls }.
export function newCharacter(key) {
  const a = ARCHETYPES[key];
  const rolls = ABILITIES.map(roll4d6).sort((x, y) => y - x);
  const s = {
    v: VERSION, race: 'humano', ab: Object.fromEntries(a.order.map((ab, i) => [ab, rolls[i]])), level: 1,
    hdHp: CLASS.hd, hp: 0, xp: 0, skillXp: {}, skillLock: [], trainMode: 'auto', skillTrain: [], abilityPoints: 0, ghost: false,
  };
  for (const k of new Set([...a.skills, 'armadura'])) {
    s.skillXp[k] = rankXp(1);
    s.xp += rankXp(1);
  }
  s.hp = hpMax(s);
  return { s, rolls };
}

// ¿Hay que (volver a) crear el personaje? Sin personaje o con el formato anterior a las habilidades.
export function needsCharacter(json) {
  if (!json) return true;
  try {
    return JSON.parse(json).v !== VERSION;
  } catch {
    return true;
  }
}

// Campos agregados después de VERSION 2 (para personajes ya guardados).
export function migrateCharacter(s) {
  s.skillXp ??= {};
  delete s.skillUsed; // grados, fase 0: ya no hay olvido (era para elegir la menos usada)
  s.skillLock ??= [];
  s.trainMode ??= 'auto';
  s.skillTrain ??= [];
  s.abilityPoints ??= 0;
  // Competencias viejas (stats.prof) → rangos de Armadura y Escudo; la XP suma al nivel (rango ≤ nivel).
  if (s.prof) {
    const want = { armadura: Math.max(0, ...['ligera', 'media', 'pesada'].filter((w) => s.prof.includes(w)).map((w) => ARMOR_RANKS[w])), escudo: 0 }; // grados, fase 3: los escudos ligeros ya no piden rangos
    for (const [k, r] of Object.entries(want)) {
      const add = rankXp(r) - (s.skillXp[k] ?? 0);
      if (r && add > 0) {
        s.skillXp[k] = rankXp(r);
        gainXp(s, add);
      }
    }
    delete s.prof;
    delete s.profPractice;
  }
  s.fatigue ??= 0;
  s.abDamage ??= {};
  s.poison ??= null;
  s.disease ??= null;
  // Supervivencia, fase 1: hambre y sed (rules/needs.js); `starve` = tiradas de Con en curso por necesidad. fedUntil ya no se usa.
  s.hunger ??= 0;
  s.thirst ??= 0;
  s.starve ??= {};
  delete s.fedUntil;
  delete s.hungryWarned;
  // Día y noche, fase 2: la Percepción pasó a ser habilidad; quien ya jugaba conserva su ½ nivel como rangos (una vez,
  // sin sumar XP al nivel).
  if (!s.percMig) {
    const r = Math.floor(level(s) / 2);
    if (r && (s.skillXp.percepcion ?? 0) < rankXp(r)) s.skillXp.percepcion = rankXp(r);
    s.percMig = true;
  }
  return s;
}

// Cambia una característica conservando el daño recibido (la Con cambia los PG máximos).
export function setAbility(s, a, value) {
  const before = hpMax(s);
  s.ab[a] = value;
  s.hp += hpMax(s) - before;
}

// Gasta un punto de característica (+1 a `a`). Devuelve el valor nuevo o null.
export function raiseAbility(s, a) {
  if (!ABILITIES.includes(a) || s.abilityPoints <= 0) return null;
  s.abilityPoints--;
  setAbility(s, a, s.ab[a] + 1);
  return s.ab[a];
}

// Sube un nivel. Niveles 4, 8, 12, 16 y 20: +1 punto de característica que el jugador reparte.
// Devuelve {level, hpGain, abilityPoint}.
export function levelUp(s) {
  const before = hpMax(s);
  const lvl = ++s.level;
  s.hdHp += die(CLASS.hd);
  const abilityPoint = lvl % 4 === 0;
  if (abilityPoint) s.abilityPoints++;
  s.hp += hpMax(s) - before;
  return { level: lvl, hpGain: hpMax(s) - before, abilityPoint };
}

// Suma XP al total y sube los niveles que correspondan. Devuelve la lista de subidas.
export function gainXp(s, xp) {
  s.xp += xp;
  const ups = [];
  while (level(s) < MAX_LEVEL && s.xp >= xpForLevel(level(s) + 1)) ups.push(levelUp(s));
  return ups;
}

// Ataque furtivo: +1d6 cada 2 rangos de Apuñalar (redondeando hacia arriba, como el pícaro de 3.5).
export const sneakDice = (s) => Math.ceil(ranks(s, 'apunalar') / 2);

// Correr (acción de 3.5): ×4 la velocidad, ×3 con armadura pesada; la dote Correr suma 1.
// La carga pesada también deja en ×3 (LOADS[].run).
export const runMultiplier = (s, eq) =>
  Math.min(eq.armor?.weight === 'pesada' ? 3 : 4, LOADS[eq.load ?? 0].run ?? 4) + (hasFeat(s, 'correr') ? 1 : 0);
// Fatigado o exhausto no se puede correr (3.5).
export const canRun = (s) => fatigueState(s) === 0 && !(s.drunk?.level >= 2); // mareado (cerveza) no corre
// Característica efectiva: Fue y Des bajan con el agotamiento (FATIGUE_PENALTY); las demás, no.
// Característica efectiva: Fue y Des bajan con el agotamiento (FATIGUE_PENALTY); todas, con el daño temporal
// de característica (abDamage: veneno, enfermedad).
// Cocina y cerveza (supervivencia, fase 5): ebrio (`s.drunk`) = −2 a Des, Sab e Int mientras dure.
const DRUNK_ABS = new Set(['des', 'sab', 'int']);
export const eff = (s, a) => s.ab[a] - (a === 'fue' || a === 'des' ? FATIGUE_PENALTY[fatigueState(s)] : 0) - (s.abDamage?.[a] ?? 0)
  - (s.drunk && DRUNK_ABS.has(a) ? 2 : 0);

// Daño temporal de característica (3.5): baja el valor efectivo y, si es Con, los PG máximos y los actuales.
// Fue, Des y las demás no bajan de 1 (para no bloquear al personaje); la Con sí puede llegar a 0: muerte.
// Devuelve el daño aplicado.
export function damageAbility(s, a, n) {
  const before = hpMax(s), floor = a === 'con' ? 0 : 1;
  const applied = Math.max(0, Math.min(n, eff(s, a) - floor));
  s.abDamage[a] = (s.abDamage[a] ?? 0) + applied;
  s.hp -= before - hpMax(s);
  return applied;
}
// Cura `n` puntos de daño de característica (la Con devuelve los PG máximos y los actuales).
export function healAbility(s, a, n = 1) {
  if (!s.abDamage?.[a]) return 0;
  const before = hpMax(s), healed = Math.min(n, s.abDamage[a]);
  s.abDamage[a] -= healed;
  if (!s.abDamage[a]) delete s.abDamage[a];
  s.hp += hpMax(s) - before;
  return healed;
}
// Tirada de Con para seguir corriendo pasados tantos asaltos como la Con: CD 10 + asaltos de más.
// Aguante (dote, o la del bloque de una criatura) da +4.
function conCheck(con, endurance, extra) {
  const roll = d20(), bonus = mod(con) + (endurance ? 4 : 0), dc = 10 + extra;
  return { roll, bonus, dc, ok: roll + bonus >= dc };
}
export const runCheck = (s, extra) => conCheck(s.ab.con, hasFeat(s, 'aguante'), extra);
// Hambre y sed (supervivencia, fase 1; rules/needs.js): famélico o deshidratado, tirada de Con contra CD 10 + las anteriores.
export const needCheck = (s, extra) => conCheck(s.ab.con, hasFeat(s, 'aguante'), extra);
export const creatureRunCheck = (c, extra) => conCheck(c.abilities.con, (c.feats ?? []).some((f) => f.startsWith('Aguante')), extra);
export const deathAttackDC = (s) => 10 + sneakDice(s) + mod(s.ab.int);

// Bono de una habilidad: rangos + modificador de su característica + penalizador de armadura y escudo
// (si la habilidad lo aplica).
export function skillBonus(s, eq, key) {
  const sk = SKILLS[key];
  eq = fitted(s, eq); // el entrenamiento en Armadura y Escudo reduce sus penalizadores
  // Armadura + escudo y carga no se suman: cuenta el peor penalizador. Nadar lo dobla (armor: 2) y además resta
  // 1 por cada 5 lb por encima de la carga ligera (3.5).
  const worst = Math.min((eq.armor?.penalty ?? 0) + (eq.shield?.penalty ?? 0), LOADS[eq.load ?? 0].penalty ?? 0);
  const armor = sk.armor ? worst * (sk.armor === 2 && !featSum(s, 'gear', 'swim') ? 2 : 1) : 0; // Nadar con armadura (dotes, D3)
  const heavy = sk.armor === 2 ? -Math.floor(Math.max(0, (eq.lb ?? 0) - limits(s.ab.fue).light) / 5) : 0;
  // Dotes que suman a habilidades (`skill` en FEATS: Afinidad con los animales).
  const feat = Object.entries(FEATS).reduce((t, [k, f]) => t + (f.skill?.[key] && hasFeat(s, k) ? f.skill[key] : 0), 0);
  const clothes = eq.clothes?.skill?.[key] ?? 0; // ropa (grados, fase 5.3b): la de explorador, +2 a Supervivencia
  return ranks(s, key) + mod(eff(s, sk.ab)) + armor + heavy + feat + clothes;
}
// Oficios: duración de un trabajo (ms) según el rango de su habilidad. Rango 5 = la mitad, 20 = la quinta parte.
export const workMs = (base, rank) => Math.round(base / (1 + rank / 5));
// La duración de un trabajo de la habilidad `key` para `s`: workMs por su rango y la dote del oficio (pace, dotes D5: ¾).
export const skillMs = (s, base, key) => Math.round(workMs(base, ranks(s, key)) * featMult(s, 'pace', key));
// Dotes, D5: lo que se pierde al fallar (`lose` de la receta, {objeto: n}) con la dote del oficio: la mitad, hacia abajo.
export const lostOf = (s, key, lose) => Object.fromEntries(Object.entries(lose ?? {}).map(([b, n]) => [b, Math.floor(n * featMult(s, 'lose', key))]).filter(([, n]) => n > 0));
// +1 producto (dotes, D5): de una receta que da `qty`, uno más o un 10 % más si da muchos (mínimo 1).
export const craftYield = (s, key, qty) => (featSum(s, 'yield', key) && qty > 0 ? qty + Math.max(1, Math.floor(qty / 10)) : qty);
// Percepción de un jugador (día y noche, fase 2): la habilidad Percepción (rango + Sab), que hace de Avistar y Escuchar.
// Antes era Sab + ½ nivel: migrateCharacter da a los personajes viejos ese rango (`percMig`).
export const perception = (s) => skillBonus(s, {}, 'percepcion');
// Criaturas: el total de su bloque.
export const creatureSkill = (c, key) => c.skills?.[key] ?? 0;

// Habilidad que hace de ataque base según cómo se usa el arma: mode 'fire' = disparada, 'throw' = arrojada,
// sin mode = cuerpo a cuerpo.
export const weaponSkill = (mode) => (mode === 'fire' ? 'tiro_con_arco' : mode === 'throw' ? 'lanzar' : 'cuerpo_a_cuerpo');
// −4 con un arma marcial sin rangos suficientes en su habilidad.
const PROF_RANKS = { marcial: MARTIAL_RANKS, exotica: EXOTIC_RANKS }; // grados, fase 2: marciales aprendiz, exóticas experto
const untrained = (s, w, skill) => ranks(s, skill) < (PROF_RANKS[w.prof] ?? 0);

// Perfil de combate de un personaje con su equipo ({weapon, armor, shield} del catálogo o null, y load: índice
// de LOADS). La carga limita la Des a la CA y la velocidad como una armadura; el agotamiento baja Fue y Des
// (eff) y, exhausto, la velocidad a la mitad.
// Con un arma de proyectiles (arco, ballesta, honda) en la mano, el cuerpo a cuerpo es a puñetazos.
// Ataque = rangos de Cuerpo a cuerpo (hacen de ataque base) + Fue.
export function characterProfile(s, eq) {
  eq = fitted(s, eq);
  const w = eq.weapon && !eq.weapon.ammo ? eq.weapon : UNARMED, { armor, shield } = eq;
  const str = mod(eff(s, 'fue')), dex = mod(eff(s, 'des')), load = LOADS[eq.load ?? 0];
  const dexAc = Math.min(dex, armor?.maxDex ?? Infinity, shield?.maxDex ?? Infinity, load.maxDex ?? Infinity);
  const armorSpeed = armor && armor.weight !== 'ligera' ? armor.speed : BASE_SPEED;
  const speed = (Math.min(armorSpeed, load.speed ?? BASE_SPEED) + featSum(s, 'speed', 'walk')) / (fatigueState(s) === 2 ? 2 : 1); // Pies ligeros (dotes, D3)
  const ac = 10 + (armor?.ac ?? 0) + (shield?.ac ?? 0) + dexAc;
  // Competencias de armadura/escudo que le faltan (rangos de Armadura / Escudo; se entrenan al ser atacado).
  const missing = {
    armor: armor && !knows(s, armor.weight) ? armor.weight : null,
    shield: shield && !knows(s, `escudo_${shield.weight}`) ? 'escudo' : null,
  };
  const skill = 'cuerpo_a_cuerpo', base = ranks(s, skill);
  // Sin competencia, el penalizador de armadura/escudo se aplica al ataque.
  let atk = base + str + (w.mwAtk ?? 0) + featSum(s, 'atk', 'melee'); // Soltura (dotes, D2); arma de acero: obra maestra, +1 (industria, fase 3)
  if (untrained(s, w, skill)) atk -= 4;
  if (w.improvised) atk -= 4; // arma improvisada (la caña empuñada, issue #8)
  if (s.drunk?.level >= 2) atk -= 2; // mareado (cerveza, supervivencia fase 5)
  if (missing.armor) atk += armor.penalty;
  if (missing.shield) atk += shield.penalty;
  atk += shield?.atk ?? 0; // escudo torre: −2 al ataque siempre (3.5)
  const strDmg = (w.hands === 2 && str > 0 ? Math.floor(str * 1.5) : str) + (w.mwDmg ?? 0) + featSum(s, 'dmg', 'melee'); // Especialización; cobre: −1 al daño (grados, fase 1)
  return {
    ac, flat: ac - Math.max(0, dexAc), acParts: { armor: armor?.ac ?? 0, shield: shield?.ac ?? 0, dex: dexAc },
    atk, base, skill, dmg: withBonus(w.dmg, strDmg), crit: keen(s, w.crit, 'melee'), weapon: w.name, verb: null,
    dmgType: w.dmgType ?? 'contundente', // G4b2: la RD por tipo de arma (esqueletos, zombis)
    init: dex, speed, missing, dr: armor?.dr ?? 0, // adamantina: reducción de daño (grados, fase 4.2)
  };
}

// Ataque a distancia con `w` (catálogo): mode 'fire' = el arma disparada (Tiro con arco), 'throw' = el
// objeto arrojado (Lanzar). tiles = distancia al objetivo en casillas. Ataque = rangos de la habilidad + Des,
// −2 por incremento completo de distancia, −4 con un objeto improvisado (1d4) o un arma marcial sin rangos,
// penalizadores de armadura sin competencia.
// ammo: la munición disparada (modo fire), con ammoAtk/ammoDmg según su material (items.js).
export function rangedProfile(s, eq, w, mode, tiles, ammo = null) {
  const base = characterProfile(s, eq); // ya ajusta por el entrenamiento: no ajustar dos veces
  eq = fitted(s, eq);
  const improvised = isImprovised(w, mode);
  const skill = weaponSkill(mode), str = mod(eff(s, 'fue'));
  let atk = ranks(s, skill) + mod(eff(s, 'des')) - 2 * Math.floor((tiles - 1) / rangeIncrement(w, mode));
  if (improvised || untrained(s, w, skill)) atk -= 4;
  if (!improvised) atk += w.mwAtk ?? 0; // arma de acero: obra maestra (el arco rústico, −1)
  atk += (ammo?.ammoAtk ?? 0) + featSum(s, 'atk', mode, tiles); // munición; Disparo a bocajarro (dotes, D2): madera −2, piedra/hueso −1, acero +1
  if (s.drunk?.level >= 2) atk -= 2;    // mareado (cerveza)
  if (base.missing.armor) atk += eq.armor.penalty;
  if (base.missing.shield) atk += eq.shield.penalty;
  atk += eq.shield?.atk ?? 0;          // escudo torre
  const strDmg = (w.strDmg === 'none' ? 0 : w.strDmg === 'penalty' ? Math.min(0, str) : str) + (improvised ? 0 : w.mwDmg ?? 0) // cobre: −1
    + featSum(s, 'dmg', mode, tiles);
  return {
    atk, skill, dmg: withBonus(improvised ? '1d4' : ammo?.ammoDmg ?? w.dmg, strDmg), crit: improvised ? [20, 2] : keen(s, w.crit, mode),
    weapon: w.name, verb: null, missing: {}, dmgType: improvised ? 'contundente' : w.dmgType ?? 'contundente', // G4b2
  };
}

export function newCreature(kind, c) {
  const hp = Math.max(1, roll(c.hd));
  return { kind, hp, hpMax: hp };
}

// Perfil de combate de una criatura con su ataque `i` (el primero por defecto; el ataque completo usa todos).
export function creatureProfile(c, i = 0) {
  const a = c.attacks[i];
  return { ac: c.ac.total, flat: c.ac.flat ?? c.ac.total, atk: a.bonus, dmg: a.dmg, crit: a.crit, weapon: a.name, verb: a.verb, dmgType: a.dmgType ?? 'contundente', poisons: !!a.poisons, init: c.init, speed: c.speed.land, missing: {} };
}

// Milisegundos por casilla: la velocidad D&D (pies por asalto, 5 pies = 1 casilla) escalada a ROUND_MS.
export const msPerTile = (speedFt) => ROUND_MS / (speedFt / 5);

// Título (la "clase" emergente, titles.js).
export const title = (s) => titleOf(s, level(s), rankFn(s));
// Grados, fase 5.4: el grado del título (el de la habilidad principal de su estilo; sin estilo, null).
export const titleGrade = (s) => { const st = styleOf(rankFn(s)); return st ? gradeOf(st.rank) : null; };

// Disparo con el arma empuñada a corta distancia (para la hoja).
function rangedSheet(s, eq) {
  const r = rangedProfile(s, eq, eq.weapon, 'fire', 1);
  return { weapon: r.weapon, atk: r.atk, dmg: r.dmg, crit: r.crit, range: eq.weapon.range, max: eq.weapon.fireTiles };
}

// Estilo dominante para la hoja: nombre, habilidad principal y su rango, y el rango del siguiente título.
function styleSheet(s) {
  const st = styleOf(rankFn(s));
  if (!st) return null;
  return { name: STYLES[st.key].name, skill: SKILLS[st.skill].name, rank: st.rank, grade: gradeOf(st.rank), next: TIER_AT[st.tier + 1] ?? null };
}

// Datos de la hoja de personaje (tecla @). El cliente solo los muestra.
export function sheet(s, eq) {
  const p = characterProfile(s, eq), lvl = level(s);
  return {
    race: s.race, level: lvl, ghost: s.ghost, title: title(s), style: styleSheet(s),
    xp: s.xp, xpNext: lvl < MAX_LEVEL ? xpForLevel(lvl + 1) : null,
    hp: s.hp, hpMax: hpMax(s),
    ranged: eq.weapon?.ammo ? rangedSheet(s, eq) : null,
    ac: p.ac, acParts: p.acParts, dr: p.dr, atk: p.atk, base: p.base, dmg: p.dmg, crit: p.crit, weapon: p.weapon,
    init: p.init, speed: p.speed, saves: saves(s), perception: perception(s),
    abilities: ABILITIES.map((a) => ({ key: a, name: ABILITY_NAMES[a], score: s.ab[a], eff: eff(s, a), mod: mod(eff(s, a)), damage: s.abDamage?.[a] ?? 0 })),
    poisoned: !!s.poison, antidote: (s.antidote ?? 0) > Date.now(), sick: !!s.disease, drunk: s.drunk?.level ?? 0, // cerveza (supervivencia, fase 5): 1 ebrio, 2 mareado
    load: { lb: eq.lb ?? 0, ...limits(s.ab.fue), tier: eq.load ?? 0, name: LOADS[eq.load ?? 0].name },
    fatigue: { value: Math.floor(s.fatigue ?? 0), state: fatigueState(s), name: FATIGUE_NAMES[fatigueState(s)], penalty: FATIGUE_PENALTY[fatigueState(s)] },
    needs: { hunger: Math.floor(s.hunger ?? 0), thirst: Math.floor(s.thirst ?? 0) }, // supervivencia, fase 1 (rules/needs.js)
    abilityPoints: s.abilityPoints,
    skills: Object.entries(SKILLS).map(([key, k]) => {
      const xp = s.skillXp[key] ?? 0, r = rankOf(xp);
      const from = rankXp(r), to = r < MAX_LEVEL ? rankXp(r + 1) : null;
      return {
        key, name: k.name, group: k.group, ranks: r, grade: gradeOf(r), total: skillBonus(s, eq, key), xp,
        ab: ABILITY_NAMES[k.ab], armor: k.armor ?? false, nextGrade: GRADES.find((g) => g.from > r) ?? null,
        progress: to ? Math.floor((100 * (xp - from)) / (to - from)) : null,
        locked: s.skillLock.includes(key), train: trains(s, key), waiting: to !== null && xp > 0 && xp >= to - 1, // tope total: espera llena
      };
    }),
    totalRanks: totalRanks(s), skillCap: SKILL_CAP, trainMode: s.trainMode,
    sneak: sneakDice(s), deathDC: deathAttackDC(s),
    throwReach: featSum(s, 'reach', 'throw'), // Brazo fuerte (dotes, D2): incrementos más al arrojar (el cliente apunta con ui.throwTiles)
    // skill/at: la primera habilidad que pide y su rango (D1, épica de dotes #63: la hoja agrupa las dotes por habilidad);
    // skills: todas las que pide, para listarla en cada una. Los textos de habilidades y dotes van una sola vez en init (`texts`).
    feats: Object.entries(FEATS).map(([key, f]) => {
      const [skill, at] = Object.entries(f.requires.skills ?? {})[0] ?? [null, null];
      return { key, name: f.name, has: hasFeat(s, key), requires: featRequires(key), missing: featMissing(s, key),
        skill, at, skills: f.requires.skills ?? {}, toggle: !!f.toggle, off: featOff(s, key) };
    }),
    // Competencias que dan los rangos de Armadura y Escudo, y el entrenamiento actual de cada una.
    competences: [...Object.entries(ARMOR_RANKS).map(([w, r]) => ({ name: `Armadura ${w}`, known: knows(s, w), skill: 'Armadura', need: r })),
      ...Object.entries(SHIELD_RANKS).map(([w, r]) => ({ name: `Escudo ${w}`, known: knows(s, `escudo_${w}`), skill: 'Escudo', need: r }))],
    training: { armor: training(s, 'armadura'), shield: training(s, 'escudo'), every: TRAINING_EVERY },
  };
}
