import { DatabaseSync } from 'node:sqlite';
import { deflateSync, inflateSync } from 'node:zlib';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// DB_FILE permite otra base (la arena usa data/arena.db); relativa a la raíz del proyecto.
const dbPath = process.env.DB_FILE ? resolve(root, process.env.DB_FILE) : join(root, 'data', 'game.db');
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    username  TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pass_hash TEXT NOT NULL,
    salt      TEXT NOT NULL,
    x         INTEGER,
    y         INTEGER,
    created   INTEGER NOT NULL DEFAULT (unixepoch())
  );
  DROP TABLE IF EXISTS world; -- formato viejo (filas de texto), reemplazado por world_meta + chunks
  CREATE TABLE IF NOT EXISTS world_meta (
    id       INTEGER PRIMARY KEY CHECK (id = 1),
    seed     INTEGER NOT NULL,
    width    INTEGER NOT NULL,
    height   INTEGER NOT NULL,
    params   TEXT NOT NULL,
    macro    BLOB NOT NULL,
    features BLOB NOT NULL,
    spawn_x  INTEGER NOT NULL,
    spawn_y  INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS chunks (
    cx   INTEGER NOT NULL,
    cy   INTEGER NOT NULL,
    data BLOB NOT NULL,
    PRIMARY KEY (cx, cy)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS sessions (
    token   TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created INTEGER NOT NULL DEFAULT (unixepoch())
  );
  -- Personajes de cada cuenta (hasta CHAR_MAX, ver server/index.js). name es el nombre en el juego (único).
  -- stats = JSON del personaje D&D (server/rules/dnd.js); x, y = última posición (NULL = aparece en el spawn).
  CREATE TABLE IF NOT EXISTS characters (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name    TEXT NOT NULL UNIQUE COLLATE NOCASE,
    x       INTEGER,
    y       INTEGER,
    stats   TEXT,
    created INTEGER NOT NULL DEFAULT (unixepoch())
  );
  CREATE INDEX IF NOT EXISTS characters_user ON characters(user_id);
  -- Récords del servidor (sueldo_at, bolsa_<vendedor>, stock_<vendedor>, herramientas_<vendedor>).
  CREATE TABLE IF NOT EXISTS records (
    key TEXT PRIMARY KEY,
    n   INTEGER NOT NULL
  ) WITHOUT ROWID;
  -- owner = personaje que lo lleva; NULL = en el suelo en (x, y). base = id del catálogo (server/rules/items.js).
  CREATE TABLE IF NOT EXISTS items (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    owner    INTEGER REFERENCES characters(id) ON DELETE CASCADE,
    x        INTEGER,
    y        INTEGER,
    base     TEXT NOT NULL,
    equipped INTEGER NOT NULL DEFAULT 0,
    qty      INTEGER NOT NULL DEFAULT 1
  );
  CREATE INDEX IF NOT EXISTS items_owner ON items(owner);
  -- Fogatas encendidas (tile 'F'): hasta cuándo arden (ms). Al vencer, game.js las vuelve ceniza ('e').
  -- Ecología (fauna, fase 3): cuántos animales de cada especie hay en el chunk (cx, cy) y cuándo se calculó (t, ms).
  CREATE TABLE IF NOT EXISTS fauna (
    cx   INTEGER NOT NULL,
    cy   INTEGER NOT NULL,
    kind TEXT NOT NULL,
    n    REAL NOT NULL,
    t    INTEGER NOT NULL,
    PRIMARY KEY (cx, cy, kind)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS fires (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    until INTEGER NOT NULL,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Pesca, fase 3: trampas tendidas en el agua. kind = tile de la trampa (N nasa, H red), under = tile de agua que
  -- tapan (vuelve al revisarla), since = desde cuándo está tendida (ms).
  CREATE TABLE IF NOT EXISTS traps (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    kind  TEXT NOT NULL,
    under TEXT NOT NULL,
    since INTEGER NOT NULL,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Supervivencia y agricultura, fase 3: lo sembrado sobre un surco. grown = ms regados que lleva creciendo, contados hasta t
  -- (ms); wet = regado hasta (ms); care = cuidados (granja silvestre, fase 1). El riego por agua dulce cercana y si está
  -- fuera de su bioma no se guardan (se calculan al cargar).
  CREATE TABLE IF NOT EXISTS crops (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    kind  TEXT NOT NULL,
    grown REAL NOT NULL,
    t     INTEGER NOT NULL,
    wet   INTEGER NOT NULL,
    care  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Barriles (supervivencia y agricultura, fase 7): el líquido de un barril (tile de barril) y cuántos tragos tiene (n); brew
  -- es la bebida en que fermenta su agua (NULL: no fermenta) y until, cuándo termina (ms).
  CREATE TABLE IF NOT EXISTS barrels (
    x      INTEGER NOT NULL,
    y      INTEGER NOT NULL,
    liquid TEXT NOT NULL,
    n      INTEGER NOT NULL,
    brew   TEXT,
    until  INTEGER,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Luces colocadas (día y noche, fase 4): una antorcha o lámpara (kind = id del objeto) colgada de un muro o puesta en el
  -- suelo; fuel = minutos de juego de combustible si está apagada; until = cuándo se apaga (ms) si está encendida (NULL:
  -- apagada); owner = id del personaje que la colocó (solo para los avisos).
  CREATE TABLE IF NOT EXISTS lights (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    kind  TEXT NOT NULL,
    fuel  INTEGER NOT NULL,
    until INTEGER,
    owner INTEGER,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Guaridas de monstruos (épica #70, G1): estado de cada guarida del mundo (id de features.lairs). kind = tipo actual (cambia
  -- al repoblarse), dead = puestos muertos (JSON), cleared_at = ms en que quedó vacía (0 = poblada), stocked = el cofre ya
  -- recibió su tesoro desde que se pobló.
  CREATE TABLE IF NOT EXISTS lairs (
    id         INTEGER PRIMARY KEY,
    kind       TEXT NOT NULL,
    dead       TEXT NOT NULL DEFAULT '[]',
    cleared_at INTEGER NOT NULL DEFAULT 0,
    stocked    INTEGER NOT NULL DEFAULT 0
  );
  -- Rebrote (genérico): la casilla agotada (spent) vuelve a ser tile a partir de at (ms).
  CREATE TABLE IF NOT EXISTS regrow (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    tile  TEXT NOT NULL,
    spent TEXT NOT NULL,
    at    INTEGER NOT NULL,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Industria, fase 2: quién construyó cada casilla (muros, puertas, muebles, estaciones). Solo el dueño desmonta (rápido,
  -- recupera material) y abre sus puertas; los demás tienen que derribar. Sin fila = de nadie (arena, /colocar).
  CREATE TABLE IF NOT EXISTS builds (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Guaridas, G3a (#73): los fosos (trampas para personas; no son tiles: el cliente solo recibe los que conoce). kind = fila de
  -- PITS (rules/traps.js); owner = id de personaje de quien lo cavo (0 = de nadie: una guarida o el comando /foso); lair = id de
  -- la guarida que lo arma (0 = ninguna); dc = CD para verlo; open = 1 si ya se disparo (se ve). La borra npm run generate.
  CREATE TABLE IF NOT EXISTS pits (
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL,
    kind  TEXT NOT NULL,
    owner INTEGER NOT NULL DEFAULT 0,
    lair  INTEGER NOT NULL DEFAULT 0,
    dc    INTEGER NOT NULL,
    open  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Cerrajería: la cerradura de cada casilla (cofre o puerta). lvl = nivel (1-4, rules/locks.js); code = el de sus llaves
  -- (items.fill de cada objeto llave); loose = 1 si quedo destrancada (forzada, fase 2) hasta que la tranque quien tiene la llave.
  -- Sin fila = sin cerradura. La borra npm run generate.
  CREATE TABLE IF NOT EXISTS locks (
    x    INTEGER NOT NULL,
    y    INTEGER NOT NULL,
    lvl  INTEGER NOT NULL,
    code INTEGER NOT NULL,
    loose INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Estructuras: integridad de lo construido que tiene daño (sin fila = intacto). La borra npm run generate.
  CREATE TABLE IF NOT EXISTS integrity (
    x  INTEGER NOT NULL,
    y  INTEGER NOT NULL,
    hp INTEGER NOT NULL,
    PRIMARY KEY (x, y)
  ) WITHOUT ROWID;
  -- Mascotas (rules/pets.js): owner = id de PERSONAJE. tame = lealtad (0-100), ord = orden (seguir, quedarse, atar, guardar).
  -- tricks (fase 3, migración más abajo) = JSON de trucos aprendidos.
  -- loose = 1: quedó en el mundo en (x, y) (orden quedarse; se carga al arrancar); 0: va con su dueño (aparece a su lado
  -- al entrar). Las criaturas salvajes no se guardan.
  CREATE TABLE IF NOT EXISTS pets (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    owner  INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    kind   TEXT NOT NULL,
    tame   REAL NOT NULL,
    hp     INTEGER NOT NULL,
    hp_max INTEGER NOT NULL,
    hunger REAL NOT NULL,
    ord    TEXT NOT NULL,
    x      INTEGER,
    y      INTEGER,
    loose  INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS pets_owner ON pets(owner);
  -- Vehículos (rules/vehicles.js): kind = clave de VEHICLES; owner = id de PERSONAJE que lo hizo (NULL = nadie); x, y = dónde
  -- está (x2, y2: la segunda pieza de la carreta, migración más abajo). Su carga son filas de items con vehicle = id (migración
  -- más abajo). npm run generate los borra.
  CREATE TABLE IF NOT EXISTS vehicles (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    kind  TEXT NOT NULL,
    owner INTEGER REFERENCES characters(id) ON DELETE SET NULL,
    x     INTEGER NOT NULL,
    y     INTEGER NOT NULL
  );
`);
// Migración: personaje D&D (JSON, ver server/rules/dnd.js). NULL = se crea al entrar.
if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'stats')) {
  db.exec('ALTER TABLE users ADD COLUMN stats TEXT');
}
// Migración: rol de la cuenta (jugador, mod, admin; ver server/commands.js).
if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'role')) {
  db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'jugador'");
}
// Migración: ban de la cuenta (banned_until en ms, -1 = para siempre, NULL = sin ban; ban_reason = motivo).
// scripts/db.js la repite (ensureBanColumns) para funcionar aunque el servidor no haya arrancado.
if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'banned_until')) {
  db.exec('ALTER TABLE users ADD COLUMN banned_until INTEGER');
  db.exec('ALTER TABLE users ADD COLUMN ban_reason TEXT');
}
// Migración: cuándo se creó cada objeto (ms; lo perecedero se pudre a los `rotMin` minutos, game.js rot).
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'born')) {
  db.exec('ALTER TABLE items ADD COLUMN born INTEGER');
}
// Migración (mascotas, fase 3): trucos aprendidos de cada mascota (JSON {truco: sesiones}).
if (!db.prepare('PRAGMA table_info(pets)').all().some((c) => c.name === 'tricks')) {
  db.exec("ALTER TABLE pets ADD COLUMN tricks TEXT NOT NULL DEFAULT '{}'");
}
// Migración (mascotas, fase 4): sexo, edad, crianza, productos y equipo de cada mascota (JSON {sex, born, bred, prod, gear}).
if (!db.prepare('PRAGMA table_info(pets)').all().some((c) => c.name === 'extra')) {
  db.exec("ALTER TABLE pets ADD COLUMN extra TEXT NOT NULL DEFAULT '{}'");
}
// Migración (mascotas, fase 4): objetos en las alforjas de una mascota (owner y x, y NULL; se borran con la mascota).
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'pet')) {
  db.exec('ALTER TABLE items ADD COLUMN pet INTEGER REFERENCES pets(id) ON DELETE CASCADE');
}
// Migración: cantidad (pilas de munición).
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'qty')) {
  db.exec('ALTER TABLE items ADD COLUMN qty INTEGER NOT NULL DEFAULT 1');
}

// Migración: varios personajes por cuenta. Antes el personaje vivía en users (stats, x, y) y items.owner era el
// id de la cuenta. Cada cuenta con personaje pasa a tener uno con el mismo id y su usuario como nombre (así los
// objetos ya apuntan bien) y items se reconstruye con owner -> characters. users.x/y/stats quedan sin uso.
if (db.prepare('PRAGMA foreign_key_list(items)').all().some((f) => f.table === 'users')) {
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN');
  try {
    db.exec(`
      INSERT INTO characters (id, user_id, name, x, y, stats, created)
        SELECT id, id, username, x, y, stats, created FROM users WHERE stats IS NOT NULL;
      CREATE TABLE items_new (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        owner    INTEGER REFERENCES characters(id) ON DELETE CASCADE,
        x        INTEGER,
        y        INTEGER,
        base     TEXT NOT NULL,
        equipped INTEGER NOT NULL DEFAULT 0,
        qty      INTEGER NOT NULL DEFAULT 1,
        born     INTEGER
      );
      INSERT INTO items_new (id, owner, x, y, base, equipped, qty, born)
        SELECT id, owner, x, y, base, equipped, qty, born FROM items
        WHERE owner IS NULL OR owner IN (SELECT id FROM characters);
      DROP TABLE items;
      ALTER TABLE items_new RENAME TO items;
      CREATE INDEX IF NOT EXISTS items_owner ON items(owner);
    `);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

// Migración (supervivencia y agricultura, fase 7): tragos que le quedan a un odre o balde lleno (NULL = lleno). Los odres de
// agua y de leche se apilaban: cada pila se separa en odres sueltos (cada uno lleva su propio fill).
// Migración (G4d1, #101): el veneno untado en un objeto (arma, munición, comida o bebida): clave de POISONS, NULL = sin untar.
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'coat')) db.exec('ALTER TABLE items ADD COLUMN coat TEXT');
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'fill')) {
  db.exec('ALTER TABLE items ADD COLUMN fill INTEGER');
  const copy = db.prepare('INSERT INTO items (owner, x, y, base, equipped, qty, born, pet) SELECT owner, x, y, base, 0, 1, born, pet FROM items WHERE id = ?');
  for (const r of db.prepare("SELECT id, qty FROM items WHERE base IN ('odre_de_agua', 'odre_de_leche') AND qty > 1").all()) {
    for (let k = 1; k < r.qty; k++) copy.run(r.id);
    db.prepare('UPDATE items SET qty = 1 WHERE id = ?').run(r.id);
  }
}

// Migración (vehículos, fase 1): objetos en la carga de un vehículo (owner y x, y NULL; se borran con el vehículo).
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'vehicle')) {
  db.exec('ALTER TABLE items ADD COLUMN vehicle INTEGER REFERENCES vehicles(id) ON DELETE CASCADE');
}
// Migración (vehículos, fase 3): dónde está la segunda pieza de la carreta (NULL en los vehículos de una casilla).
if (!db.prepare('PRAGMA table_info(vehicles)').all().some((c) => c.name === 'x2')) {
  db.exec('ALTER TABLE vehicles ADD COLUMN x2 INTEGER');
  db.exec('ALTER TABLE vehicles ADD COLUMN y2 INTEGER');
}
// Migración (embarcaciones, fase 2): las piezas de la tercera en adelante (el bote de remos), JSON [[x, y], ...] o NULL.
if (!db.prepare('PRAGMA table_info(vehicles)').all().some((c) => c.name === 'trail')) {
  db.exec('ALTER TABLE vehicles ADD COLUMN trail TEXT');
}
// Migración (grados, fase 5.3a): contenedores que se llevan con lo de adentro. `inside` = id del cofre, armario o estante
// (objeto) que lo guarda (owner, x, y, pet y vehicle NULL); `seal` = su cerradura, JSON {lvl, code}, en la fila del contenedor.
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'inside')) {
  db.exec('ALTER TABLE items ADD COLUMN inside INTEGER');
  db.exec('ALTER TABLE items ADD COLUMN seal TEXT');
}
// Migración (granja silvestre, fase 1): cuidados del cultivo (siembra y riegos bien hechos).
if (!db.prepare('PRAGMA table_info(crops)').all().some((c) => c.name === 'care')) {
  db.exec('ALTER TABLE crops ADD COLUMN care INTEGER NOT NULL DEFAULT 0');
}
// Migración (cerrajería, fase 2): la cerradura forzada queda destrancada.
if (!db.prepare('PRAGMA table_info(locks)').all().some((c) => c.name === 'loose')) {
  db.exec('ALTER TABLE locks ADD COLUMN loose INTEGER NOT NULL DEFAULT 0');
}

const q = {
  insertUser: db.prepare('INSERT INTO users (username, pass_hash, salt) VALUES (?, ?, ?)'),
  userByName: db.prepare('SELECT * FROM users WHERE username = ?'),
  userById: db.prepare('SELECT * FROM users WHERE id = ?'),
  savePos: db.prepare('UPDATE characters SET x = ?, y = ? WHERE id = ?'),
  insertSession: db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)'),
  deleteSessionsOf: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
  insertChar: db.prepare('INSERT INTO characters (user_id, name, stats) VALUES (?, ?, ?)'),
  charsOf: db.prepare('SELECT * FROM characters WHERE user_id = ? ORDER BY id'),
  charById: db.prepare('SELECT * FROM characters WHERE id = ?'),
  charByName: db.prepare('SELECT * FROM characters WHERE name = ?'),
  deleteChar: db.prepare('DELETE FROM characters WHERE id = ?'),
  allChars: db.prepare('SELECT name, stats FROM characters WHERE stats IS NOT NULL'),
  record: db.prepare('SELECT n FROM records WHERE key = ?'),
  setRecord: db.prepare('INSERT OR REPLACE INTO records (key, n) VALUES (?, ?)'),
  userByToken: db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'),
  chunk: db.prepare('SELECT data FROM chunks WHERE cx = ? AND cy = ?'),
  saveChunk: db.prepare('INSERT OR REPLACE INTO chunks (cx, cy, data) VALUES (?, ?, ?)'),
  saveStats: db.prepare('UPDATE characters SET stats = ? WHERE id = ?'),
  setRole: db.prepare('UPDATE users SET role = ? WHERE id = ?'),
  setBan: db.prepare('UPDATE users SET banned_until = ?, ban_reason = ? WHERE id = ?'),
  insertItem: db.prepare('INSERT INTO items (owner, x, y, base, equipped, qty, born) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  inventory: db.prepare('SELECT id, base, equipped, qty, born, fill, coat FROM items WHERE owner = ? ORDER BY id'),
  ground: db.prepare('SELECT id, x, y, base, qty, born, fill, coat FROM items WHERE owner IS NULL AND pet IS NULL AND vehicle IS NULL AND inside IS NULL ORDER BY id'),
  inner: db.prepare('SELECT id, base, qty, born, fill, coat, inside FROM items WHERE inside IS NOT NULL ORDER BY id'),
  seals: db.prepare('SELECT id, seal FROM items WHERE seal IS NOT NULL'),
  setInside: db.prepare('UPDATE items SET owner = NULL, x = NULL, y = NULL, equipped = 0, pet = NULL, vehicle = NULL, inside = ? WHERE id = ?'),
  setSeal: db.prepare('UPDATE items SET seal = ? WHERE id = ?'),
  bag: db.prepare('SELECT id, base, qty, born, fill, coat FROM items WHERE pet = ? ORDER BY id'),
  setFill: db.prepare('UPDATE items SET fill = ? WHERE id = ?'),
  setCoat: db.prepare('UPDATE items SET coat = ? WHERE id = ?'),
  setBarrel: db.prepare('INSERT OR REPLACE INTO barrels (x, y, liquid, n, brew, until) VALUES (?, ?, ?, ?, ?, ?)'),
  deleteBarrel: db.prepare('DELETE FROM barrels WHERE x = ? AND y = ?'),
  barrels: db.prepare('SELECT x, y, liquid, n, brew, until FROM barrels'),
  setLight: db.prepare('INSERT OR REPLACE INTO lights (x, y, kind, fuel, until, owner) VALUES (?, ?, ?, ?, ?, ?)'),
  deleteLight: db.prepare('DELETE FROM lights WHERE x = ? AND y = ?'),
  lights: db.prepare('SELECT x, y, kind, fuel, until, owner FROM lights'),
  bagItem: db.prepare('UPDATE items SET owner = NULL, x = NULL, y = NULL, equipped = 0, pet = ?, vehicle = NULL, inside = NULL WHERE id = ?'),
  cart: db.prepare('SELECT id, base, qty, born, fill, coat FROM items WHERE vehicle = ? ORDER BY id'),
  cartItem: db.prepare('UPDATE items SET owner = NULL, x = NULL, y = NULL, equipped = 0, pet = NULL, vehicle = ?, inside = NULL WHERE id = ?'),
  createVehicle: db.prepare('INSERT INTO vehicles (kind, owner, x, y, x2, y2, trail) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  moveVehicle: db.prepare('UPDATE vehicles SET x = ?, y = ?, x2 = ?, y2 = ?, trail = ? WHERE id = ?'),
  vehicles: db.prepare('SELECT id, kind, owner, x, y, x2, y2, trail FROM vehicles ORDER BY id'),
  setBorn: db.prepare('UPDATE items SET born = ? WHERE id = ?'),
  born: db.prepare('SELECT born FROM items WHERE id = ?'),
  setQty: db.prepare('UPDATE items SET qty = ? WHERE id = ?'),
  deleteItem: db.prepare('DELETE FROM items WHERE id = ?'),
  deleteInventory: db.prepare('DELETE FROM items WHERE owner = ?'),
  giveItem: db.prepare('UPDATE items SET owner = ?, x = NULL, y = NULL, equipped = 0, pet = NULL, vehicle = NULL, inside = NULL WHERE id = ?'),
  groundItem: db.prepare('UPDATE items SET owner = NULL, x = ?, y = ?, equipped = 0, pet = NULL, vehicle = NULL, inside = NULL WHERE id = ?'),
  setEquipped: db.prepare('UPDATE items SET equipped = ? WHERE id = ?'),
  setFire: db.prepare('INSERT OR REPLACE INTO fires (x, y, until) VALUES (?, ?, ?)'),
  deleteFire: db.prepare('DELETE FROM fires WHERE x = ? AND y = ?'),
  fires: db.prepare('SELECT x, y, until FROM fires'),
  setTrap: db.prepare('INSERT OR REPLACE INTO traps (x, y, kind, under, since) VALUES (?, ?, ?, ?, ?)'),
  deleteTrap: db.prepare('DELETE FROM traps WHERE x = ? AND y = ?'),
  traps: db.prepare('SELECT x, y, kind, under, since FROM traps'),
  setBuild: db.prepare('INSERT OR REPLACE INTO builds (x, y, owner) VALUES (?, ?, ?)'),
  deleteBuild: db.prepare('DELETE FROM builds WHERE x = ? AND y = ?'),
  builds: db.prepare('SELECT x, y, owner FROM builds'),
  setIntegrity: db.prepare('INSERT OR REPLACE INTO integrity (x, y, hp) VALUES (?, ?, ?)'),
  deleteIntegrity: db.prepare('DELETE FROM integrity WHERE x = ? AND y = ?'),
  integrity: db.prepare('SELECT x, y, hp FROM integrity'),
  setLock: db.prepare('INSERT OR REPLACE INTO locks (x, y, lvl, code, loose) VALUES (?, ?, ?, ?, ?)'),
  deleteLock: db.prepare('DELETE FROM locks WHERE x = ? AND y = ?'),
  setPit: db.prepare('INSERT OR REPLACE INTO pits (x, y, kind, owner, lair, dc, open) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  deletePit: db.prepare('DELETE FROM pits WHERE x = ? AND y = ?'),
  pits: db.prepare('SELECT x, y, kind, owner, lair, dc, open FROM pits'),
  locks: db.prepare('SELECT x, y, lvl, code, loose FROM locks'),
  setLair: db.prepare('INSERT OR REPLACE INTO lairs (id, kind, dead, cleared_at, stocked) VALUES (?, ?, ?, ?, ?)'),
  lairs: db.prepare('SELECT id, kind, dead, cleared_at, stocked FROM lairs'),
  setRegrow: db.prepare('INSERT OR REPLACE INTO regrow (x, y, tile, spent, at) VALUES (?, ?, ?, ?, ?)'),
  deleteRegrow: db.prepare('DELETE FROM regrow WHERE x = ? AND y = ?'),
  regrow: db.prepare('SELECT x, y, tile, spent, at FROM regrow'),
  setCrop: db.prepare('INSERT OR REPLACE INTO crops (x, y, kind, grown, t, wet, care) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  deleteCrop: db.prepare('DELETE FROM crops WHERE x = ? AND y = ?'),
  crops: db.prepare('SELECT x, y, kind, grown, t, wet, care FROM crops'),
  createPet: db.prepare('INSERT INTO pets (owner, kind, tame, hp, hp_max, hunger, ord, x, y, loose, tricks, extra) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
  savePet: db.prepare('UPDATE pets SET tame = ?, hp = ?, hp_max = ?, hunger = ?, ord = ?, x = ?, y = ?, loose = ?, tricks = ?, extra = ? WHERE id = ?'),
  deletePet: db.prepare('DELETE FROM pets WHERE id = ?'),
  deletePetsOf: db.prepare('DELETE FROM pets WHERE owner = ?'),
  petsOf: db.prepare('SELECT p.*, c.name AS owner_name FROM pets p JOIN characters c ON c.id = p.owner WHERE p.owner = ? AND p.loose = 0'),
  loosePets: db.prepare('SELECT p.*, c.name AS owner_name FROM pets p JOIN characters c ON c.id = p.owner WHERE p.loose = 1'),
  faunaArea: db.prepare('SELECT kind, n, t FROM fauna WHERE cx = ? AND cy = ?'),
  saveFauna: db.prepare('INSERT OR REPLACE INTO fauna (cx, cy, kind, n, t) VALUES (?, ?, ?, ?, ?)'),
};

// Rendimiento (issue #19): ms acumulados ejecutando las sentencias de `q` (node:sqlite es sincrónico: todo ese tiempo
// el event loop está parado). Lo lee game.js para /perf (por tick y en total).
export const dbTime = { ms: 0, n: 0 };
for (const [k, s] of Object.entries(q)) {
  const timed = (m) => (...args) => {
    const t0 = performance.now();
    try { return s[m](...args); } finally { dbTime.ms += performance.now() - t0; dbTime.n++; }
  };
  q[k] = { run: timed('run'), get: timed('get'), all: timed('all') };
}

// Guarda el mundo (meta + mapa macro comprimido), borra los chunks y resetea las posiciones
// de todos los personajes (las cuentas y los personajes se conservan).
export function saveWorld(w) {
  db.exec('BEGIN');
  try {
    db.prepare(`INSERT OR REPLACE INTO world_meta (id, seed, width, height, params, macro, features, spawn_x, spawn_y)
                VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(w.seed, w.width, w.height, JSON.stringify(w.params), deflateSync(w.macro),
        deflateSync(JSON.stringify(w.features)), w.spawn.x, w.spawn.y);
    db.exec('DELETE FROM chunks');
    db.exec('UPDATE characters SET x = NULL, y = NULL');
    db.exec('DELETE FROM items WHERE owner IS NULL AND pet IS NULL AND inside IS NULL'); // (lo guardado dentro de un contenedor se va con él: huérfano, no se carga) los objetos del suelo quedaban en el mundo viejo (no las alforjas; sí la carga de los vehículos)
    db.exec('DELETE FROM vehicles'); // vehículos, fase 1: estaban en el mundo viejo
    db.exec('DELETE FROM fires');
    db.exec('DELETE FROM traps');
    db.exec('DELETE FROM builds');
    db.exec('DELETE FROM integrity');
    db.exec('DELETE FROM locks'); // cerrajería
    db.exec('DELETE FROM pits'); // guaridas, G3a: los fosos del mundo viejo
    db.exec('DELETE FROM regrow');
    db.exec('DELETE FROM lairs'); // guaridas (épica #70): eran las del mundo viejo
    db.exec('DELETE FROM crops');
    db.exec('DELETE FROM barrels');
    db.exec('DELETE FROM lights'); // día y noche, fase 4: las luces colocadas estaban en el mundo viejo
    db.exec("DELETE FROM records WHERE key LIKE 'bolsa_%' OR key LIKE 'stock_%' OR key LIKE 'herramientas_%' OR key = 'sueldo_at'"); // ciudad, fase 5: las bolsas de los vendedores estaban en sus cofres (borrados); vida de los NPC: el sueldo se paga de nuevo
    db.exec('DELETE FROM fauna');
    db.exec('UPDATE pets SET loose = 0, x = NULL, y = NULL'); // las que quedaron sueltas vuelven con su dueño
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function loadWorld() {
  const r = db.prepare('SELECT * FROM world_meta WHERE id = 1').get();
  if (!r) return null;
  return {
    seed: r.seed, width: r.width, height: r.height, params: JSON.parse(r.params),
    macro: new Uint8Array(inflateSync(r.macro)),
    features: JSON.parse(inflateSync(r.features).toString()),
    spawn: { x: r.spawn_x, y: r.spawn_y },
  };
}

// Chunks de tiles: Uint8Array (código ASCII del id del tile) comprimido con deflate.
export function loadChunk(cx, cy) {
  const r = q.chunk.get(cx, cy);
  return r ? new Uint8Array(inflateSync(r.data)) : null;
}
export const saveChunk = (cx, cy, bytes) => q.saveChunk.run(cx, cy, deflateSync(bytes));

export const createUser =(username, hash, salt) =>
  Number(q.insertUser.run(username, hash, salt).lastInsertRowid);
export const getUserByName = (username) => q.userByName.get(username);
export const getUserById = (id) => q.userById.get(id);
export const createSession = (token, userId) => q.insertSession.run(token, userId);
export const deleteSessionsOf = (userId) => q.deleteSessionsOf.run(userId); // una sesión por cuenta (login)
export const deleteSession = (token) => q.deleteSession.run(token);
export const getUserByToken = (token) => q.userByToken.get(token);

// ---------- Personajes (varios por cuenta) e items. Los ids de abajo son del personaje, no de la cuenta. ----------
export const createChar = (userId, name, stats) =>
  Number(q.insertChar.run(userId, name, stats == null ? null : JSON.stringify(stats)).lastInsertRowid);
export const charactersOf = (userId) => q.charsOf.all(userId);
export const getCharacter = (id) => q.charById.get(id);
export const getCharacterByName = (name) => q.charByName.get(name);
export const deleteCharacter = (id) => q.deleteChar.run(id); // sus objetos se borran en cascada
export const allCharacterStats = () => q.allChars.all();
export const getRecord = (key) => q.record.get(key)?.n ?? 0;
export const setRecord = (key, n) => q.setRecord.run(key, n);
export const savePosition = (id, x, y) => q.savePos.run(x, y, id);
export const saveStats = (id, stats) => q.saveStats.run(JSON.stringify(stats), id);
export const setRole = (id, role) => q.setRole.run(role, id);
// Ban: until en ms (-1 = para siempre, null = quitarlo).
export const setBan = (id, until, reason) => q.setBan.run(until, until == null ? null : reason || null, id);
// Texto del ban vigente de una fila de users, o null si no tiene (o ya venció).
export function banText(user, now = Date.now()) {
  const until = user?.banned_until;
  if (until == null || (until !== -1 && until <= now)) return null;
  const when = until === -1 ? 'para siempre' : `hasta el ${new Date(until).toLocaleString('es')}`;
  return `Cuenta suspendida ${when}${user.ban_reason ? ` (${user.ban_reason})` : ''}`;
}
// Crea un objeto: de un personaje (owner) o en el suelo (owner = null, con x, y). Devuelve el id.
export const createItem = (owner, base, { x = null, y = null, equipped = false, qty = 1 } = {}) =>
  Number(q.insertItem.run(owner, x, y, base, equipped ? 1 : 0, qty, Date.now()).lastInsertRowid);
// Fecha de creación de un objeto viejo (sin `born`): la primera vez que se lo revisa.
export const setBorn = (id, born) => q.setBorn.run(born, id);
export const getBorn = (id) => q.born.get(id)?.born ?? null;
export const loadInventory = (charId) =>
  q.inventory.all(charId).map((r) => ({ id: r.id, base: r.base, equipped: r.equipped === 1, qty: r.qty, born: r.born, fill: r.fill, coat: r.coat }));
// Tragos que le quedan a un odre o balde (supervivencia, fase 7; NULL = lleno).
export const setFill = (id, n) => q.setFill.run(n, id);
// G4d1: el veneno untado en un objeto (clave de POISONS; NULL = sin untar).
export const setCoat = (id, kind) => q.setCoat.run(kind, id);
export const setQty = (id, qty) => q.setQty.run(qty, id);
export const deleteItem = (id) => q.deleteItem.run(id);
export const deleteInventory = (charId) => q.deleteInventory.run(charId);
export const loadGroundItems = () => q.ground.all();
// Varios cambios en una transacción (recoger/soltar/morir mueven varios objetos a la vez).
function tx(fn) {
  db.exec('BEGIN');
  try { fn(); db.exec('COMMIT'); } catch (err) { db.exec('ROLLBACK'); throw err; }
}
export const giveItems = (ids, owner) => tx(() => ids.forEach((id) => q.giveItem.run(owner, id)));
export const groundItems = (ids, x, y) => tx(() => ids.forEach((id) => q.groundItem.run(x, y, id)));
export const saveEquipped = (items) => tx(() => items.forEach((i) => q.setEquipped.run(i.equipped ? 1 : 0, i.id)));
export const deleteGroundItems = () => db.exec('DELETE FROM items WHERE owner IS NULL AND pet IS NULL AND vehicle IS NULL AND inside IS NULL');
// Grados, fase 5.3a: lo guardado dentro de un contenedor llevable (items.inside) y su cerradura (items.seal, JSON).
export const loadInner = () => q.inner.all();
export const loadSeals = () => q.seals.all().map((r) => ({ id: r.id, lock: JSON.parse(r.seal) }));
export const setInside = (ids, box) => tx(() => ids.forEach((id) => q.setInside.run(box, id)));
export const setSeal = (id, lock) => q.setSeal.run(lock ? JSON.stringify(lock) : null, id);
// Alforjas (mascotas, fase 4): objetos que lleva la mascota `petId`.
export const loadBag = (petId) => q.bag.all(petId);
export const bagItems = (ids, petId) => tx(() => ids.forEach((id) => q.bagItem.run(petId, id)));

// ---------- Vehículos (rules/vehicles.js) ----------
// owner = id de personaje (o null). createVehicle devuelve el id de la fila.
// x2, y2: la segunda pieza (carreta) o null.
// rest = [[x, y], ...] de la segunda pieza en adelante: la segunda va en x2, y2 y las demás en trail (JSON).
const restCols = (rest) => [rest[0]?.[0] ?? null, rest[0]?.[1] ?? null, rest.length > 1 ? JSON.stringify(rest.slice(1)) : null];
export const createVehicle = (kind, owner, x, y, rest = []) => Number(q.createVehicle.run(kind, owner || null, x, y, ...restCols(rest)).lastInsertRowid);
export const moveVehicle = (id, x, y, rest = []) => q.moveVehicle.run(x, y, ...restCols(rest), id);
// Cada fila con `rest` = las casillas guardadas de la segunda pieza en adelante.
export const loadVehicles = () => q.vehicles.all().map((r) => ({ ...r, rest: [...(r.x2 !== null ? [[r.x2, r.y2]] : []), ...(r.trail ? JSON.parse(r.trail) : [])] }));
export const loadCart = (vehicleId) => q.cart.all(vehicleId);
export const cartItems = (ids, vehicleId) => tx(() => ids.forEach((id) => q.cartItem.run(vehicleId, id)));

// ---------- Fogatas ----------
export const setFire = (x, y, until) => q.setFire.run(x, y, until);
export const deleteFire = (x, y) => q.deleteFire.run(x, y);
export const loadFires = () => q.fires.all();

// ---------- Trampas (pesca, fase 3) ----------
export const setTrap = (x, y, kind, under, since) => q.setTrap.run(x, y, kind, under, since);
export const deleteTrap = (x, y) => q.deleteTrap.run(x, y);
export const loadTraps = () => q.traps.all();

// ---------- Construcciones (industria, fase 2): dueño por casilla ----------
export const setBuild = (x, y, owner) => q.setBuild.run(x, y, owner);
export const deleteBuild = (x, y) => q.deleteBuild.run(x, y);
export const loadBuilds = () => q.builds.all();

// ---------- Estructuras: integridad de lo construido dañado ----------
export const setIntegrity = (x, y, hp) => q.setIntegrity.run(x, y, hp);
export const deleteIntegrity = (x, y) => q.deleteIntegrity.run(x, y);
export const loadIntegrity = () => q.integrity.all();

// ---------- Cerrajería: la cerradura de cada casilla ----------
export const setLock = (x, y, lvl, code, loose = 0) => q.setLock.run(x, y, lvl, code, loose);
export const deleteLock = (x, y) => q.deleteLock.run(x, y);
export const loadLocks = () => q.locks.all();
// Guaridas, G3a: fosos.
export const setPit = (x, y, p) => q.setPit.run(x, y, p.kind, p.owner, p.lair, p.dc, p.open ? 1 : 0);
export const deletePit = (x, y) => q.deletePit.run(x, y);
export const loadPits = () => q.pits.all();

// ---------- Guaridas de monstruos (épica #70) ----------
export const setLair = (id, kind, dead, cleared, stocked) => q.setLair.run(id, kind, dead, cleared, stocked);
export const loadLairs = () => q.lairs.all();

// ---------- Rebrote (tiles agotados que vuelven) ----------
export const setRegrow = (x, y, tile, spent, at) => q.setRegrow.run(x, y, tile, spent, at);
export const deleteRegrow = (x, y) => q.deleteRegrow.run(x, y);
export const loadRegrow = () => q.regrow.all();

// ---------- Cultivos (supervivencia y agricultura, fase 3; rules/farming.js) ----------
export const setCrop = (x, y, c) => q.setCrop.run(x, y, c.kind, c.grown, c.t, c.wet, c.care ?? 0);
export const deleteCrop = (x, y) => q.deleteCrop.run(x, y);
export const loadCrops = () => q.crops.all();
// Barriles (supervivencia y agricultura, fase 7).
export const setBarrel = (x, y, b) => q.setBarrel.run(x, y, b.liquid, b.n, b.brew ?? null, b.until ?? null);
export const deleteBarrel = (x, y) => q.deleteBarrel.run(x, y);
export const loadBarrels = () => q.barrels.all();
// Día y noche, fase 4: luces colocadas.
export const setLight = (x, y, l) => q.setLight.run(x, y, l.kind, l.left ?? 0, l.until ?? null, l.owner ?? null);
export const deleteLight = (x, y) => q.deleteLight.run(x, y);
export const loadLights = () => q.lights.all();

// ---------- Mascotas (rules/pets.js) ----------
// p = {owner, kind, tame, hp, hpMax, hunger, order, x, y, loose, tricks, extra}. createPet devuelve el id de la fila.
const petArgs = (p) => [p.tame, p.hp, p.hpMax, p.hunger, p.order, p.x, p.y, p.loose ? 1 : 0, JSON.stringify(p.tricks ?? {}), JSON.stringify(p.extra ?? {})];
export const createPet = (p) => Number(q.createPet.run(p.owner, p.kind, ...petArgs(p)).lastInsertRowid);
export const savePet = (id, p) => q.savePet.run(...petArgs(p), id);
export const deletePet = (id) => q.deletePet.run(id);
export const deletePetsOf = (charId) => q.deletePetsOf.run(charId);
export const loadPets = (charId) => q.petsOf.all(charId); // las que van con él (loose = 0)
export const loosePets = () => q.loosePets.all();          // las que quedaron en el mundo

// ---------- Ecología (fauna por área) ----------
export const loadArea = (cx, cy) => q.faunaArea.all(cx, cy);
export const saveArea = (cx, cy, n, t) => tx(() => { for (const [kind, v] of Object.entries(n)) q.saveFauna.run(cx, cy, kind, v, t); });
