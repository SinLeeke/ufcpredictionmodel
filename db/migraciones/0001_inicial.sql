-- 0001_inicial.sql — esquema normalizado de la web pública (SQLite >= 3.34, por FTS5 trigram).
-- Escribe solo la ingesta (un proceso, una conexión). La API abre la base en solo lectura
-- (mode=ro). Fechas: TEXT ISO 8601 en UTC ('2026-11-29T06:00:00Z'); días: 'AAAA-MM-DD'.
-- Diferencias con Postgres: ver docs/decisiones.md, sección (a).

PRAGMA journal_mode = WAL;   -- queda guardado en el archivo; en :memory: no hace nada
PRAGMA foreign_keys = ON;    -- es por conexión: la ingesta y la API también lo activan

CREATE TABLE schema_migraciones (
    version   TEXT PRIMARY KEY,
    aplicada  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ------------------------------------------------------------------ fuentes e ingesta
CREATE TABLE fuentes (
    clave   TEXT PRIMARY KEY CHECK (clave IN ('ufcstats', 'bfo', 'odds_api', 'wikipedia', 'modelo')),
    nombre  TEXT NOT NULL,
    url     TEXT,
    activa  INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);

-- Una fila por ejecución de `python -m ingesta`.
CREATE TABLE ingestas (
    id      INTEGER PRIMARY KEY,
    inicio  TEXT NOT NULL,
    fin     TEXT,
    estado  TEXT NOT NULL DEFAULT 'en_curso' CHECK (estado IN ('en_curso', 'ok', 'parcial', 'fallo'))
);

-- Una fila por fuente y ejecución. 'formato' = la fuente respondió pero no con la forma esperada
-- (faltan columnas o selectores, 0 filas donde antes había): no se tocan sus datos previos.
CREATE TABLE actualizaciones (
    id                 INTEGER PRIMARY KEY,
    ingesta_id         INTEGER NOT NULL REFERENCES ingestas(id),
    fuente             TEXT NOT NULL REFERENCES fuentes(clave),
    inicio             TEXT NOT NULL,
    fin                TEXT,
    estado             TEXT NOT NULL CHECK (estado IN ('en_curso', 'ok', 'sin_cambios', 'fallo', 'formato')),
    filas_nuevas       INTEGER NOT NULL DEFAULT 0,
    filas_cambiadas    INTEGER NOT NULL DEFAULT 0,
    filas_rechazadas   INTEGER NOT NULL DEFAULT 0,
    cursor             TEXT,   -- punto de reanudación incremental (último evento leído, ETag, etc.)
    firma_formato      TEXT,   -- hash de la forma de la respuesta (columnas/claves) para detectar cambios
    error              TEXT
);
CREATE INDEX ix_actualizaciones_fuente ON actualizaciones (fuente, inicio DESC);

-- ------------------------------------------------------------------ catálogo
CREATE TABLE divisiones (
    codigo     TEXT PRIMARY KEY,
    nombre     TEXT NOT NULL,
    limite_lb  INTEGER,
    genero     TEXT NOT NULL CHECK (genero IN ('M', 'F')),
    orden      INTEGER NOT NULL
);

CREATE TABLE peleadores (
    id              INTEGER PRIMARY KEY,
    ufcstats_id     TEXT NOT NULL UNIQUE,          -- identidad: nunca se cruza por nombre
    slug            TEXT NOT NULL UNIQUE,          -- 'jon-jones', 'jean-silva-1990' en homónimos
    nombre          TEXT NOT NULL,
    nombre_norm     TEXT NOT NULL,                 -- minúsculas, sin tildes (src normalize_name)
    apodo           TEXT,
    nacimiento      TEXT,
    altura_cm       REAL,
    alcance_cm      REAL,
    guardia         TEXT CHECK (guardia IN ('ortodoxa', 'zurda', 'ambidiestra', 'otra')),
    pais_codigo     TEXT,                          -- ISO 3166-1 alfa-2, solo verificado
    division        TEXT REFERENCES divisiones(codigo),
    estado          TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo', 'retirado')),
    estilo          TEXT CHECK (estilo IN ('golpeador', 'luchador', 'sumisor', 'mixto')),
    victorias       INTEGER NOT NULL DEFAULT 0,
    derrotas        INTEGER NOT NULL DEFAULT 0,
    empates         INTEGER NOT NULL DEFAULT 0,
    sin_resultado   INTEGER NOT NULL DEFAULT 0,
    actualizado     TEXT NOT NULL                  -- base del ETag del perfil
);
CREATE INDEX ix_peleadores_nombre ON peleadores (nombre_norm);
CREATE INDEX ix_peleadores_division ON peleadores (division, estado);

-- Equivalencias auditadas para calzar nombres de las casas de cuotas. Nunca por apellido parecido.
CREATE TABLE alias_peleador (
    fuente       TEXT NOT NULL REFERENCES fuentes(clave),
    alias_norm   TEXT NOT NULL,
    peleador_id  INTEGER NOT NULL REFERENCES peleadores(id),
    PRIMARY KEY (fuente, alias_norm)
);

CREATE TABLE eventos (
    id           INTEGER PRIMARY KEY,
    ufcstats_id  TEXT NOT NULL UNIQUE,
    slug         TEXT NOT NULL UNIQUE,             -- 'ufc-329-2026-07-11'
    nombre       TEXT NOT NULL,
    nombre_norm  TEXT NOT NULL,
    fecha        TEXT NOT NULL,
    lugar        TEXT,
    pais_codigo  TEXT,
    estado       TEXT NOT NULL CHECK (estado IN ('programado', 'en_curso', 'terminado', 'cancelado')),
    actualizado  TEXT NOT NULL                     -- base del ETag de la cartelera
);
CREATE INDEX ix_eventos_fecha ON eventos (estado, fecha);

-- a/b siguen el orden de UFCStats (esquina roja/azul). Cuotas y predicciones usan la misma orientación.
CREATE TABLE peleas (
    id                   INTEGER PRIMARY KEY,
    evento_id            INTEGER NOT NULL REFERENCES eventos(id),
    ufcstats_id          TEXT UNIQUE,              -- NULL mientras la pelea solo está anunciada
    peleador_a_id        INTEGER NOT NULL REFERENCES peleadores(id),
    peleador_b_id        INTEGER NOT NULL REFERENCES peleadores(id),
    division             TEXT REFERENCES divisiones(codigo),
    orden                INTEGER NOT NULL,         -- 1 = estelar
    segmento             TEXT CHECK (segmento IN ('estelar', 'preliminar', 'preliminar_temprana')),
    es_titulo            INTEGER NOT NULL DEFAULT 0 CHECK (es_titulo IN (0, 1)),
    asaltos              INTEGER NOT NULL DEFAULT 3 CHECK (asaltos IN (3, 5)),
    corto_aviso          INTEGER NOT NULL DEFAULT 0 CHECK (corto_aviso IN (0, 1)),
    estado               TEXT NOT NULL CHECK (estado IN ('programada', 'terminada', 'cancelada')),
    resultado            TEXT CHECK (resultado IN ('a', 'b', 'empate', 'sin_resultado')),
    metodo               TEXT CHECK (metodo IN ('ko', 'sub', 'dec', 'dq', 'otro')),
    metodo_detalle       TEXT,
    asalto_final         INTEGER,
    tiempo_final_s       INTEGER,
    CHECK (peleador_a_id <> peleador_b_id),
    CHECK ((estado = 'terminada') = (resultado IS NOT NULL)),
    UNIQUE (evento_id, peleador_a_id, peleador_b_id)
);
CREATE INDEX ix_peleas_evento ON peleas (evento_id, orden);
CREATE INDEX ix_peleas_a ON peleas (peleador_a_id);
CREATE INDEX ix_peleas_b ON peleas (peleador_b_id);

-- asalto = 0 es el total de la pelea; 1..5 por asalto.
CREATE TABLE estadisticas_pelea (
    pelea_id            INTEGER NOT NULL REFERENCES peleas(id),
    peleador_id         INTEGER NOT NULL REFERENCES peleadores(id),
    asalto              INTEGER NOT NULL CHECK (asalto BETWEEN 0 AND 5),
    derribos            INTEGER,
    sig_conectados      INTEGER,
    sig_intentados      INTEGER,
    total_conectados    INTEGER,
    total_intentados    INTEGER,
    td_conectados       INTEGER,
    td_intentados       INTEGER,
    sub_intentos        INTEGER,
    reversiones         INTEGER,
    control_s           INTEGER,
    cabeza_conectados   INTEGER,
    cabeza_intentados   INTEGER,
    cuerpo_conectados   INTEGER,
    cuerpo_intentados   INTEGER,
    pierna_conectados   INTEGER,
    pierna_intentados   INTEGER,
    distancia_conectados INTEGER,
    distancia_intentados INTEGER,
    clinch_conectados   INTEGER,
    clinch_intentados   INTEGER,
    suelo_conectados    INTEGER,
    suelo_intentados    INTEGER,
    PRIMARY KEY (pelea_id, peleador_id, asalto)
);
CREATE INDEX ix_estadisticas_peleador ON estadisticas_pelea (peleador_id);

-- Tasas ya calculadas por la ingesta (perfil y "frente al promedio de la división").
-- metrica: slpm, str_acc, sapm, str_def, td_avg, td_acc, td_def, sub_avg, ctrl_min, kd_15.
CREATE TABLE metricas_peleador (
    peleador_id     INTEGER NOT NULL REFERENCES peleadores(id),
    metrica         TEXT NOT NULL,
    valor           REAL NOT NULL,
    muestra_peleas  INTEGER NOT NULL,
    muestra_min     REAL,
    calculado       TEXT NOT NULL,
    PRIMARY KEY (peleador_id, metrica)
);

CREATE TABLE metricas_division (
    division        TEXT NOT NULL REFERENCES divisiones(codigo),
    metrica         TEXT NOT NULL,
    valor           REAL NOT NULL,                 -- promedio de peleadores activos
    desviacion      REAL,
    n_peleadores    INTEGER NOT NULL,
    calculado       TEXT NOT NULL,
    PRIMARY KEY (division, metrica)
);

-- ELO por pelea (sin leakage: elo_antes es el que el modelo pudo ver).
CREATE TABLE calificaciones (
    peleador_id  INTEGER NOT NULL REFERENCES peleadores(id),
    pelea_id     INTEGER NOT NULL REFERENCES peleas(id),
    fecha        TEXT NOT NULL,
    division     TEXT REFERENCES divisiones(codigo),
    elo_antes    REAL NOT NULL,
    elo_despues  REAL NOT NULL,
    PRIMARY KEY (peleador_id, pelea_id)
);
CREATE INDEX ix_calificaciones_fecha ON calificaciones (peleador_id, fecha);

-- ------------------------------------------------------------------ cuotas
-- Solo se guarda una fila cuando el precio cambia. Betano no entra (CHECK en fuente).
CREATE TABLE cuotas (
    id             INTEGER PRIMARY KEY,
    pelea_id       INTEGER NOT NULL REFERENCES peleas(id),
    fuente         TEXT NOT NULL CHECK (fuente IN ('bfo', 'odds_api')) REFERENCES fuentes(clave),
    casa           TEXT NOT NULL,                  -- 'draftkings', 'fanduel', ...
    mercado        TEXT NOT NULL CHECK (mercado IN ('ganador', 'metodo')),
    seleccion      TEXT NOT NULL,
    cuota_decimal  REAL NOT NULL CHECK (cuota_decimal > 1),
    capturado      TEXT NOT NULL,
    ingesta_id     INTEGER REFERENCES ingestas(id),
    CHECK ((mercado = 'ganador' AND seleccion IN ('a', 'b'))
        OR (mercado = 'metodo' AND seleccion IN ('a_ko', 'a_sub', 'a_dec', 'b_ko', 'b_sub', 'b_dec'))),
    UNIQUE (pelea_id, fuente, casa, mercado, seleccion, capturado)
);
CREATE INDEX ix_cuotas_vigentes ON cuotas (pelea_id, fuente, casa, mercado, seleccion, capturado DESC);

-- ------------------------------------------------------------------ modelo y predicciones
CREATE TABLE versiones_modelo (
    version        TEXT PRIMARY KEY,               -- '2026.11.29-xgb-a1b2c3'
    entrenado      TEXT NOT NULL,
    corte_datos    TEXT NOT NULL,                  -- última pelea vista al entrenar
    metricas_json  TEXT,                           -- log loss, Brier, AUC fuera de muestra
    activa         INTEGER NOT NULL DEFAULT 0 CHECK (activa IN (0, 1))
);
CREATE UNIQUE INDEX ux_modelo_activo ON versiones_modelo (activa) WHERE activa = 1;

-- pelea_id NULL = par precalculado para el cara a cara (peleador_a_id < peleador_b_id).
CREATE TABLE predicciones (
    id              INTEGER PRIMARY KEY,
    pelea_id        INTEGER REFERENCES peleas(id),
    peleador_a_id   INTEGER NOT NULL REFERENCES peleadores(id),
    peleador_b_id   INTEGER NOT NULL REFERENCES peleadores(id),
    version_modelo  TEXT NOT NULL REFERENCES versiones_modelo(version),
    calculado       TEXT NOT NULL,
    vigente         INTEGER NOT NULL DEFAULT 1 CHECK (vigente IN (0, 1)),
    p_a             REAL NOT NULL CHECK (p_a BETWEEN 0 AND 1),
    p_b             REAL NOT NULL CHECK (p_b BETWEEN 0 AND 1),
    p_a_ko REAL, p_a_sub REAL, p_a_dec REAL,
    p_b_ko REAL, p_b_sub REAL, p_b_dec REAL,
    metodo_probable TEXT CHECK (metodo_probable IN ('a_ko', 'a_sub', 'a_dec', 'b_ko', 'b_sub', 'b_dec')),
    -- Monte Carlo (src/simulate.py): intervalo creíble 95 % de p_a
    ic_a_bajo       REAL NOT NULL,
    ic_a_alto       REAL NOT NULL,
    n_simulaciones  INTEGER NOT NULL,
    concentracion   REAL NOT NULL,
    semilla         INTEGER NOT NULL,
    CHECK (abs(p_a + p_b - 1) < 1e-6),
    CHECK (ic_a_bajo <= p_a AND p_a <= ic_a_alto),
    CHECK (p_a_ko IS NULL OR abs(p_a_ko + p_a_sub + p_a_dec + p_b_ko + p_b_sub + p_b_dec - 1) < 1e-3),
    CHECK (peleador_a_id <> peleador_b_id),
    CHECK (pelea_id IS NOT NULL OR peleador_a_id < peleador_b_id)
);
CREATE UNIQUE INDEX ux_prediccion_pelea ON predicciones (pelea_id) WHERE vigente = 1 AND pelea_id IS NOT NULL;
CREATE UNIQUE INDEX ux_prediccion_par ON predicciones (peleador_a_id, peleador_b_id) WHERE vigente = 1 AND pelea_id IS NULL;

-- ------------------------------------------------------------------ buscador
-- La ingesta los reconstruye enteros al final de cada ejecución (≈5.500 filas, milisegundos):
--   DELETE FROM buscador; INSERT INTO buscador SELECT 'peleador', id, nombre || ' ' || coalesce(apodo, '') FROM peleadores; ...
-- buscador: palabras completas o prefijo ("jose*" encuentra "José"). buscador_tri: subcadenas
-- y errores de tipeo (se busca con los trigramas de la consulta en OR y se ordena por bm25).
-- buscador_tri recibe texto ya normalizado (nombre_norm): trigram con remove_diacritics pide SQLite 3.45.
CREATE VIRTUAL TABLE buscador USING fts5 (
    tipo UNINDEXED, ref_id UNINDEXED, texto,
    tokenize = 'unicode61 remove_diacritics 2'
);
CREATE VIRTUAL TABLE buscador_tri USING fts5 (
    tipo UNINDEXED, ref_id UNINDEXED, texto,
    tokenize = 'trigram'
);

-- ------------------------------------------------------------------ vistas para la API
CREATE VIEW cuotas_vigentes AS
SELECT c.* FROM cuotas c
WHERE c.capturado = (SELECT max(c2.capturado) FROM cuotas c2
                     WHERE c2.pelea_id = c.pelea_id AND c2.fuente = c.fuente AND c2.casa = c.casa
                       AND c2.mercado = c.mercado AND c2.seleccion = c.seleccion);

CREATE VIEW estado_fuentes AS
SELECT f.clave AS fuente, f.nombre, f.activa,
       (SELECT max(a.fin) FROM actualizaciones a
         WHERE a.fuente = f.clave AND a.estado IN ('ok', 'sin_cambios')) AS ultima_ok,
       (SELECT a.estado FROM actualizaciones a WHERE a.fuente = f.clave ORDER BY a.inicio DESC LIMIT 1) AS ultimo_estado,
       (SELECT a.inicio FROM actualizaciones a WHERE a.fuente = f.clave ORDER BY a.inicio DESC LIMIT 1) AS ultimo_intento,
       (SELECT a.error  FROM actualizaciones a WHERE a.fuente = f.clave ORDER BY a.inicio DESC LIMIT 1) AS ultimo_error
FROM fuentes f;

-- ------------------------------------------------------------------ datos fijos
INSERT INTO fuentes (clave, nombre, url) VALUES
    ('ufcstats',  'UFCStats',         'http://ufcstats.com'),
    ('bfo',       'BestFightOdds',    'https://www.bestfightodds.com'),
    ('odds_api',  'The Odds API',     'https://the-odds-api.com'),
    ('wikipedia', 'Wikipedia',        'https://en.wikipedia.org'),
    ('modelo',    'Modelo y Monte Carlo', NULL);

INSERT INTO divisiones (codigo, nombre, limite_lb, genero, orden) VALUES
    ('mosca',          'Peso mosca',            125, 'M', 1),
    ('gallo',          'Peso gallo',            135, 'M', 2),
    ('pluma',          'Peso pluma',            145, 'M', 3),
    ('ligero',         'Peso ligero',           155, 'M', 4),
    ('welter',         'Peso wélter',           170, 'M', 5),
    ('medio',          'Peso medio',            185, 'M', 6),
    ('semipesado',     'Peso semipesado',       205, 'M', 7),
    ('pesado',         'Peso pesado',           265, 'M', 8),
    ('paja_f',         'Peso paja femenino',    115, 'F', 9),
    ('mosca_f',        'Peso mosca femenino',   125, 'F', 10),
    ('gallo_f',        'Peso gallo femenino',   135, 'F', 11),
    ('pluma_f',        'Peso pluma femenino',   145, 'F', 12),
    ('pacto',          'Peso pactado',          NULL, 'M', 13);

INSERT INTO schema_migraciones (version) VALUES ('0001');
