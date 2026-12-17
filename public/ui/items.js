// Inventario, recoger y soltar (como DCSS). Arma los menús de ui/menu.js sobre el catálogo de objetos
// que manda el servidor en `init`. El cliente solo envía intenciones (`pickup`, `drop`, `equip`, `throw`).
import { menu, letterFor } from './menu.js';
import { esc } from './keys.js';

const GROUPS = { moneda: 'Monedas', arma: 'Armas', armadura: 'Armaduras', ropa: 'Ropa', escudo: 'Escudos', municion: 'Munición', luz: 'Luces', herramienta: 'Herramientas', mueble: 'Muebles', joya: 'Joyas', comida: 'Comida', remedio: 'Remedios', carnada: 'Carnada', material: 'Materiales', cadaver: 'Cadáveres', restos: 'Restos' };
const COMP_RANKS = { ligera: 0, media: 5, pesada: 10, ligero: 0, pesado: 5, torre: 10 }; // copia de ARMOR_RANKS/SHIELD_RANKS
const ORDER = ['moneda', 'arma', 'armadura', 'ropa', 'escudo', 'municion', 'luz', 'herramienta', 'mueble', 'joya', 'comida', 'remedio', 'carnada', 'material', 'cadaver', 'restos'];
const TOOLS = { hacha: 'talar árboles', pico: 'picar rocas y montaña', cuchillo: 'despiezar cadáveres y peces y cortar juncos', cana: 'pescar con carnada (empuñada, con f; o mirar el agua → Enter)',
  martillo: 'construir y desmontar lo construido (c)', serrucho: 'aserrar y tallar madera (recetas de carpintería)', cincel: 'labrar piedra (recetas de mampostería)',
  azada: 'arar un surco donde sembrar (B → Campo)' };
const WORK_TOOLS = new Set(['hacha', 'pico', 'cuchillo', 'martillo']); // las que trabajan casillas con c

// Combustible de una luz (día y noche, fase 3: minutos de juego) → "3 h 20 min".
export const hours = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);
// Nombre con cantidad ("20 flechas").
const named = (c, qty) => (qty > 1 ? `${qty} ${c.plural ?? c.name}` : c.name);

// [{id, base, equipped, qty}] → filas de menú ordenadas por categoría, nombre e id (así se asignan las letras).
export function rows(items, catalog) {
  const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
  return items
    .map((i) => ({ id: i.id, equipped: !!i.equipped, name: named(catalog[i.base], i.qty) + (catalog[i.base].holds ? ` (${i.fill ?? catalog[i.base].cap}/${catalog[i.base].cap})` : '') + (catalog[i.base].cat === 'luz' ? ` (${(i.fill ?? catalog[i.base].cap) > 0 ? hours(i.fill ?? catalog[i.base].cap) : 'vacía'}${i.lit ? ', encendida' : ''})` : '') + (catalog[i.base].key && i.fill ? ` nº ${i.fill}` : '') + (catalog[i.base].uses ? ` (${i.fill ?? catalog[i.base].cap}/${catalog[i.base].cap} usos)` : '') + (i.coat ? ` (untado: ${i.coat})` : ''), cat: catalog[i.base].cat, base: i.base }))
    .map((r) => ({ ...r, group: GROUPS[r.cat] ?? 'Otros' }))
    .sort((a, b) => rank(a.cat) - rank(b.cat) || a.name.localeCompare(b.name) || a.id - b.id);
}

// Monedas que lleva (en pc, `coin` del catálogo) y su texto "2 po 3 pp 5 pc" (ciudad, fase 2).
export const purse = (items, catalog) => items.reduce((t, i) => t + (catalog[i.base]?.coin ?? 0) * i.qty, 0);
export const money = (pc) => [[Math.floor(pc / 100), 'po'], [Math.floor(pc / 10) % 10, 'pp'], [pc % 10, 'pc']]
  .filter(([n]) => n).map(([n, u]) => `${n} ${u}`).join(' ') || '0 pc';

// Estadísticas D&D del objeto para la ficha.
export function stats(it) {
  if (it.poison) return ['Veneno: un trago (o la glándula) unta un arma cuerpo a cuerpo o arrojadiza, una pila de munición, o una comida o bebida (U). Se gasta en el primer golpe que acierta, o en el primer bocado o trago; quien lo come puede notarlo (Cervecería, Percepción o Supervivencia). Al untar, con mala suerte te envenenas tú. Beberlo (e) te envenena.',
    `Peso ${it.lb} lb, coste ${it.cost}`];
  const crit = (c) => `${c[0] < 20 ? `${c[0]}–20` : '20'}/×${c[1]}`;
  const sg = (n) => (n >= 0 ? `+${n}` : `${n}`);
  if (it.cat === 'arma') {
    const reach = it.ammo ? [`A distancia: incremento ${it.range} pies, alcance ${it.fireTiles} casillas; dispara ${it.ammo}s`]
      : it.thrown ? [`Arrojadiza: incremento ${it.range} pies, alcance ${it.throwTiles} casillas`] : [];
    const prof = { sencilla: 'sencilla', marcial: 'marcial (−4 al ataque hasta el rango 5 de su habilidad)', exotica: 'exótica (−4 al ataque hasta el rango 10 de su habilidad)' }[it.prof] ?? it.prof;
    return [`Arma ${prof}, ${it.hands === 2 ? 'a dos manos' : it.light ? 'ligera' : 'a una mano'}`,
      `Daño ${it.dmg} (${it.dmgType}), crítico ${crit(it.crit)}`, ...reach,
      ...(it.material === 'mithral' ? ['Mithral: obra maestra (+1 al ataque) y la mitad de peso'] : []),
      ...(it.adamant ? ['Adamantina: obra maestra (+1 al ataque) y el doble para demoler'] : []),
      ...(it.material === 'madera oscura' ? ['Madera oscura: obra maestra (+1 al ataque) y la mitad de peso'] : []),
      ...(it.mwAtk && !it.material ? [it.mwAtk > 0 ? `Acero, obra maestra: ${sg(it.mwAtk)} al ataque` : it.copper ? `Cobre: ${sg(it.mwAtk)} al ataque y ${sg(it.mwDmg ?? 0)} al daño${it.tool ? `, ${sg(it.toolBonus ?? 0)} como herramienta` : ''}` : `Mala calidad: ${sg(it.mwAtk)} al ataque`] : []),
      ...(it.tool ? [`Herramienta (${it.tool}): sirve para ${TOOLS[it.tool]} con c, basta con llevarla`] : []),
      ...(it.entangle ? [`Red: ataque de toque arrojado, sin daño; si impacta, el blanco queda enredado (no se mueve, −2 al ataque y a la CA)${it.net ? `. De cáñamo: más difícil de soltarse (CD ${it.net.escapeDc}) y de romper (CD ${it.net.burstDc})` : '. También se tiende en el agua (C) para pescar'}`] : []),
      `Peso ${it.lb} lb, coste ${it.cost}`];
  }
  const rot = it.rotMin ? [`Se pudre a los ${it.rotMin >= 60 ? `${it.rotMin / 60} h` : `${it.rotMin} min`} (también encima)`] : [];
  if (it.cat === 'moneda') return [`Moneda: vale ${it.cost}. Se acuñan 50 de una barra en la fragua y 50 se funden de vuelta en una barra en el horno`, `Peso ${it.lb} lb (50 = 1 lb)`];
  if (it.seed) return ['Semillas: se siembran (S) en un surco arado con una azada (B → Campo). Crece solo si se riega (2 tragos de agua de un odre o balde, R) o con agua dulce a 2 casillas; cada cultivo crece solo en ciertos biomas (mirar el surco lo dice al sembrar)', `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'material') return [...(it.tool === 'pedernal' ? ['Herramienta: enciende fogatas (B), antorchas y lámparas; basta con llevarlo, no se gasta'] : []),
    `Material: se obtiene con los oficios (c) o fabricando (C)`, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.trap) return [it.land ? 'Trampa: tiéndela en el suelo vecino (hierba, pasto, musgo, flores, tierra o nieve; B → Trampas) y vuelve a revisarla con c: atrapa al conejo o el ave pequeña que la pise (las trampas los atraen)' // grados, fase 5.2b
    : `Trampa: tiéndela en el agua vecina (C, tender) y vuelve a revisarla con c: atrapa al pez ${it.trap === 'N' ? 'de novato' : 'hasta de experto'} que pase por ella${it.trap === 'N' ? ', y junta bichos de carnada con el tiempo' : ''}`, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.vessel) return [`Recipiente: le caben ${it.vessel} tragos (se beben 4 al día). Se llena de agua en un río, lago, arroyo o fuente (L, o mirar → Enter) o de un barril (mirar el barril → Enter); un solo líquido a la vez`, `Peso ${it.lb} lb vacío (cada trago, 2 lb más), coste ${it.cost}`];
  // El carcaj, la mochila y las sillas también son cat 'herramienta' pero tienen su rama más abajo; las que no tienen `tool`
  // (cerraduras, llave, remo, alforjas) dicen qué son en vez de «sirve para undefined».
  if (it.cat === 'herramienta' && !it.pack && !it.quiverLb && !it.saddle) return [it.tool ? `Herramienta: sirve para ${TOOLS[it.tool]}, basta con llevarla`
    : it.lock ? 'Cerradura: se pone en una puerta o un cofre (mirar → Enter) y te da su llave'
      : it.key ? 'Llave: abre la cerradura de su número'
        : it.oar ? 'Remo: para remar una embarcación' : 'Equipo (las alforjas: pónselas a una mascota con P, o m → Enter)',
    ...(it.wield ? [`Se empuña (w) ${it.oar ? 'para remar desde la proa de una embarcación' : 'para pescar con f'}; pegando con ella es un arma improvisada a dos manos (−4 al ataque, daño ${it.dmg} ${it.dmgType})`] : []), ...(it.mw ? [`Acero, obra maestra: ${sg(it.toolBonus)} a las tiradas`] : []), ...(it.copper ? [`Cobre: ${sg(it.toolBonus ?? 0)} a las tiradas`] : []), ...(it.cast ? [`El anzuelo llega a ${it.cast} casillas`] : []), `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'luz') return [`Luz: alumbra ${it.light} casillas. Se empuña en la mano del escudo (W o w) y se enciende con un pedernal (e; no se gasta). Encendida gasta combustible, también de día: apágala (e) o guárdala`,
    it.refuel ? `Combustible: ${hours(it.cap)} como mucho; se carga con carbón (4 h) o madera (2 h)` : `Arde ${hours(it.cap)} y se consume`, `Peso ${it.lb} lb, coste ${it.cost}`];
  // Grados, fase 5.3b: ropa (ranura propia), equipo de cuero y sillas.
  if (it.cat === 'ropa') return ['Ropa: se pone con W, debajo de la armadura; no tiene penalizador ni fallo arcano',
    ...(it.cold ? [`Abriga: +${it.cold} a Fortaleza contra el frío`] : []),
    ...Object.entries(it.skill ?? {}).map(([k, n]) => `+${n} a ${k === 'supervivencia' ? 'Supervivencia' : k}`), `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.pack) return [`Mochila: llevándola, lo que cargas pesa ${it.pack} lb menos (solo cuenta una)`, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.quiverLb) return [`Carcaj: llevándolo, la munición pesa ${it.quiverLb === 0.5 ? 'la mitad' : `×${it.quiverLb}`}`, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.saddle) return [`Silla de montar: póntela a una mascota montable (P, o m → Enter) para montarla${it.ride ? `; +${it.ride} a Montar` : ''}`, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'joya') return ['Joya: por ahora solo vale su coste (para comerciar)', `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.rest) return ['Saco de dormir: tiéndelo en una casilla libre (B → tender, o desde aquí; fuera de la ciudad) y acuéstate encima con z: descansas mejor que en el suelo (menos que en una cama). Cualquiera lo levanta sin herramienta (mirar → Enter o c)', `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'mueble') return [it.carry ? 'Contenedor: colócalo con P (o B); desmontado con martillo (c) vuelve a tu mochila con lo que tenga dentro y su cerradura' : 'Mueble: colócalo en una casilla libre con B (colocar); se desmonta con martillo (c)',
    ...(it.locked ? ['Trae una cerradura excelente: al colocarlo por primera vez recibes su llave'] : []), `Peso ${it.lb} lb${it.carry ? ' vacío' : ''}, coste ${it.cost}`];
  if (it.cat === 'carnada') return ['Carnada para pescar (f con la caña empuñada, o desde aquí): se encuentra inspeccionando (e) o atrapando bichos (chocando contra ellos). No se pudre', `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'comida') return [
    `${it.drink ? 'Bebida' : 'Comida'}: quita ${[it.food ? `${it.food} de hambre` : '', it.water ? `${it.water} de sed` : ''].filter(Boolean).join(' y ')}${it.raw ? '; cruda, puede enfermarte (ásala en una fogata)' : ''}`,
    ...(it.holds ? [`Se bebe de a un trago; le caben ${it.cap}. Vacío te queda el ${it.empty}, que se vuelve a llenar. Se echa a un barril y se llena de él (mirar el barril → Enter)`] : []),
    ...(it.beer ? ['Alcohol: cada trago pide Fortaleza (más difícil con cada trago de la última hora). Si fallas, ebrio (−2 Des, Sab e Int; +2 Voluntad); si vuelves a fallar, mareado (no corres, −2 al ataque). Se pasa en media hora'] : ['Descansando junto a una fogata, una cama o un saco de dormir (z), con hambre o sed la comes o bebes sola']),
    ...rot, `Peso ${it.lb} lb${it.holds ? ' lleno' : ''}, coste ${it.cost}`];
  // Grados, fase 5.2b: remedio fuerte (`treat`) y elixir (`cure: 'sure'`).
  if (it.cat === 'remedio') return [it.cure === 'sure' ? 'Remedio contra una enfermedad: cura sin tirada (y no se aprende nada al aplicarlo)'
    : `Remedio contra una enfermedad (la fiebre): quien lo aplica tira Supervivencia${it.treat ? ` +${it.treat}` : ''} contra su dificultad; si sale, cuenta como una salvación superada (dos seguidas curan). Se gasta salga o no`,
  it.cure === 'sure' ? 'Se prepara con una flor de luna y hierbas medicinales junto a una fogata (C, maestro); la flor de luna solo se encuentra de noche inspeccionando (e) flores'
    : it.treat ? 'Se prepara con 2 manojos de hierba de sangre y hierbas medicinales junto a una fogata (C, experto); la hierba de sangre se encuentra inspeccionando (e) musgo y barro'
      : 'Se prepara con 2 hierbas medicinales junto a una fogata (C); las hierbas se encuentran inspeccionando (e) hierba, pasto, flores y musgo', `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'restos') return ['Cadáver de una persona: no se despieza. Al pudrirse desaparece; lo que llevaba queda en el suelo', ...rot, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'cadaver') return ['Cadáver: despiézalo con un cuchillo (c hacia él) para sacar carne, piel y hueso', ...rot, `Peso ${it.lb} lb, coste ${it.cost}`];
  if (it.cat === 'municion') return [`Munición (${it.ammo}): se dispara con f (desde aquí, con esta)`,
    ...(it.ammoAtk ? [`${it.mw ? 'Acero, obra maestra' : 'Material'}: ${sg(it.ammoAtk)} al ataque`] : []),
    ...(it.ammoDmg ? [`Daño ${it.ammoDmg} (en lugar del del arma)`] : []), ...(it.ammoVs?.animal ? [`Punta de caza: +${it.ammoVs.animal} al daño contra animales`] : []), `Peso ${it.lb} lb, coste ${it.cost}`];
  return [
    // Grados, fase 3: rangos para no llevar su penalizador al ataque (ARMOR_RANKS / SHIELD_RANKS de progression.js).
    it.cat === 'armadura' ? `Armadura ${it.weight}${COMP_RANKS[it.weight] ? ` (su penalizador resta al ataque hasta Armadura ${COMP_RANKS[it.weight]})` : ''}`
      : `Escudo ${it.weight}${COMP_RANKS[it.weight] ? ` (su penalizador resta al ataque hasta Escudo ${COMP_RANKS[it.weight]})` : ''}`,
    ...(it.buckler ? ['Rodela: se lleva con arco o ballesta'] : []),
    ...(it.atk ? [`${sg(it.atk)} al ataque siempre (estorba)`] : []),
    `Bono a la CA ${sg(it.ac)}, Des máx. ${it.maxDex ?? '—'}, penalizador ${it.penalty}, fallo arcano ${it.arcane} %`,
    ...(it.speed ? [`Velocidad ${it.speed} pies`] : []),
    ...(it.material === 'mithral' ? [`Mithral: ${it.heavy ? `cuenta como armadura ${it.weight} (era ${it.heavy}) para la competencia y la velocidad, ` : ''}3 menos de penalizador${it.heavy ? ', Des máx. +2' : ''} y la mitad de peso`]
      : it.material === 'depredador' ? ['Cuero de depredador: obra maestra, 1 menos de penalizador y +1 a la Des máx.']
      : it.material === 'madera oscura' ? ['Madera oscura: 2 menos de penalizador y la mitad de peso']
      : it.material === 'adamantina' ? [`Adamantina: reducción de daño ${it.dr} (resta a cada golpe) y 1 menos de penalizador`]
      : it.mw ? ['Acero, obra maestra: 1 menos de penalizador'] : []),
    `Peso ${it.lb} lb, coste ${it.cost}`,
  ];
}

// ctx: { self(), catalog(), send(msg), open(view) }  (open(null) cierra el panel)
export function inventoryMenu(ctx) {
  const load = () => ctx.self()?.sheet?.load;
  const inv = menu({
    get title() {
      const l = load(), pc = purse(ctx.self()?.items ?? [], ctx.catalog());
      return (l ? `Inventario — ${Math.round(l.lb)} / ${l.heavy} lb (carga ${l.name})` : 'Inventario') + (pc ? ` · bolsa ${money(pc)}` : '');
    },
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra o Enter: ver objeto · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    onPick: (row) => ctx.open(itemView(ctx, row.id, inv)),
  });
  return inv;
}

// Acciones de la ficha de un objeto. MÁXIMA: toda acción que se pueda hacer sobre un objeto del inventario (con su
// tecla del mapa o de cualquier otra forma) tiene que poder hacerse también desde su ficha. Cada objeto ofrece lo que
// se puede hacer con él según sus características (categoría, herramienta, recetas que lo usan…). Una acción nueva = una fila: key (tecla en la ficha; Enter hace la
// primera), label(c, it, ctx), when(c, it, ctx) con el objeto del catálogo y la fila del inventario, run(ctx, it) → 'close' (cierra), 'back' (vuelve al inventario) o nada (la
// acción abrió otra ventana, como el apuntado). La ficha muestra solo las que aplican.
const ACTIONS = [
  { key: 'w', label: (c, it) => (it.equipped ? 'guardar' : c.wield ? `empuñar (${c.oar ? 'para remar' : 'para pescar con f'}; pegando es improvisada)` : 'empuñar'), when: (c) => c.cat === 'arma' || !!c.wield,
    run: (ctx, it) => void ctx.send({ t: 'equip', id: it.id }) },
  { key: 'W', label: (c, it) => (it.equipped ? 'quitarse' : 'ponerse'), when: (c) => c.cat === 'armadura' || c.cat === 'escudo' || c.cat === 'ropa',
    run: (ctx, it) => void ctx.send({ t: 'equip', id: it.id }) },
  // Día y noche, fase 3: la luz se empuña en la mano del escudo (encendida) y las lámparas se cargan con carbón o madera.
  { key: 'e', label: (c, it) => (it.lit ? 'apagar' : 'encender (con pedernal)'), when: (c, it) => c.cat === 'luz' && (it.lit || it.equipped),
    run: (ctx, it) => void ctx.send({ t: 'light', id: it.id }) },
  { key: 'w', label: (c, it) => (it.equipped ? 'guardarla (se apaga)' : 'empuñarla en la mano del escudo'), when: (c) => c.cat === 'luz',
    run: (ctx, it) => void ctx.send({ t: 'equip', id: it.id }) },
  { key: 'P', label: () => 'colocarla en un muro o en el suelo (pide la dirección; también mirar → Enter)', when: (c) => c.cat === 'luz',
    run: (ctx, it) => ctx.hang(it.id) },
  { key: 'L', label: () => 'cargar con carbón (4 h) o madera (2 h)', when: (c, it) => !!c.refuel && (it.fill ?? c.cap) < c.cap,
    run: (ctx, it) => void ctx.send({ t: 'fuel', id: it.id }) },
  { key: 'c', label: () => 'despiezar (lo dejas a tus pies; hace falta un cuchillo)', when: (c) => c.cat === 'cadaver',
    run: (ctx, it) => (ctx.send({ t: 'butcher', id: it.id }), 'close') },
  // G4d1: untar con veneno (desde el veneno: elige qué; desde el arma, munición, comida o bebida: elige el veneno).
  { key: 'U', label: () => 'untar con este veneno un arma, munición, comida o bebida (elige qué)', when: (c) => !!c.poison,
    run: (ctx, it) => void ctx.open(coatMenu(ctx, `¿Qué untas con ${ctx.catalog()[it.base].name}?`, (i, c) => coatable(c) && !i.coat, (row) => ctx.send({ t: 'coat', src: it.id, target: row.id }))) },
  { key: 'U', label: () => 'envenenar (elige el veneno; se gasta en el primer golpe, bocado o trago)', when: (c, it, ctx) => coatable(c) && !it.coat && (ctx.self()?.items ?? []).some((i) => ctx.catalog()[i.base]?.poison),
    run: (ctx, it) => void ctx.open(coatMenu(ctx, `¿Con qué veneno untas ${ctx.catalog()[it.base].name}?`, (i, c) => !!c.poison, (row) => ctx.send({ t: 'coat', src: row.id, target: it.id }))) },
  { key: 'e', label: (c) => `${c.holds ? 'beber un trago' : c.drink ? 'beber' : 'comer'} (${c.poison ? 'te envenena: Fortaleza' : c.antidote ? '+5 a la Fortaleza contra venenos, una hora' : [c.food ? `−${c.food} hambre` : '', c.water ? `−${c.water} sed` : ''].filter(Boolean).join(', ')})`, when: (c) => c.cat === 'comida',
    run: (ctx, it) => void ctx.send({ t: 'eat', id: it.id }) },
  // Mascotas, fase 4: ponerle la silla o las alforjas a una mascota tuya de al lado; ordeñar con el odre vacío.
  { key: 'P', label: (c) => `ponérsela a una mascota tuya de al lado (pide la dirección)`, when: (c, it) => !!c.saddle || it.base === 'alforjas',
    run: (ctx, it) => ctx.petAt(`¿A qué mascota le pones ${ctx.catalog()[it.base].name}?`, (p) => ctx.send({ t: 'petGear', pet: p.id, what: it.base === 'alforjas' ? 'alforjas' : 'silla', base: it.base, on: true })) },
  // Agricultura (supervivencia y agricultura, fase 3): sembrar las semillas (y las hierbas medicinales) en un surco y regar con
  // el odre de agua (piden la dirección; también mirar → Enter sobre el surco o el cultivo).
  { key: 'S', label: () => 'sembrar en un surco (. / 5: el que pisas; pide la dirección)', when: (c, it) => !!c.seed || it.base === 'hierbas', run: (ctx, it) => ctx.sow(it.id) },
  { key: 'R', label: () => 'regar lo sembrado (esa casilla y sus vecinas; 2 tragos de agua; pide la dirección)', when: (c) => c.holds === 'agua', run: (ctx) => ctx.water() },
  // Supervivencia, fase 2: aplicar un remedio a ti mismo (. / 5) o a otro jugador de al lado (pide la dirección).
  { key: 'u', label: () => 'aplicar contra la enfermedad (a ti: . o 5; a otro de al lado: su dirección)', when: (c) => !!c.cure, run: (ctx, it) => ctx.treat(it.id) },
  // Supervivencia, fases 1 y 7: llenar de agua dulce los odres y baldes vacíos o a medias (pide la dirección; también mirar → Enter).
  { key: 'L', label: () => 'llenar de agua (en un río, lago, arroyo o fuente de al lado; pide la dirección)', when: (c, it) => !!c.vessel || (c.holds === 'agua' && (it.fill ?? c.cap) < c.cap),
    run: (ctx) => ctx.fill() },
  { key: 'O', label: () => 'ordeñar a una mascota tuya de al lado (bisonte, camello, yegua; pide la dirección)', when: (c, it) => it.base === 'odre',
    run: (ctx) => ctx.petAt('¿A qué mascota ordeñas?', (p) => ctx.send({ t: 'produce', pet: p.id, what: 'leche' })) },
  // Mascotas: dar de comer a un animal de al lado (domesticarlo o subir la lealtad de la tuya); pide la dirección.
  { key: 'a', label: (c) => `dar de comer a un animal (${c.feeds.includes('herbivoro') ? 'herbívoros' : 'carnívoros'}; pide la dirección)`,
    when: (c) => !!c.feeds, run: (ctx, it) => ctx.feed(it.id) },
  // Cocinar o fabricar: las recetas sin `place` que lo usan (asar, pedernal, tablas, forjar…); construir: las que colocan algo
  // (fogata, estaciones, muros, colocar muebles, tender trampas). Abren los menús de C / B filtrados.
  { key: 'C', label: (c, it, ctx) => `${made(ctx, it).some((r) => r.fire) ? 'cocinar / fabricar' : 'fabricar'}: ${few(made(ctx, it))}`,
    when: (c, it, ctx) => made(ctx, it).length > 0, run: (ctx, it) => ctx.craft((r) => made(ctx, it).includes(r)) },
  // Grados, fase 5.3a: el contenedor elegido (con lo que tiene dentro) se coloca tal cual.
  { key: 'P', label: (c, it) => `colocarlo${it.inner ? ` con lo que lleva (${it.inner} cosas, ${it.innerLb} lb)` : ''}${it.locked ? ', cerrado con llave' : ''} (pide la dirección)`,
    when: (c) => !!c.carry, run: (ctx, it) => ctx.placeBox(it) },
  { key: 'B', label: (c, it, ctx) => `construir / colocar: ${few(built(ctx, it))}`,
    when: (c, it, ctx) => built(ctx, it).length > 0, run: (ctx, it) => ctx.build((r) => built(ctx, it).includes(r)) },
  // Cerrajería: duplicar esta llave en el torno de cerrajero de al lado (Cerrajería; gasta una barra de cobre).
  { key: 'D', label: () => 'duplicarla (junto a un torno de cerrajero; 1 barra de cobre)', when: (c) => !!c.key,
    run: (ctx, it) => (ctx.send({ t: 'craft', key: 'duplicar_llave', id: it.id }), 'close') },
  // Cerrajería, fase 2: forzar con la ganzúa (la mejor que lleves) la cerradura de una puerta o un cofre de al lado.
  { key: 'u', label: () => 'forzar una cerradura de al lado (Juego de manos; pide la dirección; también mirar → Enter)', when: (c) => c.tool === 'ganzua',
    run: (ctx) => ctx.pick() },
  { key: 'f', label: () => 'pescar con esta carnada', when: (c) => c.cat === 'carnada', run: (ctx, it) => ctx.cast(it.id) },
  { key: 'f', label: () => 'pescar (elige la carnada)', when: (c) => c.tool === 'cana', run: (ctx) => ctx.fish() },
  // Disparar: el arma a distancia empuñada, o su munición (dispara esa munición).
  { key: 'f', label: (c) => (c.cat === 'municion' ? 'disparar esta munición' : 'disparar'),
    when: (c, it, ctx) => (c.fireTiles > 0 && it.equipped) || (c.cat === 'municion' && wielded(ctx)?.ammo === c.ammo),
    run: (ctx, it) => ctx.aim('fire', ctx.catalog()[it.base].cat === 'municion' ? it.id : undefined) },
  // Trabajar con la herramienta (talar, picar, despiezar o cortar juncos): pide la dirección como la tecla c.
  { key: 'c', label: (c) => `trabajar: ${TOOLS[c.tool]} (pide la dirección)`, when: (c) => WORK_TOOLS.has(c.tool), run: (ctx) => ctx.work() },
  // Guardar en un cofre vecino (industria, fase 2).
  { key: 's', label: () => 'guardar en el cofre de al lado', when: (c, it, ctx) => !!ctx.chestNear(),
    run: (ctx, it) => { const d = ctx.chestNear(); ctx.send({ t: 'stash', ids: [it.id], dx: d.dx, dy: d.dy }); } },
  // Lazo: arrojarlo enlaza (F); con alguien enlazado, soltarlo.
  { key: 'u', label: (c, it, ctx) => `soltar a ${ctx.self().lassoing} del lazo`, when: (c, it, ctx) => !!c.lasso && !!ctx.self()?.lassoing,
    run: (ctx) => (ctx.send({ t: 'unlasso' }), 'close') },
  // Issue #8: ponerlo en el carcaj (lo que dispara o arroja el autodisparo, p); también con Q en el mapa.
  { key: 'Q', label: (c, it, ctx) => (ctx.self()?.quiver === it.base ? 'ya está en el carcaj (p lo dispara o arroja)' : 'ponerlo en el carcaj (p lo dispara o arroja)'),
    when: (c) => quiverable(c), run: (ctx, it) => void ctx.send({ t: 'quiver', base: it.base }) },
  { key: 'F', label: () => 'arrojar', when: () => true, run: (ctx, it) => ctx.aim('throw', it.id) },
  { key: 'd', label: () => 'soltar', when: () => true, run: (ctx, it) => (ctx.send({ t: 'drop', ids: [it.id] }), 'back') },
];
// Recetas que lo usan: como material (o su grupo) o como herramienta (serrucho, martillo, cincel, cuchillo…).
const usedIn = (ctx, it) => ctx.recipes().filter((r) => r.needs[it.base] || r.needs[ctx.catalog()[it.base]?.is] || (r.tool && r.tool === ctx.catalog()[it.base]?.tool));
// Hasta 4 nombres de recetas ("…y 12 más": el martillo sirve para muchas).
const few = (list) => list.slice(0, 4).map((r) => r.name.toLowerCase()).join(', ') + (list.length > 4 ? ` y ${list.length - 4} más` : '');
const made = (ctx, it) => usedIn(ctx, it).filter((r) => !r.place);
const built = (ctx, it) => usedIn(ctx, it).filter((r) => r.place);
const wielded = (ctx) => ctx.catalog()[(ctx.self()?.items ?? []).find((i) => i.equipped && ctx.catalog()[i.base].cat === 'arma')?.base];
const actionsFor = (ctx, it) => ACTIONS.filter((a) => a.when(ctx.catalog()[it.base], it, ctx));

// Menú de lo que se puede empuñar (w) o poner (W). Cada objeto conserva su letra del inventario
// (como DCSS). Elegir algo equipado lo quita.
export function equipMenu(ctx, cats, title) {
  return menu({
    title,
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog())
      .map((r, i) => ({ ...r, letter: letterFor(i) }))
      .filter((r) => cats.includes(r.cat) || (cats.includes('arma') && ctx.catalog()[r.base].wield)), // issue #8: la caña también se empuña
    help: 'letra o Enter: equipar / quitar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    onPick: (row) => {
      ctx.send({ t: 'equip', id: row.id });
      return 'close';
    },
  });
}

// Ficha de un objeto del inventario con sus acciones (ACTIONS).
function itemView(ctx, id, back) {
  const item = () => (ctx.self()?.items ?? []).find((i) => i.id === id);
  return {
    onKey: (e) => {
      if (e.key === 'Escape') return void ctx.open(back);
      const it = item();
      if (!it) return;
      const list = actionsFor(ctx, it);
      const act = e.key === 'Enter' ? list[0] : list.find((a) => a.key === e.key);
      const r = act?.run(ctx, it);
      if (r === 'back') ctx.open(back);
      return r === 'close' ? 'close' : undefined;
    },
    render: () => {
      const it = (ctx.self()?.items ?? []).find((i) => i.id === id);
      if (!it) return '<div class="menu-empty">(ya no lo tienes)</div><div class="menu-help">Esc: volver</div>';
      const c = ctx.catalog()[it.base];
      return `<div class="menu-title ${it.equipped ? 'eq' : ''}">${esc(c.name)}${it.equipped ? ' (equipado)' : ''}</div>`
        + stats(c).map((l) => `<div>${esc(l)}</div>`).join('')
        + actionsFor(ctx, it).map((a) => `<div>${esc(a.key)}: ${esc(a.label(c, it, ctx))}</div>`).join('')
        + '<div class="menu-help">tecla de la acción (Enter: la primera) · Esc: volver</div>';
    },
  };
}

// G4d1 (#101): lo que se unta con veneno (como `coatable` de server/rules/poisons.js): un arma cuerpo a cuerpo o arrojadiza, una
// pila de munición, o una comida o bebida (no el veneno mismo).
const coatable = (c) => !!c && !c.poison && ((c.cat === 'arma' && !c.fireTiles && !c.entangle && !c.lasso) || c.cat === 'municion' || c.cat === 'comida');
// Elegir un objeto del inventario (test(item, catálogo)) para untar o con qué untar; pick(fila) manda la orden y cierra.
function coatMenu(ctx, title, test, pick) {
  return menu({
    title,
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog())
      .map((r, i) => ({ ...r, letter: letterFor(i) }))
      .filter((r) => test((ctx.self()?.items ?? []).find((i) => i.id === r.id) ?? {}, ctx.catalog()[r.base])),
    help: 'letra o Enter: elegir · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cancelar',
    onPick: (row) => (pick(row), 'close'),
  });
}

// Issue #8: lo que va en el carcaj (como `quiverable` de server/rules/items.js): munición, un arma arrojadiza apilable o
// algo marcado `quiver` (la piedra).
export const quiverable = (c) => !!c && (c.cat === 'municion' || !!c.quiver || (!!c.thrown && !!c.stack));

// Carcaj (Q): lo que puede ir en él, con su letra del inventario y su ficha al lado; elegirlo lo pone.
export function quiverMenu(ctx) {
  return menu({
    title: 'Carcaj: lo que dispara (con su arma empuñada) o arroja el autodisparo (p)',
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog())
      .map((r, i) => ({ ...r, letter: letterFor(i) }))
      .filter((r) => quiverable(ctx.catalog()[r.base]))
      .map((r) => ({ ...r, name: r.name + (r.base === ctx.self()?.quiver ? ' (en el carcaj)' : '') })),
    info: (r) => stats(ctx.catalog()[r.base]).map((l) => `<div>${esc(l)}</div>`).join(''),
    help: 'letra o Enter: ponerlo en el carcaj · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    onPick: (row) => (ctx.send({ t: 'quiver', base: row.base }), 'close'),
  });
}

// Elegir qué robar (dote, dotes D3): lo que lleva la víctima y no tiene puesto (`msg` = stealList del servidor: {dx, dy, name,
// items: [{id, base, qty, grade}]}); elegir manda `steal` con ese id (tira contra la CD del grado de lo elegido).
export function stealMenu(ctx, msg) {
  return menu({
    title: `¿Qué le robas a ${msg.name}? (tiras Juego de manos contra la dificultad de su grado)`,
    // La primera fila roba al azar (id −1: steal no lo encuentra y elige al azar), como sin la dote.
    items: () => [{ id: -1, name: 'lo primero que toques (al azar)', group: 'Rápido' },
      ...msg.items.map((i) => ({ id: i.id, base: i.base, name: `${named(ctx.catalog()[i.base], i.qty)} (${i.grade})`, group: i.grade }))],
    info: (r) => (r.base ? stats(ctx.catalog()[r.base]).map((l) => `<div>${esc(l)}</div>`).join('') : '<div>Tu mano toca algo al azar de lo que no lleva puesto, como sin la dote.</div>'),
    help: 'letra o Enter: robarlo · ↑↓ / numpad / Ctrl+j/k: mover · Esc: no robar',
    onPick: (row) => (ctx.send({ t: 'steal', dx: msg.dx, dy: msg.dy, id: row.id }), 'close'),
  });
}

// Nadar y trepar árboles (tecla "): interruptores del personaje (desactivados por defecto, para no meterse al agua ni subir a un
// árbol sin querer). Elegir uno lo cambia y el menú queda abierto para cambiar el otro.
const MOVES = [
  { id: 'swim', label: 'Nadar', info: 'Caminar hacia el agua honda tira Nadar (CD según el agua): cansa mucho y, si fallas por mucho, te hundes. Desactivado, no entras al agua (si ya estás en ella, puedes salir).' },
  { id: 'climb', label: 'Trepar árboles', info: 'Caminar hacia un árbol tira Trepar (CD 15): fallar por mucho es caer (1d6). Desactivado, no subes a los árboles. Los muros y las cercas se trepan aparte, pidiéndolo (mirar → Enter).' },
];
export function movesMenu(ctx) {
  return menu({
    title: 'Moverse: nadar y trepar',
    items: () => MOVES.map((m) => ({ ...m, name: `${m.label}: ${ctx.self()?.moves?.[m.id] ? 'SÍ' : 'NO'}` })),
    info: (r) => `<div>${esc(r.info)}</div>`,
    help: 'letra o Enter: activar / desactivar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    pass: true,
    onPick: (row) => void ctx.send({ t: 'moves', what: row.id }),
  });
}

// Arrojar (F): cualquier objeto, con su letra del inventario. Elegirlo pasa al apuntado.
// pick(id): qué hacer con lo elegido (por defecto apuntar; mirar → arrojar algo lo lanza a esa casilla, yendo si hace falta).
export function throwMenu(ctx, pick) {
  return menu({
    title: 'Arrojar (armas arrojadizas: daga, lanza, jabalina; lo demás es improvisado)',
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra o Enter: elegir y apuntar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cancelar',
    onPick: (row) => (pick ? (pick(row.id), 'close') : ctx.aim('throw', row.id)),
  });
}

// Pescar (p): elegir la carnada (con su letra del inventario); elegirla pasa a apuntar el anzuelo.
// pick(id): qué hacer con la carnada elegida (por defecto, apuntar el anzuelo; desde mirar, lanzarlo a esa casilla).
export function baitMenu(ctx, pick = (id) => ctx.cast(id)) {
  return menu({
    title: 'Pescar: ¿con qué carnada? (cada pez tiene sus gustos)',
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog())
      .map((r, i) => ({ ...r, letter: letterFor(i) }))
      .filter((r) => r.cat === 'carnada'),
    help: 'letra o Enter: elegir · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cancelar',
    onPick: (row) => pick(row.id),
  });
}

// confirm(ids): qué hacer con lo elegido (por defecto soltarlo a los pies; mirar → soltar ahí lo manda con `goto`).
export function dropMenu(ctx, confirm = (ids) => ctx.send({ t: 'drop', ids })) {
  return menu({
    title: 'Soltar',
    multi: true,
    items: () => rows(ctx.self()?.items ?? [], ctx.catalog()),
    help: 'letra / Espacio: marcar · , : todos · Enter: soltar · Esc: cancelar',
    onConfirm: confirm,
  });
}

// pile(): items [{id, base, qty}] del montón de la casilla (dx, dy) respecto del jugador (o []).
// confirm(ids): por defecto recoger de (dx, dy); mirar → recoger de lejos lo manda con `goto`.
export function pickupMenu(ctx, pile, dx = 0, dy = 0, confirm = (ids) => ctx.send({ t: 'pickup', ids, dx, dy })) {
  return menu({
    title: dx || dy ? 'Recoger (de la casilla de al lado)' : 'Recoger',
    multi: true,
    items: () => rows(pile(), ctx.catalog()),
    help: 'letra / Espacio: marcar · , : todos · Enter: recoger · Esc: cancelar',
    onConfirm: confirm,
  });
}
