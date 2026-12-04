# Hoja de ruta: Supervivencia y agricultura

Pedido del usuario: falta un **incentivo para salir de la ciudad** y un **componente de supervivencia**. El jugador no pasa hambre ni sed y no tiene por qué asentarse para producir y tener estabilidad. Hace falta además una habilidad nueva, **Agricultura**, para producir lo básico para las personas y para los animales que ya se crían. Es un cambio grande y se hace de a poco, en fases.

La idea: en la ciudad la comida cuesta el doble y el agua de la fuente no alcanza para viajar. La agricultura da una razón para quedarse en un lugar: los cultivos tardan días, hay que regarlos, cercarlos y elegir buena tierra.

**Estado: cerrada y en `main` (2026-12-04), las 7 fases probadas y aprobadas por el usuario.** Rama: `supervivencia`. Flujo: una fase por commit cuando el usuario la aprueba; al cerrar, merge squash a `main` + commit `DOCS`.

## Decisiones del usuario
- **Castigo progresivo, se puede morir.** Con hambre o sed: no se cura solo y se cansa el doble. Famélico o deshidratado: tiradas de Constitución estilo D&D 3.5 que quitan Con temporal. Con Con 0, muere.
- **Ritmo**: 2 comidas y 4 tragos por día de juego (hambre en ~1 h real, sed en ~30 min). Solo corre conectado.
- **Agua**: agua dulce (ríos, lagos, arroyos, vados, foso, fuente) y odre. El mar no se bebe.
- **La cerveza** pone penalizaciones a las características: "esto es D&D en el fondo" (fase 5).
- **Para que convenga asentarse**: animales que comen los cultivos (hay que cercar), riego, cultivos según bioma y **clima** (eventos: llueve, nieva o no, y eso afecta los cultivos).
- El estado `[COMIDO]` (`stats.fedUntil`) pasa a ser «sin hambre».
- No entra: la cama propia como punto de reaparición.
- **Enfermedad y curación** (fase agregada por el usuario tras ver que la fiebre de comer crudo no tenía cura): sacerdote del templo **y** hierbas medicinales. **Las hierbas y la sanación con hierbas son parte de Supervivencia.**
  - **Precio del sacerdote**: el de D&D 3.5, **150 po** (*quitar enfermedad*: conjuro de nivel 3 × nivel de lanzador 5 × 10 po).
  - **El remedio cuenta como una salvación superada**, como «tratar enfermedad» de D&D pero con Supervivencia.
- Arena: `/enfermedad` para probar la fiebre sin esperar (entró en la fase 1).
- **Revisión de la fase 5** (fase 7, pedida por el usuario, «lo último que hacemos»: no seguir escalando): **cualquiera siembra y cosecha en cualquier surco** (el usuario lo aclaró después de la fase 7: se había explicado mal); **molino de piedra** (estación: dos piedras y una palanca) en vez de molino de mano, del Mampostero con 2 bloques y un mango; **el pan lleva harina y agua**; **odres con volumen** (tragos, no pilas), como en D&D (½ galón = 2 tragos), y **recipientes intermedios** (el balde); el **barril** lleva 40 galones de **un solo líquido** (agua, leche, cerveza…); la **cerveza es un líquido más** (odre de cerveza; se borra la jarra); habilidades **Cocina** y **Cervecería** (la cervecería también hace otras bebidas fermentadas: **hidromiel**); **panales** en el campo con **abejas** (critters), «algo muy sencillo».

## Fases

### Fase 1 — Hambre y sed del jugador (probada)
- **Hambre y sed de 0 a 100** (`stats.hunger`/`thirst`, `rules/needs.js`, `needsSystem`/`setNeed`). No suben fuera del mundo, como fantasma ni en la cárcel.
- **Etapas**:
  - **Con hambre o con sed** (50): no se cura ni descansando y todo cansa el doble.
  - **Famélico o deshidratado** (80): tirada de Con cada 10 min (hambre) o cada 5 min (sed), con CD 10 + 1 por cada tirada anterior y Aguante +4. Si falla, −1 Con.
- **Comer**: cada comida quita lo suyo (`food`/`water` en `ITEMS`). El campamento come y bebe solo cuando hay hambre o sed, y sin hambre ni sed cura ×6.
- **Beber y llenar odres** en agua dulce, desde mirar → `Enter` (a cualquier distancia) o desde la ficha del odre. Objeto nuevo: `odre_de_agua`.
- **Se ve en el juego**: la barra, la hoja y el estado en el mapa (alterna con `%`).
- **Arena**: `/hambre <n> [@j]`, `/sed <n> [@j]` y `/enfermedad <contagiar|avanzar|curar> [@j]` (la fiebre de comer crudo, sin esperar días).

### Fase 2 — Enfermedad y curación (probada)
- **Hierbas medicinales** (Supervivencia):
  - **Dónde**: se encuentran inspeccionando hierba, pasto y musgo (`FIND`, con CD de Buscar).
  - **Remedio de hierbas**: receta de Supervivencia junto a una fogata (2 hierbas).
  - **Aplicarlo**: a uno mismo (desde la ficha) o a otro jugador de al lado (mirar → `Enter`). Quien lo aplica tira Supervivencia contra la CD de la enfermedad (fiebre, 12). Si pasa, cuenta como **una salvación superada ya** (dos seguidas curan); si falla, se pierde el remedio. Da XP de Supervivencia (`rollXp`) y cansa.
- **Sacerdote del templo**: NPC nuevo junto al altar (punto en el plano de la ciudad).
  - Cura la enfermedad por **150 po**, que van a su bolsa (las monedas no se crean).
  - Come y duerme como los demás NPC, y reaparece cada día.
- **Arena**: dar hierbas con `/give` y `/enfermedad avanzar` para ver las salvaciones.

### Fase 3 — Agricultura (probada)
- **Decidido sin el usuario** (anotado para revisar):
  - Sembrar no tira (la tirada está al arar y al cosechar). Cosechar mal da la mitad y una semilla.
  - Riego: un odre riega 3×3 por un día de juego; con agua dulce a ≤ 2 casillas, riego permanente. Sin agua 2 días, el cultivo muere; el maduro espera.
  - ~~Solo el dueño del surco siembra y cosecha~~: cambiado por el usuario (fase 7): cualquiera siembra y cosecha; el dueño recibe los avisos.
  - Los cultivos se dibujan encima del surco (un solo id de tile, `;`), en una tabla propia.
  - En la arena no hay biomas: crece todo en cualquier lado.
  - La azada la forja y la vende el herrero (sin versión de carpintero).
- **Habilidad nueva, Agricultura** (Sab, como Oficio (granjero) de D&D 3.5). Trae el arquetipo **Granjero** y el título granjero/a.
- **Herramienta**: azada (la hacen el herrero y el carpintero).
- **Ciclo**: arar → sembrar → regar → crecer en días de juego (brote → creciendo → maduro) → cosechar (producto + semillas). Una planta sin riego pasados N días se seca.
- **Cultivos por bioma**:

| Cultivo | Biomas | Para qué |
|---|---|---|
| Trigo | pradera, sabana, bosque | harina y pan (fase 5); paja |
| Cebada | pradera, taiga | cerveza (fase 5); grano para las aves |
| Nabo | bosque, taiga, tundra | se come; aguanta la helada |
| Arroz | pantano (en barro) | se come cocido |
| Alfalfa | pradera, sabana | forraje; vuelve a crecer después de segarla |

- **Semillas**: aparecen al inspeccionar la hierba del bioma. El buhonero vende solo las de la zona de la ciudad.
- **Hierbas medicinales** como cultivo (las de la fase 2), para no depender de encontrarlas.
- **Lo sembrado tiene dueño** (`isMine`). No se siembra dentro de la ciudad.
- **Dónde se guarda**: los cultivos van en una tabla `crops` y ocupan 1 o 2 ids de tile. Hoy quedan solo 12 ids libres: la forma de dibujarlos se decide al empezar la fase.
- **Arena**: `/crecer`, `/sembrar`.

### Fase 4 — Clima (probada)
- **Decidido sin el usuario** (anotado para revisar):
  - Resistir el clima = Fortaleza CD 15 + 1 por tirada anterior seguida cada ⅛ de día (frío y calor de la DMG), +2 con 5 rangos de Supervivencia. Fallar: el frío cansa 10, el calor suma 12 de sed (dobla la sed). Sin daño no letal.
  - Hace frío bajo la nieve y siempre en el glaciar y la montaña nevada; una fogata a 2 casillas protege. Calor: desierto sin lluvia.
  - La lluvia apaga la fogata salvo que el jugador más cercano (a 2 casillas) supere Supervivencia CD 15. No hay techos: toda fogata está al descubierto.
  - La nieve hiela con 50 % (por cada clima de nieve) los cultivos no maduros que no son nabo.
  - El clima sale del bioma del centro de la región y es el mismo en toda ella; en la arena, despejado salvo `/clima` (que vale para todo el mundo).
- **El clima es igual en toda una región** (768 m) y cambia cada ¼ de día. Sale de la seed, así que no hay que guardarlo.
  - **Depende del bioma**: en el pantano llueve seguido, en el desierto casi nunca y en las zonas frías nieva.
- **Efectos**: la lluvia riega los cultivos y puede apagar las fogatas al descubierto; la nieve hiela los cultivos que no la aguantan.
- **Se ve en el juego**: lluvia y nieve animadas en el mapa (`FRAME_MS`), `[LLUEVE]` y `[NIEVA]` en la barra, y leer la zona (`X`) dice el clima.
- **Arena**: `/clima lluvia|nieve|despejado`.

### Fase 5 — Cocina y cerveza (probada)
- **Decidido sin el usuario** (anotado para revisar):
  - Moler, hornear, cocer y preparar cerveza son de **Supervivencia** (no hay habilidad de cocinero ni cervecero). El molino de mano es una herramienta (no una estación).
  - El barril usa 3 ids de tile (`}` vacío, `<` con mosto, `>` con cerveza) y el rebrote genérico para fermentar 2 días; da 6 jarras. Sin cerradura: cualquiera saca la cerveza (como los cofres).
  - Cerveza: Fortaleza CD 10 + 2 por jarra de la última hora real; ebrio y mareado duran media hora desde el último fallo. Quita 40 de sed y 5 de hambre. El campamento no bebe cerveza solo.
  - La taberna no fabrica cerveza (no tiene barril): vende la que le vendan los jugadores. Hornea pan y cuece arroz con lo que compra; compra trigo y cebada aunque no los use (para revender).
- **Pan**: molino de mano (Mampostero) → harina → pan, que dura mucho y sirve para viajar.
- **Cerveza**: cebada + agua en un barril (Carpintero), que fermenta N días y da jarras. Quita la sed.
  - **Penalización**: cada jarra pide una tirada de Fortaleza. Si falla, **ebrio** (−2 Des y −2 Sab por un rato); con más fallos, **mareado**.
- **La taberna**: el tabernero compra la cosecha y hace pan y cerveza (`MAKES`).
- **Arena**: `/fermentar`.

### Fase 6 — Animales y cultivos (probada)
- **Decidido sin el usuario** (anotado para revisar):
  - Comen lo sembrado los herbívoros y omnívoros **sin dueño** (salvajes y ganado suelto) en cualquier etapa, una casilla por bocado; las mascotas no. Van si lo ven a su distancia de percepción (sin mirar la línea de visión) y tienen hambre (desde el umbral de la comida en el suelo).
  - No hay heno aparte: el forraje de la alfalfa ya no se pudre y hace de heno. La paja sale de cosechar trigo y cebada (2).
  - La crianza y la lealtad **no se tocaron**: el balance lo hace el usuario con la granja funcionando.
- **Los herbívoros salvajes y el ganado suelto comen lo sembrado**, así que hay que cercar el campo.
- **Comida para los animales**: heno y paja que no se pudren, para el comedero; el grano sirve para las aves.
- **Cierre**: se ajustan la crianza y la lealtad para que una granja con corral se mantenga sola.

### Fase 7 — Líquidos, molino de piedra, Cocina, Cervecería, miel e hidromiel (probada)
- **Líquidos**: un trago = ¼ de galón (2 lb); se beben 4 al día. Odre 2 tragos, balde 12 (3 galones), barril 160 (40 galones). Un solo líquido por recipiente: agua, leche, cerveza, hidromiel. Se bebe de a un trago; vacío queda el recipiente.
- **Barril** (mirar → `Enter`): echar lo de tus odres y baldes, llenarlos de él; cualquiera prepara cerveza (cebada) o hidromiel (miel) con el agua que tiene. Desmontarlo lo derrama.
- **Molino de piedra** (Mampostero): estación de moler. **Pan y arroz** llevan 1 trago de agua.
- **Cocina** (asar, moler, pan, arroz) y **Cervecería** (el barril): habilidades nuevas (Sab).
- **Panales** silvestres (bosque y pradera) con abejas alrededor: `c` da miel y queda vacío 2 días.
- **Decidido sin el usuario** (anotado para revisar):
  - Balde de **3 galones** (12 tragos; 26 lb lleno), de madera: lo hace y vende el Carpintero (3 tablas). El barril de 40 galones es el que aprobó el usuario.
  - Un odre o balde a medias pesa y vale como lleno (más simple). Regar gasta 2 tragos (lo que antes era un odre).
  - Fermentar: 1 cebada o 1 miel **cada 8 tragos** de agua (todo el barril de una vez); Cervecería CD 12 la cerveza, 14 el hidromiel; si falla se pierde 1 ingrediente y el agua queda. La leche no va al barril (se agria). Sin cerradura: cualquiera echa, saca y prepara (el trabajo es libre: decisión del usuario).
  - Por trago: agua 60 de sed; leche 50 de sed y 25 de hambre; cerveza 40 y 5; hidromiel 30 y 10. Precio por trago: leche 3 pc, cerveza 5 pc, hidromiel 8 pc.
  - Cocer arroz también lleva 1 trago de agua. Los NPC (taberna) cocinan sin gastar agua.
  - La taberna no compra agua y el sueldo de la ciudad se calcula solo con los platos (los odres de bebida son caros y lo inflaban).
  - Panal: Supervivencia CD 12, 2 tarros de miel, rebrota en 2 días; no pica (las abejas son critters asustadizos). Aparecen en los chunks que nadie visitó todavía; para todo el mundo, `npm run generate`. En la arena hay dos.
  - Abeja: adaptada de la mosca; también es carnada (la trucha la come).
  - La XP de cocinar ganada antes en Supervivencia se queda en Supervivencia.
- **Barriles de la taberna** (pedido del usuario después de la fase 7): dos barriles del tabernero (cerveza, hidromiel) junto a su cofre. **Decisiones del usuario**: se llenan con **lo que le venden** (él no fermenta: depende de los cerveceros); vende **las dos formas**: un trago en la barra o llenando tus odres, por trago; **sin barril de agua** para la cocina; tocarlos es **delito**.
  - Decidido sin el usuario: sacar de su barril es **robo**; **echarle** su misma bebida se permite (es un regalo; otra bebida no). Precio por trago = el de D&D × 2 (cerveza 10 pc, hidromiel 16 pc); al comprar paga el recipiente vacío más la mitad por trago. Si el barril no tiene lugar, el odre va entero a su cofre, como antes. Lo robado del barril no se devuelve al apresar (no es un objeto).
- **Arena**: `/fermentar` (termina lo que fermenta), `/give balde_de_agua`, `/give miel`, `/spawn abeja`.
