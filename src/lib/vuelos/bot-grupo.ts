import { VUELOS_DEVOLUCIONES, VUELOS_ESTIMADO, leerPrecio } from "@/data/vuelos";
import * as db from "./db";
import { horaMadrid } from "./fecha";
import { codigoValido, revisarParaCliente } from "./filtro";
import {
  TEXTOS_CLIENTE,
  botonIncidencia,
  codigoCliente,
  codigoComoTexto,
  ofertaCliente,
  ofertaComoTexto,
  textoAvisoPrecioGrupo,
  textoBorrarFotoTitular,
  textoCambiadoGrupo,
  textoCodigoEntregadoGrupo,
  textoFaltaConfigGrupo,
  textoHechoGrupo,
  textoImporteNoValeGrupo,
  textoIncidenciaGrupo,
  textoIncidenciaTitular,
  textoNoCompensaGrupo,
  textoNoEnviadoGrupo,
  textoNoLoEnvioGrupo,
  textoPasoGrupo,
  textoSustituyeGrupo,
  textoVistaPreviaGrupo,
  type HechoGrupo,
  type PasoGrupo,
} from "./plantillas";
import { ErrorVuelos, enviarAlCliente, type Deps, type MensajeParaCliente } from "./servicio";
import type { TelegramMensaje } from "./telegram";
import type { BorradorFila, SolicitudFila } from "./tipos";

// Consola del grupo del colaborador. Cada pregunta del bot va con respuesta forzada y se apunta en un
// borrador (`pregunta_msg_id`); la respuesta del grupo se reconoce por el mensaje al que contesta.
// Nada llega al cliente sin pasar por la vista previa y el botón «Enviar al cliente».
// Una oferta son tres números (precio de iberia.com ahora, precio final y lo que cuesta el código): el
// IBAN y el concepto los pone el bot, así nadie los escribe a mano ni los puede cambiar en un mensaje.

const ESTADOS_OFERTA: readonly string[] = ["nueva", "ofertada"];
const MAX_RESPUESTA = 1000;
const AHORRO_MINIMO = VUELOS_ESTIMADO?.ahorroMinimo ?? 30;

const AVISO_NUMERO = "Escribe solo el número, por ejemplo 803,5.";
const AVISO_RESPUESTA = `Escríbela en un solo mensaje de ${MAX_RESPUESTA} caracteres como mucho.`;
const AVISO_CODIGO = "Ese código no vale: de 4 a 30 letras, números o guiones.";
// Textos cortos del aviso emergente al pulsar un botón.
const NO_VALE = "Ya no vale: la solicitud ha cambiado.";
const YA_HECHO = "Ya está hecho.";
const PISTA_PREGUNTA = "Esa pregunta ya no está activa; usa la última.";
// Las preguntas del bot terminan en una línea «n.º N · …» (textoPasoGrupo).
const RE_PREGUNTA_BOT = /(?:^|\n)n\.º \d+ · /;

type Datos = {
  precioIberia?: number;
  pp?: number;
  pagoCodigo?: number;
  codigo?: string;
  texto?: string;
  /** Foto del justificante: se le quitan los botones al entregar el código. */
  fotoMsgId?: number;
  /** La solicitud ya se guardó en un intento anterior, pero el envío al cliente falló. */
  guardada?: boolean;
  /** Estado de la solicitud antes de ese intento (para que el reintento sea la misma oferta). */
  estadoPrevio?: string;
};

type Ctx = { deps: Deps; grupo: string };

function leerDatos(b: BorradorFila): Datos {
  try {
    const d: unknown = JSON.parse(b.datos);
    return d && typeof d === "object" ? (d as Datos) : {};
  } catch {
    return {};
  }
}

/** Cualquier acción del grupo sobre la solicitud: deja de contar la espera de los 15 minutos. */
function atendida({ deps }: Ctx, id: number) {
  return db.actualizarSolicitud(deps.db, id, { avisado_espera: 0, esperando_desde: null });
}

/** La oferta empieza siempre por el precio de iberia.com de ahora: el del aviso puede haber cambiado. */
function pasoInicial(tipo: string): PasoGrupo {
  if (tipo === "oferta") return "precio_iberia";
  return tipo === "codigo" ? "codigo" : "respuesta";
}

/** Lo que falta para poder ofertar (y por tanto cobrar). Vacío = se puede. */
function faltaParaOfertar(deps: Deps): string[] {
  const falta: string[] = [];
  if (!deps.env.VUELOS_IBAN?.trim()) falta.push("el IBAN de cobro");
  if (!VUELOS_DEVOLUCIONES) falta.push("el texto de devoluciones");
  return falta;
}

/** Un borrador en vista previa solo se puede mandar si la solicitud sigue en el paso que toca. */
function sigueValido(b: BorradorFila, s: SolicitudFila): boolean {
  if (b.tipo === "oferta") return ESTADOS_OFERTA.includes(s.estado);
  if (b.tipo === "codigo") return s.estado === "pagada";
  return true;
}

/** Pregunta con respuesta forzada contestando a `aMsg` y apunta en el borrador qué mensaje es. */
async function preguntar(ctx: Ctx, b: BorradorFila, s: SolicitudFila, paso: PasoGrupo, aMsg: number, aviso?: string, datos?: Datos) {
  const id = await ctx.deps.tg.responderA(ctx.grupo, aMsg, textoPasoGrupo(s, paso, aviso), true);
  if (id === null) console.error("[vuelos] telegram", "pregunta");
  await db.actualizarBorrador(ctx.deps.db, b.id, {
    paso,
    ...(id !== null ? { pregunta_msg_id: id } : {}),
    ...(datos ? { datos: JSON.stringify(datos) } : {}),
  });
}

/** Borrador nuevo desde el primer paso. Oferta y código: solo uno vivo por solicitud. */
async function abrirBorrador(ctx: Ctx, s: SolicitudFila, tipo: string, aMsg: number, datos: Datos = {}, aviso?: string) {
  if (tipo !== "respuesta") await db.descartarBorradores(ctx.deps.db, s.id, tipo);
  const paso = pasoInicial(tipo);
  const b = await db.crearBorrador(ctx.deps.db, {
    solicitud_id: s.id,
    tipo,
    paso,
    datos: JSON.stringify(datos),
    pregunta_msg_id: null,
    vista_msg_id: null,
    estado: "abierto",
    creado: ctx.deps.ahora().toISOString(),
  });
  await atendida(ctx, s.id);
  await preguntar(ctx, b, s, paso, aMsg, aviso ?? (tipo === "oferta" ? textoAvisoPrecioGrupo(s) : undefined));
}

/** Empieza otra vez un borrador descartado (Corregir, o el filtro lo paró al enviar). */
function reabrir(ctx: Ctx, b: BorradorFila, s: SolicitudFila, aMsg: number, aviso?: string) {
  const { fotoMsgId } = leerDatos(b);
  return abrirBorrador(ctx, s, b.tipo, aMsg, b.tipo === "codigo" && fotoMsgId ? { fotoMsgId } : {}, aviso);
}

async function quitarBotones(ctx: Ctx, msgId: number | null | undefined) {
  if (msgId) await ctx.deps.tg.editarBotones(ctx.grupo, msgId, null);
}

/**
 * La foto del justificante sale del grupo en cuanto deja de hacer falta (código entregado o «No me llega»).
 * Telegram no deja borrar pasadas 48 horas: entonces se quitan sus botones y el titular la borra a mano.
 * `botonMsgId` es el mensaje cuyo botón se pulsó (la foto o el recordatorio de los 15 minutos).
 */
async function borrarJustificante(ctx: Ctx, s: SolicitudFila, botonMsgId: number | null | undefined) {
  const foto = (await db.solicitudPorId(ctx.deps.db, s.id))?.justificante_msg_id ?? null;
  if (botonMsgId && botonMsgId !== foto) await quitarBotones(ctx, botonMsgId);
  if (!foto) return;
  await db.actualizarSolicitud(ctx.deps.db, s.id, { justificante_msg_id: null });
  if (await ctx.deps.tg.borrar(ctx.grupo, foto)) return;
  await quitarBotones(ctx, foto);
  const titular = ctx.deps.env.TELEGRAM_CHAT_ID;
  if (titular) await ctx.deps.tg.enviar(titular, textoBorrarFotoTitular(s));
}

/** Enseña al grupo exactamente lo que verá el cliente, con «Enviar al cliente» y «Corregir». */
async function mostrarVista(ctx: Ctx, b: BorradorFila, s: SolicitudFila, plano: string, datos: Datos, paso: PasoGrupo, aMsg: number) {
  const r = revisarParaCliente(plano);
  if (!r.ok) return preguntar(ctx, b, s, paso, aMsg, textoNoLoEnvioGrupo(r.motivos));
  const id = await ctx.deps.tg.enviar(ctx.grupo, textoVistaPreviaGrupo(plano), [
    [
      { texto: "Enviar al cliente", dato: `enviar:${b.id}` },
      { texto: "Corregir", dato: `corregir:${b.id}` },
    ],
  ]);
  if (id === null) {
    // Sin vista previa no hay botón: el grupo puede volver a contestar a la misma pregunta.
    console.error("[vuelos] telegram", "vista previa");
    return db.actualizarBorrador(ctx.deps.db, b.id, { datos: JSON.stringify(datos) });
  }
  await db.actualizarBorrador(ctx.deps.db, b.id, { datos: JSON.stringify(datos), vista_msg_id: id, estado: "vista", paso: "vista" });
}

// ---------- respuestas del grupo a las preguntas del bot ----------

const aMsgDe = (msg: TelegramMensaje) => msg.message_id;

async function pista(ctx: Ctx, aMsg: number) {
  await ctx.deps.tg.responderA(ctx.grupo, aMsg, PISTA_PREGUNTA);
}

export async function mensajeGrupo(deps: Deps, grupo: string, msg: TelegramMensaje): Promise<void> {
  const ref = msg.reply_to_message?.message_id;
  if (typeof ref !== "number") return; // el resto de la conversación del grupo no es para el bot
  const ctx = { deps, grupo };
  let b = await db.borradorPorPregunta(deps.db, ref);
  if (!b) {
    // Contestó a una pregunta vieja del bot (antes de una repregunta).
    const r = msg.reply_to_message;
    if (r?.from?.is_bot && RE_PREGUNTA_BOT.test(r.text ?? "")) await pista(ctx, aMsgDe(msg));
    return;
  }
  if (b.estado !== "abierto") {
    if (b.tipo !== "respuesta") return pista(ctx, aMsgDe(msg));
    // Otra contestación a la misma pregunta del cliente: va en un borrador nuevo.
    b = await db.crearBorrador(deps.db, {
      solicitud_id: b.solicitud_id,
      tipo: "respuesta",
      paso: "respuesta",
      datos: "{}",
      pregunta_msg_id: ref,
      vista_msg_id: null,
      estado: "abierto",
      creado: deps.ahora().toISOString(),
    });
  }
  const s = await db.solicitudPorId(deps.db, b.solicitud_id);
  if (!s) return;
  await atendida(ctx, s.id);

  const texto = (msg.text ?? "").trim();
  const datos = leerDatos(b);
  const aMsg = msg.message_id;
  switch (b.paso) {
    case "precio_iberia": {
      const n = leerPrecio(texto);
      if (n === null) return preguntar(ctx, b, s, "precio_iberia", aMsg, AVISO_NUMERO);
      return preguntar(ctx, b, s, "precio", aMsg, undefined, { ...datos, precioIberia: Math.round(n) });
    }
    case "precio": {
      const n = leerPrecio(texto);
      if (n === null) return preguntar(ctx, b, s, "precio", aMsg, AVISO_NUMERO);
      const pp = Math.round(n * 100) / 100;
      const iberia = datos.precioIberia ?? s.precio_iberia;
      if (iberia === null) return preguntar(ctx, b, s, "precio_iberia", aMsg);
      const ahorro = iberia * s.personas - Math.round(pp * s.personas);
      if (pp >= iberia || ahorro < AHORRO_MINIMO) return preguntar(ctx, b, s, "precio", aMsg, textoNoCompensaGrupo(ahorro, AHORRO_MINIMO));
      return preguntar(ctx, b, s, "importe", aMsg, undefined, { ...datos, pp });
    }
    case "importe": {
      if (datos.pp === undefined) return preguntar(ctx, b, s, "precio", aMsg);
      const n = leerPrecio(texto);
      if (n === null) return preguntar(ctx, b, s, "importe", aMsg, AVISO_NUMERO);
      const pagoCodigo = Math.round(n);
      const total = Math.round(datos.pp * s.personas);
      if (pagoCodigo <= 0 || pagoCodigo >= total) return preguntar(ctx, b, s, "importe", aMsg, textoImporteNoValeGrupo(total));
      const nuevos = { ...datos, pagoCodigo };
      const { mensaje } = mensajeParaCliente(b, s, nuevos, ctx.deps);
      if (mensaje.tipo !== "oferta") return;
      return mostrarVista(ctx, b, s, ofertaComoTexto(mensaje.oferta), nuevos, "importe", aMsg);
    }
    case "codigo": {
      const codigo = codigoValido(texto);
      if (!codigo) return preguntar(ctx, b, s, "codigo", aMsg, AVISO_CODIGO);
      return mostrarVista(ctx, b, s, codigoComoTexto(codigoCliente(s, codigo)), { ...datos, codigo }, "codigo", aMsg);
    }
    default: {
      // Respuesta a una pregunta del cliente (paso «pregunta» si la abrió mensajeDeCliente).
      if (!texto || texto.length > MAX_RESPUESTA) return preguntar(ctx, b, s, "respuesta", aMsg, AVISO_RESPUESTA);
      return mostrarVista(ctx, b, s, texto, { texto }, "respuesta", aMsg);
    }
  }
}

// ---------- botones ----------

/** Devuelve, si hace falta, un texto corto para el aviso emergente del botón. */
export async function botonGrupo(deps: Deps, grupo: string, dato: string, msgId: number): Promise<string | undefined> {
  const m = /^(oferta|sinplazas|pagook|nollega|incidencia|resuelta|enviar|corregir):(\d{1,9})$/.exec(dato);
  if (!m) return;
  const ctx = { deps, grupo };
  const id = Number(m[2]);
  if (m[1] === "enviar") return enviarBorrador(ctx, id);
  if (m[1] === "corregir") return corregirBorrador(ctx, id);

  const s = await db.solicitudPorId(deps.db, id);
  if (!s) return NO_VALE;
  switch (m[1]) {
    case "oferta": {
      if (!ESTADOS_OFERTA.includes(s.estado)) return NO_VALE;
      const falta = faltaParaOfertar(deps);
      if (falta.length) {
        await deps.tg.enviar(grupo, textoFaltaConfigGrupo(falta));
        return;
      }
      if (s.estado === "ofertada") await deps.tg.enviar(grupo, textoSustituyeGrupo(s));
      await abrirBorrador(ctx, s, "oferta", msgId);
      return;
    }
    case "pagook":
      if (s.estado !== "pagada") return NO_VALE;
      await abrirBorrador(ctx, s, "codigo", msgId, { fotoMsgId: msgId });
      return;
    case "sinplazas":
      return textoFijo(ctx, s, msgId, ESTADOS_OFERTA, "sin_plazas", "oferta", TEXTOS_CLIENTE.sinPlazas, "sinPlazas");
    case "nollega":
      return textoFijo(ctx, s, msgId, ["pagada"], "ofertada", "codigo", TEXTOS_CLIENTE.noLlega, "noLlega");
    case "incidencia":
      return abrirIncidencia(ctx, s, msgId);
    case "resuelta":
      return textoFijo(ctx, s, msgId, ["incidencia"], "cerrada", "codigo", TEXTOS_CLIENTE.incidenciaCerrada, "incidenciaCerrada");
  }
}

/**
 * «Abrir incidencia» (código que no funciona, precio que subió, devolución): el caso queda protegido del
 * borrado, el cliente sabe que se está mirando y el titular recibe el aviso por privado.
 */
async function abrirIncidencia(ctx: Ctx, s: SolicitudFila, msgId: number): Promise<string | undefined> {
  const { deps, grupo } = ctx;
  if (!(await db.cambiarEstadoSolicitud(deps.db, s.id, ["entregada", "cerrada"], "incidencia", { avisado_espera: 0, esperando_desde: null })))
    return NO_VALE;
  const s2 = { ...s, estado: "incidencia" };
  await enviarAlCliente(deps, s2, { tipo: "texto", texto: TEXTOS_CLIENTE.incidencia });
  await quitarBotones(ctx, msgId);
  await deps.tg.enviar(grupo, textoIncidenciaGrupo(s2), [[{ texto: "Cerrar incidencia", dato: `resuelta:${s.id}` }]]);
  if (deps.env.TELEGRAM_CHAT_ID) await deps.tg.enviar(deps.env.TELEGRAM_CHAT_ID, textoIncidenciaTitular(s2));
}

/** «No hay plazas» y «No me llega»: texto fijo nuestro (sin vista previa), una sola vez. */
async function textoFijo(
  ctx: Ctx,
  s: SolicitudFila,
  msgId: number,
  de: readonly string[],
  a: string,
  descartar: string,
  texto: string,
  hecho: HechoGrupo,
): Promise<string | undefined> {
  if (!(await db.cambiarEstadoSolicitud(ctx.deps.db, s.id, de, a, { avisado_espera: 0, esperando_desde: null }))) return NO_VALE;
  await db.descartarBorradores(ctx.deps.db, s.id, descartar);
  await enviarAlCliente(ctx.deps, { ...s, estado: a }, { tipo: "texto", texto });
  // «No me llega»: la foto de ese justificante ya no sirve (el cliente manda otro).
  if (hecho === "noLlega") await borrarJustificante(ctx, s, msgId);
  else await quitarBotones(ctx, msgId);
  await ctx.deps.tg.enviar(ctx.grupo, textoHechoGrupo(s, hecho));
}

function mensajeParaCliente(
  b: BorradorFila,
  s: SolicitudFila,
  d: Datos,
  deps: Deps,
): { para: SolicitudFila; mensaje: MensajeParaCliente } {
  if (b.tipo === "oferta") {
    // `estado` decide si la oferta dice que sustituye a otra: en un reintento cuenta el de antes de guardarla.
    const para = { ...s, estado: d.estadoPrevio ?? s.estado, precio_iberia: d.precioIberia ?? s.precio_iberia };
    const oferta = ofertaCliente(para, { porPersona: d.pp ?? 0, pagoCodigo: d.pagoCodigo ?? 0, iban: deps.env.VUELOS_IBAN?.trim() ?? "" });
    return { para, mensaje: { tipo: "oferta", oferta } };
  }
  if (b.tipo === "codigo") return { para: s, mensaje: { tipo: "codigo", codigo: codigoCliente(s, d.codigo ?? "") } };
  return { para: s, mensaje: { tipo: "texto", texto: d.texto ?? "" } };
}

type Cambios = Parameters<typeof db.cambiarEstadoSolicitud>[4];
type Transicion = { de: readonly string[]; a: string; cambios: Cambios; deshacer: Cambios };

/** Qué cambia en la solicitud al enviar (y cómo volver atrás si el filtro lo para). Respuestas: nada. */
function transicion(s: SolicitudFila, para: SolicitudFila, m: MensajeParaCliente): Transicion | null {
  const espera = { avisado_espera: s.avisado_espera, esperando_desde: s.esperando_desde };
  if (m.tipo === "oferta") {
    return {
      de: ESTADOS_OFERTA,
      a: "ofertada",
      cambios: {
        precio_iberia: para.precio_iberia,
        oferta_pp: m.oferta.porPersona,
        oferta_total: m.oferta.total,
        pago_codigo: m.oferta.pagoCodigo,
        instrucciones: m.oferta.instrucciones,
        avisado_espera: 0,
        esperando_desde: null,
      },
      deshacer: {
        precio_iberia: s.precio_iberia,
        oferta_pp: s.oferta_pp,
        oferta_total: s.oferta_total,
        pago_codigo: s.pago_codigo,
        instrucciones: s.instrucciones,
        ...espera,
      },
    };
  }
  if (m.tipo === "codigo") {
    return {
      de: ["pagada"],
      a: "entregada",
      cambios: { codigo: m.codigo.codigo, avisado_espera: 0, esperando_desde: null },
      deshacer: { codigo: s.codigo, ...espera },
    };
  }
  return null;
}

/**
 * «Enviar al cliente». Orden: cerrojo del borrador (vista → enviado), luego la solicitud con una transición
 * condicional (si cambió de estado entretanto, p. ej. llegó un pago, no se envía nada) y por último
 * enviarAlCliente. Si el filtro lo para, se deshace la transición; si falla otra cosa, queda guardada y el
 * borrador vuelve a «vista» para pulsar otra vez.
 */
async function enviarBorrador(ctx: Ctx, id: number): Promise<string | undefined> {
  const { deps, grupo } = ctx;
  const b = await db.borradorPorId(deps.db, id);
  if (!b || b.estado !== "vista") return YA_HECHO;
  const s = await db.solicitudPorId(deps.db, b.solicitud_id);
  if (!s) return NO_VALE;
  // El cerrojo: con dos pulsaciones solo una cambia la fila.
  if (!(await db.cambiarEstadoBorrador(deps.db, b.id, "vista", "enviado"))) return YA_HECHO;

  const datos = leerDatos(b);
  const { para, mensaje } = mensajeParaCliente(b, s, datos, deps);
  const t = transicion(s, para, mensaje);
  if (t) {
    const guardada = datos.guardada
      ? s.estado === t.a
      : await db.cambiarEstadoSolicitud(deps.db, s.id, t.de, t.a, t.cambios);
    if (!guardada) {
      await db.actualizarBorrador(deps.db, b.id, { estado: "descartado" });
      await quitarBotones(ctx, b.vista_msg_id);
      await deps.tg.enviar(grupo, textoCambiadoGrupo(s));
      return NO_VALE;
    }
  } else {
    await atendida(ctx, s.id);
  }

  try {
    await enviarAlCliente(deps, para, mensaje);
  } catch (e) {
    if (e instanceof ErrorVuelos && e.codigo === "filtro") {
      if (t && !datos.guardada) await db.cambiarEstadoSolicitud(deps.db, s.id, [t.a], s.estado, t.deshacer);
      await db.actualizarBorrador(deps.db, b.id, { estado: "descartado" });
      await quitarBotones(ctx, b.vista_msg_id);
      await reabrir(ctx, b, s, b.vista_msg_id ?? b.pregunta_msg_id ?? 0, textoNoLoEnvioGrupo(e.motivos ?? []));
      return;
    }
    console.error("[vuelos] bot", e instanceof Error ? e.name : "error");
    const reintento: Datos = { ...datos, guardada: t !== null, estadoPrevio: datos.estadoPrevio ?? s.estado };
    await db.actualizarBorrador(deps.db, b.id, { estado: "vista", datos: JSON.stringify(reintento) });
    await deps.tg.enviar(grupo, textoNoEnviadoGrupo(s));
    return;
  }
  await quitarBotones(ctx, b.vista_msg_id);

  if (mensaje.tipo === "oferta") {
    await deps.tg.enviar(grupo, textoHechoGrupo(s, "oferta"));
  } else if (mensaje.tipo === "codigo") {
    await borrarJustificante(ctx, s, datos.fotoMsgId);
    const ahora = deps.ahora();
    const minutos = Math.max(0, Math.round((ahora.getTime() - Date.parse(s.creado)) / 60_000));
    await deps.tg.enviar(grupo, textoCodigoEntregadoGrupo(s, horaMadrid(ahora), minutos), botonIncidencia(s));
  } else {
    await deps.tg.enviar(grupo, textoHechoGrupo(s, "respuesta"));
  }
}

async function corregirBorrador(ctx: Ctx, id: number): Promise<string | undefined> {
  const b = await db.borradorPorId(ctx.deps.db, id);
  if (!b || !(await db.cambiarEstadoBorrador(ctx.deps.db, b.id, "vista", "descartado"))) return YA_HECHO;
  await quitarBotones(ctx, b.vista_msg_id);
  const s = await db.solicitudPorId(ctx.deps.db, b.solicitud_id);
  if (!s || !sigueValido(b, s)) return NO_VALE;
  await reabrir(ctx, b, s, b.vista_msg_id ?? b.pregunta_msg_id ?? 0);
}
