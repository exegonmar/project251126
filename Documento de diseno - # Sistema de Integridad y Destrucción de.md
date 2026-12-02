# Sistema de Integridad y Destrucción de Estructuras

## 1. Objetivo

Las estructuras construidas por los jugadores, como **paredes, puertas, rejas y otras construcciones defensivas**, forman parte del mundo persistente y pueden ser modificadas o destruidas por otros jugadores.

Para representar esto se incorpora un sistema de **integridad estructural**, mediante el cual cada estructura posee propiedades propias que determinan su resistencia y las condiciones necesarias para dañarla y destruirla.

La destrucción de una estructura **no debe ser una acción rápida ni equivalente a atacar a un enemigo**. Debe representar una acción costosa que requiere tiempo, herramientas adecuadas y genera agotamiento.

El objetivo es que destruir una estructura sea una decisión estratégica y no una mecánica que permita atravesar cualquier construcción simplemente golpeándola unas pocas veces.

---

# 2. Integridad estructural

Cada tile que represente una estructura tendrá un componente de estructura con información propia.

```text
StructureComponent
 ├── material
 ├── integrity
 ├── maxIntegrity
 ├── resistance
 ├── destructionRequirements
 └── destructionResult
```

La **integridad** representa cuánto daño estructural puede soportar la construcción antes de ser destruida.

Ejemplo:

| Estructura | Integridad | Resistencia | Material |
|---|---:|---:|---|
| Puerta de madera | 30 | 0 | Madera |
| Puerta reforzada | 60 | 5 | Madera/metal |
| Pared de madera | 50 | 2 | Madera |
| Pared de piedra | 150 | 10 | Piedra |
| Pared de ladrillo | 200 | 12 | Piedra |
| Reja metálica | 100 | 15 | Metal |
| Puerta de hierro | 180 | 15 | Metal |

Estos valores son iniciales y deberán balancearse durante el desarrollo.

Cuando la integridad llega a cero, la estructura es destruida y la tile cambia a su resultado correspondiente.

```text
wall_stone → rubble
door_closed → door_broken → floor
```

---

# 3. El daño estructural es diferente al daño de combate

No cualquier ataque debe ser eficaz contra una estructura.

Un personaje puede ser capaz de matar rápidamente a otro jugador utilizando una espada, pero eso no significa que pueda destruir una pared de piedra con la misma facilidad.

Las armas y habilidades tendrán valores específicos de **daño estructural** o modificadores contra determinados materiales.

Por ejemplo:

```text
Espada
  daño estructural: bajo

Hacha
  daño estructural: alto contra madera

Maza
  daño estructural: alto contra piedra

Pico
  daño estructural: muy alto contra piedra

Fireball
  daño estructural: variable según material
```

De esta forma se diferencia claramente:

**Daño de combate**

```text
damage
```

de:

**Daño estructural**

```text
structureDamage
```

Un ataque puede ser excelente para combatir jugadores y monstruos y, al mismo tiempo, prácticamente inútil para demoler una estructura.

---

# 4. La destrucción de estructuras ajenas es una acción costosa

Cuando el jugador intenta destruir una estructura que **no le pertenece**, esta acción debe considerarse una actividad excepcional y costosa.

No debe ser posible destruir una pared simplemente utilizando el arma equipada y atacándola varias veces como si fuera un enemigo.

La destrucción requiere:

- utilizar una herramienta o arma apropiada;
- realizar una acción específica de destrucción;
- invertir tiempo;
- generar agotamiento/fatiga;
- superar la resistencia del material;
- realizar múltiples acciones cuando la estructura posee una integridad elevada.

Por lo tanto, **destruir una estructura debe tener un costo real para el jugador**.

La intención es que atravesar una fortificación destruida sea una alternativa estratégica, no el método normal de desplazamiento.

---

# 5. Herramientas y armas apropiadas

No todas las armas deberían poder utilizarse eficazmente para destruir estructuras.

Cada herramienta o arma puede tener un valor de daño estructural y, opcionalmente, modificadores según el material.

Ejemplo:

```text
Hacha
  madera: +++
  piedra: +
  metal: -

Pico
  madera: +
  piedra: +++
  metal: ++

Maza
  madera: ++
  piedra: +++
  metal: ++

Espada
  madera: +
  piedra: -
  metal: -
```

Esto genera una economía de herramientas y preparación.

Un jugador que quiera atacar una fortificación debería tener que **prepararse para hacerlo**, en lugar de poder utilizar cualquier arma que ya tenga equipada.

---

# 6. Tiempo necesario

La destrucción no debe resolverse instantáneamente.

Cada acción de demolición puede requerir un determinado tiempo de ejecución.

Por ejemplo:

```text
Golpe de demolición
    ↓
tiempo de acción
    ↓
aplicar daño estructural
    ↓
reducir integridad
    ↓
generar agotamiento
    ↓
repetir hasta destruir
```

Una pared de piedra con una integridad elevada puede requerir numerosos ciclos de trabajo.

Esto permite que el propietario tenga tiempo para reaccionar si otro jugador está intentando abrir una brecha.

---

# 7. Agotamiento y fatiga

La destrucción de estructuras genera **agotamiento/fatiga**.

Esto conecta directamente el sistema de estructuras con el sistema de supervivencia y agotamiento del personaje.

Cuanto más tiempo pase el jugador realizando tareas físicas de demolición, mayor será el agotamiento acumulado.

Por lo tanto:

```text
Demoler estructura
        ↓
consume tiempo
        ↓
consume recursos/acciones
        ↓
genera agotamiento
        ↓
requiere recuperación
```

Esto evita que un jugador pueda permanecer indefinidamente golpeando una fortificación hasta destruirla sin ninguna consecuencia.

El jugador puede verse obligado a retirarse, descansar y continuar posteriormente.

---

# 8. Destrucción como decisión estratégica

Debido al tiempo, las herramientas necesarias y el agotamiento producido, destruir una estructura debe ser una **acción costosa**.

El jugador debería evaluar:

> ¿Vale la pena destruir esta puerta?

> ¿Conviene intentar entrar por otro lugar?

> ¿Tenemos las herramientas necesarias?

> ¿Tenemos tiempo suficiente?

> ¿Podemos soportar el agotamiento generado?

> ¿El propietario puede descubrirnos mientras la estamos destruyendo?

De esta manera, las estructuras defensivas adquieren verdadero valor estratégico.

---

# 9. Diferencia entre estructura propia y estructura ajena

Existe una diferencia fundamental entre **desmantelar una estructura propia** y **destruir una estructura perteneciente a otro jugador**.

## 9.1. Estructura propia

Si el jugador es el propietario de la estructura, puede **desmantelarla**.

El desmantelamiento representa una actividad de construcción/desconstrucción controlada por el propio propietario.

Esta acción puede:

- recuperar parte de los materiales;
- otorgar puntos;
- otorgar experiencia o progreso en la profesión relacionada;
- permitir modificar la construcción existente.

Sin embargo, la recompensa de profesión debe ser **inferior a la obtenida mediante la producción normal**.

Esto evita que un jugador pueda construir y desmantelar repetidamente una estructura para subir de nivel de profesión de manera artificial.

Por ejemplo:

```text
Construir puerta
    ↓
produce progreso normal de profesión

Desmantelar puerta propia
    ↓
recupera materiales
    ↓
otorga puntos
    ↓
otorga una cantidad reducida de progreso de profesión
```

El desmantelamiento de estructuras propias, por lo tanto, es una mecánica económica y de construcción.

---

# 10. Estructura ajena

Cuando el jugador **no es propietario**, la acción cambia de naturaleza.

Ya no se trata de desmantelar, sino de **forzar la destrucción de una estructura ajena**.

Esta acción:

- no debería permitir recuperar normalmente los materiales del propietario;
- requiere herramientas adecuadas;
- requiere tiempo;
- genera agotamiento;
- produce daño estructural;
- puede requerir múltiples acciones;
- puede alertar o dar tiempo al propietario para reaccionar.

El objetivo es que destruir una estructura ajena sea una acción excepcional.

```text
PROPIA
Desmantelar
    ↓
recuperar materiales
+ puntos
+ progreso reducido de profesión

AJENA
Destruir
    ↓
requiere herramientas
+ tiempo
+ esfuerzo
+ agotamiento
→ estructura destruida
```

---

# 11. Etapas de daño

La estructura no debería pasar necesariamente de intacta a destruida inmediatamente.

Puede tener diferentes estados de integridad:

```text
100%  ██████████  Intacta
75%   ████████░░  Dañada
50%   █████░░░░░  Muy dañada
25%   ██░░░░░░░░  Crítica
0%    ░░░░░░░░░░  Destruida
```

Estas etapas pueden modificar visualmente el sprite de la estructura.

Por ejemplo, una pared puede comenzar a mostrar grietas, daños y partes destruidas a medida que disminuye su integridad.

Esto permite que tanto el atacante como el propietario puedan comprender visualmente el estado de la construcción.

---

# 12. Materiales

Las estructuras deben reaccionar de forma diferente según su material.

Cada material puede tener:

```text
Material
 ├── resistance
 ├── integrityMultiplier
 ├── structuralWeaknesses
 ├── structuralResistances
 └── destructionResult
```

Ejemplo:

### Madera

- menor resistencia;
- vulnerable a hachas;
- vulnerable al fuego;
- relativamente rápida de destruir.

### Piedra

- alta resistencia;
- vulnerable a picos y herramientas de demolición;
- resistente al fuego;
- requiere mucho tiempo y esfuerzo.

### Metal

- alta resistencia;
- vulnerable a determinadas herramientas;
- resistente al fuego convencional;
- requiere herramientas especializadas.

Esto permite que el material utilizado en una construcción sea una decisión defensiva.

---

# 13. Resultado de la destrucción

Cuando la integridad llega a cero, la estructura genera un resultado definido por su tipo.

Por ejemplo:

```text
Puerta de madera
    ↓
puerta destruida
    ↓
paso libre
```

o:

```text
Pared de piedra
    ↓
destrucción
    ↓
escombros
    ↓
tile transitable
```

Los escombros pueden eventualmente convertirse en recursos o permanecer temporalmente como obstáculos, dependiendo del sistema que se implemente posteriormente.

---

# 14. Persistencia

La destrucción de estructuras debe ser persistente.

Si un jugador destruye una puerta:

```text
Antes:

[W][W][D][W]

Después:

[W][W][ ][W]
```

el cambio queda registrado en el mundo.

Esto permite que las acciones de los jugadores tengan consecuencias reales:

- crear nuevas entradas;
- abrir brechas en fortificaciones;
- atacar bases;
- modificar rutas;
- destruir defensas;
- obligar al propietario a reparar o reconstruir.

La destrucción estructural se convierte así en una parte del estado persistente del mundo.

---

# 15. Regla fundamental de diseño

La destrucción de estructuras **no debe sentirse como un ataque más del combate**.

Debe sentirse como:

> **una actividad de demolición que requiere preparación, tiempo, esfuerzo y genera agotamiento.**

El sistema de integridad estructural proporciona la base matemática para determinar cuánto daño puede soportar una estructura, pero **el verdadero mecanismo de balance es el costo de destruirla**.

Por lo tanto, una estructura defensiva no está protegida únicamente porque tenga muchos puntos de integridad, sino porque destruirla representa una inversión importante de:

**tiempo + herramienta adecuada + acciones + agotamiento + riesgo.**

Esto permite que las estructuras sean realmente útiles para defender una posición sin convertirlas en elementos permanentemente indestructibles.