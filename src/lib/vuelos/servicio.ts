import { VUELOS_JUSTIFICANTE_MAX, VUELOS_JUSTIFICANTE_TIPOS, calcularEstimado } from "@/data/vuelos";
import * as db from "./db";
import type { D1Database, VuelosEnv } from "./entorno";
import { hoyMadrid } from "./fecha";
import { enHorario, textoApertura } from "./horario";
import { revisarParaCliente, type Motivo } from "./filtro";
import { ofertasVisibles, vigenteDesde } from "./ofertas";
import {
  TEXTOS_CLIENTE,
  codigoComoTexto,
  ofertaComoTexto,
  botonIncidencia,
  botonesPago,
  textoPagoGrupo,
  textoPagoSinFotoGrupo,
  textoPreguntaGrupo,
  textoSolicitudGrupo,
  type MensajeCodigo,
  type MensajeOferta,
} from "./plantillas";
import type { Telegram } from "./telegram";
import type { MensajeFila, SolicitudFila } from "./tipos";

export type Deps = { db: D1Database; tg: Telegram; env: VuelosEnv; ahora: () => Date };

export type CodigoError = "datos" | "limite" | "caducado" | "estado" | "filtro" | "envio";

/** Error del servicio con un código estable; el mensaje nunca lleva datos del cliente. */
export class ErrorVuelos extends Error {
  constructor(
    public readonly codigo: CodigoError,
    public readonly motivos?: Motivo[],
  ) {
    super(codigo);
    this.name = "ErrorVuelos";
  }
}

const HORA_MS = 3_600_000;
const SOLICITUDES_POR_HORA = 5;
/** Estados en los que una pregunta del cliente puede necesitar una incidencia (ya tiene el código). */
const ESTADOS_CON_CODIGO = ["entregada", "cerrada"];
const RE_NOMBRE = /^[\p{L}][\p{L} '’-]*$/u;
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** SHA-256 hex de la IP más un secreto: la IP en claro no se guarda. */
export async function hashIp(ip: string, secreto: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + secreto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** 32 bytes aleatorios en base64url (43 caracteres). */
export function crearToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fechaValida(f: unknown): f is string {
  if (typeof f !== "string" || !RE_FECHA.test(f)) return false;
  const d = new Date(`${f}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
}

function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

function grupo(env: VuelosEnv): string {
  if (!env.TELEGRAM_CHAT_ID_COLABORADOR) throw new ErrorVuelos("envio");
  return env.TELEGRAM_CHAT_ID_COLABORADOR;
}

export type DatosSolicitud = {
  avisoId?: number | null;
  ida?: string;
  vuelta?: string;
  personas: number;
  nombre: string;
  ipHash: string | null;
};

/** Crea la solicitud, avisa al grupo del colaborador y deja el «recibido» en el chat del cliente. */
export async function nuevaSolicitud(deps: Deps, datos: DatosSolicitud): Promise<{ token: string }> {
  const { db: bd, tg, env } = deps;
  const ahora = deps.ahora();
  const hoy = hoyMadrid(ahora);

  const nombre = typeof datos.nombre === "string" ? datos.nombre.trim() : "";
  if (nombre.length < 2 || nombre.length > 40 || !RE_NOMBRE.test(nombre)) throw new ErrorVuelos("datos");
  if (!Number.isInteger(datos.personas) || datos.personas < 1 || datos.personas > 9) throw new ErrorVuelos("datos");

  let ida: string;
  let vuelta: string;
  if (datos.avisoId === undefined || datos.avisoId === null) {
    if (!fechaValida(datos.ida) || !fechaValida(datos.vuelta)) throw new ErrorVuelos("datos");
    if (datos.ida <= hoy || datos.vuelta <= datos.ida || datos.ida > sumarDias(hoy, 365)) throw new ErrorVuelos("datos");
    ida = datos.ida;
    vuelta = datos.vuelta;
  }

  if (datos.ipHash) {
    const desde = new Date(ahora.getTime() - HORA_MS).toISOString();
    if ((await db.contarSolicitudesIp(bd, datos.ipHash, desde)) >= SOLICITUDES_POR_HORA) throw new ErrorVuelos("limite");
  }

  // El «recibido» lleva el nombre: si el filtro lo bloquea (p. ej. «Porciento»), se rechaza antes de crear nada.
  const recibido = TEXTOS_CLIENTE.recibido({ nombre, personas: datos.personas } as SolicitudFila);
  if (!revisarParaCliente(recibido).ok) throw new ErrorVuelos("datos");

  let precioIberia: number | null = null;
  let visto: string | null = null;
  let avisoVigente: number | null = null;
  if (datos.avisoId !== undefined && datos.avisoId !== null) {
    // El aviso pedido puede haber sido sustituido por otro más nuevo con las mismas fechas (lo normal:
    // las alertas se repiten y /ofertas se cachea 5 min): se usa la oferta visible de esas fechas.
    const pedido = await db.avisoPorId(bd, datos.avisoId);
    if (!pedido) throw new ErrorVuelos("caducado");
    const mismos = (await db.avisosRecientes(bd, vigenteDesde(ahora), hoy)).filter(
      (a) => a.origen === pedido.origen && a.destino === pedido.destino && a.ida === pedido.ida && a.vuelta === pedido.vuelta,
    );
    const oferta = ofertasVisibles(mismos, ahora, 1)[0];
    if (!oferta) throw new ErrorVuelos("caducado");
    ({ ida, vuelta } = oferta);
    avisoVigente = oferta.avisoId;
    precioIberia = oferta.precioIberia;
    visto = oferta.visto;
  }

  // La misma persona pide otra vez las mismas fechas (doble clic, volvió a la página): se retoma la suya.
  if (datos.ipHash) {
    const desde = new Date(ahora.getTime() - 24 * HORA_MS).toISOString();
    const igual = await db.solicitudAbiertaIgual(bd, datos.ipHash, { ida: ida!, vuelta: vuelta!, personas: datos.personas }, desde);
    if (igual) return { token: igual.token };
  }

  const iso = ahora.toISOString();
  const s = await db.crearSolicitud(bd, {
    token: crearToken(),
    aviso_id: avisoVigente,
    ida: ida!,
    vuelta: vuelta!,
    personas: datos.personas,
    nombre,
    precio_iberia: precioIberia,
    estado: "nueva",
    oferta_pp: null,
    oferta_total: null,
    pago_codigo: null,
    justificante_msg_id: null,
    instrucciones: null,
    codigo: null,
    telegram_chat: null,
    ip_hash: datos.ipHash,
    avisado_espera: 0,
    esperando_desde: iso, // el aviso de los 15 minutos cuenta desde aquí
    creado: iso,
    actualizado: iso,
  });

  const enviado = await tg.enviar(grupo(env), textoSolicitudGrupo(s, visto), [
    [
      { texto: "Hacer oferta", dato: `oferta:${s.id}` },
      { texto: "No hay plazas", dato: `sinplazas:${s.id}` },
    ],
  ]);
  // Si falla, la solicitud se queda: el vigilante de 15 minutos avisará al titular.
  if (enviado === null) console.error("[vuelos] telegram", "grupo");

  await enviarAlCliente(deps, s, { tipo: "texto", texto: recibido });
  // Fuera de horario, el chat dice cuándo se contesta (el aviso de los 15 min también espera a esa hora).
  if (!enHorario(ahora)) await enviarAlCliente(deps, s, { tipo: "aviso", texto: TEXTOS_CLIENTE.fueraDeHorario(textoApertura(ahora)) });
  return { token: s.token };
}

/**
 * Pregunta del cliente en el chat: se guarda tal cual y al grupo llega limpia de datos personales. El chat
 * sigue abierto después del código (puede fallar al comprar): ahí la pregunta lleva «Abrir incidencia».
 */
export async function mensajeDeCliente(deps: Deps, s: SolicitudFila, texto: string): Promise<void> {
  const limpio = typeof texto === "string" ? texto.trim() : "";
  if (limpio.length < 1 || limpio.length > 1000) throw new ErrorVuelos("datos");
  // Sin plazas no hay nada que atender (para otras fechas se abre otra solicitud); con el código entregado
  // sí: el cliente puede necesitar ayuda al usarlo.
  if (s.estado === "sin_plazas") throw new ErrorVuelos("estado");

  const iso = deps.ahora().toISOString();
  await db.anadirMensajeCliente(deps.db, s.id, "texto", limpio, iso);
  // Cuenta para el borrado a los 30 días; en una incidencia, además, vuelve a contar la espera de 15 minutos.
  await db.actualizarSolicitud(deps.db, s.id, {
    actualizado: iso,
    ...(s.estado === "incidencia" && !s.esperando_desde ? { esperando_desde: iso, avisado_espera: 0 } : {}),
  });
  const botones = ESTADOS_CON_CODIGO.includes(s.estado) ? botonIncidencia(s) : undefined;
  const msgId = await deps.tg.enviar(grupo(deps.env), textoPreguntaGrupo(s, limpio), botones);
  if (msgId === null) {
    console.error("[vuelos] telegram", "pregunta");
    return;
  }
  // Para saber a qué solicitud contesta el colaborador cuando responde a este mensaje.
  await db.crearBorrador(deps.db, {
    solicitud_id: s.id,
    tipo: "respuesta",
    paso: "pregunta",
    datos: "{}",
    pregunta_msg_id: msgId,
    vista_msg_id: null,
    estado: "abierto",
    creado: deps.ahora().toISOString(),
  });
}

/**
 * Justificante de pago: al grupo solo va la imagen, con el pie fijo y los dos botones. El código se entrega
 * cuando el colaborador ve el ingreso en su cuenta, no por la foto. Si la foto no llega al grupo, el caso
 * sigue en «pagada» (el cliente puede haber pagado ya) y el grupo recibe el aviso sin foto.
 */
export async function justificanteDeCliente(deps: Deps, s: SolicitudFila, archivo: Blob | string): Promise<void> {
  if (s.estado !== "ofertada") throw new ErrorVuelos("estado");
  if (typeof archivo !== "string") {
    const tipos: readonly string[] = VUELOS_JUSTIFICANTE_TIPOS;
    if (!tipos.includes(archivo.type) || archivo.size < 1 || archivo.size > VUELOS_JUSTIFICANTE_MAX) throw new ErrorVuelos("datos");
  } else if (!archivo) throw new ErrorVuelos("datos");

  // Primero el cambio de estado, condicional: si la solicitud ya no está en «ofertada» (ya hay otro pago en
  // curso, o el grupo dijo que no hay plazas), no se acepta este justificante.
  const iso = deps.ahora().toISOString();
  const pagada = await db.cambiarEstadoSolicitud(deps.db, s.id, ["ofertada"], "pagada", {
    esperando_desde: iso,
    avisado_espera: 0,
    actualizado: iso,
  });
  if (!pagada) throw new ErrorVuelos("estado");

  await db.anadirMensajeCliente(deps.db, s.id, "justificante", "justificante", iso);
  const g = grupo(deps.env);
  let enGrupo = await deps.tg.foto(g, archivo, textoPagoGrupo(s), botonesPago(s));
  if (enGrupo === null) {
    console.error("[vuelos] telegram", "justificante");
    // Sin foto el pago se comprueba igual (en el banco, por el concepto). Si esto también falla, el aviso
    // de los 15 minutos lleva los mismos botones.
    enGrupo = await deps.tg.enviar(g, textoPagoSinFotoGrupo(s), botonesPago(s));
    if (enGrupo === null) console.error("[vuelos] telegram", "pago");
  }
  // Para borrar la foto del grupo en cuanto se entrega el código o el pago no llega.
  if (enGrupo !== null) await db.actualizarSolicitud(deps.db, s.id, { justificante_msg_id: enGrupo });
  try {
    await enviarAlCliente(deps, { ...s, estado: "pagada" }, { tipo: "texto", texto: TEXTOS_CLIENTE.pagoRecibido(s) });
  } catch (e) {
    // El pago ya está registrado y en el grupo: no se devuelve un error al cliente por la confirmación.
    console.error("[vuelos] cliente", e instanceof Error ? e.name : "error");
  }
}

export type MensajeParaCliente =
  | { tipo: "texto"; texto: string }
  | { tipo: "oferta"; oferta: MensajeOferta }
  | { tipo: "codigo"; codigo: MensajeCodigo }
  | { tipo: "aviso"; texto: string };

/**
 * ÚNICA puerta hacia el cliente. Revisa el texto con el filtro (sin teléfonos, correos, porcentajes ni
 * enlaces ajenos); si no pasa, lanza `filtro` y no guarda ni envía nada. Guarda el mensaje para el chat
 * de la web y, si el cliente sigue por Telegram, lo manda también en texto plano.
 */
export async function enviarAlCliente(deps: Deps, s: SolicitudFila, mensaje: MensajeParaCliente): Promise<MensajeFila> {
  const guardado =
    mensaje.tipo === "oferta"
      ? JSON.stringify(mensaje.oferta)
      : mensaje.tipo === "codigo"
        ? JSON.stringify(mensaje.codigo)
        : mensaje.texto;
  const plano = textoPlano(mensaje.tipo, guardado);
  const revision = revisarParaCliente(plano);
  if (!revision.ok) throw new ErrorVuelos("filtro", revision.motivos);

  const fila = await db.guardarMensajeEquipo(deps.db, s.id, mensaje.tipo, guardado, deps.ahora().toISOString());
  if (s.telegram_chat && (await deps.tg.enviar(s.telegram_chat, plano)) === null) console.error("[vuelos] telegram", "cliente");
  return fila;
}

/** Texto plano (para Telegram) de un mensaje tal como se guarda: oferta y código van en JSON. */
function textoPlano(tipo: string, guardado: string): string {
  if (tipo === "oferta") return ofertaComoTexto(JSON.parse(guardado) as MensajeOferta);
  if (tipo === "codigo") return codigoComoTexto(JSON.parse(guardado) as MensajeCodigo);
  return guardado;
}

/**
 * Vuelve a mandar por Telegram el último mensaje del equipo (anterior al id `antesDe`, si se da) a quien
 * acaba de enlazar su chat. Repasa el filtro otra vez y no guarda nada nuevo. Devuelve si lo mandó.
 */
export async function reenviarUltimoAlCliente(deps: Deps, s: SolicitudFila, antesDe?: number): Promise<boolean> {
  if (!s.telegram_chat) return false;
  const ultimo = await db.ultimoMensajeEquipo(deps.db, s.id, antesDe);
  if (!ultimo) return false;
  const plano = textoPlano(ultimo.tipo, ultimo.texto);
  if (!revisarParaCliente(plano).ok) return false;
  if ((await deps.tg.enviar(s.telegram_chat, plano)) === null) {
    console.error("[vuelos] telegram", "cliente");
    return false;
  }
  return true;
}

export type RespuestaChat = {
  solicitud: {
    ida: string;
    vuelta: string;
    personas: number;
    nombre: string;
    estado: string;
    precioIberia: number | null;
    precioNuestro: number | null;
  };
  mensajes: Pick<MensajeFila, "id" | "de" | "tipo" | "texto" | "creado">[];
  horario: { abierto: boolean; apertura: string | null };
};

/** Lo que ve el cliente en el chat: solo campos permitidos, nunca ip_hash, chat de Telegram ni token. */
export async function respuestaChat(deps: Deps, s: SolicitudFila, desde: number): Promise<RespuestaChat> {
  const mensajes = await db.mensajesDesde(deps.db, s.id, desde);
  return {
    solicitud: {
      ida: s.ida,
      vuelta: s.vuelta,
      personas: s.personas,
      nombre: s.nombre,
      estado: s.estado,
      precioIberia: s.precio_iberia,
      precioNuestro: s.precio_iberia === null ? null : (calcularEstimado(String(s.precio_iberia), 1)?.porPersona ?? null),
    },
    mensajes: mensajes.map(({ id, de, tipo, texto, creado }) => ({ id, de, tipo, texto, creado })),
    horario: enHorario(deps.ahora())
      ? { abierto: true, apertura: null }
      : { abierto: false, apertura: textoApertura(deps.ahora()) },
  };
}
