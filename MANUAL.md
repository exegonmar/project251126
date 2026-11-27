# Manual del jugador

Un mundo enorme en ASCII que se juega en el navegador, con otros jugadores, en tiempo real y con reglas inspiradas en Dungeons & Dragons 3.5. No eliges clase: tu personaje se forma con lo que haces.

---

## 1. Primeros pasos
- **Cuenta**: al entrar por primera vez te registras con un usuario y una contraseña. Una cuenta solo puede estar conectada en un lugar a la vez.
- **Personaje**: al crear la cuenta se tiran tus características (ver §3) y recibes un equipo inicial ya puesto: maza ligera, armadura de cuero y escudo ligero de madera.
- **Pantalla**: el mapa ocupa casi todo; a la derecha está el **chat y registro**, donde también aparece todo lo que pasa en combate, con colores según el tipo de mensaje.
- **Lo que ves**: solo ves lo que está en tu campo de visión (unos 20 m). Lo que ya viste y ahora no ves queda dibujado en gris. Montañas, árboles, rocas, juncos y muros tapan la vista. Tú eres `@`.
- **Barra de estado**: tu nombre, PG (verde, amarillo o rojo según cuánto te queda), nivel, y avisos: `[COMBATE]` si el modo combate está activo, `[EN EL SUELO]` si caíste y `[FANTASMA]` si moriste.

## 2. Controles

### Movimiento
| Tecla | Acción |
|---|---|
| `h` `j` `k` `l` | ← ↓ ↑ → |
| `y` `u` `b` `n` | diagonales ↖ ↗ ↙ ↘ |
| flechas / numpad | lo mismo |

### Acciones
| Tecla | Acción |
|---|---|
| `!` | activar o desactivar el **modo combate**. Con él activo, moverte contra alguien lo ataca. |
| `@` | hoja de personaje |
| `i` | inventario |
| `w` | empuñar un arma (o guardarla si eliges la que ya tienes en la mano) |
| `W` | ponerse o quitarse una armadura o un escudo |
| `g` o `,` | recoger lo que hay en el suelo |
| `d` | soltar objetos |
| `t` | escribir en el chat (`Enter` envía, `Esc` cancela) |
| `Esc` | cerrar la ventana abierta |

### Menús
- Cada objeto tiene una **letra** (`a`–`z` y luego `A`–`Z`), y la conserva en todos los menús. Los objetos se ordenan por tipo (armas, armaduras, escudos) y nombre.
- Lo que llevas puesto sale en **verde** con "(equipado)".
- Para elegir: pulsa su letra, o mueve el cursor con flechas, numpad `8`/`2` o `Ctrl+j`/`Ctrl+k` y pulsa `Enter`.
- Al recoger o soltar varios objetos: la letra o `Espacio` marca, `,` marca todos, `Enter` confirma.
- En el inventario, al elegir un objeto ves su ficha y puedes equiparlo (`Enter`, `w` o `W`) o soltarlo (`d`).

## 3. Tu personaje
- Todos son **humanos**. Las seis características (Fuerza, Destreza, Constitución, Inteligencia, Sabiduría y Carisma) se tiran al nacer: 4 dados de 6 caras, descartando el más bajo, en orden. No todos nacemos iguales.
- **No hay clases.** Todos suben de nivel igual; lo que te distingue es lo que entrenas: tus características y las competencias con armas y armaduras (en el futuro también habilidades).
- **Título**: en tu hoja apareces con un título que sale de tu característica más alta y cambia cada 5 niveles. Por ejemplo, con la Fuerza como característica más alta: Camorrista, Combatiente, Azote del campo, Coloso y Leyenda de acero. El registro te avisa cuando cambia.
- **Hoja de personaje (`@`)**: nivel y XP, PG, CA (desglosada), ataque y daño con tu arma, iniciativa, velocidad, salvaciones, características con su avance de práctica, competencias, y dotes y puntos de habilidad acumulados (todavía no se usan).

## 4. Experiencia y niveles
- Ganas **XP al matar**: criaturas u otros jugadores. Se la lleva entera quien da el golpe final; si algo muere desangrado, nadie la gana.
- Cuánta XP da depende de lo peligroso que es (su VD) frente a tu nivel: el perro salvaje da 100 XP a un personaje de nivel 1–3, el lobo 300. Lo que es muy débil para tu nivel deja de dar XP. Un jugador vale como una criatura de VD igual a su nivel.
- **Niveles**: nivel 2 con 1000 XP, 3 con 3000, 4 con 6000, 5 con 10 000… hasta el **nivel 20**.
- **Cada nivel** da: PG (1d8 + modificador de Constitución), mejor ataque base y salvaciones, puntos de habilidad y, cada 3 niveles, una dote. **Cada 4 niveles**, +1 a la característica que más hayas usado.

## 5. Práctica y competencias

### Características
Se entrenan con el uso en combate:

| Qué pasa | Qué entrena |
|---|---|
| Impactas a alguien | Fuerza |
| Te atacan y fallan (esquivas) | Destreza |
| Te impactan | Constitución |

Cuando la barra se llena (10 × el valor actual: con Fuerza 14 hacen falta 140) la característica sube 1. Por práctica no se pasa de 20. Inteligencia, Sabiduría y Carisma todavía no se entrenan.

### Competencias
Saber usar un tipo de arma o armadura.

| Competencia | Usos para aprenderla | Requiere |
|---|---|---|
| Armas sencillas | (se empieza con ella) | — |
| Armas marciales | 100 | Armas sencillas |
| Armadura ligera | (se empieza con ella) | — |
| Armadura media | 150 | Armadura ligera |
| Armadura pesada | 200 | Armadura media |
| Escudos | 100 | — |

- **Sin competencia** se pelea peor: −4 al ataque con un arma que no sabes usar, y el penalizador de la armadura o el escudo se resta a tu ataque.
- **Se aprende usándola**: cada ataque que haces con el arma cuenta para su competencia; cada ataque que recibes con la armadura o el escudo puesto cuenta para la suya. La hoja muestra el porcentaje; al completarla, el registro te avisa y el penalizador desaparece.
- Las que tienen un requisito no avanzan hasta tenerlo (la hoja dice "requiere la anterior").

## 6. Combate
- **Tiempo real**: un **asalto** dura 1,5 segundos. Cada uno ataca como mucho una vez por asalto.
- **Atacar**: activa el modo combate con `!` y muévete contra el objetivo. Sin el modo combate, chocar con alguien no hace nada (te lo recuerda el registro). Cuidado: hay PvP, también puedes atacar a otros jugadores y ellos a ti.
- **La tirada**: d20 + tu ataque contra la **CA** del objetivo. Si iguala o supera, impactas. Un 20 natural siempre impacta y un 1 natural siempre falla. El registro muestra la tirada completa: `14+3 = 17 contra CA 15`.
- **Críticos**: cada arma amenaza crítico con ciertos resultados (la espada larga con 19–20). Si amenazas, se tira otra vez para confirmar; si se confirma, el daño se multiplica (×2, ×3 según el arma).
- **Daño**: el dado del arma + tu modificador de Fuerza (×1,5 con armas a dos manos).
- **CA**: 10 + armadura + escudo + Destreza (la armadura limita cuánta Destreza cuenta).
- **Velocidad**: un humano camina 30 pies (unas 4 casillas por segundo); con armadura media o pesada, 20 pies.
- **Iniciativa**: si dos ataques ocurren a la vez, va primero quien tiene más Destreza (tirada de d20 + Destreza).
- **Equiparse** en combate gasta tu ataque de ese asalto.

### Caer y morir
- **0 PG**: incapacitado. **Por debajo de 0**: moribundo, caes al suelo, no puedes moverte ni atacar y pierdes 1 PG por asalto. Cada asalto tienes un 10 % de dejar de desangrarte. Si te vuelven a golpear, vuelves a desangrarte.
- **−10 PG**: mueres y te conviertes en **fantasma**. Tus objetos quedan todos en el suelo donde caíste. Los fantasmas atraviesan a los demás, no atacan ni tocan objetos. Todavía no hay forma de revivir fuera de la arena.
- **Curación**: fuera de combate (10 s sin atacar ni ser atacado) recuperas tantos PG como tu nivel cada minuto.

## 7. Objetos
- Tres ranuras: **arma**, **armadura** y **escudo**. Un arma a dos manos no se puede usar con escudo.
- En el suelo: `)` es un arma y `[` una armadura o un escudo. Varios objetos en la misma casilla forman un **montón** (se dibuja en blanco). Al pisarlo, el registro te dice qué hay.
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
Un servidor aparte para probar el combate: un círculo de piedra con columnas, un estanque, juncos, árboles y un pasillo estrecho. Se reinicia cada vez que se levanta (hay que registrarse de nuevo). Allí se pueden usar comandos escribiendo en el chat:

| Comando | Efecto |
|---|---|
| `/ayuda` | lista los comandos |
| `/lista` | criaturas y objetos disponibles |
| `/spawn <criatura> [n]` | hace aparecer criaturas cerca (máx. 20) |
| `/give <objeto> [n]` | te da objetos (máx. 10) |
| `/heal` | PG al máximo |
| `/revivir` | vuelves de fantasma a la vida |
| `/xp <n>` | suma experiencia |
| `/set <car> <valor>` | cambia una característica (`fue des con int sab car`) |
| `/comp <competencia>` | da o quita una competencia (`sencilla marcial ligera media pesada escudo`) |
| `/reset` | borra criaturas y objetos del suelo |

## 10. Glosario
- **PG** (puntos de golpe): tu vida.
- **CA** (clase de armadura): lo difícil que es impactarte.
- **Ataque base**: lo que sumas al d20 por tu nivel (¾ del nivel, redondeado hacia abajo).
- **Salvaciones** (Fortaleza, Reflejos, Voluntad): resistencia a venenos, explosiones, magia… (todavía no se usan).
- **VD** (valor de desafío): lo peligrosa que es una criatura; decide cuánta XP da.
- **Modificador**: lo que aporta una característica: (valor − 10) / 2, redondeado hacia abajo. Con 14, +2; con 8, −1.
- **Competencia**: saber usar un tipo de arma, armadura o escudo.
- **Dote**: una aptitud especial (se acumulan; todavía no se usan).
- **Asalto**: 1,5 s, el tiempo de un ataque.
