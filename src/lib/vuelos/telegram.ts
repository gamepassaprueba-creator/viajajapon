export type Telegram = {
  enviar(chat: string, texto: string): Promise<boolean>;
};

export function crearTelegram(token: string): Telegram {
  return {
    async enviar(chat, texto) {
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: chat, text: texto, disable_web_page_preview: true }),
        });
        return r.ok;
      } catch {
        return false;
      }
    },
  };
}
