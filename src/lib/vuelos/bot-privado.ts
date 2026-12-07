import * as db from "./db";
import { TEXTOS_CLIENTE } from "./plantillas";
import { ErrorVuelos, enviarAlCliente, justificanteDeCliente, mensajeDeCliente, reenviarUltimoAlCliente, type Deps } from "./servicio";
import type { TelegramFoto, TelegramMensaje } from "./telegram";

// Chat privado de un cliente con el bot. Se enlaza con `/start <token>` (el enlace del chat de la web).

const RE_START = /^\/start(?:@\w+)?(?:\s+(\S+))?$/;
const RE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** Sin plazas no queda nada que hablar; con el código entregado sí (si falla, se abre una incidencia). */
const ESTADOS_SIN_ENLACE = ["sin_plazas"];

/** Respuesta fija a ese chat: no lleva datos de ninguna solicitud, así que no se guarda. */
async function fijo(deps: Deps, chat: string, texto: string) {
  if ((await deps.tg.enviar(chat, texto)) === null) console.error("[vuelos] telegram", "privado");
}

export async function mensajePrivado(deps: Deps, msg: TelegramMensaje): Promise<void> {
  const chat = String(msg.chat.id);
  if (chat === deps.env.TELEGRAM_CHAT_ID) return; // el titular no es un cliente

  const start = typeof msg.text === "string" ? RE_START.exec(msg.text.trim()) : null;
  if (start) return empezar(deps, chat, start[1]);

  const s = await db.solicitudPorTelegram(deps.db, chat);
  if (!s) return fijo(deps, chat, TEXTOS_CLIENTE.sinSolicitud);

  if (msg.photo?.length) {
    try {
      await justificanteDeCliente(deps, s, mayor(msg.photo).file_id);
    } catch (e) {
      if (!(e instanceof ErrorVuelos)) throw e;
      return fijo(deps, chat, e.codigo === "estado" ? TEXTOS_CLIENTE.sinOfertaPendiente : TEXTOS_CLIENTE.reintentar);
    }
    return;
  }
  // Una imagen como archivo (o un PDF) no se puede reenviar como foto al grupo.
  if (msg.document) return fijo(deps, chat, TEXTOS_CLIENTE.comoFoto);

  if (typeof msg.text === "string" && msg.text.trim()) {
    try {
      await mensajeDeCliente(deps, s, msg.text);
    } catch (e) {
      if (!(e instanceof ErrorVuelos)) throw e;
      return fijo(deps, chat, e.codigo === "datos" ? TEXTOS_CLIENTE.mensajeLargo : TEXTOS_CLIENTE.sinSolicitud);
    }
  }
}

/** Telegram manda varias copias de la foto; la última suele ser la grande, pero se comprueba. */
function mayor(fotos: TelegramFoto[]): TelegramFoto {
  const tam = (f: TelegramFoto) => (f.width ?? 0) * (f.height ?? 0) || (f.file_size ?? 0);
  return fotos.reduce((a, b) => (tam(b) > tam(a) ? b : a));
}

async function empezar(deps: Deps, chat: string, token: string | undefined) {
  const s = token && RE_TOKEN.test(token) ? await db.solicitudPorToken(deps.db, token) : null;
  if (!s || ESTADOS_SIN_ENLACE.includes(s.estado)) {
    // «/start» a secas desde un chat ya enlazado: se le repite lo último.
    const enlazada = token ? null : await db.solicitudPorTelegram(deps.db, chat);
    if (enlazada && (await reenviarUltimoAlCliente(deps, enlazada))) return;
    return fijo(deps, chat, TEXTOS_CLIENTE.sinSolicitud);
  }
  // Quien tenga el enlace no puede llevarse la conversación de otro Telegram ya conectado.
  if (s.telegram_chat && s.telegram_chat !== chat) return fijo(deps, chat, TEXTOS_CLIENTE.enlaceOcupado);
  await db.actualizarSolicitud(deps.db, s.id, { telegram_chat: chat });
  const conChat = { ...s, telegram_chat: chat };
  const confirmacion = await enviarAlCliente(deps, conChat, { tipo: "texto", texto: TEXTOS_CLIENTE.telegramEnlazado });
  await reenviarUltimoAlCliente(deps, conChat, confirmacion.id);
}
