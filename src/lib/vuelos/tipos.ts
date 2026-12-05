/** Fila de la tabla `avisos` (migrations/0001_vuelos.sql). Fechas `YYYY-MM-DD`; `precio` en euros por adulto, ida y vuelta. */
export type AvisoFila = {
  id: number;
  origen: string;
  destino: string;
  ida: string;
  vuelta: string;
  noches: number;
  precio: number;
  visto: string;
  creado: string;
};

/** Fila de la tabla `solicitudes` (migrations/0001_vuelos.sql). `estado`: nueva | ofertada | pagada | entregada | sin_plazas | cerrada. */
export type SolicitudFila = {
  id: number;
  token: string;
  aviso_id: number | null;
  ida: string;
  vuelta: string;
  personas: number;
  nombre: string;
  precio_iberia: number | null;
  estado: string;
  oferta_pp: number | null;
  oferta_total: number | null;
  instrucciones: string | null;
  codigo: string | null;
  telegram_chat: string | null;
  ip_hash: string | null;
  avisado_espera: number;
  esperando_desde: string | null;
  creado: string;
  actualizado: string;
};

/** Fila de la tabla `mensajes`. `de`: cliente | equipo. `tipo`: texto | oferta | codigo | justificante | aviso. */
export type MensajeFila = {
  id: number;
  solicitud_id: number;
  de: string;
  tipo: string;
  texto: string;
  creado: string;
};

/** Fila de la tabla `borradores`. `tipo`: oferta | respuesta | codigo. `estado`: abierto | vista | enviado | descartado. */
export type BorradorFila = {
  id: number;
  solicitud_id: number;
  tipo: string;
  paso: string;
  datos: string;
  pregunta_msg_id: number | null;
  vista_msg_id: number | null;
  estado: string;
  creado: string;
};

export type BorradorEstado = "abierto" | "vista" | "enviado" | "descartado";
