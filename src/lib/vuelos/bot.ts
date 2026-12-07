import { botonGrupo, mensajeGrupo } from "./bot-grupo";
import { mensajePrivado } from "./bot-privado";
import type { Deps } from "./servicio";
import type { TelegramChat, TelegramMensaje, TelegramUpdate } from "./telegram";

export type { TelegramUpdate };

const esGrupo = (chat: TelegramChat) => chat.type === "group" || chat.type === "supergroup";

/**
 * Un grupo que no es el configurado (o el aviso de que el grupo cambió de id al pasar a supergrupo):
 * no se atiende, pero se deja rastro para que el titular revise TELEGRAM_CHAT_ID_COLABORADOR. Sin ids.
 */
function grupoAjeno() {
  console.error("[vuelos] bot", "grupo");
}

/** Mensaje de una persona del grupo, o de un administrador anónimo que escribe «como el grupo». */
function dePersonaDelGrupo(msg: TelegramMensaje, grupo: string): boolean {
  if (!msg.from?.is_bot) return true;
  return msg.sender_chat !== undefined && String(msg.sender_chat.id) === grupo;
}

/**
 * Reparte un update de Telegram. Lo del grupo del colaborador (botones y respuestas al bot) solo se
 * atiende si viene de ese chat exacto; lo privado es de clientes. Todo lo demás se ignora.
 */
export async function procesarUpdate(update: TelegramUpdate, deps: Deps): Promise<void> {
  const grupo = deps.env.TELEGRAM_CHAT_ID_COLABORADOR;
  const cb = update.callback_query;
  if (cb) {
    let aviso: string | undefined;
    try {
      if (grupo && cb.message && String(cb.message.chat.id) === grupo && typeof cb.data === "string") {
        aviso = await botonGrupo(deps, grupo, cb.data, cb.message.message_id);
      } else if (cb.message && esGrupo(cb.message.chat)) {
        grupoAjeno();
      }
    } finally {
      // Siempre: si no, el botón se queda con la rueda girando.
      await deps.tg.contestarBoton(cb.id, aviso);
    }
    return;
  }

  const msg = update.message;
  if (!msg?.chat) return;
  if (msg.migrate_to_chat_id !== undefined) return grupoAjeno();
  if (grupo && String(msg.chat.id) === grupo) {
    if (dePersonaDelGrupo(msg, grupo)) await mensajeGrupo(deps, grupo, msg);
    return;
  }
  if (esGrupo(msg.chat)) return grupoAjeno();
  if (msg.chat.type === "private" && !msg.from?.is_bot) return mensajePrivado(deps, msg);
}
