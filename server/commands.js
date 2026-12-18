// Comandos de chat (empiezan con `/`) para moderadores y administradores. En la arena (`npm run arena`) todos
// son admin. Un comando = una entrada en COMMANDS: { role, target?, args, help, run(ctx, args) }.
//   role    rol mínimo: 'mod' o 'admin' (ROLES). Los jugadores comunes no tienen comandos.
//   target  acepta `@jugador` (conectado) en cualquier posición: ctx.target es ese jugador; sin `@`, el autor.
//           Nadie actúa sobre alguien de su mismo rol o superior (salvo sobre sí mismo; en la arena no hay límite).
//
// ctx (lo arma game.js): { world, eid (autor), role, arena, target, reply(kind, text), tell(eid, kind, text),
//   emit(events), despawn(eid), giveItem(base, eid), setLock(x, y, nivel), giveKey(código), teleport(eid, x, y), findPlayer(nombre), kick(eid, motivo),
//   mute(eid, ms), setRole(personaje o usuario, rol), ban(personaje o usuario, ms | -1 | 0, motivo), account(personaje o usuario), deleteItems(ids), ecologyArea(eid, horas?), dropItem(base, x, y, qty),
//   placeTile(x, y, id), setIntegrity(x, y, hp), repairTown(), townDay(), jail(eid, ms), freeJail(eid), wantFor(eid, crimen|null),
//   auxilio(), slay(eid), rotNear(x, y, r), newVehicle(kind, x, y, charId), nearestLair(x, y), resetLair(id, tipo?), rushLair(id), lairVeins(id),
//   lairTraps(id), lairLights(id), setPit(x, y, kind), pitsNear(x, y, r), learnPit(charId, x, y) }
import { query, hasComponent } from 'bitecs';
import { Position, Actor, Creature, Pile, Ghost, Player, Look, Bard, Lair, Sentry } from './ecs/components.js';
import { spawnCreature, spawnSpot, freeTileNear, heal, revive, grantXp, setSkillRank, setFatigue, setNeed, setTame, setTricks, petDays, isMine, setNick, label, entangle, conceal, unconceal, paralyzeFor, netsLeft, recocoon } from './ecs/systems.js';
import { personFor } from './rules/names.js';
import { STARVING } from './rules/needs.js';
import { TRICKS } from './rules/pets.js';
import { world as gameMap, biomeAt, findBiome, CHUNK, tileAt } from './world/map.js';
import { HERMIT_ALTAR } from './world/hermitage.js';
import { maxHp, STAGES, stage } from './rules/structures.js';
import { B, BIOME_NAMES } from './world/generate.js';
import { CREATURES, DUMMY_GRADES } from './rules/creatures.js';
import { VEHICLES } from './rules/vehicles.js';
import { TILES } from './world/tiles.js';
import { townSpots } from './world/town.js';
import { LAIRS, lairSlots, structureOf, lairVeinSpots, lairPits } from './world/lairs.js';
import { PITS } from './rules/traps.js';
import { REPOP_MS } from './rules/lairs.js';
import { DAY_MS, shiftTo, hourOf, phaseOf, clockText } from './rules/time.js';
import { ITEMS, itemName, coinsFor, money } from './rules/items.js';
import { ABILITIES, setAbility, MAX_LEVEL, roll, ranks, hpMax } from './rules/dnd.js';
import { TRAITS } from './rules/traits.js';
import { SKILLS } from './rules/progression.js';
import { role as ecoRole } from './rules/ecology.js';

export const ROLES = { jugador: 0, mod: 1, admin: 2 };
export const BAN_MOD_DAYS = 30; // tope de /banear para un mod (el admin puede más o para siempre)

// /colocar: direcciones (puntos cardinales) y nombre de un tile → su id (el id de 1 carácter o el nombre con _).
const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0], ne: [1, -1], no: [-1, -1], se: [1, 1], so: [-1, 1] };
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll(' ', '_');
const tileId = (name) => (!name ? null : Object.hasOwn(TILES, name) ? name : Object.keys(TILES).find((k) => slug(TILES[k].name) === slug(name)) ?? null);

// Nombres de bioma que acepta /bioma → código del macro.
const BIOMES = {
  bosque: B.FOREST, taiga: B.TAIGA, tundra: B.TUNDRA, glaciar: B.GLACIER, pradera: B.GRASS,
  sabana: B.SAVANNA, desierto: B.DESERT, pantano: B.SWAMP, paso: B.PASS,
};

const int = (v, def, min, max) => {
  const n = v === undefined ? def : Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const nameOf = (eid) => Player.name[eid];

// El animal vivo más cercano al autor a ≤ 8 casillas (de la especie `kind`, si se da), o undefined.
function nearestAnimal(ctx, kind) {
  const me = ctx.eid, d = (c) => Math.max(Math.abs(Position.x[c] - Position.x[me]), Math.abs(Position.y[c] - Position.y[me]));
  return query(ctx.world, [Creature, Position]).filter((e) => (!kind || Creature.kind[e] === kind) && Actor.stats[e].hp > 0 && d(e) <= 8)
    .sort((a, b) => d(a) - d(b))[0];
}

// /confianza y /domar: el animal vivo más cercano al autor a ≤ 8 casillas (de la especie `kind`, si se da).
function tameCmd(ctx, value, kind, usage) {
  if (value === null || (kind && !Object.hasOwn(CREATURES, kind))) return ctx.reply('warn', usage);
  const me = ctx.eid, c = nearestAnimal(ctx, kind);
  if (c === undefined) return ctx.reply('warn', `No hay ${kind ? CREATURES[kind].name : 'ningún animal'} a 8 casillas o menos.`);
  const pet = !!Creature.owner[c], r = setTame(ctx.world, me, c, value);
  if (typeof r === 'string') return ctx.reply('warn', r);
  ctx.emit(r);
  ctx.world.dirtySelf.add(me);
  const name = CREATURES[Creature.kind[c]].name;
  ctx.reply('sys', pet ? (value ? `Lealtad de ${name} = ${value}.` : `${name}: lealtad 0, vuelve a ser salvaje.`)
    : value >= 100 ? `${name}: ahora es tuyo (orden seguir).` : `Confianza de ${name} = ${value}.`);
}
const isSelf = (ctx) => ctx.target === ctx.eid;
// "Te curas" / "Curas a Juan": el texto para el autor según el objetivo.
// /hambre <n> y /sed <n> (supervivencia, fase 1): fija el hambre o la sed del objetivo (vivo) con setNeed (avisa la etapa).
// Famélico o deshidratado (≥ STARVING), la primera tirada de Con va ya (en ≤ 5 s, needsSystem) para probar sin esperar; las
// siguientes, cada 10 / 5 min (rules/needs.js). Para probar la muerte, bajar antes la Con con /set con <n>.
function needCmd(ctx, need, v) {
  const value = int(v, undefined, 0, 100), cmd = need === 'hunger' ? 'hambre' : 'sed';
  if (value === null) return ctx.reply('warn', `Uso: /${cmd} <0-100> [@jugador].`);
  if (hasComponent(ctx.world, ctx.target, Ghost)) return ctx.reply('warn', 'Un fantasma no tiene hambre ni sed.');
  const events = [];
  setNeed(ctx.world, ctx.target, need, value, events);
  if (value >= STARVING) Actor.stats[ctx.target].starve[need] = { at: 0, n: 0 };
  ctx.world.dirtySelf.add(ctx.target);
  ctx.emit(events);
  ctx.reply('sys', `${need === 'hunger' ? 'Hambre' : 'Sed'} = ${value}${whom(ctx)}.`);
}
const whom = (ctx) => (isSelf(ctx) ? '' : ` (${nameOf(ctx.target)})`);
// Avisa al objetivo si no es el autor.
const notify = (ctx, text) => { if (!isSelf(ctx)) ctx.tell(ctx.target, 'sys', text); };
const needOther = (ctx, usage) => (isSelf(ctx) ? (ctx.reply('warn', `Uso: ${usage}`), true) : false);

// Lleva al objetivo a (x, y) (casilla libre más cercana) y lo cuenta.
function move(ctx, x, y, what) {
  const pos = ctx.teleport(ctx.target, x, y);
  if (!pos) return ctx.reply('warn', 'No hay ninguna casilla libre por ahí.');
  ctx.reply('sys', `${isSelf(ctx) ? 'Vas' : `${nameOf(ctx.target)} va`} a ${what} (${pos.x}, ${pos.y}).`);
  notify(ctx, `${nameOf(ctx.eid)} te lleva a ${what} (${pos.x}, ${pos.y}).`);
}

export const COMMANDS = {
  // ---------- Información ----------
  ayuda: {
    role: 'jugador', args: '', help: 'lista los comandos que puedes usar (@jugador = sobre otro)',
    run: (ctx) => {
      for (const [name, c] of Object.entries(COMMANDS)) {
        if (ROLES[ctx.role] < ROLES[c.role]) continue;
        ctx.reply('sys', `/${name}${c.args ? ' ' + c.args : ''}${c.target ? ' [@jugador]' : ''}: ${c.help}${c.role === 'admin' ? ' (admin)' : ''}`);
      }
    },
  },
  lista: {
    role: 'mod', args: '', help: 'criaturas y objetos disponibles',
    run: (ctx) => {
      ctx.reply('sys', `Criaturas: ${Object.entries(CREATURES).map(([k, c]) => `${k} (${c.diet}, ${c.temper}${c.pack ? ', manada' : ''})`).join(', ')}`);
      ctx.reply('sys', `Objetos: ${Object.keys(ITEMS).join(', ')}`);
      ctx.reply('sys', `Biomas (/bioma): ${Object.keys(BIOMES).join(', ')}`);
    },
  },
  pos: {
    role: 'mod', target: true, args: '', help: 'coordenadas, bioma y chunk',
    run: (ctx) => {
      const x = Position.x[ctx.target], y = Position.y[ctx.target], b = biomeAt(x, y);
      ctx.reply('sys', `${nameOf(ctx.target)}: (${x}, ${y}) · bioma ${b === null ? '—' : BIOME_NAMES[b] ?? '?'} · chunk ${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)} · mundo ${gameMap.width}×${gameMap.height}`);
    },
  },
  // Rendimiento (issue #19): medir antes de optimizar.
  perf: {
    role: 'admin', args: '', help: 'rendimiento del servidor: duración del tick, SQLite, lag del event loop, KB/s enviados y ping de cada jugador (lo que no es del tick cuenta desde el último /perf)',
    run: (ctx) => { for (const line of ctx.perf()) ctx.reply('sys', line); },
  },
  lag: {
    role: 'admin', target: true, args: '[ms]', help: 'demora artificial en todo lo que te llega (simula un ping alto, 0-2000 ms; sin número o 0, la quita)',
    run: (ctx, [v]) => {
      const ms = int(v, 0, 0, 2000);
      if (ms === null) return ctx.reply('warn', 'Uso: /lag [0-2000].');
      ctx.setLag(ctx.target, ms);
      ctx.reply('sys', ms ? `${nameOf(ctx.target)}: todo le llega con ${ms} ms de demora.` : `${nameOf(ctx.target)}: sin demora artificial.`);
    },
  },
  quien: {
    role: 'mod', args: '', help: 'jugadores conectados, con posición y rol',
    run: (ctx) => {
      for (const p of query(ctx.world, [Player])) {
        ctx.reply('sys', `${nameOf(p)} (${Player.role[p]}): (${Position.x[p]}, ${Position.y[p]})${hasComponent(ctx.world, p, Ghost) ? ' · fantasma' : ''}`);
      }
    },
  },
  ecologia: {
    role: 'mod', target: true, args: '[avanzar <horas>]', help: 'población de cada especie en el área (chunk) del jugador: n / capacidad y vivas ahora; avanzar adelanta su reloj (admin)',
    run: (ctx, [sub, h]) => {
      let hours = 0;
      if (sub === 'avanzar') {
        if (ROLES[ctx.role] < ROLES.admin) return ctx.reply('warn', '/ecologia avanzar es solo para administradores.');
        hours = int(h, undefined, 1, 72);
        if (hours === null) return ctx.reply('warn', 'Uso: /ecologia avanzar <horas 1-72> [@jugador].');
      } else if (sub !== undefined) {
        return ctx.reply('warn', 'Uso: /ecologia [avanzar <horas>] [@jugador].');
      }
      const a = ctx.ecologyArea(ctx.target, hours), kinds = Object.keys(a.K);
      if (!kinds.length) return ctx.reply('sys', 'Aquí no hay ecología (arena, agua o montaña cerrada).');
      const live = {};
      for (const c of query(ctx.world, [Creature])) {
        if (Creature.areaX[c] === a.cx && Creature.areaY[c] === a.cy) live[Creature.kind[c]] = (live[Creature.kind[c]] ?? 0) + 1;
      }
      ctx.reply('sys', `Área ${a.cx},${a.cy}${hours ? ` (adelantada ${hours} h)` : ''}: especie n / capacidad (vivas ahora).`);
      for (const k of kinds.sort((x, y) => a.K[y] - a.K[x])) {
        ctx.reply('sys', `  ${CREATURES[k].name}: ${a.n[k].toFixed(1)} / ${a.K[k].toFixed(1)} (${live[k] ?? 0}) · ${ecoRole(k)}`);
      }
    },
  },

  // ---------- Moverse ----------
  tp: {
    role: 'mod', target: true, args: '[<x> <y>]', help: 'a coordenadas; /tp @jugador te lleva junto a él; /tp x y @jugador lo mueve a él',
    run: (ctx, [xs, ys]) => {
      if (xs === undefined && !isSelf(ctx)) { // ir junto al objetivo
        const t = ctx.target;
        ctx.target = ctx.eid;
        return move(ctx, Position.x[t], Position.y[t], `junto a ${nameOf(t)}`);
      }
      const x = int(xs, undefined, 0, gameMap.width - 1), y = int(ys, undefined, 0, gameMap.height - 1);
      if (x === null || y === null) return ctx.reply('warn', `Uso: /tp <x> <y> [@jugador] (0–${gameMap.width - 1}) o /tp @jugador.`);
      move(ctx, x, y, 'las coordenadas');
    },
  },
  traer: {
    role: 'mod', target: true, args: '', help: 'trae al jugador a tu lado',
    run: (ctx) => {
      if (needOther(ctx, '/traer @jugador')) return;
      move(ctx, Position.x[ctx.eid], Position.y[ctx.eid], `junto a ${nameOf(ctx.eid)}`);
    },
  },
  bioma: {
    role: 'mod', target: true, args: '<nombre>', help: `a la zona más cercana de ese bioma (${Object.keys(BIOMES).join(', ')})`,
    run: (ctx, [name]) => {
      if (!Object.hasOwn(BIOMES, name ?? '')) return ctx.reply('warn', `Uso: /bioma <${Object.keys(BIOMES).join('|')}> [@jugador].`);
      const z = findBiome(Position.x[ctx.target], Position.y[ctx.target], BIOMES[name]);
      if (!z) return ctx.reply('warn', ctx.arena ? 'En la arena no hay biomas.' : `No hay ${name} en este mundo.`);
      move(ctx, z.x, z.y, `${BIOME_NAMES[BIOMES[name]]}`);
    },
  },
  inicio: {
    role: 'mod', target: true, args: '', help: 'al punto de aparición del mundo',
    run: (ctx) => move(ctx, gameMap.spawn.x, gameMap.spawn.y, 'el inicio'),
  },

  // ---------- Moderar ----------
  expulsar: {
    role: 'mod', target: true, args: '[motivo]', help: 'lo desconecta (puede volver a entrar)',
    run: (ctx, words) => {
      if (needOther(ctx, '/expulsar @jugador [motivo]')) return;
      const name = nameOf(ctx.target);
      ctx.kick(ctx.target, words.join(' ').slice(0, 100) || 'Expulsado por un moderador');
      ctx.reply('sys', `${name} expulsado.`);
    },
  },
  silenciar: {
    role: 'mod', target: true, args: '<minutos>', help: 'no puede chatear esos minutos (0 = quitar)',
    run: (ctx, [m]) => {
      const min = int(m, undefined, 0, 1440);
      if (needOther(ctx, '/silenciar @jugador <minutos>')) return;
      if (min === null) return ctx.reply('warn', 'Uso: /silenciar @jugador <minutos 0-1440>.');
      ctx.mute(ctx.target, min * 60_000);
      ctx.reply('sys', min ? `${nameOf(ctx.target)} silenciado ${min} min.` : `${nameOf(ctx.target)} ya puede chatear.`);
      notify(ctx, min ? `Un moderador te silenció ${min} min.` : 'Ya puedes volver a chatear.');
    },
  },

  cuenta: {
    role: 'mod', args: '<personaje|usuario>', help: 'de quién es: usuario, rol, ban y personajes de la cuenta (conectada o no)',
    run: (ctx, [name]) => {
      if (!name) return ctx.reply('warn', 'Uso: /cuenta <personaje|usuario>.');
      const lines = ctx.account(name);
      if (!lines) return ctx.reply('warn', `No existe el personaje ni la cuenta ${name}.`);
      for (const l of lines) ctx.reply('sys', l);
    },
  },
  banear: {
    role: 'mod', args: '<personaje|usuario> <días|para_siempre|0> [motivo]',
    help: `no puede entrar esos días (mod: 1-${BAN_MOD_DAYS}; para_siempre solo admin, y solo un admin cambia un ban de admin; 0 = quitar). Lo desconecta y funciona aunque no esté conectado`,
    run: (ctx, [name, span, ...why]) => {
      const usage = `Uso: /banear <personaje|usuario> <días 1-${BAN_MOD_DAYS}|para_siempre|0> [motivo].`;
      if (!name || !span) return ctx.reply('warn', usage);
      const admin = ROLES[ctx.role] >= ROLES.admin;
      let ms;
      if (span === 'para_siempre') {
        if (!admin) return ctx.reply('warn', 'Banear para siempre es solo para administradores.');
        ms = -1;
      } else {
        const days = int(span, undefined, 0, admin ? 3650 : BAN_MOD_DAYS);
        if (days === null) return ctx.reply('warn', usage);
        ms = days * 86_400_000;
      }
      ctx.reply(...ctx.ban(name, ms, why.join(' ').slice(0, 80)));
    },
  },

  // ---------- Ayudar y probar ----------
  heal: {
    role: 'mod', target: true, args: '', help: 'PG al máximo',
    run: (ctx) => {
      if (hasComponent(ctx.world, ctx.target, Ghost)) return ctx.reply('warn', 'Es un fantasma: usa /revivir.');
      heal(ctx.world, ctx.target);
      ctx.reply('sys', `PG al máximo${whom(ctx)}.`);
      notify(ctx, `${nameOf(ctx.eid)} te cura por completo.`);
    },
  },
  revivir: {
    role: 'mod', target: true, args: '', help: 'de fantasma a vivo',
    run: (ctx) => {
      if (!revive(ctx.world, ctx.target)) return ctx.reply('warn', 'No es un fantasma.');
      ctx.reply('sys', `Vuelve a la vida${whom(ctx)}.`);
      notify(ctx, `${nameOf(ctx.eid)} te devuelve a la vida.`);
    },
  },
  // Muerte y resurrección, fase 1: morir sin pelear (cadáver, fantasma, altar) y pudrir ya los cadáveres de alrededor.
  morir: {
    role: 'mod', target: true, args: '', help: 'muere en el acto (deja su cadáver y queda como fantasma)',
    run: (ctx) => {
      if (hasComponent(ctx.world, ctx.target, Ghost)) return ctx.reply('warn', 'Ya es un fantasma.');
      ctx.slay(ctx.target);
      if (!isSelf(ctx)) ctx.reply('sys', `${nameOf(ctx.target)} muere.`);
      notify(ctx, `${nameOf(ctx.eid)} te mata con un comando.`);
    },
  },
  pudrir: {
    role: 'mod', args: '[radio]', help: 'pudre ya lo perecedero de los montones cercanos (cadáveres incluidos; por defecto a 5 casillas)',
    run: (ctx, [r]) => {
      const radius = int(r, 5, 0, 30);
      if (radius === null) return ctx.reply('warn', 'Uso: /pudrir [radio 0-30].');
      const n = ctx.rotNear(Position.x[ctx.eid], Position.y[ctx.eid], radius);
      ctx.reply('sys', n ? `Se pudren ${n} cosas en ${radius} casillas (en unos segundos).` : 'No hay nada perecedero cerca.');
    },
  },
  fatiga: {
    role: 'mod', target: true, args: '<0-100>', help: 'fija el agotamiento (50 fatigado, 90 exhausto)',
    run: (ctx, [v]) => {
      const value = int(v, undefined, 0, 100);
      if (value === null) return ctx.reply('warn', 'Uso: /fatiga <0-100> [@jugador].');
      const events = [];
      setFatigue(ctx.world, ctx.target, value, events);
      ctx.world.dirtySelf.add(ctx.target);
      ctx.emit(events);
      ctx.reply('sys', `Agotamiento = ${value}${whom(ctx)}.`);
    },
  },
  // G4b2: probar la parálisis (la del necrófago) sin pelear: a ti (o a @jugador) o, con `criatura`, a la más cercana (≤ 8).
  paralizar: {
    role: 'admin', target: true, args: '[asaltos] [criatura]', help: 'G4b2: te paraliza (o a @jugador) n asaltos (3 por defecto; no te mueves ni actúas y te pegan desprevenido); con `criatura`, a la criatura más cercana',
    run: (ctx, [v, who]) => {
      if (v === 'criatura') [v, who] = [undefined, v];
      const n = int(v, 3, 1, 20);
      if (n === null || (who && who !== 'criatura')) return ctx.reply('warn', 'Uso: /paralizar [1-20] [criatura] [@jugador].');
      let e = ctx.target;
      if (who) {
        const x = Position.x[ctx.eid], y = Position.y[ctx.eid], d = (c) => Math.max(Math.abs(Position.x[c] - x), Math.abs(Position.y[c] - y));
        e = [...query(ctx.world, [Creature])].filter((c) => hasComponent(ctx.world, c, Actor) && d(c) <= 8).sort((a, b) => d(a) - d(b))[0] ?? -1;
        if (e < 0) return ctx.reply('warn', 'No hay ninguna criatura a ≤ 8 casillas.');
      }
      const events = [];
      paralyzeFor(ctx.world, e, n, Date.now(), events);
      ctx.emit(events);
      ctx.reply('sys', `${who ? label(ctx.world, e) : `Paralizado${whom(ctx)}`}: ${n} asaltos de parálisis.`);
    },
  },
  give: {
    role: 'mod', target: true, args: '<objeto> [n]', help: 'da objetos (máx. 10; la munición viene en pilas de 20). No mira el peso',
    run: (ctx, [base, n]) => {
      const count = int(n, 1, 1, 10);
      if (!Object.hasOwn(ITEMS, base ?? '') || count === null) return ctx.reply('warn', 'Uso: /give <objeto> [n] [@jugador]. Ver /lista.');
      let made = 0;
      for (let i = 0; i < count && ctx.giveItem(base, ctx.target); i++) made++;
      ctx.reply('sys', `${made} × ${itemName(base, ITEMS[base].stack ?? 1)}${whom(ctx)}.`);
      notify(ctx, `${nameOf(ctx.eid)} te da ${made} × ${itemName(base, ITEMS[base].stack ?? 1)}.`);
    },
  },
  // Ciudad, fase 2: monedas sin acuñar (en las menos monedas posibles).
  monedas: {
    role: 'admin', target: true, args: '<pc>', help: 'da monedas por ese valor en piezas de cobre (1 po = 100 pc), en las menos monedas posibles',
    run: (ctx, [v]) => {
      const pc = int(v, undefined, 1, 1_000_000);
      if (pc === null) return ctx.reply('warn', 'Uso: /monedas <pc 1-1000000> [@jugador] (1 po = 10 pp = 100 pc).');
      const given = coinsFor(pc).filter(([base, n]) => ctx.giveItem(base, ctx.target, n));
      ctx.reply('sys', `${given.map(([base, n]) => itemName(base, n)).join(', ') || 'nada (inventario lleno)'} (${money(pc)})${whom(ctx)}.`);
    },
  },
  cadaver: {
    role: 'mod', args: '<especie> [n]', help: 'deja cadáveres (para despiezar con c) en casillas libres junto a ti (máx. 5)',
    run: (ctx, [kind, n]) => {
      const count = int(n, 1, 1, 5), base = `cadaver_${kind}`;
      if (!Object.hasOwn(ITEMS, base) || count === null) {
        return ctx.reply('warn', `Uso: /cadaver <${Object.keys(ITEMS).filter((k) => k.startsWith('cadaver_')).map((k) => k.slice(8)).join('|')}> [n 1-5].`);
      }
      let made = 0;
      for (let i = 0; i < count; i++) {
        const pos = freeTileNear(ctx.world, Position.x[ctx.eid] + 1, Position.y[ctx.eid]);
        if (!pos) break;
        ctx.dropItem(base, pos.x, pos.y, 1);
        made++;
      }
      ctx.reply('sys', `${made} × ${ITEMS[base].name} junto a ti.`);
    },
  },
  xp: {
    role: 'mod', target: true, args: '<n>', help: 'suma experiencia general sin habilidad (sube de nivel si corresponde)',
    run: (ctx, [n]) => {
      const xp = int(n, undefined, 1, 1_000_000);
      if (xp === null) return ctx.reply('warn', 'Uso: /xp <n> [@jugador] (1 a 1000000).');
      const events = [];
      grantXp(ctx.world, ctx.target, xp, events);
      ctx.emit(events);
      ctx.reply('sys', `+${xp} XP${whom(ctx)}.`);
    },
  },
  set: {
    role: 'mod', target: true, args: '<car> <valor>', help: `cambia una característica (${ABILITIES.join(', ')}; 1 a 40)`,
    run: (ctx, [ab, v]) => {
      const value = int(v, undefined, 1, 40);
      if (!ABILITIES.includes(ab) || value === null) return ctx.reply('warn', `Uso: /set <${ABILITIES.join('|')}> <1-40> [@jugador].`);
      setAbility(Actor.stats[ctx.target], ab, value);
      ctx.world.dirtySelf.add(ctx.target);
      ctx.reply('sys', `${ab.toUpperCase()} = ${value}${whom(ctx)}.`);
    },
  },
  hab: {
    role: 'mod', target: true, args: '<habilidad> <rango>', help: `fija el rango de una habilidad (${Object.keys(SKILLS).join(', ')}; 0 a ${MAX_LEVEL}). Subir respeta el tope total (no baja otras)`,
    run: (ctx, [key, n]) => {
      const rank = int(n, undefined, 0, MAX_LEVEL);
      if (!Object.hasOwn(SKILLS, key ?? '') || rank === null) return ctx.reply('warn', `Uso: /hab <${Object.keys(SKILLS).join('|')}> <0-${MAX_LEVEL}> [@jugador].`);
      const events = [];
      setSkillRank(ctx.world, ctx.target, key, rank, events);
      ctx.emit(events);
      // Subir respeta el tope total, el bloqueo y el entrenamiento manual: decir dónde quedó de verdad (si no, parece que se
      // tiene la dote de ese rango y no).
      const got = ranks(Actor.stats[ctx.target], key);
      if (got < rank) return ctx.reply('warn', `${SKILLS[key].name}: quedó en rango ${got}, no ${rank}${whom(ctx)} (tope total de rangos, bloqueada o sin habilitar en manual). Baja otra con /hab <otra> 0.`);
      ctx.reply('sys', `${SKILLS[key].name}: rango ${got}${whom(ctx)}.`);
    },
  },
  // Dotes, D3: el sprint (V) es una vez por día de juego; esto lo recarga para probarlo otra vez sin esperar 2 h.
  sprint: {
    role: 'mod', target: true, help: 'recarga el sprint (dote Sprint, Correr 15): se puede volver a usar ya',
    run: (ctx) => {
      delete Actor.stats[ctx.target].sprintAt;
      ctx.reply('sys', `Sprint recargado${whom(ctx)}.`);
    },
  },

  // Estructuras, fase 2: integridad de lo construido a tu alrededor (o en una dirección), para quien ataca y para el dueño.
  estado: {
    role: 'jugador', args: '[n|s|e|o|ne|no|se|so]', help: 'integridad de lo construido en la casilla vecina (sin dirección: todo lo que te rodea)',
    run: (ctx, [dir]) => {
      if (dir && !DIRS[dir]) return ctx.reply('warn', `Uso: /estado [${Object.keys(DIRS).join('|')}].`);
      const NAMES = { n: 'norte', s: 'sur', e: 'este', o: 'oeste', ne: 'noreste', no: 'noroeste', se: 'sureste', so: 'suroeste' };
      const lines = [];
      for (const k of dir ? [dir] : Object.keys(DIRS)) {
        const x = Position.x[ctx.eid] + DIRS[k][0], y = Position.y[ctx.eid] + DIRS[k][1], t = TILES[tileAt(x, y)], max = maxHp(t);
        if (!max) continue;
        const hp = Math.min(ctx.world.integrity.get(`${x},${y}`) ?? max, max), owner = ctx.world.builds.get(`${x},${y}`);
        const whose = owner === undefined ? 'de nadie' : isMine(ctx.world, ctx.eid, x, y) ? 'tuyo' : 'de otro';
        lines.push(`${t.name} (${NAMES[k]}): ${hp}/${max}, ${STAGES[stage(hp, max)]}, ${whose}`);
      }
      if (!lines.length) return ctx.reply('warn', dir ? 'Ahí no hay nada construido.' : 'No hay nada construido a tu alrededor.');
      lines.forEach((l) => ctx.reply('sys', l));
    },
  },

  // ---------- Solo admin ----------
  spawn: {
    role: 'admin', args: '<criatura> [n] [distancia]', help: 'hace aparecer criaturas (máx. 20) junto a ti; con distancia, a esas casillas en una dirección al azar',
    run: (ctx, [kind, n, d]) => {
      const count = int(n, 1, 1, 20), far = int(d, 0, 0, 40);
      if (!Object.hasOwn(CREATURES, kind ?? '') || count === null || far === null) return ctx.reply('warn', 'Uso: /spawn <criatura> [n] [distancia 0-40]. Ver /lista.');
      const { world, eid } = ctx;
      const angle = Math.random() * 2 * Math.PI;
      const cx = Position.x[eid] + Math.round(far * Math.cos(angle)), cy = Position.y[eid] + Math.round(far * Math.sin(angle));
      let made = 0;
      for (let i = 0; i < count; i++) {
        const pos = spawnSpot(world, kind, cx, cy, 24); // los peces, en el agua de su especie más cercana
        if (!pos) break;
        spawnCreature(world, kind, pos.x, pos.y);
        made++;
      }
      ctx.reply('sys', `Aparecen ${made} × ${CREATURES[kind].name}.`);
    },
  },
  // Guaridas de monstruos (épica #70): probar sin esperar (la guarida más cercana al autor; en la arena, la del claro del sur).
  guaridas: {
    role: 'mod', args: '', help: 'las 8 guaridas de monstruos más cercanas: tipo, tanda, distancia, coordenadas y estado (/tp x y para ir)',
    run: (ctx) => {
      const x = Position.x[ctx.eid], y = Position.y[ctx.eid], now = Date.now();
      const center = (l) => { const s = structureOf(l); return { cx: l.x + (s.w >> 1), cy: l.y + (s.h >> 1) }; };
      const list = gameMap.lairs.map((l) => ({ l, ...center(l) })).map((o) => ({ ...o, d: Math.max(Math.abs(o.cx - x), Math.abs(o.cy - y)) }))
        .sort((a, b) => a.d - b.d).slice(0, 8);
      if (!list.length) return ctx.reply('warn', 'Este mundo no tiene guaridas (se generó antes: npm run generate).');
      for (const { l, cx, cy, d } of list) {
        const st = ctx.world.lairState.get(l.id), live = query(ctx.world, [Lair]).filter((c) => Lair.id[c] === l.id).length;
        const state = !st ? '?' : st.cleared ? `vacía (se repuebla en ${Math.max(0, Math.ceil((REPOP_MS - (now - st.cleared)) / 60_000))} min)`
          : `${lairSlots(l).length - st.dead.size} de ${lairSlots(l).length} con vida${live ? `, ${live} a la vista del mundo` : ''}`;
        ctx.reply('sys', `#${l.id} ${LAIRS[l.kind]?.name ?? l.kind} · tanda ${l.tier} · a ${d} m · (${cx}, ${cy}) · ${state}`);
      }
    },
  },
  guarida: {
    role: 'admin', args: '[tipo]', help: `vuelve a poblar entera la guarida más cercana, ya (con ese tipo si se da: ${Object.keys(LAIRS).join(', ')})`,
    run: (ctx, [kind]) => {
      if (kind && !Object.hasOwn(LAIRS, kind)) return ctx.reply('warn', `Uso: /guarida [${Object.keys(LAIRS).join('|')}].`);
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      if (kind && LAIRS[kind].structure !== LAIRS[n.l.kind].structure) return ctx.reply('warn', `${LAIRS[kind].name} usa otra estructura que la guarida #${n.l.id}.`);
      ctx.resetLair(n.l.id, kind);
      ctx.reply('sys', `Guarida #${n.l.id} (${LAIRS[n.l.kind].name}, a ${n.d} m): se puebla entera en un momento.`);
    },
  },
  despensa: {
    role: 'admin', args: '[n]', help: 'G3b2: vacía la comida del cofre de la guarida más cercana, o le pone n panes (con /comida se ve si comen o salen a cazar)',
    run: (ctx, [v]) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]), k = int(v ?? '0', undefined, 0, 99);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      if (k === null) return ctx.reply('warn', 'Uso: /despensa [0-99].');
      if (ctx.setPantry(n.l.id, k) === null) return ctx.reply('warn', `La guarida #${n.l.id} no tiene cofre (lo desmontaron).`);
      ctx.reply('sys', `Guarida #${n.l.id}: ${k ? `${k} panes en la despensa` : 'despensa vacía'}.`);
    },
  },
  // G4b1: los muertos de la cripta se levantan ya (los puestos muertos que no son del jefe; de noche lo hacen solos).
  levantar: {
    role: 'admin', args: '', help: 'G4b1: los muertos caídos de la guarida más cercana (la cripta) se levantan ya (como de noche: solo si vive el necrófago)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      const k = ctx.riseNow(n.l.id);
      if (k < 0) return ctx.reply('warn', `Guarida #${n.l.id} (${LAIRS[n.l.kind].name}): cayó su jefe; los muertos ya no se levantan.`);
      ctx.reply('sys', `Guarida #${n.l.id} (${LAIRS[n.l.kind].name}): ${k ? `${k} muertos se levantan en un momento` : 'no hay caídos que levantar'}.`);
    },
  },
  tejer: {
    role: 'admin', args: '', help: 'G4c (#109): la madriguera del ettercap más cercana se vuelve a tejer ya (las telarañas cortadas o rotas del plano y las ocultas de la entrada), como cada día: solo si vive el ettercap',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      const k = ctx.weaveNow(n.l.id), name = `Guarida #${n.l.id} (${LAIRS[n.l.kind].name})`;
      if (k === null) return ctx.reply('warn', `${name}: no es una madriguera que teje.`);
      if (k < 0) return ctx.reply('warn', `${name}: cayó el ettercap; ya nadie vuelve a tejer.`);
      ctx.reply('sys', `${name}: ${k ? `${k} telarañas tejidas de nuevo` : 'no había nada que volver a tejer'}.`);
    },
  },
  eclosion: {
    role: 'admin', args: '', help: 'G4c (#109): los sacos de huevos de la madriguera más cercana eclosionan en un momento (sin esperar medio repoblado): nacen junto a un saco las arañas caídas',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      const k = ctx.hatchNow(n.l.id), name = `Guarida #${n.l.id} (${LAIRS[n.l.kind].name})`;
      if (k === null) return ctx.reply('warn', `${name}: no tiene sacos de huevos.`);
      if (k < 0) return ctx.reply('warn', `${name}: no quedan sacos.`);
      ctx.reply('sys', `${name}: ${k ? `${k} arañas nacen en un momento` : 'no falta ninguna araña'}.`);
    },
  },
  fort: {
    role: 'admin', args: '<0-3>', help: 'G3b3, solo en la arena: el campamento, la aldea o el maderero más cercano pasa a esa variante (campamento: 0 abierto, 1 empalizada, 2 pasillo, 3 doble cerco; aldea: 0 abierta, 1 empalizada, 2 muralla, 3 muralla y casa del jefe cercada; maderero: 0–1 abierto, 2–3 empalizada; cripta: 0 mausoleo, 1 nichos, 2 cementerio; aldea lagarto: 0 laguna, 1 isla, 2 orilla) y se repuebla',
    run: (ctx, [v]) => {
      const f = int(v, undefined, 0, 3);
      if (!ctx.arena) return ctx.reply('warn', 'Solo en la arena: en el mundo la variante la decide la generación (más fortificado cerca de la ciudad).');
      if (f === null) return ctx.reply('warn', 'Uso: /fort <0-3> (0 abierto, 1 empalizada, 2 pasillo, 3 doble cerco).');
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n || !ctx.setFort(n.l.id, f)) return ctx.reply('warn', 'La guarida más cercana no tiene variantes (campamento, aldea, maderero, cripta o aldea lagarto).');
      ctx.resetLair(n.l.id);
      const names = { campamento: ['abierto', 'con empalizada', 'con pasillo en la entrada', 'con doble cerco'], aldea: ['abierta', 'con empalizada', 'con muralla de piedra', 'con muralla y la casa del jefe cercada'], maderero: ['abierto', 'abierto', 'con empalizada', 'con empalizada'] };
      names.cripta = ['mausoleo', 'de nichos', 'cementerio con panteón', 'cementerio con panteón']; // G4b1 (con 3, la última: cryptPlan)
      names.palafito = ['en una laguna', 'en una isla', 'en la orilla', 'en la orilla']; // G4d2 (con 3, la última: stiltPlan)
      const st = LAIRS[n.l.kind].structure;
      ctx.reply('sys', `Guarida #${n.l.id}: ${st} ${names[st]?.[f] ?? `variante ${f}`}; se repuebla en un momento.`);
    },
  },
  comida: {
    role: 'admin', args: '', help: 'G3b2: la guarida más cercana come ya (sale una comida de la despensa; sin comida, siguen con hambre)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      ctx.reply('sys', ctx.lairMeal(n.l.id) ? `Guarida #${n.l.id}: la olla salió de la despensa; los que coman en el fogón a su hora se llenan.` : `Guarida #${n.l.id}: no hay comida en la despensa; siguen con hambre y, con hambre, uno sale a cazar.`);
    },
  },
  repoblar: {
    role: 'admin', args: '', help: 'la guarida vacía más cercana se repuebla ya (como si hubieran pasado los días)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      if (!ctx.rushLair(n.l.id)) return ctx.reply('warn', `La guarida #${n.l.id} no está vacía (usa /vaciar o /guarida).`);
      ctx.reply('sys', `Guarida #${n.l.id}: se repuebla en un momento.`);
    },
  },
  dormitar: {
    role: 'admin', args: '', help: 'los centinelas de la guarida más cercana se quedan dormidos en su puesto (los despiertan la alarma, un golpe o el relevo)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      const list = query(ctx.world, [Lair, Sentry]).filter((c) => Lair.id[c] === n.l.id);
      if (!list.length) return ctx.reply('warn', `No hay centinelas de la guarida #${n.l.id} en el mundo (acércate para que aparezcan).`);
      for (const c of list) { Lair.doze[c] = 1; Creature.nextThink[c] = 0; }
      ctx.reply('sys', `Guarida #${n.l.id}: ${list.length} centinelas se duermen.`);
    },
  },
  // Guaridas, G3a (#73): fosos.
  foso: {
    role: 'admin', args: '[n|s|e|o|ne|no|se|so] [estacas|telarana]', help: 'un foso (o una telaraña) oculto de nadie a 2 casillas en esa dirección (este si no se dice), para probar caer o enredarse, salir, verlo y desarmarlo',
    run: (ctx, args) => {
      const d = DIRS[args.find((a) => DIRS[a]) ?? 'e'], kind = args.includes('estacas') ? 'foso_estacas' : args.includes('telarana') ? 'telarana' : 'foso';
      const x = Position.x[ctx.eid] + 2 * d[0], y = Position.y[ctx.eid] + 2 * d[1];
      if (!TILES[tileAt(x, y)]?.walkable || ctx.world.pits.has(`${x},${y}`)) return ctx.reply('warn', 'Ahí no se puede: la casilla tiene que ser transitable y sin otro foso.');
      ctx.setPit(x, y, kind);
      const o = PITS[kind].fem ? 'a' : 'o';
      ctx.reply('sys', `${PITS[kind].fem ? 'Una' : 'Un'} ${PITS[kind].name} ocult${o} en ${x},${y} (CD ${PITS[kind].spot} para verl${o}). No l${o} ves: búscal${o} (e, E) o písal${o}.`);
    },
  },
  fosos: {
    role: 'mod', args: '', help: 'muestra los fosos ocultos a 20 casillas o menos (los descubres)',
    run: (ctx) => {
      const list = ctx.pitsNear(Position.x[ctx.eid], Position.y[ctx.eid], 20);
      for (const [x, y] of list) ctx.learnPit(Player.charId[ctx.eid], x, y);
      ctx.reply('sys', list.length ? `Fosos: ${list.map(([x, y, p]) => `${PITS[p.kind].name} en ${x},${y}${p.open ? ' (abierto)' : ''}${p.lair ? ` (guarida #${p.lair})` : ''}`).join('; ')}.` : 'No hay fosos a 20 casillas.');
    },
  },
  rearmar: {
    role: 'admin', args: '', help: 'los fosos de la guarida más cercana se rearman ya (se rearman solos cada día de juego)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      if (!lairPits(n.l).length) return ctx.reply('warn', `La guarida #${n.l.id} (${LAIRS[n.l.kind].name}) no tiene fosos.`);
      ctx.reply('sys', `Guarida #${n.l.id}: se arman ${ctx.lairTraps(n.l.id)} fosos (los que tienen a alguien o algo encima, no).`);
    },
  },
  vetas: {
    role: 'admin', args: '', help: 'las vetas y los árboles del plano de la guarida más cercana (minas y madereros) rebrotan ya (solos, cada día de juego)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      if (!lairVeinSpots(n.l).length) return ctx.reply('warn', `La guarida #${n.l.id} (${LAIRS[n.l.kind].name}) no tiene vetas ni árboles.`);
      ctx.reply('sys', `Guarida #${n.l.id}: rebrotan ${ctx.lairVeins(n.l.id)} vetas o árboles (los que tienen a alguien o algo encima, no).`);
    },
  },
  lamparas: {
    role: 'admin', args: '', help: 'G4a1: se encienden ya las lámparas de la aldea más cercana (las que faltan o están apagadas; solas, de noche)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      ctx.reply('sys', `Guarida #${n.l.id}: se encienden ${ctx.lairLights(n.l.id)} lámparas (las que siguen encendidas o perdieron su muro, no).`);
    },
  },
  vaciar: {
    role: 'admin', args: '', help: 'mata a todos los habitantes de la guarida más cercana que están en el mundo (prueba el tesoro y la guarida vacía)',
    run: (ctx) => {
      const n = ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]);
      if (!n) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      const list = [...query(ctx.world, [Lair])].filter((c) => Lair.id[c] === n.l.id);
      if (!list.length) return ctx.reply('warn', `Nadie de la guarida #${n.l.id} está en el mundo (acércate para que aparezcan).`);
      for (const c of list) ctx.slay(c);
      ctx.reply('sys', `Guarida #${n.l.id}: mueren ${list.length}. Si eran los últimos, queda vacía (/guaridas lo muestra; /repoblar la repuebla ya).`);
    },
  },
  // Issue #8: maniquí de práctica (no se mueve ni ataca, siempre hostil) del grado que acompaña tu nivel, junto a ti.
  maniqui: {
    role: 'mod', args: '[grado] [n]', help: `maniquí de práctica: quieto, hostil, no ataca (grados: ${DUMMY_GRADES.join(', ')}; nivel 1, 5, 10, 15, 20)`,
    run: (ctx, [grade = 'principiante', n]) => {
      const count = int(n, 1, 1, 10), kind = `maniqui_${grade}`;
      if (!DUMMY_GRADES.includes(grade) || count === null) return ctx.reply('warn', `Uso: /maniqui [${DUMMY_GRADES.join('|')}] [n 1-10]`);
      let made = 0;
      for (let i = 0; i < count; i++) {
        const pos = freeTileNear(ctx.world, Position.x[ctx.eid], Position.y[ctx.eid], 6);
        if (!pos) break;
        spawnCreature(ctx.world, kind, pos.x, pos.y);
        made++;
      }
      ctx.reply('sys', `Aparecen ${made} × ${CREATURES[kind].name}.`);
    },
  },
  // Percepción: oculta a las criaturas cercanas (nadie las vio) para probar inspeccionar (e) y leer la zona (E).
  ocultar: {
    role: 'admin', args: '[radio]', help: 'oculta a las criaturas a ≤ radio casillas (8; nadie las ve hasta descubrirlas con e, E o el sigilo; atacar las revela)',
    run: (ctx, [r]) => {
      const rad = int(r, 8, 1, 30);
      if (rad === null) return ctx.reply('warn', 'Uso: /ocultar [radio 1-30]');
      const x = Position.x[ctx.eid], y = Position.y[ctx.eid];
      const near = query(ctx.world, [Creature, Position]).filter((c) => Math.max(Math.abs(Position.x[c] - x), Math.abs(Position.y[c] - y)) <= rad && !Creature.owner[c]);
      for (const c of near) conceal(ctx.world, c);
      ctx.reply('sys', `Se ocultan ${near.length} criaturas.`);
    },
  },
  revelar: {
    role: 'admin', args: '[radio]', help: 'lo contrario de /ocultar: las criaturas a ≤ radio casillas (8) salen del sigilo y quedan a la vista',
    run: (ctx, [r]) => {
      const rad = int(r, 8, 1, 30);
      if (rad === null) return ctx.reply('warn', 'Uso: /revelar [radio 1-30]');
      const x = Position.x[ctx.eid], y = Position.y[ctx.eid];
      const near = query(ctx.world, [Creature, Position]).filter((c) => Math.max(Math.abs(Position.x[c] - x), Math.abs(Position.y[c] - y)) <= rad && !Creature.owner[c]);
      for (const c of near) unconceal(ctx.world, c);
      ctx.reply('sys', `Se muestran ${near.length} criaturas.`);
    },
  },
  // Vehículos, fase 4: enredar en una red a la criatura más cercana (indefensa: se la puede arrastrar con G).
  enredar: {
    role: 'admin', args: '[criatura]', help: 'enreda en una red a la criatura más cercana (a ≤ 8 casillas): queda indefensa y se la puede arrastrar (G)',
    run: (ctx, [kind]) => {
      if (kind && !Object.hasOwn(CREATURES, kind)) return ctx.reply('warn', 'Uso: /enredar [criatura].');
      const c = nearestAnimal(ctx, kind);
      if (c === undefined) return ctx.reply('warn', 'No hay ninguna criatura a 8 casillas o menos.');
      entangle(ctx.world, c, Date.now(), []);
      ctx.world.dirty.add(c); // se ve enredado
      ctx.reply('sys', `${label(ctx.world, c)} queda enredado en una red: G al lado para arrastrarlo.`);
    },
  },
  vehiculo: {
    role: 'admin', args: '[tipo]', help: `crea un vehículo a tu lado, tuyo (${Object.keys(VEHICLES).join(', ')}; por defecto carretilla)`,
    run: (ctx, [kind = 'carretilla']) => {
      if (!Object.hasOwn(VEHICLES, kind)) return ctx.reply('warn', `Uso: /vehiculo [${Object.keys(VEHICLES).join('|')}].`);
      const v = ctx.newVehicle(kind, Position.x[ctx.eid], Position.y[ctx.eid], Player.charId[ctx.eid]);
      ctx.reply(v ? 'sys' : 'warn', v ? `Aparece ${VEHICLES[kind].art} ${VEHICLES[kind].name} a tu lado: ${VEHICLES[kind].noPush ? '' : 'G para agarrar, '}o para abrir la carga${VEHICLES[kind].draft ? ', mirar → Enter para engancharle tu animal' : ''}${VEHICLES[kind].drive ? ' y para subir al pescante (la pieza de adelante)' : ''}${VEHICLES[kind].boat ? ' y para subir a bordo (rema quien va en la proa, con un remo empuñado: /give remo)' : ''}.` : 'No hay sitio libre cerca.');
    },
  },
  colocar: {
    role: 'admin', args: '<tile> [n|s|e|o|ne|no|se|so]', help: 'pone un tile en la casilla vecina (por defecto al este; lo construido queda a tu nombre): fogata, roble, roca, veta_de_hierro, carbonera, muro… (sin argumentos, la lista)',
    run: (ctx, [name, dir]) => {
      const id = tileId(name);
      if (!id) return ctx.reply('warn', `Uso: /colocar <tile> [dirección]. Tiles: ${Object.entries(TILES).map(([k, t]) => `${slug(t.name)} (${k})`).join(', ')}.`);
      const d = DIRS[dir ?? 'e'];
      if (!d) return ctx.reply('warn', `Dirección: ${Object.keys(DIRS).join(', ')}.`);
      const x = Position.x[ctx.eid] + d[0], y = Position.y[ctx.eid] + d[1];
      const r = ctx.placeTile(x, y, id);
      if (r) return ctx.reply('warn', r);
      ctx.reply('sys', `${TILES[id].name} en (${x}, ${y}).`);
    },
  },
  // Estructuras (arena): forzar el estado de lo construido de la casilla vecina para probar la demolición sin esperar.
  integridad: {
    role: 'admin', args: '<0-100> [n|s|e|o|ne|no|se|so]', help: 'fija la integridad (en %) de lo construido en la casilla vecina (por defecto al este)',
    run: (ctx, [v, dir]) => {
      const pct = int(v, undefined, 0, 100), d = DIRS[dir ?? 'e'];
      if (pct === null || !d) return ctx.reply('warn', `Uso: /integridad <0-100> [${Object.keys(DIRS).join('|')}].`);
      const x = Position.x[ctx.eid] + d[0], y = Position.y[ctx.eid] + d[1], t = TILES[tileAt(x, y)], max = maxHp(t);
      if (!max) return ctx.reply('warn', 'Ahí no hay nada construido.');
      const hp = Math.max(1, Math.round((max * pct) / 100)); // 0 % deja 1: el último golpe lo tira
      ctx.setIntegrity(x, y, hp >= max ? null : hp);
      ctx.reply('sys', `${t.name}: integridad ${hp}/${max} (${STAGES[stage(hp, max)]}).`);
    },
  },
  ajeno: {
    role: 'admin', args: '[n|s|e|o|ne|no|se|so]', help: 'hace que lo construido en la casilla vecina sea de otro (para demolerlo); no se guarda',
    run: (ctx, [dir]) => {
      const d = DIRS[dir ?? 'e'];
      if (!d) return ctx.reply('warn', `Dirección: ${Object.keys(DIRS).join(', ')}.`);
      const x = Position.x[ctx.eid] + d[0], y = Position.y[ctx.eid] + d[1], t = TILES[tileAt(x, y)];
      if (!maxHp(t)) return ctx.reply('warn', 'Ahí no hay nada construido.');
      ctx.world.builds.set(`${x},${y}`, 0); // cuenta 0: no existe (solo en memoria, la arena se borra al arrancar)
      ctx.reply('sys', `${t.name} en (${x}, ${y}) ahora es de otro: demuélelo con c.`);
    },
  },
  // Cerrajería (arena): poner o quitar la cerradura de la casilla vecina sin fabricarla, y llevarse una llave de la que ya está.
  cerradura: {
    role: 'admin', args: '<0-4> [n|s|e|o|ne|no|se|so]', help: 'pone una cerradura de ese nivel (0 la quita) en el cofre o la puerta vecina (por defecto al este) y te da su llave',
    run: (ctx, [v, dir]) => {
      const lvl = int(v, undefined, 0, 4), d = DIRS[dir ?? 'e'];
      if (lvl === null || !d) return ctx.reply('warn', `Uso: /cerradura <0-4> [${Object.keys(DIRS).join('|')}] (1 simple, 2 media, 3 buena, 4 excelente).`);
      const x = Position.x[ctx.eid] + d[0], y = Position.y[ctx.eid] + d[1], t = TILES[tileAt(x, y)];
      if (!t?.lock) return ctx.reply('warn', 'Ahí no hay un cofre ni una puerta.');
      ctx.setLock(x, y, lvl);
      ctx.reply('sys', lvl ? `${t.name} en (${x}, ${y}): cerradura de nivel ${lvl}; tienes su llave.` : `${t.name} en (${x}, ${y}): sin cerradura.`);
    },
  },
  llave: {
    role: 'admin', args: '[n|s|e|o|ne|no|se|so]', help: 'te da una llave de la cerradura de la casilla vecina (por defecto al este)',
    run: (ctx, [dir]) => {
      const d = DIRS[dir ?? 'e'];
      if (!d) return ctx.reply('warn', `Dirección: ${Object.keys(DIRS).join(', ')}.`);
      const x = Position.x[ctx.eid] + d[0], y = Position.y[ctx.eid] + d[1], l = ctx.world.locks.get(`${x},${y}`);
      if (!l) return ctx.reply('warn', 'Ahí no hay ninguna cerradura.');
      ctx.giveKey(l.code);
      ctx.reply('sys', `Tienes una llave nº ${l.code}.`);
    },
  },
  // Ciudad de arranque (hoja de ruta de la ciudad).
  ciudad: {
    role: 'admin', target: true, args: '', help: 'lleva a la ciudad de arranque (dentro del portón)',
    run: (ctx) => {
      const [at] = townSpots(gameMap.town, 'aparicion');
      if (!at) return ctx.reply('warn', 'Este mundo no tiene ciudad: corre npm run generate.');
      ctx.teleport(ctx.target, at.x, at.y);
      ctx.reply('sys', `${nameOf(ctx.target)} está en la ciudad.`);
    },
  },
  // Muerte y resurrección, fase 2: ermitas (world/hermitage.js).
  ermita: {
    role: 'admin', target: true, args: '[n]', help: 'lleva delante de la puerta de la ermita n (1, 2…; sin número, la más cercana) y lista cuántas hay',
    run: (ctx, [n]) => {
      const hs = gameMap.hermits;
      if (!hs.length) return ctx.reply('warn', 'Este mundo no tiene ermitas: corre npm run generate.');
      const px = Position.x[ctx.target], py = Position.y[ctx.target];
      const dist = (h) => Math.hypot(h.x + HERMIT_ALTAR.x - px, h.y + HERMIT_ALTAR.y - py);
      const k = n === undefined ? hs.indexOf(hs.reduce((a, b) => (dist(b) < dist(a) ? b : a))) : Math.trunc(Number(n)) - 1;
      if (!(k >= 0 && k < hs.length)) return ctx.reply('warn', `Hay ${hs.length} ermitas: /ermita 1 a /ermita ${hs.length}.`);
      const h = hs[k];
      ctx.teleport(ctx.target, h.x + 3, h.y + 5); // la casilla de afuera de la puerta (plano 7×5, puerta abajo al medio)
      const b = biomeAt(h.x + 3, h.y + 5);
      ctx.reply('sys', `${nameOf(ctx.target)} está en la ermita ${k + 1} de ${hs.length} (${h.x + 3}, ${h.y + 5}, ${b === null ? 'arena' : BIOME_NAMES[b] ?? '?'}).`);
    },
  },
  // Ciudad, fase 4: guardia y justicia.
  auxilio: {
    role: 'jugador', args: '', help: 'pide auxilio a la guardia (igual que la tecla A): si alguien te robó o te atacó hace poco en la ciudad, lo buscan',
    run: (ctx) => ctx.auxilio(),
  },
  carcel: {
    role: 'admin', target: true, args: '[días]', help: 'a la cárcel por esos días de juego (por defecto 1 = 2 h; 0,01 = poco más de un minuto)',
    run: (ctx, [d]) => {
      const days = d === undefined ? 1 : Number(String(d).replace(',', '.'));
      if (!gameMap.town || !(days > 0 && days <= 30)) return ctx.reply('warn', 'Uso: /carcel [días 0,01-30] [@jugador] (hace falta la ciudad).');
      if (!ctx.jail(ctx.target, Math.round(days * DAY_MS))) return ctx.reply('warn', 'No hay celda libre.');
      ctx.reply('sys', `${nameOf(ctx.target)} va a la cárcel por ${days} día(s) de juego.`);
      notify(ctx, `${nameOf(ctx.eid)} te manda a la cárcel.`);
    },
  },
  liberar: {
    role: 'admin', target: true, args: '', help: 'saca de la cárcel (a la calle del portón) y deja de ser buscado',
    run: (ctx) => {
      const freed = ctx.freeJail(ctx.target), unwanted = ctx.wantFor(ctx.target, null);
      ctx.reply('sys', freed || unwanted ? `${nameOf(ctx.target)} queda libre${unwanted ? ' y ya no lo buscan' : ''}.` : `${nameOf(ctx.target)} no estaba preso ni buscado.`);
    },
  },
  delito: {
    role: 'admin', target: true, args: '<robo|agresion|asesinato|vandalismo>', help: 'hace que la guardia busque al jugador por ese crimen (robo y agresión: cárcel; asesinato y vandalismo: muerte)',
    run: (ctx, [c]) => {
      if (!['robo', 'agresion', 'asesinato', 'vandalismo'].includes(c ?? '')) return ctx.reply('warn', 'Uso: /delito <robo|agresion|asesinato|vandalismo> [@jugador].');
      ctx.reply('sys', ctx.wantFor(ctx.target, c) ? `La guardia busca a ${nameOf(ctx.target)} por ${c}.` : 'Ya lo buscaban por eso o algo peor.');
    },
  },
  guardia: {
    role: 'admin', args: '', help: 'hace aparecer un guardia junto a ti (no reaparece si muere; su puesto es donde aparece)',
    run: (ctx) => {
      const pos = freeTileNear(ctx.world, Position.x[ctx.eid], Position.y[ctx.eid], 4);
      if (!pos) return ctx.reply('warn', 'No hay sitio.');
      spawnCreature(ctx.world, 'guardia', pos.x, pos.y);
      ctx.reply('sys', 'Aparece un guardia.');
    },
  },
  reponer: {
    role: 'admin', args: '', help: 'lo que la ciudad hace sola cada día de juego: aparece el vendedor (o el cazador y su perro) que falta o murió',
    run: (ctx) => {
      if (!gameMap.town) return ctx.reply('warn', 'Este mundo no tiene ciudad.');
      ctx.reply('sys', `Aparecen ${ctx.townDay()} de la gente de la ciudad.`);
    },
  },
  // Vida de los NPC, fase 4: el cazador.
  cazar: {
    role: 'admin', args: '', help: 'manda al cazador a cazar ya, aunque a la taberna no le falte comida (hasta llenar las alforjas de su perro)',
    run: (ctx) => {
      const who = ctx.forceHunt();
      ctx.reply(who ? 'sys' : 'warn', who ? `${who} sale de caza.` : 'No hay cazador (/reponer).');
    },
  },
  alforjas: {
    role: 'admin', args: '', help: 'lo que lleva el cazador en las alforjas de su perro, su bolsa y qué piensa hacer',
    run: (ctx) => {
      const h = ctx.hunterLoad();
      if (!h) return ctx.reply('warn', 'No hay cazador (/reponer).');
      const bag = h.bag.map((i) => itemName(i.base, i.qty)).join(', ') || 'nada';
      ctx.reply('sys', `${h.name}: ${h.dog ? `alforjas de ${h.dog}` : 'sin perro'}: ${bag}. Bolsa: ${money(h.purse)}. Ahora: ${h.plan}.`);
    },
  },
  // Vida de los NPC, fase 3: el cofre de un vendedor (stock y materia prima) y volver a darle el material inicial.
  stock: {
    role: 'admin', args: '<vendedor>', help: 'lista lo que hay en el cofre de un vendedor (lo que vende, su materia prima y su bolsa)',
    run: (ctx, [kind]) => {
      const list = Object.hasOwn(CREATURES, kind ?? '') && CREATURES[kind].vendor ? ctx.vendorStock(kind) : null;
      if (!list) return ctx.reply('warn', 'Uso: /stock <vendedor> (herrero, carpintero, curtidor, tabernero, buhonero, alguacil).');
      const coins = list.filter((i) => ITEMS[i.base].coin).reduce((t, i) => t + ITEMS[i.base].coin * i.qty, 0);
      const rest = list.filter((i) => !ITEMS[i.base].coin).map((i) => itemName(i.base, i.qty));
      ctx.reply('sys', `Cofre del ${kind}: ${rest.join(', ') || 'vacío'}. Bolsa: ${money(coins)}.`);
    },
  },
  materiales: {
    role: 'admin', args: '<vendedor>', help: 'le vuelve a poner en el cofre su material inicial (lo de una semana) para ver la producción',
    run: (ctx, [kind]) => {
      if (!Object.hasOwn(CREATURES, kind ?? '') || !ctx.addStarting(kind)) return ctx.reply('warn', 'Uso: /materiales <herrero|carpintero|curtidor>.');
      ctx.reply('sys', `El ${kind} recibe su material inicial.`);
    },
  },
  // Inicio rápido (#118): apagar ya las fogatas y hogares cercanos (arden 30 min y 1 h).
  apagar: {
    role: 'admin', args: '', help: 'apaga ya las fogatas y los hogares rústicos a 5 casillas (la fogata queda en ceniza, el hogar apagado)',
    run: (ctx) => ctx.reply('sys', `Fuegos apagados: ${ctx.quench(5)}.`),
  },
  // Inicio rápido (#115): las herramientas iniciales otra vez (lo que se pone una sola vez por mundo).
  surtir: {
    role: 'admin', args: '[vendedor]', help: 'le vuelve a poner al vendedor (o a todos) sus herramientas iniciales, ya hechas, hasta llenar el cofre',
    run: (ctx, [kind]) => {
      const all = Object.keys(CREATURES).filter((k) => CREATURES[k].vendor && CREATURES[k].npc);
      if (kind && !all.includes(kind)) return ctx.reply('warn', `Uso: /surtir [${all.join('|')}].`);
      const done = (kind ? [kind] : all).map((k) => `${k} ${ctx.addTools(k)}`);
      ctx.reply('sys', `Herramientas puestas: ${done.join(', ')}.`);
    },
  },
  // Vida de los NPC: el sueldo semanal del ayuntamiento, ya (lo que pasa solo cada semana de juego).
  sueldo: {
    role: 'admin', args: '', help: 'paga ya el sueldo semanal del ayuntamiento a los vendedores y al garito (por los guardias)',
    run: (ctx) => {
      if (!gameMap.town) return ctx.reply('warn', 'Este mundo no tiene ciudad.');
      ctx.reply('sys', `Sueldo pagado: ${money(ctx.payroll())} en total. La próxima paga, en una semana de juego.`);
    },
  },
  reparar_ciudad: {
    role: 'admin', args: '', help: 'repara ya la ciudad y las ermitas (lo que hacen solas cada día de juego): lo dañado y lo demolido',
    run: (ctx) => {
      if (!gameMap.town && !gameMap.hermits.length) return ctx.reply('warn', 'Este mundo no tiene ciudad.');
      ctx.reply('sys', `Ciudad y ermitas reparadas: ${ctx.repairTown()} casillas.`);
    },
  },
  // Supervivencia, fase 1: la fiebre (comer crudo) sin esperar días de juego: contagiarla (incuba 1d3 días), adelantar la
  // próxima salvación diaria (llega en ≤ 1 s, toxinSystem) o curarla. Lo perdido (Des, Con) no se toca: se recupera solo.
  enfermedad: {
    role: 'admin', target: true, args: '<contagiar|avanzar|curar>', help: 'fiebre de la mugre: contagiarla, adelantar su próxima salvación diaria (2 seguidas curan) o curarla',
    run: (ctx, [what]) => {
      const s = Actor.stats[ctx.target], t = TRAITS.fiebre;
      if (hasComponent(ctx.world, ctx.target, Ghost)) return ctx.reply('warn', 'Un fantasma no enferma.');
      if (what === 'contagiar') {
        const days = roll(t.incubation);
        s.disease = { key: 'fiebre', next: Date.now() + days * DAY_MS, streak: 0 };
        ctx.reply('sys', `Contagiado de ${t.name}${whom(ctx)}: incuba ${days} día${days === 1 ? '' : 's'} de juego (/enfermedad avanzar para no esperar).`);
      } else if (what === 'avanzar') {
        if (!s.disease) return ctx.reply('warn', 'No está enfermo.');
        s.disease.next = 0;
        ctx.reply('sys', `La próxima salvación contra ${TRAITS[s.disease.key].name}${whom(ctx)} es ya (lleva ${s.disease.streak} de ${TRAITS[s.disease.key].cure} seguidas).`);
      } else if (what === 'curar') {
        if (!s.disease) return ctx.reply('warn', 'No está enfermo.');
        s.disease = null;
        ctx.reply('sys', `Curado${whom(ctx)}.`);
      } else return ctx.reply('warn', 'Uso: /enfermedad <contagiar|avanzar|curar> [@jugador].');
      ctx.world.dirtySelf.add(ctx.target);
      ctx.world.dirty.add(ctx.target);
    },
  },
  // Supervivencia y agricultura, fase 5: terminar de fermentar la cerveza sin esperar dos días.
  fermentar: {
    role: 'admin', target: true, args: '[@jugador]', help: 'los barriles que fermentan a 10 casillas o menos quedan con su cerveza, hidromiel, veneno o antídoto en unos 10 s',
    run: (ctx) => {
      const n = ctx.brewNow(Position.x[ctx.target], Position.y[ctx.target], 10);
      ctx.reply('sys', n ? `${n} barril${n === 1 ? '' : 'es'} fermentando: en unos segundos tendrá${n === 1 ? '' : 'n'} su bebida.` : 'No hay barriles fermentando a 10 casillas.');
    },
  },
  // Día y noche, fase 1: poner el reloj de todo el mundo a una hora (sin esperar las 2 h del día de juego).
  hora: {
    role: 'admin', args: '[0-23]', help: 'pone el reloj de todo el mundo a esa hora (noche de 21 a 5); sin número, dice la hora',
    run: (ctx, [h]) => {
      if (h === undefined) {
        const now = hourOf(Date.now(), ctx.world.clockShift);
        return ctx.reply('sys', `Son las ${clockText(now)} (${phaseOf(now)}).`);
      }
      const hour = int(h, 0, 0, 23);
      if (hour === null) return ctx.reply('warn', 'Uso: /hora [0-23].');
      ctx.setClock(shiftTo(Date.now(), hour));
      ctx.reply('sys', `Reloj: son las ${clockText(hour)} (${phaseOf(hour)}) en todo el mundo.`);
    },
  },
  // Día y noche, fase 3: probar que la luz se apaga sin esperar horas.
  combustible: {
    role: 'admin', target: true, args: '<minutos> [@jugador]', help: 'fija los minutos de juego de combustible de la antorcha o lámpara empuñada (cada 10 s gasta 2; 0 = apagada)',
    run: (ctx, [m]) => {
      const min = int(m, undefined, 0, 480);
      if (min === null) return ctx.reply('warn', 'Uso: /combustible <0-480> [@jugador].');
      const name = ctx.setLightFuel(ctx.target, min);
      ctx.reply(name ? 'sys' : 'warn', name ? `${name}: ${min} min de combustible${whom(ctx)}.` : 'No empuña ninguna antorcha ni lámpara.');
    },
  },
  // Supervivencia y agricultura, fase 4: forzar el clima en todo el mundo (sin esperar el cambio de ¼ de día).
  clima: {
    role: 'admin', args: '<despejado|lluvia|nieve|auto> [minutos]', help: 'fija el clima en todo el mundo por esos minutos (por defecto 30: un cuarto de día); auto vuelve al de cada región',
    run: (ctx, [kind, m]) => {
      if (kind === 'auto') {
        ctx.world.weatherForce = null;
        return ctx.reply('sys', 'El clima vuelve a ser el de cada región.');
      }
      const min = int(m, 30, 1, 600);
      if (!['despejado', 'lluvia', 'nieve'].includes(kind) || min === null) return ctx.reply('warn', 'Uso: /clima <despejado|lluvia|nieve|auto> [minutos].');
      ctx.world.weatherForce = { kind, until: Date.now() + min * 60_000, n: (ctx.world.weatherN = (ctx.world.weatherN ?? 0) + 1) };
      ctx.reply('sys', `Clima: ${kind} en todo el mundo por ${min} min (la lluvia y la helada llegan a los cultivos y fogatas en unos 10 s).`);
    },
  },
  // Supervivencia y agricultura, fase 3: hacer crecer lo sembrado sin esperar días.
  crecer: {
    role: 'admin', target: true, args: '[días] [cuidado] [@jugador]', help: 'los cultivos a 10 casillas o menos crecen esos días de juego (por defecto 1; 0 = solo regarlos) y quedan regados un día; cuidado 0-3 fija sus cuidados (bonificador a la cosecha)',
    run: (ctx, [d, k]) => {
      const days = int(d, 1, 0, 30), care = k === undefined ? undefined : int(k, 0, 0, 3);
      if (days === null || care === null) return ctx.reply('warn', 'Uso: /crecer [días 0-30] [cuidado 0-3] [@jugador].');
      const n = ctx.growCrops(Position.x[ctx.target], Position.y[ctx.target], 10, days, care);
      ctx.reply('sys', n ? `${n} cultivo${n === 1 ? '' : 's'} crece${n === 1 ? '' : 'n'} ${days} día${days === 1 ? '' : 's'} de juego y queda${n === 1 ? '' : 'n'} regado${n === 1 ? '' : 's'}.` : 'No hay nada sembrado a 10 casillas.');
    },
  },
  // Grados, fase 5.2b: probar las trampas (nasa, red, lazo) sin esperar.
  trampas: {
    role: 'admin', target: true, args: '[minutos] [@jugador]', help: 'las trampas tendidas a 10 casillas o menos llevan esos minutos más tendidas (por defecto 60) y su presa intenta soltarse ya: revísalas con c',
    run: (ctx, [m]) => {
      const min = int(m, 60, 1, 1440);
      if (min === null) return ctx.reply('warn', 'Uso: /trampas [minutos 1-1440] [@jugador].');
      const n = ctx.ageTraps(Position.x[ctx.target], Position.y[ctx.target], 10, min);
      ctx.reply('sys', n ? `${n} trampa${n === 1 ? '' : 's'}: ${min} min más tendida${n === 1 ? '' : 's'}.` : 'No hay trampas tendidas a 10 casillas.');
    },
  },
  // Grados, fase 5.2b: el vínculo de una mascota (días; con los de su grado queda domesticada y ya no se asilvestra).
  vinculo: {
    role: 'admin', args: '<días> [criatura]', help: 'fija los días de vínculo de tu mascota más cercana (con los de su grado queda domesticada: novato 3, aprendiz 5, experto 7, maestro 10)',
    run: (ctx, [n, kind]) => {
      const days = int(n, undefined, 0, 30);
      if (days === null || (kind && !Object.hasOwn(CREATURES, kind))) return ctx.reply('warn', 'Uso: /vinculo <días 0-30> [criatura].');
      const me = ctx.eid, d = (e) => Math.max(Math.abs(Position.x[e] - Position.x[me]), Math.abs(Position.y[e] - Position.y[me]));
      const c = query(ctx.world, [Creature, Position]).filter((e) => Creature.owner[e] === Player.charId[me] && (!kind || Creature.kind[e] === kind) && d(e) <= 8)
        .sort((a, b) => d(a) - d(b))[0];
      if (c === undefined) return ctx.reply('warn', 'No tienes ninguna mascota a 8 casillas o menos.');
      Creature.bond[c] = days;
      ctx.world.dirty.add(c);
      ctx.world.dirtySelf.add(ctx.eid);
      ctx.emit([{ type: 'tameSet', a: ctx.eid, b: c, private: true }]); // guarda la fila de la mascota
      ctx.reply('sys', `${CREATURES[Creature.kind[c]].name}: ${days} día${days === 1 ? '' : 's'} de vínculo.`);
    },
  },
  // Supervivencia, fase 1: la sed de un jugador (la del hambre, en /hambre con un solo número).
  sed: {
    role: 'admin', target: true, args: '<0-100>', help: 'fija la sed (50 con sed; desde 80 deshidratado: la primera tirada de Con ya, después cada 5 min)',
    run: (ctx, [v]) => needCmd(ctx, 'thirst', v),
  },
  pg: { // G4d3: probar lo que solo va por personas heridas (el cocodrilo caza a quien tiene menos de la mitad de sus PG)
    role: 'admin', target: true, args: '<n> [@jugador]', help: 'fija los PG de un jugador (1 a su máximo): los depredadores que cazan personas van por quien tiene menos de la mitad',
    run: (ctx, [v]) => {
      const s = Actor.stats[ctx.target], n = int(v, undefined, 1, hpMax(s));
      if (n === null) return ctx.reply('warn', `Uso: /pg <1-${hpMax(s)}> [@jugador].`);
      s.hp = n;
      ctx.world.dirtySelf.add(ctx.target);
      ctx.reply('sys', `PG = ${n}/${hpMax(s)}${whom(ctx)}.`);
    },
  },
  hambre: {
    role: 'admin', target: true, args: '<0-100> [@jugador] | <criatura|todas|guarida> <0-100>',
    help: 'fija el hambre de un jugador (50 con hambre; desde 80 famélico: la primera tirada de Con ya, después cada 5 min) o de las criaturas (desde 50 los depredadores cazan; `guarida`: los de la guarida más cercana, desde 50 sale uno a cazar si no hay despensa)',
    run: (ctx, [kind, v]) => {
      if (v === undefined) return needCmd(ctx, 'hunger', kind); // supervivencia, fase 1: la de un jugador
      const value = int(v, undefined, 0, 100);
      if ((!['todas', 'guarida'].includes(kind) && !Object.hasOwn(CREATURES, kind ?? '')) || value === null) return ctx.reply('warn', 'Uso: /hambre <0-100> [@jugador] o /hambre <criatura|todas|guarida> <0-100>.');
      const lair = kind === 'guarida' && ctx.nearestLair(Position.x[ctx.eid], Position.y[ctx.eid]); // G3b2
      if (kind === 'guarida' && !lair) return ctx.reply('warn', 'No hay guaridas en este mundo.');
      let n = 0;
      for (const c of query(ctx.world, [Creature])) {
        if (lair ? !hasComponent(ctx.world, c, Lair) || Lair.id[c] !== lair.l.id : kind !== 'todas' && Creature.kind[c] !== kind) continue;
        Creature.hunger[c] = value;
        Creature.nextThink[c] = 0;
        n++;
      }
      ctx.reply('sys', `Hambre = ${value} para ${n} criatura${n === 1 ? '' : 's'}.`);
    },
  },
  // G4c (#121): las redes del día de los que arrojan red (rasgo `lanzared`: el ettercap y la araña tejedora), para probar sin esperar al día siguiente.
  redes: {
    role: 'admin', args: '[0-99]',
    help: 'deja n redes (8 por defecto) para hoy a las criaturas que arrojan red (el ettercap, la araña); 0 = sin redes',
    run: (ctx, [v]) => {
      const value = v === undefined ? TRAITS.lanzared.uses : int(v, undefined, 0, 99);
      if (value === null) return ctx.reply('warn', 'Uso: /redes [0-99].');
      let n = 0;
      for (const c of query(ctx.world, [Creature])) {
        if (!CREATURES[Creature.kind[c]].traits?.includes('lanzared')) continue;
        netsLeft(ctx.world, c, Date.now(), value);
        Creature.nextThink[c] = 0;
        n++;
      }
      ctx.reply('sys', `Redes = ${value} para ${n} criatura${n === 1 ? '' : 's'}.`);
    },
  },
  capullo: {
    role: 'admin', target: true, args: '',
    help: 'G4c (#110): te envuelve en un capullo (o a @jugador) ya; su dueño es la araña o el ettercap más cercano a ≤ 10 (se te come a su hora de comida; sin ninguno, sin plazo)',
    run: (ctx) => {
      const events = [];
      recocoon(ctx.world, ctx.target, Date.now(), events, true);
      ctx.emit(events);
    },
  },
  // Vida de los NPC, fase 2: otro nombre para la gente de la ciudad (lo que pasa cuando uno muere y aparece otro; solo en
  // memoria: al reiniciar vuelve el nombre de su puesto).
  // Vida de los NPC, fase 5: diálogos sin esperar un día de juego.
  saludos: {
    role: 'admin', args: '', help: 'la gente de la ciudad olvida a quién saludó hoy: te vuelve a saludar al acercarte',
    run: (ctx) => {
      ctx.world.greeted = new Map();
      ctx.reply('sys', 'La gente de la ciudad te volverá a saludar.');
    },
  },
  decir: {
    role: 'admin', args: '<criatura> <texto>', help: 'la criatura más cercana de ese tipo (a ≤ 8) dice el texto: globo sobre el mapa y log',
    run: (ctx, [kind, ...words]) => {
      const c = Object.hasOwn(CREATURES, kind ?? '') && words.length ? nearestAnimal(ctx, kind) : undefined;
      if (c === undefined) return ctx.reply('warn', 'Uso: /decir <criatura> <texto> (una a ≤ 8 casillas).');
      ctx.emit([{ type: 'say', a: c, aName: label(ctx.world, c), text: words.join(' ').slice(0, 120) }]);
    },
  },
  // Vida de los NPC, fase 6: el bardo.
  cantar: {
    role: 'admin', args: '', help: 'el bardo canta ya (un rumor, una pista del mundo o una canción), aunque no haya pasado su rato',
    run: (ctx) => {
      const n = query(ctx.world, [Bard]).map((c) => (Bard.force[c] = true)).length;
      ctx.reply(n ? 'sys' : 'warn', n ? 'El bardo afina el laúd…' : 'No hay bardo junto al hogar (/reponer y espera a que llegue).');
    },
  },
  rumor: {
    role: 'admin', args: '<texto>', help: 'agrega un hecho a lo que el bardo cuenta (lo canta la mitad de las veces durante un día de juego)',
    run: (ctx, words) => {
      if (!words.length) return ctx.reply('warn', 'Uso: /rumor <texto>.');
      ctx.addRumor(words.join(' ').slice(0, 160));
      ctx.reply('sys', 'El rumor corre por la taberna.');
    },
  },
  renombrar_npc: {
    role: 'admin', args: '<criatura>', help: 'le sortea otro nombre (y sexo) a los NPC de ese tipo, como si hubiera aparecido otro',
    run: (ctx, [kind]) => {
      if (!Object.hasOwn(CREATURES, kind ?? '') || !CREATURES[kind].npc) return ctx.reply('warn', 'Uso: /renombrar_npc <criatura de la ciudad> (herrero, guardia…).');
      const names = [];
      for (const c of query(ctx.world, [Creature])) {
        if (Creature.kind[c] !== kind) continue;
        const who = personFor(String(Math.random()));
        Creature.sex[c] = who.sex;
        setNick(ctx.world, c, who.name);
        names.push(Look.name[c]);
      }
      ctx.reply('sys', names.length ? `Ahora: ${names.join(', ')}.` : `No hay ningún ${kind} en el mundo.`);
    },
  },
  // Vida de los NPC, fase 1: agotamiento de las criaturas (desde 50 los vendedores se van a dormir a la taberna).
  fatiga_npc: {
    role: 'admin', args: '<criatura|todas> <0-100>', help: 'fija el agotamiento de las criaturas (50 fatigado: los vendedores van a dormir a la taberna)',
    run: (ctx, [kind, v]) => {
      const value = int(v, undefined, 0, 100);
      if ((kind !== 'todas' && !Object.hasOwn(CREATURES, kind ?? '')) || value === null) return ctx.reply('warn', 'Uso: /fatiga_npc <criatura|todas> <0-100>.');
      const events = [];
      let n = 0;
      for (const c of query(ctx.world, [Creature])) {
        if (kind !== 'todas' && Creature.kind[c] !== kind) continue;
        setFatigue(ctx.world, c, value, events);
        Creature.nextThink[c] = 0;
        n++;
      }
      ctx.emit(events);
      ctx.reply('sys', `Agotamiento = ${value} para ${n} criatura${n === 1 ? '' : 's'}.`);
    },
  },
  // Mascotas: confianza (salvaje) o lealtad (mascota) del animal vivo más cercano a ≤ 8 casillas (de esa especie, si se da).
  confianza: {
    role: 'admin', args: '<0-100> [criatura]', help: 'fija la confianza del animal más cercano (o la lealtad, si es mascota); 100 a uno salvaje lo hace tuyo, 0 a una mascota la asilvestra',
    run: (ctx, [v, kind]) => tameCmd(ctx, int(v, undefined, 0, 100), kind, 'Uso: /confianza <0-100> [criatura].'),
  },
  domar: {
    role: 'admin', args: '[criatura]', help: 'domestica al animal más cercano (como /confianza 100): pasa a ser tuyo sin mirar el límite',
    run: (ctx, [kind]) => tameCmd(ctx, 100, kind, 'Uso: /domar [criatura].'),
  },
  sexo: {
    role: 'admin', args: '<m|h> [criatura]', help: 'fija el sexo (macho/hembra) del animal más cercano, para probar la crianza',
    run: (ctx, [sx, kind]) => {
      if (!['m', 'h'].includes(sx) || (kind && !Object.hasOwn(CREATURES, kind))) return ctx.reply('warn', 'Uso: /sexo <m|h> [criatura].');
      const c = nearestAnimal(ctx, kind);
      if (c === undefined) return ctx.reply('warn', `No hay ${kind ? CREATURES[kind].name : 'ningún animal'} a 8 casillas o menos.`);
      Creature.sex[c] = sx;
      ctx.world.dirty.add(c);
      if (Creature.owner[c]) ctx.emit([{ type: 'tameSet', a: ctx.eid, b: c, private: true }]); // guarda la fila de la mascota
      ctx.reply('sys', `${CREATURES[Creature.kind[c]].name}: ${sx === 'h' ? 'hembra' : 'macho'}.`);
    },
  },
  // Dotes, D4: la lealtad baja por días de juego con hambre (Lealtad: a la mitad). Junto con /hambre <criatura> 100, se ve ya.
  diasmascota: {
    role: 'admin', args: '<días> [criatura]', help: 'pasa esos días de juego (1 a 30) de hambre y lealtad a tu mascota más cercana (con hambre pierde lealtad; sin hambre, gana vínculo)',
    run: (ctx, [n, kind]) => {
      const days = int(n, undefined, 1, 30);
      if (days === null || (kind && !Object.hasOwn(CREATURES, kind))) return ctx.reply('warn', 'Uso: /diasmascota <1-30> [criatura].');
      const me = ctx.eid, d = (c) => Math.max(Math.abs(Position.x[c] - Position.x[me]), Math.abs(Position.y[c] - Position.y[me]));
      const c = query(ctx.world, [Creature, Position]).filter((e) => Creature.owner[e] === Player.charId[me] && (!kind || Creature.kind[e] === kind))
        .sort((a, b) => d(a) - d(b))[0];
      if (c === undefined) return ctx.reply('warn', 'No tienes ninguna mascota en el mundo (usa /domar).');
      const before = Creature.tame[c];
      const events = petDays(ctx.world, me, c, days);
      if (Creature.owner[c] === Player.charId[me]) events.push({ type: 'tameSet', a: me, b: c, private: true }); // guarda la fila (si no se asilvestró)
      ctx.emit(events);
      ctx.reply('sys', `${CREATURES[Creature.kind[c]].name}: ${days} día${days === 1 ? '' : 's'}; lealtad ${Math.round(before)} → ${Math.max(0, Math.round(Creature.tame[c]))}.`);
    },
  },
  truco: {
    role: 'admin', args: '<truco|todos> [no] [criatura]', help: `enseña al instante un truco (${Object.keys(TRICKS).join(', ')}) o todos los que puede aprender a tu mascota más cercana; con "no", lo olvida`,
    run: (ctx, args) => {
      const forget = args.includes('no'), [trick, kind] = args.filter((a) => a !== 'no');
      if ((trick !== 'todos' && !Object.hasOwn(TRICKS, trick ?? '')) || (kind && !Object.hasOwn(CREATURES, kind))) {
        return ctx.reply('warn', `Uso: /truco <${Object.keys(TRICKS).join('|')}|todos> [no] [criatura].`);
      }
      const me = ctx.eid, d = (c) => Math.max(Math.abs(Position.x[c] - Position.x[me]), Math.abs(Position.y[c] - Position.y[me]));
      const c = query(ctx.world, [Creature, Position]).filter((e) => Creature.owner[e] === Player.charId[me] && (!kind || Creature.kind[e] === kind))
        .sort((a, b) => d(a) - d(b))[0];
      if (c === undefined) return ctx.reply('warn', 'No tienes ninguna mascota en el mundo (usa /domar).');
      const keys = setTricks(ctx.world, c, trick, !forget);
      ctx.emit([{ type: 'tameSet', a: me, b: c, private: true }]); // guarda la fila
      ctx.world.dirtySelf.add(me);
      ctx.reply('sys', `${CREATURES[Creature.kind[c]].name}: ${forget ? 'olvida' : 'aprende'} ${keys.map((k) => TRICKS[k].name).join(', ') || 'nada (no puede aprender esos trucos)'}.`);
    },
  },
  reset: {
    role: 'admin', args: '[radio]', help: 'borra criaturas y objetos del suelo a ese radio de ti (por defecto 30 m; en la arena, toda)',
    run: (ctx, [r]) => {
      const radius = int(r, ctx.arena ? 10_000 : 30, 1, 10_000);
      if (radius === null) return ctx.reply('warn', 'Uso: /reset [radio 1-10000].');
      const x = Position.x[ctx.eid], y = Position.y[ctx.eid];
      const near = (e) => Math.max(Math.abs(Position.x[e] - x), Math.abs(Position.y[e] - y)) <= radius;
      let n = 0;
      for (const e of [...query(ctx.world, [Creature]), ...query(ctx.world, [Pile])]) {
        if (!near(e)) continue;
        if (hasComponent(ctx.world, e, Pile)) ctx.deleteItems(Pile.items[e].map((i) => i.id));
        ctx.despawn(e);
        n++;
      }
      ctx.reply('sys', `Borradas ${n} criaturas y montones a ${radius} m.`);
    },
  },
  rol: {
    role: 'admin', args: '<personaje|usuario> <jugador|mod|admin>', help: 'cambia el rol de una cuenta (por un personaje suyo o su usuario; conectada o no)',
    run: (ctx, [user, role]) => {
      if (!user || !Object.hasOwn(ROLES, role ?? '')) return ctx.reply('warn', 'Uso: /rol <personaje|usuario> <jugador|mod|admin>.');
      ctx.reply(...ctx.setRole(user, role));
    },
  },
};

// Ejecuta `/nombre args…` con los permisos del autor (ctx.role). Los `@jugador` eligen el objetivo.
export function runCommand(ctx, text) {
  const words = text.slice(1).trim().split(/\s+/).filter(Boolean);
  const name = (words.shift() ?? '').toLowerCase();
  const level = ROLES[ctx.role] ?? 0;
  const cmd = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
  if (!cmd) return ctx.reply('warn', `Comando desconocido: /${name}. Prueba /ayuda.`);
  if (level < ROLES[cmd.role]) return ctx.reply('warn', `/${name} es solo para ${cmd.role === 'admin' ? 'administradores' : 'moderadores'}.`);
  const at = words.filter((w) => w.startsWith('@')), args = words.filter((w) => !w.startsWith('@'));
  let target = ctx.eid;
  if (at.length) {
    if (!cmd.target || at.length > 1) return ctx.reply('warn', `/${name} ${cmd.target ? 'acepta un solo @jugador' : 'no acepta @jugador'}.`);
    target = ctx.findPlayer(at[0].slice(1));
    if (target === undefined) return ctx.reply('warn', `${at[0].slice(1)} no está conectado.`);
    if (target !== ctx.eid && !ctx.arena && ROLES[Player.role[target]] >= level) {
      return ctx.reply('warn', 'No puedes usar comandos sobre alguien de tu mismo rol o superior.');
    }
  }
  cmd.run({ ...ctx, target }, args);
}
