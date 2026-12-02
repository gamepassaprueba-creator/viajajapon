import { crearTelegram } from "./telegram";
import { entornoVuelos, vuelosActivo } from "./entorno";
import { ErrorVuelos, type CodigoError, type Deps } from "./servicio";

// Orígenes desde los que se aceptan POST (misma lista que el formulario antiguo de /api/vuelos).
const ORIGENES_PERMITIDOS = new Set([
  "https://viajajapon.com",
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3123",
]);

export const SIN_CACHE = { "Cache-Control": "no-store" };

export function origenPermitido(req: Request): boolean {
  const origen = req.headers.get("origin");
  return origen !== null && ORIGENES_PERMITIDOS.has(origen);
}

export function json(cuerpo: unknown, status = 200): Response {
  return Response.json(cuerpo, { status, headers: SIN_CACHE });
}

export const apagado = () => json({ error: "apagado" }, 503);
export const prohibido = () => json({ error: "origen" }, 403);
export const noExiste = () => json({ error: "no_existe" }, 404);

const ESTADO_HTTP: Record<CodigoError, number> = {
  datos: 400,
  limite: 429,
  caducado: 409,
  estado: 409,
  filtro: 422,
  envio: 502,
};

/** Error del servicio → respuesta JSON sin detalles internos. */
export function respuestaError(e: unknown, area: string): Response {
  if (e instanceof ErrorVuelos) return json({ error: e.codigo }, ESTADO_HTTP[e.codigo]);
  console.error(`[vuelos] ${area}`, e instanceof Error ? e.name : "error");
  return json({ error: "interno" }, 500);
}

/** Dependencias reales del servicio, o null si está apagado o falta configuración. */
export async function depsVuelos(): Promise<Deps | null> {
  try {
    const env = await entornoVuelos();
    if (!vuelosActivo(env)) return null;
    return { db: env.DB, tg: crearTelegram(env.TELEGRAM_BOT_TOKEN!), env, ahora: () => new Date() };
  } catch {
    return null;
  }
}
