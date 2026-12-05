import { botonGrupo, mensajeGrupo } from "./bot-grupo";
import { mensajePrivado } from "./bot-privado";
import type { Deps } from "./servicio";
import type { TelegramUpdate } from "./telegram";

export type { TelegramUpdate };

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
      }
    } finally {
      // Siempre: si no, el botón se queda con la rueda girando.
      await deps.tg.contestarBoton(cb.id, aviso);
    }
    return;
  }

  const msg = update.message;
  if (!msg?.chat || msg.from?.is_bot) return;
  if (grupo && String(msg.chat.id) === grupo) return mensajeGrupo(deps, grupo, msg);
  if (msg.chat.type === "private") return mensajePrivado(deps, msg);
}
