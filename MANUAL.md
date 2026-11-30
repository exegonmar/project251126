# Manual del jugador

Un mundo enorme en ASCII que se juega en el navegador, con otros jugadores, en tiempo real y con reglas inspiradas en Dungeons & Dragons 3.5. No eliges clase: tu personaje se forma con lo que haces.

---

## 1. Primeros pasos
- **Cuenta**: al entrar por primera vez te registras con un usuario y una contraseña. Una cuenta solo puede estar conectada en un lugar a la vez.
- **Personaje**: la primera vez que entras eliges **cómo quieres empezar** (guerrero, arquero, pícaro, asesino, leñador o minero) y se tiran tus características (ver §3). Recibes el equipo de ese comienzo ya puesto. No es una clase: después entrenas lo que quieras.
- **Pantalla**: el mapa ocupa casi todo; a la derecha está el **chat y registro**, donde también aparece todo lo que pasa en combate, con colores según el tipo de mensaje.
- **Lo que ves**: solo ves lo que está en tu campo de visión (unos 20 m). Lo que ya viste y ahora no ves queda dibujado en gris. Montañas, árboles, rocas, juncos y muros tapan la vista. Tú eres `@`.
- **Barra de estado**: tu nombre, PG (verde, amarillo o rojo según cuánto te queda), nivel, y avisos: `[COMBATE]` si el modo combate está activo, `[EN EL SUELO]` si caíste, `[FANTASMA]` si moriste, `[FATIGADO n]`/`[EXHAUSTO n]` según tu agotamiento y `[CARGA MEDIA]`/`[CARGA PESADA]` con el peso que llevas.

## 2. Controles

### Movimiento
| Tecla | Acción |
|---|---|
| `h` `j` `k` `l` | ← ↓ ↑ → |
| `y` `u` `b` `n` | diagonales ↖ ↗ ↙ ↘ |
| flechas / numpad | lo mismo |

Manteniendo apretada la tecla sigues caminando (o corriendo) en esa dirección.

### Acciones
| Tecla | Acción |
|---|---|
| `!` | activar o desactivar el **modo combate**. Con él activo, moverte contra alguien lo ataca. |
| `f` | disparar el arco, la ballesta o la honda que empuñas |
| `F` | arrojar un objeto (cualquiera) |
| `R` | **correr** / dejar de correr (no se puede fatigado) |
| `s` | activar o desactivar el **sigilo** |
| `r` | robar a quien tengas al lado (pide la dirección) |
| `c` | **trabajar**: talar un árbol o picar roca y montaña al lado tuyo (pide la dirección) |
| `C` | **fabricar**: pedernal, fogata, avivar el fuego (§5) |
| `z` | **descansar** junto a una fogata encendida / dejar de descansar |
| `@` | hoja de personaje |
| `i` | inventario |
| `w` | empuñar un arma (o guardarla si eliges la que ya tienes en la mano) |
| `W` | ponerse o quitarse una armadura o un escudo |
| `g` o `,` | recoger lo que hay en el suelo |
| `d` | soltar objetos |
| `t` | escribir en el chat (`Enter` envía, `Esc` cancela) |
| `Esc` | cerrar la ventana abierta |

### Qué te dice el mapa (animaciones)
- **Lo que estás trabajando parpadea**: el árbol o la roca que talas o picas se ilumina y se apaga mientras dura el trabajo. También ves parpadear lo que trabajan los demás.
- **Destellos**: la casilla de quien recibe un golpe destella en **rojo**; un ataque fallado, en **gris**; quien cae al suelo, en **naranja**; quien muere, en **blanco**.
- **Estados**: el símbolo de alguien **en el suelo** alterna con `↓`; el de alguien **descansando**, con `z` azul; el de alguien **exhausto**, con `~` gris; el de alguien **fatigado** parpadea en amarillo apagado. **Tu `@` parpadea en rojo** cuando te queda menos de un tercio de tus PG.
- **El fuego titila**: una fogata encendida (`&`) cambia entre rojo, naranja y amarillo. Apagada queda **ceniza** (`,` gris).

### Menús
- Cada objeto tiene una **letra** (`a`–`z` y luego `A`–`Z`), y la conserva en todos los menús. Los objetos se ordenan por tipo (armas, armaduras, escudos) y nombre.
- Lo que llevas puesto sale en **verde** con "(equipado)".
- Para elegir: pulsa su letra, o mueve el cursor con flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k` y pulsa `Enter`.
- Al recoger o soltar varios objetos: la letra o `Espacio` marca, `,` marca todos, `Enter` confirma.
- En el inventario, al elegir un objeto ves su ficha y puedes equiparlo (`Enter`, `w` o `W`), arrojarlo (`F`) o soltarlo (`d`).

### Apuntar
Al disparar (`f`) o arrojar (`F`) aparece una línea desde ti hasta el objetivo, que empieza sobre el enemigo visible más cercano (o el último al que apuntaste).
- `Tab` o `Espacio`: siguiente objetivo. Teclas de movimiento: mover el cursor libremente.
- `f`, `.` o `Enter`: lanzar. `Esc`: cancelar.
- La línea se pone roja donde ya no llegas (fuera de alcance o tapado por algo).

## 3. Tu personaje
- Todos son **humanos**. **No hay clases**: lo que eres sale de lo que entrenas. El orden es: características (la tirada) → habilidades (lo que practicas) → nivel (todo lo que practicaste).

### Cómo empiezas
Al crear el personaje eliges un punto de partida. Se tiran 6 veces 4 dados de 6 caras (descartando el más bajo) y los resultados, de mayor a menor, van a las características que ese comienzo necesita:

| Comienzo | Características, de la más alta a la más baja | Equipo | Empiezas con rango 1 en |
|---|---|---|---|
| Guerrero | Fuerza, Constitución, Destreza, Sabiduría, Inteligencia, Carisma | maza ligera, escudo ligero de madera, armadura de cuero | Cuerpo a cuerpo |
| Arquero | Destreza, Sabiduría, Constitución, Fuerza, Inteligencia, Carisma | arco corto, 20 flechas, daga, armadura de cuero | Tiro con arco |
| Pícaro | Destreza, Inteligencia, Carisma, Constitución, Sabiduría, Fuerza | daga, armadura de cuero | Robar y Esconderse |
| Asesino | Destreza, Fuerza, Inteligencia, Constitución, Sabiduría, Carisma | daga, armadura de cuero | Apuñalar y Esconderse |
| Leñador | Fuerza, Constitución, Destreza, Sabiduría, Inteligencia, Carisma | hacha de batalla, armadura de cuero, pico ligero | Leñador |
| Minero | Fuerza, Constitución, Sabiduría, Destreza, Inteligencia, Carisma | pico pesado, armadura de cuero, hachuela | Minero |

Los combatientes empiezan además con una **hachuela** y un **pico ligero** para los oficios (§7); el leñador y el minero traen su herramienta grande y la del otro oficio. El hacha de batalla y el pico pesado son armas marciales: para pelear bien con ellas hace falta practicar Cuerpo a cuerpo.

El registro te muestra la tirada. **Las características no suben con el uso**: en los niveles 4, 8, 12, 16 y 20 ganas 1 punto que repartes tú (en la hoja, `+`).

### Título
Tu título dice **quién eres según tus habilidades**, y sube a medida que te vuelves experto. El registro te avisa cuando cambia.

| Estilo | Habilidad principal (y las que ayudan) | Títulos, de novato a maestro |
|---|---|---|
| Combatiente | Cuerpo a cuerpo (Correr) | Pendenciero, Soldado, Veterano, Campeón, Señor de la guerra |
| Arquero | Tiro con arco (Esconderse, Correr) | Tirador, Arquero, Ojo de halcón, Flecha certera, Maestro arquero |
| Hostigador | Lanzar (Correr) | Lanzapiedras, Jabalinero, Hostigador, Mano certera, Maestro lanzador |
| Pícaro | Robar (Esconderse) | Ratero, Pícaro, Sombra, Maestro ladrón, Príncipe de los ladrones |
| Asesino | Apuñalar (Esconderse) | Matón a sueldo, Asesino, Daga silenciosa, Segador, La muerte misma |
| Corredor | Correr | Andariego, Corredor, Mensajero veloz, Pies alados, Viento del camino |
| Leñador | Leñador | Hachero, Leñador, Talador, Señor del bosque, Gigante de los bosques |
| Minero | Minero | Picapedrero, Minero, Cantero, Maestro minero, Corazón de la montaña |
| Superviviente | Supervivencia (y algo de Leñador) | Acampante, Superviviente, Guardián del fuego, Hijo de la intemperie, Señor de lo salvaje |

- Gana el estilo en el que más rangos tienes (contando la principal el doble). El título sube con el rango de la habilidad principal: 1, 5, 10, 15 y 20.
- Sin rangos en ninguna habilidad principal, el título sale de tu característica más alta y cambia cada 5 niveles (por ejemplo, con Fuerza: Camorrista, Combatiente, Azote del campo, Coloso, Leyenda de acero).

### Hoja de personaje (`@`)
Nivel y XP, estilo, PG, CA (desglosada), ataque y daño con tu arma, iniciativa, velocidad, percepción, salvaciones, características, habilidades (rango, bono y avance), dotes y competencias.
- Flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k`: elegir una habilidad. **`L`**: bloquearla o desbloquearla (ver §5).
- **`+`**: gastar un punto de característica, si tienes.

## 4. Experiencia y niveles
- **Toda la experiencia viene de tus habilidades**: cada vez que una habilidad gana XP, también suma a tu XP total, y esa da el nivel.
- **Niveles**: nivel 2 con 1000 XP, 3 con 3000, 4 con 6000, 5 con 10 000… hasta el **nivel 20**. Pasado el 20 tus habilidades siguen mejorando.
- **Cada nivel** da PG (1d8 + modificador de Constitución) y mejores salvaciones. En los niveles 4, 8, 12, 16 y 20, además, **1 punto de característica** para repartir.
- **Matar** da XP a la habilidad con la que diste el golpe final (Apuñalar si fue un ataque furtivo), según lo peligroso que era frente a tu nivel: el perro salvaje da 100 a un personaje de nivel 1–3, el lobo 300. Lo que es muy débil para tu nivel no da nada. Un jugador vale como una criatura de VD igual a su nivel. Si algo muere desangrado, nadie gana esa XP.

## 5. Habilidades y competencias

### Habilidades
| Habilidad | Característica | Para qué sirve | Cómo se entrena |
|---|---|---|---|
| Cuerpo a cuerpo | Fuerza | tu ataque cuerpo a cuerpo: el rango es tu ataque base | atacando cuerpo a cuerpo |
| Tiro con arco | Destreza | tu ataque con arco, ballesta u honda | disparando |
| Lanzar | Destreza | tu ataque al arrojar cosas | arrojando |
| Apuñalar | Destreza | ataque furtivo (+1d6 cada 2 rangos) y golpe mortal | atacando a alguien desprevenido o flanqueado |
| Correr | Constitución | dotes Correr y Aguante | corriendo **en peligro**: en combate o perseguido |
| Esconderse | Destreza | que no te vean ni te oigan en sigilo | estando oculto mientras alguien intenta descubrirte |
| Robar | Destreza | quitarle cosas a otro jugador | robando |
| Leñador | Fuerza | talar árboles más rápido y con menos fallos | talando |
| Minero | Fuerza | picar roca y montaña más rápido y con menos fallos | picando |
| Supervivencia | Sabiduría | fabricar pedernal y fogatas con menos fallos | fabricando (`C`) |

- **El rango** sube con la XP de la habilidad, con la misma tabla que el nivel: si entrenas una sola cosa, su rango es igual a tu nivel. Repartirte entre muchas cuesta más.
- **La tirada**: d20 + rango + modificador de la característica. En Esconderse y Robar, la armadura y el escudo restan su penalizador.
- **Lo fácil no enseña**: cada intento da XP según lo difícil que era (lo que necesitabas sacar en el d20, hasta 20). Si no podías fallar, no aprendes nada; si fallas, aprendes la mitad. Pegarle a algo indefenso o correr por el campo sin peligro no sirve para entrenar.
- **Avistar y Escuchar** no son habilidades: tu **percepción** es tu modificador de Sabiduría + la mitad de tu nivel.

### Oficios: talar y picar
- Pulsa **`c`** y una dirección junto a un árbol (`T`, `A`), una roca (`O`) o la montaña (`^`). Necesitas **llevar** la herramienta (no hace falta empuñarla): un **hacha** (hachuela o hacha de batalla) para talar y un **pico** (ligero o pesado) para picar.
- El trabajo lleva un tiempo que se ve en la barra (`[TALANDO 12 s]`). **Moverte o pelear lo interrumpe.** Cuantos más rangos tengas en el oficio, más rápido: con rango 5 tardas la mitad, con rango 20 la quinta parte.
- Al terminar tiras d20 + rango + Fuerza contra la dificultad. Si sale, lo obtenido **cae a tus pies** (recógelo con `g`); si falla, puedes volver a intentarlo.

| Qué | Oficio | Dificultad | Tiempo (sin rangos) | Obtienes | Queda |
|---|---|---|---|---|---|
| Árbol, conífera | Leñador | 10 | 12 s | 3 troncos | el suelo del bosque |
| Acacia | Leñador | 10 | 12 s | 2 troncos | pasto seco |
| Roca | Minero | 12 | 8 s | 1 piedra | la roca aguanta unas 3 extracciones |
| Montaña / cumbre nevada | Minero | 15 / 18 | 15 s | 2 piedras | suelo de piedra: **abres un túnel** |

- Lo talado y lo picado **no vuelve a crecer**. Como siempre, lo fácil deja de enseñar: cuando los árboles ya no te dan XP, toca picar montaña.

### Supervivencia: fabricar, fogata y descanso
- Pulsa **`C`** para abrir el menú de fabricación: cada receta dice qué materiales pide y cuántos llevas. Fabricar tira d20 + Supervivencia + Sabiduría contra la dificultad y gasta un asalto.

| Receta | Materiales | Dificultad | Si sale | Si falla |
|---|---|---|---|---|
| Pedernal | 2 piedras | 10 | 1 pedernal al inventario | pierdes 1 piedra |
| Fogata | 3 troncos + 1 pedernal | 12 | enciendes una fogata en la casilla que elijas (libre y sin objetos, o sobre ceniza) | no pierdes nada |
| Avivar | 1 tronco | 5 | la fogata (o la ceniza) vuelve a arder 30 minutos | no pierdes nada |

- Una fogata **arde 30 minutos** y queda en ceniza; avívala con un tronco para que siga. No se puede pisar.
- **Descansar** (`z`): a **2 casillas o menos** de una fogata encendida, te sientas junto al fuego, **te curas 6 veces más rápido** (tu nivel en PG cada 10 s, siempre fuera de combate) y **se te pasa el agotamiento** (unos 3 minutos de 100 a 0). **Moverte, pelear o trabajar lo interrumpe**, y si el fuego se apaga dejas de descansar.

### Carga y agotamiento
**Carga**: lo que llevas pesa (todo, también lo que tienes puesto; mira el peso en el título del inventario `i` o en la hoja `@`). Tu Fuerza marca los límites:

| Fuerza | Ligera hasta | Media hasta | Máximo |
|---|---|---|---|
| 8 | 26 lb | 53 lb | 80 lb |
| 10 | 33 lb | 66 lb | 100 lb |
| 12 | 43 lb | 86 lb | 130 lb |
| 14 | 58 lb | 116 lb | 175 lb |
| 16 | 76 lb | 153 lb | 230 lb |
| 18 | 100 lb | 200 lb | 300 lb |

- **Media**: vas a 20 pies, tu Destreza a la CA no pasa de +3 y Esconderse y Robar tienen −3. **Pesada**: 20 pies, Destreza máx. +1, −6, y corres a ×3. Si tu armadura ya es peor, cuenta la armadura (no se suman).
- **No puedes pasar del máximo**: lo que no quepa no se recoge (y lo que robes o fabriques cae a tus pies). Sigue habiendo como mucho 52 objetos distintos (lo apilable, como los troncos, cuenta como uno).
- Ojo con los troncos: pesan 10 lb cada uno.

**Agotamiento** (0 a 100, en la hoja y en la barra): te cansa **trabajar** (más cuanto más tarda el trabajo: con más rangos te cansas menos), **pelear** (cada ataque que haces, y la mitad por cada ataque que recibes, te dé o no), **correr** y **caminar con carga media o pesada**. Con más Constitución te cansas menos.
- **Fatigado** (desde 50): −2 a Fuerza y Destreza y **no puedes correr**.
- **Exhausto** (desde 90): −6 a Fuerza y Destreza, **vas a media velocidad** y **no puedes correr ni trabajar**.
- **Recuperarte**: **descansando junto a una fogata** (`z`) se pasa rápido. Sin fogata también baja, pero muy lento (1 punto por minuto), y solo si estás quieto, fuera de combate y con carga ligera. Antes de una jornada larga lejos de todo, lleva pedernal y troncos.

### Tope total: especializarse
- La suma de los rangos de todas tus habilidades no puede pasar de **60**. Cuando una habilidad sube y te pasarías, **baja un rango la habilidad que llevas más tiempo sin usar** (nunca la que estás entrenando). El registro te avisa.
- **Bloquear** (`L` en la hoja): una habilidad bloqueada nunca baja. Si todas las demás están bloqueadas, la que entrenas no sube: su barra queda llena (“esperando: tope total”) hasta que desbloquees alguna.
- Así puedes cambiar de camino: un guerrero que empieza a entrenar sigilo va perdiendo lo que no usa, salvo lo que bloquee.

### Dotes
Capacidades especiales que tienes mientras cumplas sus requisitos (si pierdes rangos por debajo, la pierdes; el registro te avisa).

| Dote | Requisitos | Qué da |
|---|---|---|
| Correr | Correr 3 | corres a ×5 (×4 con armadura pesada) |
| Aguante | Correr 6 | +4 a las tiradas de Constitución para seguir corriendo |
| Golpe mortal | Apuñalar 8, Esconderse 6, Destreza 15 | ver §6, Apuñalar |

### Competencias
Saber llevar una armadura o un escudo.

| Competencia | Ataques recibidos para aprenderla | Requiere |
|---|---|---|
| Armadura ligera | (se empieza con ella) | — |
| Armadura media | 150 | Armadura ligera |
| Armadura pesada | 200 | Armadura media |
| Escudos | 100 | — |

- **Sin competencia**, el penalizador de la armadura o el escudo se resta a tu ataque. Cada ataque que recibes con ella puesta cuenta; la hoja muestra el porcentaje y el registro avisa al completarla.
- Las **armas** no tienen competencia: cualquiera sabe usar las sencillas. Las **marciales** (espadas, hacha, arcos) dan −4 si no tienes ningún rango en su habilidad (Cuerpo a cuerpo para las de mano, Tiro con arco para los arcos).

## 6. Combate
- **Tiempo real**: un **asalto** dura 1,5 segundos. Cada uno ataca como mucho una vez por asalto.
- **Atacar**: activa el modo combate con `!` y muévete contra el objetivo. Sin el modo combate, chocar con alguien no hace nada (te lo recuerda el registro). Cuidado: hay PvP, también puedes atacar a otros jugadores y ellos a ti.
- **La tirada**: d20 + tu ataque (rango de Cuerpo a cuerpo + Fuerza) contra la **CA** del objetivo. Si iguala o supera, impactas. Un 20 natural siempre impacta y un 1 natural siempre falla. El registro muestra la tirada completa: `14+3 = 17 contra CA 15`.
- **Críticos**: cada arma amenaza crítico con ciertos resultados (la espada larga con 19–20). Si amenazas, se tira otra vez para confirmar; si se confirma, el daño se multiplica (×2, ×3 según el arma).
- **Daño**: el dado del arma + tu modificador de Fuerza (×1,5 con armas a dos manos).
- **CA**: 10 + armadura + escudo + Destreza (la armadura limita cuánta Destreza cuenta).
- **Velocidad**: un humano camina 30 pies (unas 4 casillas por segundo); con armadura media o pesada, 20 pies.
- **Iniciativa**: si dos ataques ocurren a la vez, va primero quien tiene más Destreza (tirada de d20 + Destreza).
- **Equiparse** en combate gasta tu ataque de ese asalto.

### Correr
- **`R`** activa o desactiva la carrera. Corres a **×4** tu velocidad (×3 con armadura o carga pesada; fatigado no puedes correr): un humano pasa de unas 4 a unas 16 casillas por segundo. La barra de estado muestra `[CORRIENDO · aliento N/M]`.
- **Mientras corres** no puedes atacar, disparar, arrojar ni robar, y estás **desprevenido**: quien te ataque no cuenta tu Destreza en tu CA (y un pícaro te puede meter su ataque furtivo). Correr y el sigilo no se pueden usar a la vez.
- **Aliento**: puedes correr tantos asaltos como tu **Constitución**. Después, cada asalto tiras Constitución contra 10 + los asaltos de más. Si fallas, te quedas **sin aliento**: dejas de correr y no puedes volver a hacerlo durante 15 s (`[SIN ALIENTO]`). Sin correr, recuperas el aliento poco a poco (un asalto por asalto).
- Correr **en peligro** (en combate o perseguido por una criatura) entrena la habilidad Correr; correr por el campo sin peligro no. Con Correr 3 ganas la dote **Correr** (×5; ×4 con armadura pesada) y con Correr 6 la dote **Aguante** (+4 a las tiradas de Constitución).
- **Las criaturas también corren** si tú corres y estás lejos: escapar depende de quién tenga más aliento (y de esconderte cuando las pierdas de vista).

### Combate a distancia
- **Disparar** (`f`): empuña un arco, una ballesta o una honda y lleva su munición (flechas, virotes o balas). Cada disparo gasta una.
- **Arrojar** (`F`): puedes arrojar **cualquier objeto**. Daga, lanza y jabalina están hechas para eso; cualquier otra cosa es un arma improvisada (−4 al ataque, 1d4 de daño, poco alcance). Si arrojas tu arma, te quedas sin ella hasta recogerla.
- **La tirada**: d20 + rango de **Tiro con arco** (al disparar) o de **Lanzar** (al arrojar) + **Destreza**, −2 por cada incremento de distancia que superes (el incremento depende del arma; cada casilla son 5 pies), −4 con un arma marcial sin rangos en esa habilidad, y −4 si el objetivo está peleando cuerpo a cuerpo con otro.
- **Alcance**: 10 incrementos disparando, 5 arrojando, y nunca más allá de lo que ves.
- **Daño**: el del arma. Las arrojadizas y la honda suman tu Fuerza; los arcos solo la restan si es negativa; la ballesta no la usa.
- **Por dónde va**: el proyectil sigue la línea recta y golpea al **primero** que se cruce. Muros, columnas, árboles y otras cosas opacas lo frenan.
- **Después**: lo que lanzas cae al suelo donde llegó y puedes recogerlo. La munición que impacta se rompe la mitad de las veces. Al recoger munición se junta con la que ya llevas.
- Disparar o arrojar comparte el asalto con el cuerpo a cuerpo: un ataque cada 1,5 s.
- Con un arco o una ballesta en las manos, si chocas contra alguien en modo combate peleas a puñetazos.

### Sigilo y robo
- **Sigilo** (`s`): vas a media velocidad e intentas ocultarte. La barra de estado muestra `[SIGILO]`, `[OCULTO]` cuando nadie te ve o `[OCULTO · te ven N]` si alguien te tiene localizado.
- **Quien ya te estaba mirando te sigue viendo**: para esconderte de alguien tienes que salir de su vista (detrás de una columna, de árboles, de juncos) y volver a entrar sin que te descubra.
- Cada asalto, quien te tiene a la vista y no te ha descubierto tira su percepción (**Avistar**) contra tu **Esconderse** (−1 por cada 2 casillas de distancia; −10 para ti si no tienes nada opaco al lado donde cubrirte). Si te moviste, también tira **Escuchar** contra tu Esconderse. Si gana alguna, te descubre (te avisa el registro).
- Quien no te ha descubierto **no te ve**: no apareces en su pantalla, las criaturas no te persiguen y no lee lo que haces.
- **Atacar sin ser visto**: el objetivo está desprevenido: +2 a tu ataque y no suma su Destreza a la CA. Atacar o recibir un ataque te deja a la vista; si sigues en sigilo, al asalto siguiente vuelves a intentar ocultarte.
- **Robar** (`r` + dirección): solo a otro jugador que tengas al lado. Tiras **Robar**: con 20 o más te llevas un objeto al azar de los que no lleva puestos. La víctima tira su percepción contra tu tirada: si la iguala, se da cuenta y quedas a la vista. Si no se da cuenta, ni se entera. Robar gasta tu acción del asalto.

### Apuñalar: pícaro y asesino
- **Ataque furtivo**: si impactas a alguien **desprevenido** (no te descubrió) o **flanqueado** (tienes a otro enemigo suyo justo del lado opuesto: una criatura que lo persigue o un jugador en modo combate), le haces +1d6 de daño por cada 2 rangos de **Apuñalar** (redondeando hacia arriba). A distancia solo vale a 6 casillas o menos, y no hay flanqueo. El log lo muestra: "(ataque furtivo +2d6: 7)".
  - Esos ataques entrenan Apuñalar aunque todavía no tengas ningún dado.
- **Golpe mortal** (dote: Apuñalar 8, Esconderse 6 y Destreza 15; el registro te avisa).
  - Cómo se usa: en sigilo y sin que te descubra, **observa** a tu objetivo durante 3 asaltos (4,5 s) y atácalo cuerpo a cuerpo.
  - Si impactas, tira Fortaleza contra 10 + tus dados de furtivo + tu modificador de Inteligencia. Si falla, una criatura muere en el acto y un jugador cae moribundo.
  - Si te descubre o lo pierdes de vista, el estudio vuelve a empezar.

### Caer y morir
- **0 PG**: incapacitado. **Por debajo de 0**: moribundo, caes al suelo, no puedes moverte ni atacar y pierdes 1 PG por asalto. Cada asalto tienes un 10 % de dejar de desangrarte. Si te vuelven a golpear, vuelves a desangrarte.
- **−10 PG**: mueres y te conviertes en **fantasma**. Tus objetos quedan todos en el suelo donde caíste. Los fantasmas atraviesan a los demás, no atacan ni tocan objetos. Todavía no hay forma de revivir fuera de la arena.
- **Curación**: fuera de combate (10 s sin atacar ni ser atacado) recuperas tantos PG como tu nivel cada minuto; **descansando junto a una fogata** (`z`), cada 10 segundos.

## 7. Objetos
- Tres ranuras: **arma**, **armadura** y **escudo**. Un arma a dos manos no se puede usar con escudo.
- En el suelo: `)` es un arma, `[` una armadura o un escudo, `(` munición, `=` un tronco y `*` una piedra. Varios objetos en la misma casilla forman un **montón** (se dibuja en blanco). Al pisarlo, el registro te dice qué hay.
- Sin arma peleas con los puños (1d3).

### Armas
| Arma | Tipo | Manos | Daño | Crítico |
|---|---|---|---|---|
| Garrote | sencilla | 1 | 1d6 | 20/×2 |
| Daga | sencilla | 1 | 1d4 | 19–20/×2 |
| Maza ligera | sencilla | 1 | 1d6 | 20/×2 |
| Lanza | sencilla | 2 | 1d8 | 20/×3 |
| Espada corta | marcial | 1 | 1d6 | 19–20/×2 |
| Espada larga | marcial | 1 | 1d8 | 19–20/×2 |
| Hacha de batalla | marcial | 1 | 1d8 | 20/×3 |
| Espadón | marcial | 2 | 2d6 | 19–20/×2 |
| Hachuela | marcial | 1 | 1d6 | 20/×3 |
| Pico ligero | marcial | 1 | 1d4 | 20/×4 |
| Pico pesado | marcial | 1 | 1d6 | 20/×4 |

Las hachas (hachuela, hacha de batalla) y los picos también son **herramientas** para los oficios: basta con llevarlas.

### Armas a distancia y arrojadizas
| Arma | Tipo | Manos | Daño | Crítico | Incremento | Munición |
|---|---|---|---|---|---|---|
| Daga | sencilla | 1 | 1d4 | 19–20/×2 | 10 pies | se arroja |
| Lanza | sencilla | 2 | 1d8 | 20/×3 | 20 pies | se arroja |
| Jabalina | sencilla | 1 | 1d6 | 20/×2 | 30 pies | se arroja |
| Honda | sencilla | 1 | 1d4 | 20/×2 | 50 pies | balas de honda |
| Ballesta ligera | sencilla | 2 | 1d8 | 19–20/×2 | 80 pies | virotes |
| Arco corto | marcial | 2 | 1d6 | 20/×3 | 60 pies | flechas |
| Arco largo | marcial | 2 | 1d8 | 20/×3 | 100 pies | flechas |

La munición viene en pilas (`20 flechas`).

### Armaduras y escudos
| Pieza | Tipo | CA | Des máx. | Penalizador | Velocidad |
|---|---|---|---|---|---|
| Armadura acolchada | ligera | +1 | 8 | 0 | 30 |
| Armadura de cuero | ligera | +2 | 6 | 0 | 30 |
| Cuero tachonado | ligera | +3 | 5 | −1 | 30 |
| Camisote de mallas | ligera | +4 | 4 | −2 | 30 |
| Cota de mallas | media | +5 | 2 | −5 | 20 |
| Armadura de bandas | pesada | +6 | 1 | −6 | 20 |
| Escudo ligero de madera | escudo | +1 | — | −1 | — |
| Escudo pesado de madera | escudo | +2 | — | −2 | — |

### Materiales
| Material | Peso | Se obtiene |
|---|---|---|
| Tronco | 10 lb | talando |
| Piedra | 5 lb | picando roca o montaña |
| Pedernal | 1 lb | fabricándolo con 2 piedras (`C`) |

Se juntan en una pila al recogerlos (`3 troncos`). Sirven para fabricar (`C`, §5).

## 8. Criaturas
Por ahora solo aparecen en la arena. Todas son agresivas: atacan a quien ven.

| Criatura | Letra | PG aprox. | CA | Ataque | Velocidad | VD |
|---|---|---|---|---|---|---|
| Perro salvaje | `d` (marrón) | 6 | 15 | mordisco +2, 1d4+1 | 40 | 1/3 |
| Lobo | `d` (gris) | 13 | 14 | mordisco +3, 1d6+1 | 50 | 1 |
| Rata terrible | `r` | 5 | 15 | mordisco +4, 1d4 | 40 | 1/3 |
| Kobold | `k` | 4 | 15 | lanza +1, 1d6−1 | 30 | 1/4 |

Si pierden de vista a su presa, dejan de perseguirla y deambulan: las columnas, los juncos y los árboles sirven para escapar.

## 9. Arena de pruebas
Un servidor aparte para probar el combate: un círculo de piedra con columnas, un estanque, juncos, árboles, rocas, un macizo de montaña para picar y un pasillo estrecho. Se reinicia cada vez que se levanta (hay que registrarse de nuevo). Allí se pueden usar comandos escribiendo en el chat:

| Comando | Efecto |
|---|---|
| `/ayuda` | lista los comandos |
| `/lista` | criaturas y objetos disponibles |
| `/spawn <criatura> [n] [distancia]` | hace aparecer criaturas cerca (máx. 20); con distancia, a esas casillas en una dirección al azar |
| `/give <objeto> [n]` | te da objetos (máx. 10; la munición en pilas de 20) |
| `/heal` | PG al máximo |
| `/revivir` | vuelves de fantasma a la vida |
| `/xp <n>` | suma experiencia general (sube de nivel, sin tocar habilidades) |
| `/set <car> <valor>` | cambia una característica (`fue des con int sab car`) |
| `/hab <habilidad> <rango>` | fija el rango de una habilidad (`cuerpo_a_cuerpo tiro_con_arco lanzar apunalar correr esconderse robar lenador minero supervivencia`, 0 a 20); al subir respeta el tope total |
| `/comp <competencia>` | da o quita una competencia (`ligera media pesada escudo`) |
| `/fatiga <0-100>` | fija tu agotamiento (50 fatigado, 90 exhausto) |
| `/reset` | borra criaturas y objetos del suelo |

## 10. Glosario
- **PG** (puntos de golpe): tu vida.
- **CA** (clase de armadura): lo difícil que es impactarte.
- **Ataque base**: lo que sumas al d20 por tu entrenamiento: el rango de Cuerpo a cuerpo, Tiro con arco o Lanzar según cómo ataques.
- **Salvaciones** (Fortaleza, Reflejos, Voluntad): resistencia a venenos, explosiones, magia… (todavía no se usan).
- **VD** (valor de desafío): lo peligrosa que es una criatura; decide cuánta XP da.
- **Modificador**: lo que aporta una característica: (valor − 10) / 2, redondeado hacia abajo. Con 14, +2; con 8, −1.
- **Competencia**: saber llevar un tipo de armadura o escudo.
- **Rango**: lo que sabes de una habilidad; se suma a su tirada. Sube con la XP de la habilidad.
- **Tope total**: la suma de todos tus rangos (60 como mucho).
- **Desprevenido**: no te ve venir: no suma su Destreza a la CA.
- **Flanquear**: atacar a alguien que tiene a otro enemigo suyo justo del lado opuesto.
- **Dote**: una capacidad especial que tienes mientras cumplas sus requisitos (Correr, Aguante, Golpe mortal).
- **Asalto**: 1,5 s, el tiempo de un ataque.
- **Aliento**: cuánto puedes seguir corriendo; depende de tu Constitución.
