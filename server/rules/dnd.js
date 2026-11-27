// Reglas de D&D 3.5 adaptadas a tiempo real. Funciones puras sobre objetos de datos (sin ECS ni red).
//
// Personaje (se guarda como JSON en users.stats):
// { race, ab: {fue,des,con,int,sab,car}, practice: {…}, used: {…}, level,
//   hdHp, hp, xp, prof: [competencias], profPractice: {competencia: puntos},
//   skills: {habilidad: rangos}, skillPractice: {habilidad: puntos},
//   talents: {talento: tramo}, talentPractice: {talento: puntos}, deeds: {hazaña: n} (estilo, titles.js),
//   trained: {característica: +n ganados por práctica} (tope total trainedMax(nivel)),
//   feats, skillPoints, ghost }
// hdHp = suma de los dados de golpe tirados (sin Con): los PG máximos se recalculan si cambia la Con.
//
// Criatura (no se guarda): { kind, hp, hpMax } + su entrada de CREATURES.
import { CLASS, COMPETENCES, STARTING_COMPETENCES, SKILLS, skillNeed, maxRanks, TALENTS } from './progression.js';
import { UNARMED, rangeIncrement, isImprovised } from './items.js';
import { titleOf, styleOf, STYLES, MASTERY } from './titles.js';

export const ROUND_MS = 1500;          // 1 asalto en tiempo real (D&D: 6 s). Base de ataques y velocidades.
export const REGEN_MS = 60_000;        // curación natural: +nivel PG cada REGEN_MS sin combatir
export const CALM_MS = 10_000;         // sin atacar ni ser atacado durante esto = fuera de combate
export const MAX_LEVEL = 20;
export const PRACTICE_CAP = 20;        // la práctica no sube una característica por encima de esto
export const practiceNeed = (score) => 10 * score; // puntos de práctica para +1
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

// ---------- Experiencia ----------
export const level = (s) => s.level;
export const xpForLevel = (n) => 500 * n * (n - 1); // XP total para llegar al nivel n (1000, 3000, 6000…)

// XP por derrotar algo de VD `cr` siendo de nivel `lvl` (aproximación de la tabla del DMG).
// Nivel ≤ 3: 300 × VD. Más alto: 300 × nivel × 2^((VD − nivel)/2). VD fraccionario: proporcional al VD 1.
export function xpForKill(lvl, cr) {
  const base = (c) => (lvl <= 3 ? 300 * c : 300 * lvl * 2 ** ((c - lvl) / 2));
  if (cr < 1) return Math.round(base(1) * cr);
  if (cr < lvl - 7) return 0;
  return Math.round(base(cr));
}

// ---------- Personaje ----------
export const hpMax = (s) => Math.max(level(s), s.hdHp + level(s) * mod(s.ab.con));
export const bab = (s) => CLASS.bab(s.level);

export function saves(s) {
  const base = CLASS.save(s.level);
  return { fort: base + mod(s.ab.con), ref: base + mod(s.ab.des), vol: base + mod(s.ab.sab) };
}

const knows = (s, key) => s.prof.includes(key);

// Humano nivel 1: 4d6 descartando el menor en orden, PG máximos del dado de la clase genérica,
// competencias iniciales, dote y 4 puntos de habilidad extra por ser humano.
export function newCharacter() {
  const ab = Object.fromEntries(ABILITIES.map((a) => [a, roll4d6()]));
  const zero = () => Object.fromEntries(ABILITIES.map((a) => [a, 0]));
  const s = {
    race: 'humano', ab, practice: zero(), used: zero(), level: 1,
    hdHp: CLASS.hd, hp: 0, xp: 0, prof: [...STARTING_COMPETENCES], profPractice: {}, skills: {}, skillPractice: {}, talents: {}, talentPractice: {}, deeds: {}, trained: {},
    feats: 1 + (CLASS.feat(1) ? 1 : 0),
    skillPoints: Math.max(1, CLASS.skills + mod(ab.int)) * 4 + 4,
    ghost: false,
  };
  s.hp = hpMax(s);
  return s;
}

// Personajes guardados con versiones anteriores: antes había perfiles de clase (`classes`, `activity`).
// Los que eran "Guerrero" conservan las competencias que ya tenían.
export function migrateCharacter(s) {
  if (s.classes) {
    s.level = Object.values(s.classes).reduce((a, b) => a + b, 0);
    s.prof ??= s.classes.guerrero ? ['sencilla', 'marcial', 'ligera', 'media', 'escudo'] : [...STARTING_COMPETENCES];
    delete s.classes;
    delete s.activity;
  }
  s.prof ??= [...STARTING_COMPETENCES];
  s.profPractice ??= {};
  s.skills ??= {};
  s.skillPractice ??= {};
  s.talents ??= {};
  s.talentPractice ??= {};
  s.deeds ??= {};
  // Personajes de antes del límite por nivel (sin `trained`): el golpe mortal se tenía con solo cumplir los
  // requisitos, así que quien los cumplía lo conserva sin pagar la dote.
  if (!s.trained && !s.talents.golpe_mortal && meetsTalent(s, 'golpe_mortal')) s.talents.golpe_mortal = 1;
  s.trained ??= {};
  return s;
}

// Cambia una característica conservando el daño recibido (la Con cambia los PG máximos).
export function setAbility(s, a, value) {
  const before = hpMax(s);
  s.ab[a] = value;
  s.hp += hpMax(s) - before;
}

// Sube un nivel de la clase genérica. Devuelve {level, hpGain, abilityUp}.
export function levelUp(s) {
  const before = hpMax(s);
  const lvl = ++s.level;
  s.hdHp += die(CLASS.hd);
  s.skillPoints += Math.max(1, CLASS.skills + mod(s.ab.int)) + 1; // +1 humano
  if (CLASS.feat(lvl)) s.feats++;
  let abilityUp = null;
  if (lvl % 4 === 0) {                                        // +1 a la característica más usada
    abilityUp = ABILITIES.reduce((b, a) => (s.used[a] > s.used[b] ? a : b), 'fue');
    s.ab[abilityUp]++;
  }
  s.hp += hpMax(s) - before;
  return { level: lvl, hpGain: hpMax(s) - before, abilityUp };
}

// Suma XP y sube los niveles que correspondan. Devuelve la lista de subidas.
export function gainXp(s, xp) {
  s.xp += xp;
  const ups = [];
  while (level(s) < MAX_LEVEL && s.xp >= xpForLevel(level(s) + 1)) ups.push(levelUp(s));
  return ups;
}

// El nivel pone el techo de todo lo entrenable (como en 3.5): dotes para competencias y talentos, puntos
// de habilidad para rangos, y este tope para las características subidas por práctica (aparte del +1 de
// nivel cada 4 niveles): 1 al empezar y +1 cada 4 niveles.
export const trainedMax = (level) => 1 + Math.floor(level / 4);
export const trainedTotal = (s) => Object.values(s.trained).reduce((a, b) => a + b, 0);

// Práctica: +1 punto en la característica; si llena la barra y el tope por nivel lo permite, sube +1.
// Si no, la barra espera llena. Devuelve el nuevo valor o null.
export function practice(s, a) {
  s.used[a]++;
  if (s.ab[a] >= PRACTICE_CAP) return null;
  const need = practiceNeed(s.ab[a]);
  s.practice[a] = Math.min(need, s.practice[a] + 1);
  if (s.practice[a] < need || trainedTotal(s) >= trainedMax(s.level)) return null;
  s.practice[a] = 0;
  s.trained[a] = (s.trained[a] ?? 0) + 1;
  setAbility(s, a, s.ab[a] + 1);
  return s.ab[a];
}

// Práctica de una competencia (se llama al usar equipo sin tenerla). Devuelve true si se acaba de ganar.
export function practiceCompetence(s, key) {
  const c = COMPETENCES[key];
  if (!c || knows(s, key) || (c.requires && !knows(s, c.requires))) return false;
  s.profPractice[key] = Math.min(c.need, (s.profPractice[key] ?? 0) + 1);
  if (s.profPractice[key] < c.need || s.feats < 1) return false; // sin dote libre, la barra espera
  delete s.profPractice[key];
  s.feats--;
  s.prof.push(key);
  return true;
}

// Práctica de una habilidad (al usarla). Devuelve el nuevo rango si subió, o null.
export function practiceSkill(s, key) {
  const ranks = s.skills[key] ?? 0, need = skillNeed(ranks);
  s.skillPractice[key] = Math.min(need, (s.skillPractice[key] ?? 0) + 1);
  if (s.skillPractice[key] < need || s.skillPoints < 1 || ranks >= maxRanks(s.level)) return null;
  s.skillPractice[key] = 0;
  s.skillPoints--;
  return (s.skills[key] = ranks + 1);
}

// Práctica de un talento con tramos (ataque furtivo). Devuelve el nuevo tramo si subió, o null.
// En el tope por nivel la barra espera llena.
export function practiceTalent(s, key) {
  const t = TALENTS[key], tier = s.talents[key] ?? 0, need = t.need(tier);
  s.talentPractice[key] = Math.min(need, (s.talentPractice[key] ?? 0) + 1);
  if (s.talentPractice[key] < need || tier >= t.max(s.level) || (t.feat && s.feats < 1)) return null;
  s.talentPractice[key] = 0;
  if (t.feat) s.feats--;
  return (s.talents[key] = tier + 1);
}

// Talentos que se aprenden por requisitos (golpe mortal): si se cumplen y hay dote libre, se aprenden.
// Se llama al subir de nivel y cuando sube algo que puede ser requisito. Devuelve las claves aprendidas.
export function learnPending(s) {
  const learned = [];
  for (const [key, t] of Object.entries(TALENTS)) {
    if (t.need || s.talents[key] || s.feats < 1 || !meetsTalent(s, key)) continue;
    s.feats--;
    s.talents[key] = 1;
    learned.push(key);
  }
  return learned;
}

// ¿Cumple los requisitos de un talento sin tramos (golpe mortal)?
export function meetsTalent(s, key) {
  const r = TALENTS[key].requires ?? {};
  return Object.entries(r.talents ?? {}).every(([k, n]) => (s.talents[k] ?? 0) >= n)
    && Object.entries(r.skills ?? {}).every(([k, n]) => (s.skills[k] ?? 0) >= n);
}
export const sneakDice = (s) => s.talents.ataque_furtivo ?? 0;

// Correr (acción de 3.5): ×4 la velocidad, ×3 con armadura pesada; el talento Correr suma 1.
export const runMultiplier = (s, eq) => (eq.armor?.weight === 'pesada' ? 3 : 4) + (s.talents.correr ? 1 : 0);
// Tirada de Con para seguir corriendo pasados tantos asaltos como la Con: CD 10 + asaltos de más.
// Aguante (talento, o la dote en el bloque de una criatura) da +4.
function conCheck(con, endurance, extra) {
  const roll = d20(), bonus = mod(con) + (endurance ? 4 : 0), dc = 10 + extra;
  return { roll, bonus, dc, ok: roll + bonus >= dc };
}
export const runCheck = (s, extra) => conCheck(s.ab.con, !!s.talents.aguante, extra);
export const creatureRunCheck = (c, extra) => conCheck(c.abilities.con, (c.feats ?? []).some((f) => f.startsWith('Aguante')), extra);
export const deathAttackDC = (s) => 10 + sneakDice(s) + mod(s.ab.int);

// Bono de habilidad de un personaje: rangos + modificador de la característica + penalizador de armadura
// y escudo (si la habilidad lo aplica; en 3.5 cuenta aunque se tenga la competencia).
export function skillBonus(s, eq, key) {
  const sk = SKILLS[key];
  const armor = sk.armor ? (eq.armor?.penalty ?? 0) + (eq.shield?.penalty ?? 0) : 0;
  return (s.skills[key] ?? 0) + mod(s.ab[sk.ab]) + armor;
}
// Criaturas: el total de su bloque.
export const creatureSkill = (c, key) => c.skills?.[key] ?? 0;

// Perfil de combate de un personaje con su equipo ({weapon, armor, shield} del catálogo o null).
// Con un arma de proyectiles (arco, ballesta, honda) en la mano, el cuerpo a cuerpo es a puñetazos.
export function characterProfile(s, eq) {
  const w = eq.weapon && !eq.weapon.ammo ? eq.weapon : UNARMED, { armor, shield } = eq;
  const str = mod(s.ab.fue), dex = mod(s.ab.des);
  const dexAc = Math.min(dex, armor?.maxDex ?? Infinity, shield?.maxDex ?? Infinity);
  const ac = 10 + (armor?.ac ?? 0) + (shield?.ac ?? 0) + dexAc;
  // Competencias que le faltan para el equipo que usa (se practican al usarlo; ver systems.js).
  const missing = {
    weapon: knows(s, w.prof) ? null : w.prof,
    armor: armor && !knows(s, armor.weight) ? armor.weight : null,
    shield: shield && !knows(s, 'escudo') ? 'escudo' : null,
  };
  // Sin competencia: −4 con el arma; el penalizador de armadura/escudo se aplica al ataque.
  let atk = bab(s) + str;
  if (missing.weapon) atk -= 4;
  if (missing.armor) atk += armor.penalty;
  if (missing.shield) atk += shield.penalty;
  const strDmg = w.hands === 2 && str > 0 ? Math.floor(str * 1.5) : str;
  return {
    ac, flat: ac - Math.max(0, dexAc), acParts: { armor: armor?.ac ?? 0, shield: shield?.ac ?? 0, dex: dexAc },
    atk, dmg: withBonus(w.dmg, strDmg), crit: w.crit, weapon: w.name, verb: null,
    init: dex, speed: armor && armor.weight !== 'ligera' ? armor.speed : BASE_SPEED, missing,
  };
}

// Ataque a distancia con `w` (catálogo): mode 'fire' = el arma disparada, 'throw' = el objeto arrojado.
// tiles = distancia al objetivo en casillas. Ataque = base + Des, −2 por incremento completo de distancia,
// −4 sin competencia o con un objeto improvisado (1d4), penalizadores de armadura sin competencia.
export function rangedProfile(s, eq, w, mode, tiles) {
  const base = characterProfile(s, eq);
  const improvised = isImprovised(w, mode);
  const weaponMissing = !improvised && !knows(s, w.prof) ? w.prof : null;
  const str = mod(s.ab.fue);
  let atk = bab(s) + mod(s.ab.des) - 2 * Math.floor((tiles - 1) / rangeIncrement(w, mode));
  if (improvised || weaponMissing) atk -= 4;
  if (base.missing.armor) atk += eq.armor.penalty;
  if (base.missing.shield) atk += eq.shield.penalty;
  const strDmg = w.strDmg === 'none' ? 0 : w.strDmg === 'penalty' ? Math.min(0, str) : str;
  return {
    atk, dmg: withBonus(improvised ? '1d4' : w.dmg, strDmg), crit: improvised ? [20, 2] : w.crit,
    weapon: w.name, verb: null, missing: { weapon: weaponMissing },
  };
}

export function newCreature(kind, c) {
  const hp = Math.max(1, roll(c.hd));
  return { kind, hp, hpMax: hp };
}

export function creatureProfile(c) {
  const a = c.attacks[0];
  return { ac: c.ac.total, flat: c.ac.flat ?? c.ac.total, atk: a.bonus, dmg: a.dmg, crit: a.crit, weapon: a.name, verb: a.verb, init: c.init, speed: c.speed.land };
}

// Milisegundos por casilla: la velocidad D&D (pies por asalto, 5 pies = 1 casilla) escalada a ROUND_MS.
export const msPerTile = (speedFt) => ROUND_MS / (speedFt / 5);

// Disparo con el arma empuñada a corta distancia (para la hoja).
function rangedSheet(s, eq) {
  const r = rangedProfile(s, eq, eq.weapon, 'fire', 1);
  return { weapon: r.weapon, atk: r.atk, dmg: r.dmg, crit: r.crit, range: eq.weapon.range, max: eq.weapon.fireTiles };
}

// Estilo dominante para la hoja: nombre, puntos y cuántos faltan para el siguiente título.
function styleSheet(s) {
  const st = styleOf(s);
  if (!st) return null;
  return { name: STYLES[st.key].name, score: st.score, next: MASTERY[st.tier + 1] ?? null };
}

// Datos de la hoja de personaje (tecla @). El cliente solo los muestra.
export function sheet(s, eq) {
  const p = characterProfile(s, eq), lvl = level(s);
  return {
    race: s.race, level: lvl, ghost: s.ghost, title: titleOf(s, lvl), style: styleSheet(s),
    competences: Object.entries(COMPETENCES).map(([key, c]) => ({
      name: c.name, known: knows(s, key), practice: s.profPractice[key] ?? 0, need: c.need,
      locked: !!c.requires && !knows(s, c.requires),
      waiting: !knows(s, key) && (s.profPractice[key] ?? 0) >= c.need && s.feats < 1,
    })),
    xp: s.xp, xpNext: lvl < MAX_LEVEL ? xpForLevel(lvl + 1) : null,
    hp: s.hp, hpMax: hpMax(s),
    ranged: eq.weapon?.ammo ? rangedSheet(s, eq) : null,
    ac: p.ac, acParts: p.acParts, atk: p.atk, bab: bab(s), dmg: p.dmg, crit: p.crit, weapon: p.weapon,
    init: p.init, speed: p.speed, saves: saves(s),
    abilities: ABILITIES.map((a) => ({
      key: a, name: ABILITY_NAMES[a], score: s.ab[a], mod: mod(s.ab[a]),
      practice: s.practice[a], need: s.ab[a] >= PRACTICE_CAP ? null : practiceNeed(s.ab[a]),
      waiting: s.ab[a] < PRACTICE_CAP && s.practice[a] >= practiceNeed(s.ab[a]) && trainedTotal(s) >= trainedMax(lvl),
    })),
    trained: { used: trainedTotal(s), max: trainedMax(lvl) },
    skills: Object.entries(SKILLS).map(([key, k]) => {
      const ranks = s.skills[key] ?? 0, need = skillNeed(ranks), practice = s.skillPractice[key] ?? 0;
      const waiting = practice >= need ? (ranks >= maxRanks(lvl) ? 'tope por nivel' : s.skillPoints < 1 ? 'sin puntos' : null) : null;
      return { key, name: k.name, ranks, total: skillBonus(s, eq, key), practice, need, waiting };
    }),
    maxRanks: maxRanks(lvl),
    talents: Object.entries(TALENTS).map(([key, t]) => {
      if (!t.need) {
        const r = t.requires;
        const reqs = [
          ...Object.entries(r.talents).map(([k, n]) => `${TALENTS[k].name} ${n}`),
          ...Object.entries(r.skills).map(([k, n]) => `${SKILLS[k].name} ${n}`),
        ];
        return { key, name: t.name, learned: !!s.talents[key], meets: meetsTalent(s, key), dc: deathAttackDC(s), requires: reqs.join(', ') };
      }
      const tier = s.talents[key] ?? 0, need = t.need(tier), practice = s.talentPractice[key] ?? 0;
      const waiting = practice < need ? null : tier >= t.max(lvl) ? 'tope por nivel' : t.feat && s.feats < 1 ? 'sin dotes' : null;
      return { key, name: t.name, dice: !!t.dice, tier, max: t.max(lvl), practice, need, waiting };
    }),
    feats: s.feats, skillPoints: s.skillPoints,
  };
}
