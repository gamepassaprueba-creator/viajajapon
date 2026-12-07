import type { D1Database } from "./entorno";
import type { AvisoFila, BorradorEstado, BorradorFila, MensajeFila, SolicitudFila } from "./tipos";

export type { AvisoFila, BorradorEstado, BorradorFila, MensajeFila, SolicitudFila };

const COLUMNAS_SOLICITUD = [
  "token", "aviso_id", "ida", "vuelta", "personas", "nombre", "precio_iberia", "estado", "oferta_pp", "oferta_total",
  "pago_codigo", "instrucciones", "codigo", "telegram_chat", "justificante_msg_id", "ip_hash", "avisado_espera", "esperando_desde", "creado", "actualizado",
] as const;
// Lo que se puede cambiar después de crear la fila.
const EDITABLES_SOLICITUD = new Set<string>(COLUMNAS_SOLICITUD.filter((c) => c !== "token" && c !== "creado"));
const COLUMNAS_BORRADOR = ["solicitud_id", "tipo", "paso", "datos", "pregunta_msg_id", "vista_msg_id", "estado", "creado"] as const;
const EDITABLES_BORRADOR = new Set<string>(["paso", "datos", "pregunta_msg_id", "vista_msg_id", "estado"]);

/** Estados en los que un cliente espera respuesta del equipo (para el aviso de los 15 minutos). */
const ESTADOS_ESPERA = ["nueva", "pagada", "incidencia"];

/**
 * Casos que el borrado de los 30 días nunca toca: pago sin código entregado, incidencia abierta (también
 * devoluciones) y cualquier solicitud con un justificante y sin código (p. ej. tras «No me llega»).
 */
export const ESTADOS_PROTEGIDOS = ["pagada", "incidencia"];

function valoresNulos(v: unknown): unknown {
  return v === undefined ? null : v;
}

async function actualizarCampos(
  db: D1Database,
  tabla: "solicitudes" | "borradores",
  permitidas: Set<string>,
  id: number,
  cambios: Record<string, unknown>,
) {
  const claves = Object.keys(cambios);
  for (const c of claves) if (!permitidas.has(c)) throw new Error(`columna no editable: ${c}`);
  if (!claves.length) return;
  const sql = `UPDATE ${tabla} SET ${claves.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`;
  await db.prepare(sql).bind(...claves.map((c) => valoresNulos(cambios[c])), id).run();
}

// ---------- avisos ----------

/** Avisos vistos desde el instante `desde` (ISO) con ida posterior a `ida`; el filtro exacto lo hace `ofertasVisibles`. */
export async function avisosRecientes(db: D1Database, desde: string, ida: string): Promise<AvisoFila[]> {
  const { results } = await db
    .prepare(
      "SELECT id, origen, destino, ida, vuelta, noches, precio, visto, visto_en, creado FROM avisos WHERE visto_en >= ? AND ida > ? ORDER BY ida",
    )
    .bind(desde, ida)
    .all<AvisoFila>();
  return results;
}

// ---------- solicitudes ----------

export async function crearSolicitud(db: D1Database, datos: Omit<SolicitudFila, "id">): Promise<SolicitudFila> {
  const r = await db
    .prepare(`INSERT INTO solicitudes (${COLUMNAS_SOLICITUD.join(", ")}) VALUES (${COLUMNAS_SOLICITUD.map(() => "?").join(", ")})`)
    .bind(...COLUMNAS_SOLICITUD.map((c) => valoresNulos(datos[c])))
    .run();
  return { ...datos, id: r.meta.last_row_id as number };
}

export function avisoPorId(db: D1Database, id: number): Promise<AvisoFila | null> {
  return db
    .prepare("SELECT id, origen, destino, ida, vuelta, noches, precio, visto, visto_en, creado FROM avisos WHERE id = ?")
    .bind(id)
    .first<AvisoFila>();
}

export function solicitudPorToken(db: D1Database, token: string): Promise<SolicitudFila | null> {
  return db.prepare("SELECT * FROM solicitudes WHERE token = ?").bind(token).first<SolicitudFila>();
}

export function solicitudPorId(db: D1Database, id: number): Promise<SolicitudFila | null> {
  return db.prepare("SELECT * FROM solicitudes WHERE id = ?").bind(id).first<SolicitudFila>();
}

/** La solicitud más reciente del cliente que sigue la conversación desde ese chat de Telegram. */
export function solicitudPorTelegram(db: D1Database, chatId: string): Promise<SolicitudFila | null> {
  return db.prepare("SELECT * FROM solicitudes WHERE telegram_chat = ? ORDER BY id DESC LIMIT 1").bind(chatId).first<SolicitudFila>();
}

export function actualizarSolicitud(
  db: D1Database,
  id: number,
  cambios: Partial<Omit<SolicitudFila, "id" | "token" | "creado">>,
): Promise<void> {
  return actualizarCampos(db, "solicitudes", EDITABLES_SOLICITUD, id, { actualizado: new Date().toISOString(), ...cambios });
}

/**
 * Cambia el estado solo si ahora está en uno de `de` (y aplica `cambios` a la vez). Devuelve si cambió:
 * dos pulsaciones del mismo botón no pueden hacer la acción dos veces.
 */
export async function cambiarEstadoSolicitud(
  db: D1Database,
  id: number,
  de: readonly string[],
  a: string,
  cambios: Partial<Omit<SolicitudFila, "id" | "token" | "creado" | "estado">> = {},
): Promise<boolean> {
  const campos: Record<string, unknown> = { actualizado: new Date().toISOString(), ...cambios, estado: a };
  const claves = Object.keys(campos);
  for (const c of claves) if (!EDITABLES_SOLICITUD.has(c)) throw new Error(`columna no editable: ${c}`);
  const r = await db
    .prepare(
      `UPDATE solicitudes SET ${claves.map((c) => `${c} = ?`).join(", ")} WHERE id = ? AND estado IN (${de.map(() => "?").join(", ")})`,
    )
    .bind(...claves.map((c) => valoresNulos(campos[c])), id, ...de)
    .run();
  return (r.meta.changes ?? 0) > 0;
}

/** Solicitudes que llevan esperando desde `antesDe` o antes y todavía sin avisar al titular. */
export async function solicitudesEsperando(db: D1Database, antesDe: string): Promise<SolicitudFila[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM solicitudes WHERE estado IN (${ESTADOS_ESPERA.map(() => "?").join(", ")}) AND avisado_espera = 0 AND esperando_desde IS NOT NULL AND esperando_desde <= ? ORDER BY id`,
    )
    .bind(...ESTADOS_ESPERA, antesDe)
    .all<SolicitudFila>();
  return results;
}

export async function contarSolicitudesIp(db: D1Database, ipHash: string, desde: string): Promise<number> {
  const r = await db
    .prepare("SELECT COUNT(*) AS n FROM solicitudes WHERE ip_hash = ? AND creado >= ?")
    .bind(ipHash, desde)
    .first<{ n: number }>();
  return r?.n ?? 0;
}

/**
 * Solicitud abierta (sin oferta aceptada todavía) de la misma persona y las mismas fechas desde `desde`:
 * si el cliente pulsa dos veces o vuelve a pedirlo, se retoma la suya y el grupo no recibe otra igual.
 */
export function solicitudAbiertaIgual(
  db: D1Database,
  ipHash: string,
  d: { ida: string; vuelta: string; personas: number },
  desde: string,
): Promise<SolicitudFila | null> {
  return db
    .prepare(
      "SELECT * FROM solicitudes WHERE ip_hash = ? AND ida = ? AND vuelta = ? AND personas = ? AND estado IN ('nueva', 'ofertada') AND creado >= ? ORDER BY id DESC LIMIT 1",
    )
    .bind(ipHash, d.ida, d.vuelta, d.personas, desde)
    .first<SolicitudFila>();
}

/**
 * Marca el aviso de espera como dado, solo si nadie lo ha marcado ni ha cambiado la espera entretanto.
 * Devuelve si lo marcó: así dos pasadas del cron no avisan dos veces.
 */
export async function marcarAvisado(db: D1Database, id: number, esperandoDesde: string): Promise<boolean> {
  const r = await db
    .prepare("UPDATE solicitudes SET avisado_espera = 1 WHERE id = ? AND avisado_espera = 0 AND esperando_desde = ?")
    .bind(id, esperandoDesde)
    .run();
  return (r.meta.changes ?? 0) > 0;
}

/** Borra las solicitudes sin actividad desde antes de `antesDe` con sus mensajes y borradores; devuelve cuántas. */
export async function purgar(db: D1Database, antesDe: string): Promise<number> {
  const protegidos = ESTADOS_PROTEGIDOS.map((e) => `'${e}'`).join(", ");
  const viejas =
    `(SELECT id FROM solicitudes WHERE actualizado < ? AND estado NOT IN (${protegidos}) ` +
    "AND NOT (codigo IS NULL AND id IN (SELECT solicitud_id FROM mensajes WHERE tipo = 'justificante')))";
  const [, , borradas] = await db.batch([
    db.prepare(`DELETE FROM mensajes WHERE solicitud_id IN ${viejas}`).bind(antesDe),
    db.prepare(`DELETE FROM borradores WHERE solicitud_id IN ${viejas}`).bind(antesDe),
    db.prepare(`DELETE FROM solicitudes WHERE id IN ${viejas}`).bind(antesDe),
  ]);
  return borradas.meta.changes ?? 0;
}

// ---------- mensajes ----------

async function insertarMensaje(
  db: D1Database,
  solicitudId: number,
  de: "cliente" | "equipo",
  tipo: string,
  texto: string,
  creado: string,
): Promise<MensajeFila> {
  const r = await db
    .prepare("INSERT INTO mensajes (solicitud_id, de, tipo, texto, creado) VALUES (?, ?, ?, ?, ?)")
    .bind(solicitudId, de, tipo, texto, creado)
    .run();
  return { id: r.meta.last_row_id as number, solicitud_id: solicitudId, de, tipo, texto, creado };
}

export function anadirMensajeCliente(
  db: D1Database,
  solicitudId: number,
  tipo: string,
  texto: string,
  creado: string = new Date().toISOString(),
): Promise<MensajeFila> {
  return insertarMensaje(db, solicitudId, "cliente", tipo, texto, creado);
}

/** Solo desde servicio.enviarAlCliente: es la única puerta hacia el cliente (pasa por el filtro). */
export function guardarMensajeEquipo(
  db: D1Database,
  solicitudId: number,
  tipo: string,
  texto: string,
  creado: string = new Date().toISOString(),
): Promise<MensajeFila> {
  return insertarMensaje(db, solicitudId, "equipo", tipo, texto, creado);
}

/** Último mensaje del equipo de la solicitud (anterior al id `antesDe`, si se da). */
export function ultimoMensajeEquipo(db: D1Database, solicitudId: number, antesDe?: number): Promise<MensajeFila | null> {
  return db
    .prepare("SELECT * FROM mensajes WHERE solicitud_id = ? AND de = 'equipo' AND id < ? ORDER BY id DESC LIMIT 1")
    .bind(solicitudId, antesDe ?? Number.MAX_SAFE_INTEGER)
    .first<MensajeFila>();
}

export async function mensajesDesde(db: D1Database, solicitudId: number, desdeId: number): Promise<MensajeFila[]> {
  const { results } = await db
    .prepare("SELECT * FROM mensajes WHERE solicitud_id = ? AND id > ? ORDER BY id")
    .bind(solicitudId, desdeId)
    .all<MensajeFila>();
  return results;
}

// ---------- borradores ----------

export async function crearBorrador(
  db: D1Database,
  datos: Omit<BorradorFila, "id" | "creado"> & { creado?: string },
): Promise<BorradorFila> {
  const fila = { ...datos, creado: datos.creado ?? new Date().toISOString() };
  const r = await db
    .prepare(`INSERT INTO borradores (${COLUMNAS_BORRADOR.join(", ")}) VALUES (${COLUMNAS_BORRADOR.map(() => "?").join(", ")})`)
    .bind(...COLUMNAS_BORRADOR.map((c) => valoresNulos(fila[c])))
    .run();
  return { ...fila, id: r.meta.last_row_id as number };
}

export function borradorPorPregunta(db: D1Database, msgId: number): Promise<BorradorFila | null> {
  return db.prepare("SELECT * FROM borradores WHERE pregunta_msg_id = ? ORDER BY id DESC LIMIT 1").bind(msgId).first<BorradorFila>();
}

export function borradorPorVista(db: D1Database, msgId: number): Promise<BorradorFila | null> {
  return db.prepare("SELECT * FROM borradores WHERE vista_msg_id = ? ORDER BY id DESC LIMIT 1").bind(msgId).first<BorradorFila>();
}

export function actualizarBorrador(
  db: D1Database,
  id: number,
  cambios: Partial<Pick<BorradorFila, "paso" | "datos" | "pregunta_msg_id" | "vista_msg_id" | "estado">>,
): Promise<void> {
  return actualizarCampos(db, "borradores", EDITABLES_BORRADOR, id, cambios);
}

export function borradorPorId(db: D1Database, id: number): Promise<BorradorFila | null> {
  return db.prepare("SELECT * FROM borradores WHERE id = ?").bind(id).first<BorradorFila>();
}

/** Pasa el borrador de `de` a `a` solo si sigue en `de`; devuelve si cambió (para actuar una sola vez). */
export async function cambiarEstadoBorrador(db: D1Database, id: number, de: BorradorEstado, a: BorradorEstado): Promise<boolean> {
  const r = await db.prepare("UPDATE borradores SET estado = ? WHERE id = ? AND estado = ?").bind(a, id, de).run();
  return (r.meta.changes ?? 0) > 0;
}

/** Descarta los borradores abiertos o en vista previa de ese tipo (sus botones dejan de valer). */
export async function descartarBorradores(db: D1Database, solicitudId: number, tipo: string): Promise<number> {
  const r = await db
    .prepare("UPDATE borradores SET estado = 'descartado' WHERE solicitud_id = ? AND tipo = ? AND estado IN ('abierto', 'vista')")
    .bind(solicitudId, tipo)
    .run();
  return r.meta.changes ?? 0;
}
