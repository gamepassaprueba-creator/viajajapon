/** Botón en línea: `dato` es lo que Telegram devuelve al pulsarlo (máx. 64 bytes). */
export type Boton = { texto: string; dato: string };
export type Botones = Boton[][];

/** Todos los envíos devuelven el message_id de Telegram, o null si algo falló. */
export type Telegram = {
  enviar(chat: string, texto: string, botones?: Botones): Promise<number | null>;
  responderA(chat: string, msgId: number, texto: string, forzarRespuesta?: boolean): Promise<number | null>;
  /** `null` quita los botones. */
  editarBotones(chat: string, msgId: number, botones: Botones | null): Promise<boolean>;
  /** `archivo`: la imagen (Blob) o el file_id de una que Telegram ya tiene. */
  foto(chat: string, archivo: Blob | string, texto?: string, botones?: Botones): Promise<number | null>;
  contestarBoton(callbackId: string, texto?: string): Promise<boolean>;
  /** Borra un mensaje del bot. Telegram solo lo permite en las primeras 48 horas. */
  borrar(chat: string, msgId: number): Promise<boolean>;
};

function teclado(botones: Botones) {
  return { inline_keyboard: botones.map((fila) => fila.map((b) => ({ text: b.texto, callback_data: b.dato }))) };
}

/**
 * Cliente mínimo de la API de Telegram. Nunca registra el token ni la URL (lleva el token):
 * un fallo solo deja el nombre del error.
 */
export function crearTelegram(token: string): Telegram {
  async function llamar(metodo: string, cuerpo: Record<string, unknown> | FormData): Promise<unknown | null> {
    try {
      const esForm = cuerpo instanceof FormData;
      const r = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, {
        method: "POST",
        headers: esForm ? undefined : { "content-type": "application/json" },
        body: esForm ? cuerpo : JSON.stringify(cuerpo),
      });
      if (!r.ok) return null;
      const json = (await r.json()) as { ok?: boolean; result?: unknown };
      return json.ok ? (json.result ?? true) : null;
    } catch (e) {
      console.error("[vuelos] telegram", e instanceof Error ? e.name : "error");
      return null;
    }
  }
  const idDe = (r: unknown): number | null => {
    const id = (r as { message_id?: unknown } | null)?.message_id;
    return typeof id === "number" ? id : null;
  };
  const SIN_VISTA = { link_preview_options: { is_disabled: true } };

  return {
    async enviar(chat, texto, botones) {
      return idDe(
        await llamar("sendMessage", {
          chat_id: chat,
          text: texto,
          ...SIN_VISTA,
          ...(botones ? { reply_markup: teclado(botones) } : {}),
        }),
      );
    },
    async responderA(chat, msgId, texto, forzarRespuesta = false) {
      return idDe(
        await llamar("sendMessage", {
          chat_id: chat,
          text: texto,
          ...SIN_VISTA,
          reply_parameters: { message_id: msgId },
          ...(forzarRespuesta ? { reply_markup: { force_reply: true, selective: true } } : {}),
        }),
      );
    },
    async editarBotones(chat, msgId, botones) {
      const r = await llamar("editMessageReplyMarkup", {
        chat_id: chat,
        message_id: msgId,
        reply_markup: botones ? teclado(botones) : { inline_keyboard: [] },
      });
      return r !== null;
    },
    async foto(chat, archivo, texto, botones) {
      const extra = {
        ...(texto ? { caption: texto } : {}),
        ...(botones ? { reply_markup: teclado(botones) } : {}),
      };
      if (typeof archivo === "string") return idDe(await llamar("sendPhoto", { chat_id: chat, photo: archivo, ...extra }));
      const form = new FormData();
      form.append("chat_id", chat);
      form.append("photo", archivo, "justificante");
      if (texto) form.append("caption", texto);
      if (botones) form.append("reply_markup", JSON.stringify(teclado(botones)));
      return idDe(await llamar("sendPhoto", form));
    },
    async contestarBoton(callbackId, texto) {
      const r = await llamar("answerCallbackQuery", { callback_query_id: callbackId, ...(texto ? { text: texto } : {}) });
      return r !== null;
    },
    async borrar(chat, msgId) {
      return (await llamar("deleteMessage", { chat_id: chat, message_id: msgId })) !== null;
    },
  };
}

// ---------- Lo que llega al webhook (solo los campos que usa el bot) ----------

export type TelegramChat = { id: number | string; type?: string };
export type TelegramFoto = { file_id: string; width?: number; height?: number; file_size?: number };
export type TelegramMensaje = {
  message_id: number;
  chat: TelegramChat;
  from?: { id: number; is_bot?: boolean };
  /** Administrador anónimo o canal: el mensaje va firmado por este chat. */
  sender_chat?: TelegramChat;
  text?: string;
  photo?: TelegramFoto[];
  document?: { file_id: string; mime_type?: string };
  reply_to_message?: { message_id: number; text?: string; from?: { id: number; is_bot?: boolean } };
  /** El grupo pasó a supergrupo: su id cambia y hay que actualizar TELEGRAM_CHAT_ID_COLABORADOR. */
  migrate_to_chat_id?: number;
};
export type TelegramBoton = { id: string; data?: string; message?: TelegramMensaje };
export type TelegramUpdate = { update_id?: number; message?: TelegramMensaje; callback_query?: TelegramBoton };
