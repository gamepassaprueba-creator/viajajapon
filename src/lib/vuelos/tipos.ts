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
