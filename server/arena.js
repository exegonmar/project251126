// Comandos de prueba de la arena (`npm run arena`): se escriben en el chat empezando con `/`.
// Solo existen con ARENA=1 (game.js no los llama en el mundo normal).
// Para agregar un comando basta una entrada en COMMANDS: { args, help, run(ctx, args) }.
//
// ctx (lo arma game.js): { world, eid, reply(kind, text), emit(events), despawn(eid), giveItem(base) }
import { query, hasComponent } from 'bitecs';
import { Position, Actor, Creature, Pile, Ghost } from './ecs/components.js';
import { spawnCreature, freeTileNear, heal, revive, grantXp } from './ecs/systems.js';
import { CREATURES } from './rules/creatures.js';
import { ITEMS, itemName } from './rules/items.js';
import { ABILITIES, setAbility } from './rules/dnd.js';
import { COMPETENCES, SKILLS, TALENTS } from './rules/progression.js';
import { deleteGroundItems } from './db.js';

const int = (v, def, min, max) => {
  const n = v === undefined ? def : Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

export const COMMANDS = {
  ayuda: {
    args: '', help: 'lista los comandos',
    run: (ctx) => {
      for (const [name, c] of Object.entries(COMMANDS)) ctx.reply('sys', `/${name}${c.args ? ' ' + c.args : ''}: ${c.help}`);
    },
  },
  lista: {
    args: '', help: 'criaturas y objetos disponibles',
    run: (ctx) => {
      ctx.reply('sys', `Criaturas: ${Object.keys(CREATURES).join(', ')}`);
      ctx.reply('sys', `Objetos: ${Object.keys(ITEMS).join(', ')}`);
    },
  },
  spawn: {
    args: '<criatura> [n] [distancia]', help: 'hace aparecer criaturas (máx. 20); con distancia, a esas casillas en una dirección al azar',
    run: (ctx, [kind, n, d]) => {
      const count = int(n, 1, 1, 20), far = int(d, 0, 0, 40);
      if (!Object.hasOwn(CREATURES, kind ?? '') || count === null || far === null) return ctx.reply('warn', 'Uso: /spawn <criatura> [n] [distancia 0-40]. Ver /lista.');
      const { world, eid } = ctx;
      const angle = Math.random() * 2 * Math.PI;
      const cx = Position.x[eid] + Math.round(far * Math.cos(angle)), cy = Position.y[eid] + Math.round(far * Math.sin(angle));
      let made = 0;
      for (let i = 0; i < count; i++) {
        const pos = freeTileNear(world, cx, cy);
        if (!pos) break;
        spawnCreature(world, kind, pos.x, pos.y);
        made++;
      }
      ctx.reply('sys', `Aparecen ${made} × ${CREATURES[kind].name}.`);
    },
  },
  give: {
    args: '<objeto> [n]', help: 'te da objetos (máx. 10; la munición viene en pilas de 20)',
    run: (ctx, [base, n]) => {
      const count = int(n, 1, 1, 10);
      if (!Object.hasOwn(ITEMS, base ?? '') || count === null) return ctx.reply('warn', 'Uso: /give <objeto> [n]. Ver /lista.');
      let made = 0;
      for (let i = 0; i < count && ctx.giveItem(base); i++) made++;
      ctx.reply('sys', `Recibes ${made} × ${itemName(base, ITEMS[base].stack ?? 1)}.`);
    },
  },
  heal: {
    args: '', help: 'PG al máximo',
    run: (ctx) => {
      if (hasComponent(ctx.world, ctx.eid, Ghost)) return ctx.reply('warn', 'Eres un fantasma: usa /revivir.');
      heal(ctx.world, ctx.eid);
      ctx.reply('sys', 'Te curas por completo.');
    },
  },
  revivir: {
    args: '', help: 'vuelves de fantasma a la vida',
    run: (ctx) => ctx.reply('sys', revive(ctx.world, ctx.eid) ? 'Vuelves a la vida.' : 'No eres un fantasma.'),
  },
  xp: {
    args: '<n>', help: 'suma experiencia (sube de nivel si corresponde)',
    run: (ctx, [n]) => {
      const xp = int(n, undefined, 1, 1_000_000);
      if (xp === null) return ctx.reply('warn', 'Uso: /xp <n> (1 a 1000000).');
      const events = [];
      grantXp(ctx.world, ctx.eid, xp, events);
      ctx.emit(events);
    },
  },
  set: {
    args: '<car> <valor>', help: `cambia una característica (${ABILITIES.join(', ')}; 1 a 40)`,
    run: (ctx, [ab, v]) => {
      const value = int(v, undefined, 1, 40);
      if (!ABILITIES.includes(ab) || value === null) return ctx.reply('warn', `Uso: /set <${ABILITIES.join('|')}> <1-40>.`);
      setAbility(Actor.stats[ctx.eid], ab, value);
      ctx.world.dirtySelf.add(ctx.eid);
      ctx.reply('sys', `${ab.toUpperCase()} = ${value}.`);
    },
  },
  comp: {
    args: '<competencia>', help: `da o quita una competencia (${Object.keys(COMPETENCES).join(', ')})`,
    run: (ctx, [key]) => {
      if (!COMPETENCES[key]) return ctx.reply('warn', `Uso: /comp <${Object.keys(COMPETENCES).join('|')}>.`);
      const s = Actor.stats[ctx.eid], i = s.prof.indexOf(key);
      if (i >= 0) s.prof.splice(i, 1); else s.prof.push(key);
      ctx.world.dirtySelf.add(ctx.eid);
      ctx.reply('sys', `${COMPETENCES[key].name}: ${i >= 0 ? 'quitada' : 'dada'}.`);
    },
  },
  hab: {
    args: '<habilidad> <rangos>', help: `fija los rangos de una habilidad (${Object.keys(SKILLS).join(', ')}; 0 a 23)`,
    run: (ctx, [key, n]) => {
      const ranks = int(n, undefined, 0, 23);
      if (!SKILLS[key] || ranks === null) return ctx.reply('warn', `Uso: /hab <${Object.keys(SKILLS).join('|')}> <0-23>.`);
      Actor.stats[ctx.eid].skills[key] = ranks;
      ctx.world.dirtySelf.add(ctx.eid);
      ctx.reply('sys', `${SKILLS[key].name}: ${ranks} rangos.`);
    },
  },
  talento: {
    args: '<talento> <tramo>', help: 'fija un talento (ataque_furtivo 0 a 10; correr y aguante 0 o 1). El golpe mortal se aprende con sus requisitos y una dote libre',
    run: (ctx, [key, n]) => {
      const t = TALENTS[key];
      const tier = int(n, undefined, 0, t?.dice ? 10 : 1);
      if (!t?.need || tier === null) return ctx.reply('warn', 'Uso: /talento <ataque_furtivo 0-10 | correr 0-1 | aguante 0-1>.');
      Actor.stats[ctx.eid].talents[key] = tier;
      ctx.world.dirtySelf.add(ctx.eid);
      ctx.reply('sys', `${TALENTS[key].name}: tramo ${tier}.`);
    },
  },
  dotes: {
    args: '<n>', help: 'fija tus dotes libres (0 a 20): las gastan competencias, Correr, Aguante y golpe mortal',
    run: (ctx, [n]) => {
      const feats = int(n, undefined, 0, 20);
      if (feats === null) return ctx.reply('warn', 'Uso: /dotes <0-20>.');
      Actor.stats[ctx.eid].feats = feats;
      ctx.world.dirtySelf.add(ctx.eid);
      ctx.reply('sys', `Dotes libres: ${feats}.`);
    },
  },
  reset: {
    args: '', help: 'borra todas las criaturas y los objetos del suelo',
    run: (ctx) => {
      for (const e of [...query(ctx.world, [Creature]), ...query(ctx.world, [Pile])]) ctx.despawn(e);
      deleteGroundItems();
      ctx.reply('sys', 'Arena limpia.');
    },
  },
};

export function runCommand(ctx, text) {
  const [name, ...args] = text.slice(1).trim().split(/\s+/);
  const cmd = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
  if (!cmd) return ctx.reply('warn', `Comando desconocido: /${name}. Prueba /ayuda.`);
  cmd.run(ctx, args);
}
