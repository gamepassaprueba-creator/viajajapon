-- Servicio de vuelos (bot de Telegram como intermediario). Fechas en YYYY-MM-DD.

-- precio = euros por adulto, ida y vuelta, turista.
CREATE TABLE avisos (
  id INTEGER PRIMARY KEY,
  origen TEXT NOT NULL,
  destino TEXT NOT NULL,
  ida TEXT NOT NULL,
  vuelta TEXT NOT NULL,
  noches INTEGER NOT NULL,
  precio INTEGER NOT NULL,
  visto TEXT NOT NULL,
  creado TEXT NOT NULL,
  UNIQUE (ida, vuelta, visto)
);

-- id = el «n.º» que ve el grupo.
-- estado: nueva | ofertada | pagada | entregada | sin_plazas | cerrada
-- oferta_pp es REAL: una oferta puede ser 803,5 €/persona.
CREATE TABLE solicitudes (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  aviso_id INTEGER,
  ida TEXT NOT NULL,
  vuelta TEXT NOT NULL,
  personas INTEGER NOT NULL,
  nombre TEXT NOT NULL,
  precio_iberia INTEGER,
  estado TEXT NOT NULL,
  oferta_pp REAL,
  oferta_total INTEGER,
  instrucciones TEXT,
  codigo TEXT,
  telegram_chat TEXT,
  ip_hash TEXT,
  avisado_espera INTEGER NOT NULL DEFAULT 0,
  esperando_desde TEXT,
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);

-- de: cliente | equipo
-- tipo: texto | oferta | codigo | justificante | aviso (texto es JSON en oferta y codigo)
CREATE TABLE mensajes (
  id INTEGER PRIMARY KEY,
  solicitud_id INTEGER NOT NULL,
  de TEXT NOT NULL,
  tipo TEXT NOT NULL,
  texto TEXT NOT NULL,
  creado TEXT NOT NULL
);

-- tipo: oferta | respuesta | codigo
-- estado: abierto | vista | enviado | descartado
CREATE TABLE borradores (
  id INTEGER PRIMARY KEY,
  solicitud_id INTEGER NOT NULL,
  tipo TEXT NOT NULL,
  paso TEXT NOT NULL,
  datos TEXT NOT NULL,
  pregunta_msg_id INTEGER,
  vista_msg_id INTEGER,
  estado TEXT NOT NULL,
  creado TEXT NOT NULL
);

CREATE INDEX idx_solicitudes_token ON solicitudes (token);
CREATE INDEX idx_solicitudes_estado ON solicitudes (estado);
CREATE INDEX idx_mensajes_solicitud ON mensajes (solicitud_id);
CREATE INDEX idx_borradores_pregunta ON borradores (pregunta_msg_id);
CREATE INDEX idx_borradores_vista ON borradores (vista_msg_id);
