// Acciones sobre una casilla (mirar x → Enter), a cualquier distancia: "elijo, decido y lo resuelve". Si hace falta
// estar más cerca, el servidor camina hasta ahí (mensaje `goto`, A* en server/ecs/path.js) y al llegar hace la acción
// con su handler de siempre. Misma máxima que la ficha de un objeto: lo que ves te ofrece lo que puedes hacer con ello.
//
// **Una acción nueva sobre casillas o entidades = una fila aquí** (y su `t` en GOTO_THEN de server/game.js si se puede
// pedir de lejos). Cada fila:
//   id          nombre para usarla fuera del menú (`runAction`: el ataque automático usa 'attack')
//   name(c)     texto del menú
//   options(c)  en vez de name/run: varias opciones [{name, msg}] (una por receta, una por mascota…), cada una manda msg
//   when(c)     si se ofrece en esa casilla (sin when: siempre)
//   key         tecla propia (PET_ACTIONS: la mayúscula del menú m)
//   reach       [min, max] casillas a las que hay que estar para hacerla (0 = encima, 1 = al lado); null = se hace desde
//               donde estás (pescar, órdenes a una mascota)
//   follow      true = el objetivo es la entidad de la casilla y se la sigue si se mueve: primero el objeto (vehículo, mueble o
//               montón), después la criatura; sin entidad, la coordenada (decisión del usuario)
//   chase       true = atacar persiguiendo: siempre por `goto` (aunque esté al lado), que repite el ataque hasta que cae
//   sight       true = hay que verlo desde donde te paras (disparar, arrojar): el servidor busca una casilla con línea libre
//   reachOf(c)  en vez de reach, si depende de la casilla
//   memory      true = también en una casilla que solo recuerdas (las demás piden verla ahora)
//   ghost       true = también se ofrece a un fantasma (muerte y resurrección, fase 1: solo desplazarse y volver a la vida)
//   group       grupo propio en el menú (si no: "Al alcance", "A n m: vas y…" o "Desde aquí", según la distancia)
//   area        se puede encadenar en un área (mirar + Shift + dirección → Enter; el servidor la hace casilla por casilla, `area`
//               de server/game.js, con su `t` en AREA_THEN). true: nombre de name(c) u opción de options, y el mensaje sale de
//               correr run una sola vez (lo que se elige —semillas, qué construir— vale para todas); {name, msg}: fijos.
//   run(c, go)  hace la acción. go(msg, reach?) manda `msg` ({t, …} sin dx/dy): ya, con la dirección, si estás a `reach`; si no,
//               como `goto` (el servidor va y la hace al llegar). Lo que pide elegir algo (la comida, qué recoger) se elige
//               antes de caminar.
// c = contexto de la casilla (tileCtx de client.js): {x, y, dx, dy, d, id, t, seen, pile, who, corpse, damaged, mine,
//     pet (tu mascota de self.pets, si es la de la casilla), myName, self, recipes, catalog, brews, ui}.
// Las acciones de tu mascota están en PET_ACTIONS (las ofrecen mirar sobre ella, Enter en m y las mayúsculas de m).
import { pickupMenu, dropMenu, throwMenu } from './items.js';

const creature = (c) => c.who?.kind === 'creature';
// Día y noche, fase 4: muros de los que se cuelga una luz (HANG_WALLS de server/rules/light.js); en el muro, al lado; en el suelo,
// al lado o encima.
const HANG = new Set(['M', 'V', 'C', '\u00b0', '\u00b4']); // = HANG_WALLS de rules/light.js
const CLIMB = new Set(['M', '\u00b4']); // = WALLS de rules/traits.js
const lampReach = (c) => (HANG.has(c.id) ? [1, 1] : [0, 1]);
// Alguien a quien se puede atacar: criatura o jugador, no tu mascota.
const foe = (c) => c.who?.kind === 'player' || (creature(c) && c.who.owner !== c.myName);
const items = (c) => c.self?.items ?? [];
const wielded = (c) => items(c).map((i) => c.catalog[i.base]).find((w, n) => items(c)[n].equipped && w?.fireTiles);
// El arma a distancia empuñada, si además llevas munición para ella (si no, se ataca cuerpo a cuerpo).
const shooter = (c) => { const w = wielded(c); return w && items(c).some((i) => c.catalog[i.base]?.cat === 'municion' && c.catalog[i.base].ammo === w.ammo) ? w : null; };
// Issue #8: la munición del carcaj, si es la del arma empuñada (atacar dispara esa; si no, la primera).
// Las jabalinas o piedras del carcaj si empuñas un arma a distancia: el carcaj manda (atacar las arroja en vez de disparar el arco).
const quiverThrown = (c) => (wielded(c) ? items(c).find((i) => i.base === c.self?.quiver && c.catalog[i.base] && c.catalog[i.base].cat !== 'municion') : null);
// A1 (#136): alcance cuerpo a cuerpo [mín, máx] del arma empuñada (las de asta pegan a 2 y no al lado; `adj`, también al lado).
const meleeReach = (c) => {
  const w = items(c).filter((i) => i.equipped).map((i) => c.catalog[i.base]).find((x) => x?.cat === 'arma');
  return w?.reach ? [w.adj ? 1 : w.reach, w.reach] : [1, 1];
};
const quiverAmmo = (c) => items(c).find((i) => i.base === c.self?.quiver && c.catalog[i.base]?.ammo === shooter(c)?.ammo);
const lassoOf = (c) => items(c).find((i) => c.catalog[i.base]?.lasso);
// Supervivencia, fase 2; grados, fase 5.2b: el mejor que lleves (el elixir, que cura sin tirada; si no, el de más `treat`).
const cureRank = (it) => (it.cure === 'sure' ? 100 : it.treat ?? 0);
const remedy = (c) => items(c).filter((i) => c.catalog[i.base]?.cure).sort((a, b) => cureRank(c.catalog[b.base]) - cureRank(c.catalog[a.base]))[0];
// Supervivencia, fase 7 (líquidos): los líquidos que hay (`holds` del catálogo: agua, leche, cerveza, hidromiel), los tragos de
// `l` que llevas (odres y baldes; `fill` = los que le quedan) y cuántos recipientes podrías llenar de él (vacíos o a medias).
const liquids = (c) => [...new Set(Object.values(c.catalog).map((it) => it.holds).filter(Boolean))];
const tragos = (c, l) => items(c).reduce((t, i) => t + (c.catalog[i.base]?.holds === l ? i.fill ?? c.catalog[i.base].cap : 0), 0);
const refillable = (c, l) => items(c).reduce((t, i) => t + (c.catalog[i.base]?.vessel ? i.qty
  : c.catalog[i.base]?.holds === l && (i.fill ?? c.catalog[i.base].cap) < c.catalog[i.base].cap ? 1 : 0), 0);
// Nombre de un líquido (grados, fase 5.1: «cerveza fuerte» y no la clave cerveza_fuerte), del catálogo de su odre.
const liqName = (c, l) => c.catalog[`odre_de_${l}`]?.name.replace(/^odre de /, '') ?? l;
const throwMax = (c) => Math.max(1, ...items(c).map((i) => (c.catalog[i.base] ? c.ui.throwTiles(c.catalog[i.base]) : 1)));

// G4c: cómo se nombra cada trampa oculta (la capa de fosos) en el menú.
const PIT_ART = { foso: 'el foso', foso_estacas: 'el foso con estacas', telarana: 'la telaraña', trampa_red: 'la trampa de red' };
const PIT_MINE = { telarana: 'quitar tu telaraña', trampa_red: 'quitar tu trampa de red (recuperas la red)' };
export const TILE_ACTIONS = [
  // Muerte y resurrección, fase 1: un fantasma junto al altar (o encima: lo atraviesa) vuelve a la vida.
  {
    name: () => 'volver a la vida (desnudo y débil: −2 a Fue, Des y Con por unos días, la mitad de los PG, fatigado)',
    when: (c) => c.t.altar && c.self?.sheet?.ghost, reach: [0, 1], ghost: true, run: (c, go) => go({ t: 'pray' }),
  },
  {
    key: 'g', name: (c) => (c.pile.items.some((i) => c.catalog[i.base]?.cat === 'restos') ? `registrar el cadáver (${c.pile.items.length - 1} cosas)`
      : `recoger (${c.pile.items.length === 1 ? c.catalog[c.pile.items[0].base].name : `${c.pile.items.length} cosas`})`),
    when: (c) => c.pile, reach: [0, 1], area: { name: 'recoger todo lo del suelo', msg: { t: 'pickup', all: true } },
    run: (c, go) => (c.pile.items.length === 1 ? go({ t: 'pickup', ids: [c.pile.items[0].id] })
      : c.ui.open(pickupMenu(c.ui, () => c.pile.items, 0, 0, (ids) => go({ t: 'pickup', ids })))),
  },
  { key: 'c', name: () => 'despiezar (hace falta un cuchillo)', when: (c) => c.corpse, reach: [0, 1], area: true, run: (c, go) => go({ t: 'work' }) },
  {
    key: 'c', name: (c) => (c.t.work.trap ? `revisar la ${c.t.name} (recoges lo atrapado y la trampa)` : `${c.t.work.verb}${c.t.work.tool ? ` (${c.t.work.toolName ?? c.t.work.tool})` : ''}`),
    when: (c) => !c.corpse && c.t.work && !c.t.work.built, reach: [0, 1], area: true, run: (c, go) => go({ t: 'work' }),
  },
  {
    key: 'c', name: () => 'desmontar o demoler (martillo; si no es tuyo, demolerlo: hacha, pico, maza o martillo)',
    when: (c) => !c.corpse && c.t.work?.built, reach: [0, 1], area: true, run: (c, go) => go({ t: 'work' }),
  },
  // Estructuras, fase 2: lo construido con daño lo repara cualquiera (martillo + su material, repairPlan en el servidor).
  {
    name: () => 'reparar (martillo + su material principal; de cero cuesta la mitad de construirlo; sigue solo hasta dejarlo entero)',
    when: (c) => c.t.work?.built && c.damaged, reach: [0, 1], area: true, run: (c, go) => go({ t: 'repair' }),
  },
  // Recetas que se hacen sobre ese tile (avivar una fogata, tender una nasa) y las de una estación (carbonera, tina…).
  {
    options: (c) => c.recipes.filter((r) => r.on?.includes(c.id)).map((r) => ({ name: r.name.toLowerCase(), msg: { t: 'craft', key: r.key } })),
    when: () => true, reach: [1, 1], area: true, // arar un surco, avivar, tender
  },
  {
    options: (c) => c.recipes.filter((r) => r.station?.includes(c.id))
      .map((r) => ({ name: `${r.name.toLowerCase()} (${r.skill}, ${r.grade})`, msg: { t: 'craft', key: r.key } })),
    when: () => true, reach: [1, 1],
  },
  // Construir o colocar algo en esa casilla libre (fogata, trampa, muro, cofre…): el menú de construir (B) sin pedir dirección.
  {
    key: 'B', name: () => 'construir o colocar aquí (fogata, muro, cofre…)',
    when: (c) => (c.t.walkable || c.id === 'e') && !c.pile && !c.who, reach: [1, 1], area: true,
    run: (c, go) => c.ui.build((r) => !r.on, (r) => go({ t: 'craft', key: r.key })),
  },
  {
    key: 'o', name: (c) => (c.t.feeder ? 'abrir el comedero: pon forraje, semillas o carne para los animales' : 'abrir el cofre'),
    when: (c) => c.t.chest && !c.t.sealed, reach: [1, 1], run: (c, go) => go({ t: 'chest' }), // G4c (#109): el capullo se abre cortándolo
  },
  // Vehículos (fase 1): agarrarlo para empujarlo o soltarlo (G, como en CDDA) y abrir su carga (o). Cualquiera usa cualquiera.
  {
    key: 'G', name: (c) => (c.self?.grabbing?.id === c.who.id ? `soltar ${c.who.art} ${c.who.name}` : `agarrar ${c.who.art} ${c.who.name} para empujarlo`),
    when: (c) => c.who?.kind === 'vehicle' && !c.who.furniture && !c.who.towed && !c.who.noPush && !c.self?.aboard, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'grab' }),
  },
  // Embarcaciones: subir a una pieza libre (en la proa remas; en las demás vas de pasajero) o bajar (mirando tu casilla).
  {
    name: (c) => `subir ${c.who.art === 'el' ? 'al' : 'a la'} ${c.who.name}${c.who.rear ? ' (de pasajero)' : ' (en la proa: remas)'}`, when: (c) => c.who?.boat && !c.who.seated && !c.self?.aboard,
    reach: [1, 1], follow: true, run: (c, go) => go({ t: 'board' }),
  },
  { key: 'G', name: (c) => `bajar ${c.self.aboard.art === 'el' ? 'del' : 'de la'} ${c.self.aboard.name}`, when: (c) => c.self?.aboard && c.d === 0, reach: null, run: (c) => c.ui.send({ t: 'board' }) },
  // Fase 3: subir al pescante de la carreta (Montar; la pieza de adelante) o bajar.
  {
    name: (c) => `subir al pescante de la ${c.who.name} (Montar)`, when: (c) => c.who?.drive && !c.who.rear && !c.who.driven && !c.self?.driving,
    reach: [1, 1], follow: true, run: (c, go) => go({ t: 'drive' }),
  },
  { key: 'G', name: (c) => `bajar de la ${c.self.driving.name}`, when: (c) => c.self?.driving && c.d === 0, reach: null, run: (c) => c.ui.send({ t: 'drive' }) }, // mirando tu casilla
  { key: 'o', name: (c) => `abrir la carga`, when: (c) => c.who?.kind === 'vehicle' && !c.who.furniture, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'chest' }) },
  // G4c (#124): cortar la red, la telaraña o el capullo de otro (jugador, mascota, cualquiera): cuchillo o arma cortante, un asalto.
  {
    name: (c) => `cortar ${c.who.cocoon ? 'el capullo' : 'la red'} de ${c.who.name} (cuchillo o arma cortante)`,
    when: (c) => c.who?.cut && c.d > 0, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'cutFree' }),
  },
  // Fase 4: arrastrar (G) tu mascota, a alguien indefenso (moribundo, enredado o envuelto), un montón o un mueble/estación (`drag`); soltarlo.
  {
    key: 'G', name: (c) => (c.self?.grabbing?.id === (c.who ?? c.pile)?.id ? 'soltarlo' : `arrastrar ${c.who ? c.who.name : c.pile ? 'el montón' : `la ${c.t.name}`}`),
    when: (c) => (c.who && c.who.kind !== 'vehicle' && !c.pet && (c.who.down || c.who.net || c.who.cocoon)) || (!c.who && c.pile) || (!c.who && c.t.drag) || c.who?.furniture, // tu mascota: en PET_ACTIONS
    reach: [1, 1], follow: true, run: (c, go) => go({ t: 'grab' }),
  },
  // Fase 4: atar una de tus mascotas a algo firme (árbol, cerca, muro, estación): la correa sale de ahí. Ella, a ≤ 2 casillas.
  {
    options: (c) => (c.self?.pets ?? []).filter((p) => p.order !== 'atar' && !p.ridden && !p.hitched)
      .map((p) => ({ name: `atar ahí a ${p.nick || p.name} (correa; tiene que estar cerca)`, msg: { t: 'order', pet: p.id, order: 'atar', at: [c.x, c.y] } })),
    when: (c) => !c.t.walkable && !c.t.fish && !c.t.drink && !c.who, reach: [1, 1],
  },
  // Fase 2: engancharle al carro una de tus mascotas Grandes (tiene que estar al lado del carro; Trato con animales).
  {
    options: (c) => (c.self?.pets ?? []).filter((p) => p.mountable && !p.young && !p.ridden && !p.hitched) // la que te sigue llega contigo
      .map((p) => ({ name: `engancharle ${p.nick || p.name} (Trato con animales; se arrima si está a 3 casillas o menos)`, msg: { t: 'hitch', pet: p.id } })),
    when: (c) => c.who?.draft && !c.who.pushed && !c.who.rear, reach: [1, 1], follow: true,
  },
  { key: 'o', name: (c) => `${c.t.walkable ? 'cerrar' : 'abrir'} la puerta`, when: (c) => c.t.door, reach: [1, 1], run: (c, go) => go({ t: 'door' }) },
  // Cerrajería: poner una cerradura (lo colocado no la trae) o cambiarla (si llevas su llave) con la mejor que lleves. La llave es
  // del dueño: en lo de otro, solo con él cerca (el servidor valida dueño, llave y cerradura).
  {
    name: (c) => (c.lock ? 'cambiar la cerradura (código nuevo: te llevas la llave nueva)' : 'ponerle una cerradura (la llave es para su dueño, que tiene que estar cerca)'),
    when: (c) => c.t.lock && (!c.lock || c.key) && (c.self?.items ?? []).some((i) => c.catalog[i.base]?.lock), reach: [1, 1], run: (c, go) => go({ t: 'fitLock' }),
  },
  // Cerrajería, fase 2: trancar con su llave una cerradura que forzaron (quedó destrancada).
  { name: () => 'trancar la cerradura (estaba forzada; con su llave)', when: (c) => c.lock?.loose && c.key, reach: [1, 1], run: (c, go) => go({ t: 'relock' }) },
  // Guaridas, G3a: un foso que conoces. El ajeno se desarma con un desarmador (Juego de manos; cada intento gasta un uso; fallar
  // por mucho te hace caer); el tuyo se tapa sin tirada (el de estacas devuelve un tronco).
  {
    name: (c) => `desarmar ${PIT_ART[c.pit?.kind] ?? 'el foso'} (desarmador, Juego de manos)`, // G4c (#108, #111)
    when: (c) => c.pit && !c.pit.mine && !c.who && (c.self?.items ?? []).some((i) => [c.catalog[i.base]?.tool, c.catalog[i.base]?.also].includes('desarmar')),
    reach: [1, 1], run: (c, go) => go({ t: 'disarm' }),
  },
  { name: (c) => PIT_MINE[c.pit?.kind] ?? 'tapar tu foso', when: (c) => c.pit?.mine && !c.who, reach: [1, 1], run: (c, go) => go({ t: 'cover' }) },
  // Cerrajería, fase 2: forzar con ganzúa una cerradura cerrada sin su llave (Juego de manos; en la ciudad, lo ajeno es robo).
  {
    name: () => 'forzar la cerradura (ganzúa, Juego de manos)',
    when: (c) => c.t.lock && !c.t.walkable && c.lock && !c.lock.loose && !c.key && (c.self?.items ?? []).some((i) => [c.catalog[i.base]?.tool, c.catalog[i.base]?.also].includes('ganzua')),
    reach: [1, 1], run: (c, go) => go({ t: 'pick' }),
  },
  // Agricultura (supervivencia y agricultura, fase 3): en un surco vacío, sembrar (elige las semillas antes de ir); sobre lo
  // sembrado, regarlo (odre de agua) y, maduro, cosecharlo. El servidor valida dueño, bioma y madurez.
  {
    name: () => 'sembrar (elige las semillas)',
    when: (c) => c.id === ';' && !c.crop, reach: [0, 1], area: true, run: (c, go) => c.ui.chooseSeed((id) => go({ t: 'sow', id })),
  },
  {
    name: (c) => `regar ${c.crop.text.split(' (')[0]} (y sus vecinos; gasta 2 tragos de agua)`,
    when: (c) => c.crop && !c.crop.ripe && !c.crop.irrigated && tragos(c, 'agua') >= 2, reach: [0, 1], area: true, run: (c, go) => go({ t: 'water' }),
  },
  {
    name: (c) => `cosechar ${c.crop.text.split(' (')[0]}`,
    when: (c) => c.crop?.ripe, reach: [0, 1], area: true, run: (c, go) => go({ t: 'reap' }),
  },
  // Supervivencia, fase 2: remedio de hierbas a ti (tu casilla) o a otro jugador enfermo (verde: `sick`), y la cura del sacerdote.
  {
    name: () => 'aplicarte un remedio de hierbas (Supervivencia: si sale, una salvación superada)',
    when: (c) => c.d === 0 && c.self?.sheet?.sick && !c.self.sheet.ghost && !!remedy(c), reach: [0, 0], run: (c, go) => go({ t: 'treat', id: remedy(c).id }),
  },
  {
    name: (c) => `aplicarle un remedio de hierbas a ${c.who.name} (si está enfermo)`,
    when: (c) => c.who?.kind === 'player' && c.who.sick && !!remedy(c), reach: [1, 1], follow: true, run: (c, go) => go({ t: 'treat', id: remedy(c).id }),
  },
  {
    name: () => 'pedirle que te quite la enfermedad (150 po)',
    when: (c) => c.who?.priest && c.self?.sheet?.sick, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'cure' }),
  },
  { // G4d1: neutralizar veneno (precio de D&D 3.5)
    name: () => 'pedirle que neutralice el veneno (280 po)',
    when: (c) => c.who?.priest && c.self?.sheet?.poisoned, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'cure', what: 'poison' }),
  },
  // Supervivencia, fases 1 y 7: beber agua dulce (quita toda la sed) y llenar ahí los odres y baldes vacíos o a medias.
  { name: (c) => `beber ${c.id === '{' ? 'de la fuente' : 'agua'} (quita la sed)`, when: (c) => c.t.drink, reach: [0, 1], run: (c, go) => go({ t: 'drink' }) },
  {
    name: (c) => `llenar de agua tus odres y baldes (${refillable(c, 'agua')})`,
    when: (c) => c.t.drink && refillable(c, 'agua') > 0, reach: [0, 1], run: (c, go) => go({ t: 'fill' }),
  },
  // Fase 7: el barril (40 galones, un solo líquido): echarle lo que llevas, llenar de él tus recipientes y, al dueño, prepararlo.
  {
    options: (c) => liquids(c).filter((l) => tragos(c, l) > 0 && !c.catalog[`odre_de_${l}`]?.rotMin && (!c.barrel || c.barrel.liquid === l))
      .map((l) => ({ name: `echar tu ${liqName(c, l)} al barril (${tragos(c, l)} tragos)`, msg: { t: 'pour', liquid: l } })),
    when: (c) => c.id === '}', reach: [1, 1],
  },
  {
    name: (c) => `${c.barrel.tav ? 'robar del barril de la taberna (es delito): llenar' : 'llenar'} tus odres y baldes del barril (${c.barrel.n} tragos de ${liqName(c, c.barrel.liquid)})`,
    when: (c) => c.id === '}' && c.barrel && refillable(c, c.barrel.liquid) > 0, reach: [1, 1], run: (c, go) => go({ t: 'draw' }),
  },
  {
    // Grados, fase 5.1: lo que se prepara viene del servidor (BREWS en init: ingrediente, `per` y grado).
    // G4d1: `needs` = {ingrediente: n} (los venenos piden ranas, hierbas y pescado): se ofrece si llevas de todos.
    options: (c) => Object.entries(c.brews ?? {}).filter(([, b]) => Object.keys(b.needs).every((n) => items(c).some((i) => i.base === n || c.catalog[i.base]?.is === n)))
      .map(([kind, b]) => ({ name: `preparar ${liqName(c, kind)} con su agua (Cervecería de ${b.grade}; ${Object.entries(b.needs).map(([n, k]) => `${k * b.per} ${c.catalog[n].group?.[k * b.per > 1 ? 1 : 0] ?? c.catalog[n].name}`).join(', ')} cada 8 tragos)`, msg: { t: 'brew', kind } })),
    when: (c) => c.id === '}' && c.barrel?.liquid === 'agua', reach: [1, 1],
  },
  // Día y noche, fase 4: colocar una luz (colgada de un muro o en el suelo) y, sobre una colocada (de cualquiera: el trabajo
  // es libre), encenderla con pedernal o apagarla, cargarla y descolgarla.
  {
    options: (c) => items(c).filter((i) => c.catalog[i.base]?.cat === 'luz')
      .map((i) => ({ name: `${HANG.has(c.id) ? 'colgar del muro' : 'poner aquí'} tu ${c.catalog[i.base].name}`, msg: { t: 'hang', id: i.id } })),
    when: (c) => !c.lamp && (HANG.has(c.id) || (c.t.walkable && !c.t.drink && !c.t.fish)), reachOf: lampReach,
  },
  { name: (c) => `${c.lamp.on ? 'apagar' : 'encender (con pedernal)'} la ${c.lamp.text}`, when: (c) => !!c.lamp, reachOf: lampReach, run: (c, go) => go({ t: 'lamp', act: 'light' }) },
  {
    name: (c) => `cargar la ${c.catalog[c.lamp.kind].name} (carbón 4 h, madera 2 h)`, when: (c) => !!c.lamp && !!c.catalog[c.lamp.kind]?.refuel && c.lamp.left < c.catalog[c.lamp.kind].cap,
    reachOf: lampReach, run: (c, go) => go({ t: 'lamp', act: 'fuel' }),
  },
  { name: (c) => `descolgar la ${c.catalog[c.lamp.kind].name} (a tu inventario)`, when: (c) => !!c.lamp, reachOf: lampReach, run: (c, go) => go({ t: 'lamp', act: 'take' }) },
  { key: 'e', name: () => 'inspeccionar (busca carnada y lo oculto)', when: () => true, reach: [0, 1], area: true, run: (c, go) => go({ t: 'search' }) },
  { key: 'f', name: () => 'pescar aquí', when: (c) => c.t.fish && c.d, reach: null, run: (c) => c.ui.fish(c.x, c.y) },
  {
    name: () => 'moverte contra él (atrapa un bicho; con modo combate, ataca; a tu mascota, cambias de lugar)',
    when: creature, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'move' }),
  },
  // Mascotas: alimentar (domesticar) a un animal salvaje o tuyo; la comida se elige antes de ir.
  {
    name: () => 'darle de comer (domesticarlo / subir su lealtad)',
    when: (c) => creature(c) && (!c.who.owner || c.who.owner === c.myName), reach: [1, 1], follow: true,
    run: (c, go) => c.ui.chooseFood((id) => go({ t: 'feed', id })),
  },
  // Atacar (fases 2 y 3): con un arma a distancia empuñada y munición, dispara y lo persigue a tiro; si no, cuerpo a cuerpo
  // (enciende el modo combate). Sigue hasta que cae, lo pierdes de vista o te mueves. Se para donde lo vea (sight).
  // Issue #8: la misma fila la usa el ataque automático (Tab, `runAction('attack', …)`); atacar fija el objetivo recordado.
  {
    id: 'attack', key: 'a',
    name: (c) => (quiverThrown(c) ? `atacar arrojándole ${c.catalog[quiverThrown(c).base].plural ?? `${c.catalog[quiverThrown(c).base].name}s`} del carcaj (lo persigues a tiro hasta que cae${c.catalog[quiverThrown(c).base].entangle || c.catalog[quiverThrown(c).base].lasso ? ' o lo atrapas' : ''})`
      : shooter(c) ? `atacar con ${shooter(c).name} (disparas y lo persigues a tiro hasta que cae)` : 'atacar (lo persigues hasta que cae; enciende el modo combate)'),
    when: foe, reachOf: (c) => (quiverThrown(c) ? [1, c.ui.throwTiles(c.catalog[quiverThrown(c).base])] : shooter(c) ? [1, shooter(c).fireTiles] : meleeReach(c)),
    follow: true, chase: true, sight: true,
    run: (c, go) => {
      c.ui.setTarget(c.who.id);
      go(quiverThrown(c) ? { t: 'throw', id: quiverThrown(c).id } : shooter(c) ? { t: 'fire', ammo: quiverAmmo(c)?.id } : { t: 'attack', id: c.who.id });
    },
  },
  // Issue #8: autodisparo (p) con lo del carcaj (`c.quiver`, el objeto que elige client.js): munición con su arma empuñada o
  // jabalinas o piedras. Solo por `runAction('autofire', …)`: tileCtx no trae `quiver`, así que no sale en el menú de mirar.
  {
    id: 'autofire', key: 'p',
    name: (c) => `${c.catalog[c.quiver.base].cat === 'municion' ? 'dispararle' : 'arrojarle'} ${c.catalog[c.quiver.base].plural ?? c.catalog[c.quiver.base].name}`,
    when: (c) => !!c.quiver && foe(c),
    reachOf: (c) => [1, c.catalog[c.quiver.base].cat === 'municion' ? wielded(c)?.fireTiles ?? 1 : c.ui.throwTiles(c.catalog[c.quiver.base])],
    follow: true, chase: true, sight: true,
    run: (c, go) => go(c.catalog[c.quiver.base].cat === 'municion' ? { t: 'fire', ammo: c.quiver.id } : { t: 'throw', id: c.quiver.id }),
  },
  // Lazo y arrojar (fase 3): una vez, desde donde lo tengas a tiro y a la vista.
  {
    key: 'F', name: (c) => `enlazarlo (${c.catalog[lassoOf(c).base].name})`,
    when: (c) => creature(c) && c.who.owner !== c.myName && !c.who.lassoed && lassoOf(c), reachOf: (c) => [1, c.catalog[lassoOf(c).base].throwTiles],
    follow: true, sight: true, run: (c, go) => go({ t: 'throw', id: lassoOf(c).id }),
  },
  {
    key: 'F', name: () => 'arrojar algo (elige qué)', when: (c) => items(c).length && c.d > 0, reachOf: (c) => [1, throwMax(c)], follow: true, sight: true,
    run: (c, go) => c.ui.open(throwMenu(c.ui, (id) => go({ t: 'throw', id }, [1, c.ui.throwTiles(c.catalog[items(c).find((i) => i.id === id).base])]))),
  },
  // Traer (mascotas, fase 3): mandar a una mascota tuya que sepa traer a buscar lo de este montón.
  {
    options: (c) => (c.self?.pets ?? []).filter((p) => p.tricks.some((t) => t.key === 'traer' && t.known))
      .map((p) => ({ name: `mandar a ${p.name} a traerlo`, msg: { t: 'order', pet: p.id, order: 'traer', target: c.pile.id } })),
    when: (c) => c.pile, reach: null,
  },
  { key: 'm', name: () => 'ver tus mascotas', when: (c) => c.mine, reach: null, run: (c) => c.ui.pets() },
  { key: 'D', name: () => 'soltarlo del lazo', when: (c) => c.who?.lassoed && c.self?.lassoing, reach: null, run: (c) => c.ui.send({ t: 'unlasso' }) },
  // Vida de los NPC, fase 6: propina al bardo (va a su bolsa y te canta un rumor). La cantidad se pide antes de ir.
  {
    name: (c) => `dar una propina a ${c.who.name} (te canta un rumor)`, when: (c) => c.who?.bard, reach: [1, 1], follow: true,
    run: (c, go) => c.ui.ask('Propina en monedas de cobre (100 = 1 po) · Enter dar · Esc cancelar', '10', (v) => go({ t: 'tip', pc: Number(v) })),
  },
  // Vida de los NPC, fase 5: hablar con la gente de la ciudad (saluda sola; Hablar da un consejo de su oficio).
  { key: 'T', name: (c) => `hablar con ${c.who.name} (un consejo de su oficio)`, when: (c) => c.who?.npc, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'talk' }) },
  // Ciudad, fase 3: los vendedores venden lo de su cofre (ventana de la tienda, ui/shop.js).
  // Fase 7: el tabernero sirve de sus barriles (cerveza, hidromiel): un trago en la barra o te llena los odres y baldes, por trago.
  {
    options: (c) => ['cerveza', 'hidromiel'].flatMap((l) => [
      { name: `pedir un trago de ${l} en la barra (se paga por trago)`, msg: { t: 'tavern', liquid: l, mode: 'sip' } },
      { name: `que te llene de ${l} los odres y baldes (se paga por trago)`, msg: { t: 'tavern', liquid: l, mode: 'fill' } },
    ]),
    when: (c) => c.who?.vendor === 'tabernero', reach: [1, 1], follow: true,
  },
  { name: (c) => `comerciar con el ${c.who.name} (ver lo que vende)`, when: (c) => c.who?.vendor, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'trade' }) },
  // Ciudad, fase 4: trepar un muro de piedra (Trepar, muy difícil; arriba se anda por encima) y robar a un vendedor (de su cofre).
  { name: () => 'trepar el muro (Trepar, muy difícil; si fallas por mucho, caes)', when: (c) => CLIMB.has(c.id) && !c.who, reach: [1, 1], run: (c, go) => go({ t: 'climb' }) },
  // Granja silvestre: trepar una cerca o una tranquera cerrada (Trepar CD 10; arriba no se anda: se baja del otro lado).
  { name: (c) => `trepar la ${c.id === '9' ? 'tranquera' : 'cerca'} (Trepar, fácil; después bajas del otro lado)`, when: (c) => (c.id === '#' || c.id === '9') && !c.who, reach: [1, 1], run: (c, go) => go({ t: 'climb' }) },
  { key: 'r', name: (c) => `robarle al ${c.who.name} (de su cofre; es delito)`, when: (c) => c.who?.vendor, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'steal' }) },
  // Ciudad, fase 6: trueque con otro jugador (ventana compartida, ui/barter.js).
  { name: (c) => `comerciar con ${c.who.name} (trueque)`, when: (c) => c.who?.kind === 'player' && !c.who.ghost, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'barter' }) },
  { key: 'r', name: () => 'robar', when: (c) => c.who?.kind === 'player', reach: [1, 1], follow: true, run: (c, go) => go({ t: 'steal' }) },
  // Soltar algo del inventario en esa casilla (se elige qué antes de ir).
  {
    key: 'd', name: () => 'soltar algo aquí', when: (c) => c.t.walkable && !c.who, reach: [0, 0],
    run: (c, go) => c.ui.open(dropMenu(c.ui, (ids) => go({ t: 'drop', ids }))),
  },
  // Desplazarse también es una acción: ir hasta la casilla (o al lado, si no se pisa o hay alguien; a alguien, siguiéndolo).
  {
    key: 'x', name: (c) => `${c.who ? `ir hasta ${c.who.name}` : 'ir hasta aquí'} (${c.d} m)`, when: (c) => c.d > 0, memory: true, follow: true,
    reachOf: (c) => (c.who || !c.t.walkable ? [1, 1] : [0, 0]), group: 'Moverte', ghost: true, run: (c, go) => go(null),
  },
];

// Acciones de tu mascota c.pet (de self.pets; c.who = su entidad). Las de "a su lado" van hasta ella siguiéndola.
const order = (o) => (c) => c.ui.send({ t: 'order', pet: c.pet.id, order: o });
export const PET_ACTIONS = [
  { key: 'N', name: (c) => (c.pet.nick ? `cambiarle el nombre (${c.pet.nick})` : 'ponerle nombre'), when: () => true, reach: null, run: (c) => c.ui.namePet(c.pet) }, // vida de los NPC, fase 2
  { key: 'M', name: () => 'bajarte', when: (c) => c.self?.mounted && c.pet.ridden, reach: null, run: (c) => c.ui.send({ t: 'mount' }) },
  {
    key: 'M', name: (c) => `montarla${c.pet.gear.silla ? '' : ' — necesita silla'}`, when: (c) => c.pet.mountable && !c.pet.young && !c.pet.ridden,
    reach: [1, 1], follow: true, run: (c, go) => go({ t: 'mount', pet: c.pet.id }),
  },
  {
    name: (c) => (c.pet.gear.silla ? 'quitarle la silla' : 'ponerle la silla de montar'), when: (c) => c.pet.mountable, reach: [0, 1], follow: true,
    run: (c, go) => go({ t: 'petGear', pet: c.pet.id, what: 'silla', on: !c.pet.gear.silla }),
  },
  {
    name: (c) => (c.pet.gear.alforjas ? 'quitarle las alforjas (vacías)' : 'ponerle las alforjas'), when: (c) => c.pet.packLb, reach: [0, 1], follow: true,
    run: (c, go) => go({ t: 'petGear', pet: c.pet.id, what: 'alforjas', on: !c.pet.gear.alforjas }),
  },
  {
    name: (c) => `abrir las alforjas (${c.pet.bag} cosas, ${Math.round(c.pet.bagLb)}/${c.pet.packLb} lb)`, when: (c) => c.pet.gear.alforjas,
    reach: [0, 1], follow: true, run: (c, go) => go({ t: 'chest' }),
  },
  { name: (c) => (c.self?.grabbing?.id === c.pet.id ? 'soltarla' : 'llevarla del cabestro (G; Trato con animales)'), when: (c) => !c.pet.ridden && !c.pet.hitched && c.pet.order !== 'atar', reach: [1, 1], follow: true, run: (c, go) => go({ t: 'grab' }) }, // vehículos, fase 4
  { // vehículos, fase 2: enganchar al carro que tenga al lado (Trato con animales) o desengancharla
    name: (c) => (c.pet.hitched ? `desengancharla del ${c.pet.hitched}` : 'engancharla al carro que tenga al lado (Trato con animales)'),
    when: (c) => c.pet.mountable && !c.pet.young && !c.pet.ridden, reach: [1, 1], follow: true, run: (c, go) => go({ t: 'hitch', pet: c.pet.id }),
  },
  { // ordeñar, esquilar, desplumar
    options: (c) => c.pet.products.map((pr) => ({ name: `${pr.verb}${pr.wait ? ` (faltan ${Math.ceil(pr.wait / 60_000)} min)` : ''}`, msg: { t: 'produce', pet: c.pet.id, what: pr.key } })),
    reach: [0, 1], follow: true,
  },
  { key: 'S', name: () => 'seguirme', reach: null, run: order('seguir') },
  { key: 'Q', name: () => 'quedarse ahí', reach: null, run: order('quedarse') },
  { // atar con una correa o, si está atada, desatarla (recuperas la correa; también la desata otra orden a su lado)
    key: 'T', name: (c) => (c.pet.order === 'atar' ? 'desatarla (recuperas la correa)' : 'atarla con una correa'), reach: [0, 1], follow: true,
    run: (c, go) => go({ t: 'order', pet: c.pet.id, order: c.pet.order === 'atar' ? 'desatar' : 'atar' }),
  },
  { key: 'A', name: () => 'atacar (elige el objetivo)', reach: null, run: (c) => c.ui.attack(c.pet.id) },
  { key: 'G', name: () => 'guardar ese sitio', reach: null, run: order('guardar') },
  { key: 'R', name: () => 'rastrear', reach: null, run: order('rastrear') },
  { key: 'F', name: () => 'traer (elige el montón)', reach: null, run: (c) => c.ui.fetch(c.pet.id) },
  { key: 'E', name: () => 'entrenar un truco', reach: [0, 1], follow: true, run: (c, go) => c.ui.train(c.pet, go) },
  { key: 'L', name: () => 'liberarla (vuelve a ser salvaje)', reach: null, run: order('liberar') },
];

// Las filas que valen para la casilla c, ya listas para el menú: [{name, group, run}], primero lo que está al alcance.
// send({t, …}) manda al servidor; me() = posición actual del jugador (se decide al elegir, no al abrir el menú).
const GROUPS = ['Al alcance', 'far', 'Desde aquí', 'Moverte'];
// Teclas de TILE_ACTIONS (mirar: la tecla hace la acción en el cursor; si no hay ninguna con esa tecla ahí, avisa).
export const TILE_KEYS = new Set(TILE_ACTIONS.map((a) => a.key).filter(Boolean));
export const tileRows = (c, send, me) => actionRows([...TILE_ACTIONS, ...(c.pet ? PET_ACTIONS : [])], c, send, me);
export const petRows = (c, send, me) => actionRows(PET_ACTIONS, c, send, me);

// Issue #8: hace ya la fila de TILE_ACTIONS con ese `id` sobre la casilla c (el ataque automático usa la de atacar, con su
// alcance, persecución y disparo). false si no se ofrece ahí.
export function runAction(id, c, send, me) {
  const row = actionRows(TILE_ACTIONS.filter((a) => a.id === id), c, send, me)[0];
  row?.run();
  return !!row;
}

// Lo que se puede encadenar en la casilla c (filas con `area`): [{name, run(go)}]. run llama a go(msg, reach) con el mensaje
// (sin dx/dy) que se repite en cada casilla del área (si la fila pide elegir algo, después de elegirlo).
export function areaRows(c) {
  const out = [];
  for (const a of TILE_ACTIONS) {
    if (!a.area || !c.seen || (a.when && !a.when(c)) || c.self?.sheet?.ghost) continue;
    const reach = a.reachOf?.(c) ?? a.reach;
    if (a.area !== true) out.push({ name: a.area.name, run: (go) => go(a.area.msg, reach) });
    else if (a.options) for (const o of a.options(c)) out.push({ name: o.name, run: (go) => go(o.msg, reach) });
    else out.push({ name: a.name(c), run: (go) => a.run(c, (msg, r = reach) => msg && go(msg, r)) });
  }
  return out;
}

// Filas [{name, group, key, run}] de una tabla de acciones para el contexto c.
function actionRows(table, c, send, me) {
  const out = [];
  for (const a of table) {
    if ((!c.seen && !a.memory) || (a.when && !a.when(c)) || (c.self?.sheet?.ghost && !a.ghost)) continue;
    // Objeto > criatura > coordenada: c.who es el vehículo o mueble (objeto) o la criatura de la casilla; el montón, si no hay nadie
    // encima (las filas del montón solo salen sin nadie: atacar a quien está sobre uno lo sigue a él).
    const ent = c.who ?? c.pile;
    const reach = a.reachOf?.(c) ?? a.reach, follow = a.follow && ent;
    // r: otro alcance para esta vez (arrojar: el del objeto elegido). Al alcance manda la acción ya (con dx/dy y la casilla
    // x/y, que usan disparar y arrojar); si no, goto.
    const go = (msg, r = reach) => {
      const p = me(), dx = c.x - p.x, dy = c.y - p.y, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (!r) { if (msg) send(msg); return; }
      if (!a.chase && d >= r[0] && d <= r[1]) { if (msg) send({ ...msg, dx, dy, x: c.x, y: c.y }); return; }
      send({ t: 'goto', x: c.x, y: c.y, reach: r, ...(follow ? { target: ent.id } : {}), ...(msg ? { then: msg } : {}),
        ...(a.chase ? { chase: true } : {}), ...(a.sight ? { sight: true } : {}) });
    };
    const far = reach && (c.d < reach[0] || c.d > reach[1]);
    const group = a.group ?? (!reach ? 'Desde aquí' : far ? 'far' : 'Al alcance');
    const rows = a.options ? a.options(c).map((o) => ({ name: o.name, run: () => go(o.msg) }))
      : [{ name: a.name(c), key: a.key, run: () => a.run(c, go) }]; // key: su letra en el menú y su tecla en mirar (la del mapa)
    for (const r of rows) out.push({ ...r, group });
  }
  const rank = (r) => GROUPS.indexOf(r.group);
  return out.sort((a, b) => rank(a) - rank(b)).map((r) => ({ ...r, group: r.group === 'far' ? `A ${c.d} m: vas y…` : r.group }));
}
