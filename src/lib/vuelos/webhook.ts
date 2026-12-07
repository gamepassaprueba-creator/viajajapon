import { procesarUpdate, type TelegramUpdate } from "./bot";
import { vuelosConfigurado, type VuelosEnv } from "./entorno";
import type { Deps } from "./servicio";
import { crearTelegram } from "./telegram";

const MAX_CUERPO = 64 * 1024;

const sinAcceso = () => new Response(null, { status: 401 });
const recibido = () => new Response(null, { status: 200 });

function depsReales(env: VuelosEnv): Deps {
  return { db: env.DB, tg: crearTelegram(env.TELEGRAM_BOT_TOKEN!), env, ahora: () => new Date() };
}

/** Compara en tiempo constante (resúmenes SHA-256 de igual longitud). */
async function iguales(a: string, b: string): Promise<boolean> {
  const cod = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest("SHA-256", cod.encode(a)),
    crypto.subtle.digest("SHA-256", cod.encode(b)),
  ]);
  const ax = new Uint8Array(x);
  const ay = new Uint8Array(y);
  let dif = 0;
  for (let i = 0; i < ax.length; i++) dif |= ax[i] ^ ay[i];
  return dif === 0;
}

/** Lee el cuerpo como texto sin pasar de `max` bytes; null si es más largo. */
async function leerCuerpo(req: Request, max: number): Promise<string | null> {
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (!Number.isFinite(declarado) || declarado > max) return null;
  if (!req.body) return "";
  const lector = req.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await lector.cancel();
      return null;
    }
    trozos.push(value);
  }
  const todo = new Uint8Array(total);
  let i = 0;
  for (const t of trozos) {
    todo.set(t, i);
    i += t.byteLength;
  }
  return new TextDecoder().decode(todo);
}

/**
 * Webhook del bot. Sin secreto configurado o con la cabecera distinta → 401. Sin configurar → 200
 * sin hacer nada. Después contesta SIEMPRE 200 (aunque falle algo) para que Telegram no repita el update en bucle.
 */
export async function atenderWebhook(
  req: Request,
  env: VuelosEnv | null,
  crearDeps: (env: VuelosEnv) => Deps = depsReales,
): Promise<Response> {
  const secreto = env?.TELEGRAM_WEBHOOK_SECRET;
  const cabecera = req.headers.get("x-telegram-bot-api-secret-token");
  if (!env || !secreto || cabecera === null || !(await iguales(cabecera, secreto))) return sinAcceso();
  // En pausa el bot sigue: atiende los casos abiertos (crear solicitudes nuevas solo se hace en la web).
  if (!vuelosConfigurado(env)) return recibido();
  try {
    const bruto = await leerCuerpo(req, MAX_CUERPO);
    if (bruto === null) return recibido();
    let update: unknown;
    try {
      update = JSON.parse(bruto);
    } catch {
      return recibido();
    }
    if (!update || typeof update !== "object") return recibido();
    await procesarUpdate(update as TelegramUpdate, crearDeps(env));
  } catch (e) {
    console.error("[vuelos] bot", e instanceof Error ? e.name : "error");
  }
  return recibido();
}
