import PostalMime from "postal-mime";
import { leerAvisoGoogleFlights } from "./avisos-correo";
import type { ForwardableEmailMessage, VuelosEnv } from "./entorno";
import { crearTelegram, type Telegram } from "./telegram";

const REENVIO_GMAIL = "forwarding-noreply@google.com";

export type DepsCorreo = { crearTelegram: (token: string) => Pick<Telegram, "enviar"> };

function aTexto(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

const MARCAS = /Google Flights|google\.com\/travel|Viajes de \d+ semanas?|Directos[\s\S]*Desde\s+[\d.]+/i;

function fechaMadrid(d: Date): { dia: string; mes: number; anio: number } {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(d);
  const [anio, mes] = dia.split("-").map(Number);
  return { dia, mes, anio };
}

export async function recibirCorreo(
  message: ForwardableEmailMessage,
  env: VuelosEnv,
  ahora: Date = new Date(),
  deps: DepsCorreo = { crearTelegram },
): Promise<void> {
  const remitente = message.from.trim().toLowerCase();
  const esReenvio = remitente === REENVIO_GMAIL;
  const esperado = env.VUELOS_REMITENTE_AVISOS?.trim().toLowerCase();
  if (!esReenvio && (!esperado || remitente !== esperado)) {
    message.setReject("no aceptado");
    return;
  }

  const telegram =
    env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID ? deps.crearTelegram(env.TELEGRAM_BOT_TOKEN) : null;
  let asunto = "desconocido";

  try {
    const correo = await PostalMime.parse(await new Response(message.raw).arrayBuffer());
    const texto = correo.text?.trim() ? correo.text : aTexto(correo.html ?? "");
    asunto = correo.subject ?? "";

    if (esReenvio) {
      // Telegram rechaza mensajes de más de 4096 caracteres; el código va al principio.
      const reenvio = `Reenvío de Gmail: ${asunto}

${texto}`.slice(0, 3500);
      await telegram?.enviar(env.TELEGRAM_CHAT_ID!, reenvio);
      return;
    }

    if (!MARCAS.test(texto)) {
      message.setReject("no aceptado");
      return;
    }

    const fechaCorreo = correo.date ? new Date(correo.date) : ahora;
    const vistoEn = Number.isNaN(fechaCorreo.getTime()) || fechaCorreo > ahora ? ahora : fechaCorreo;
    const visto = fechaMadrid(vistoEn);
    const avisos = leerAvisoGoogleFlights(texto, visto.anio, visto.mes);

    if (avisos.length === 0) {
      await telegram?.enviar(
        env.TELEGRAM_CHAT_ID!,
        `No he podido leer un aviso de Google Flights (asunto: ${asunto}). Revisa el formato.`,
      );
      return;
    }

    for (const a of avisos) {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO avisos (origen, destino, ida, vuelta, noches, precio, visto, visto_en, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
        .bind(a.origen, a.destino, a.ida, a.vuelta, a.noches, a.precio, visto.dia, vistoEn.toISOString(), ahora.toISOString())
        .run();
    }
  } catch (error) {
    console.error("[vuelos] error leyendo aviso", error instanceof Error ? error.name : "desconocido");
    try {
      await telegram?.enviar(env.TELEGRAM_CHAT_ID!, `Error al leer un aviso de Google Flights (asunto: ${asunto}).`);
    } catch {
      // sin más recursos: el correo ya está registrado en el log
    }
  }
}
