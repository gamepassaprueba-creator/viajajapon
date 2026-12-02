import { getCloudflareContext } from "@opennextjs/cloudflare";

// Tipos mínimos de Cloudflare que usa el servicio. No se importan de
// @cloudflare/workers-types porque ese paquete declara globales que chocan
// con el lib "dom" del sitio. Se amplían aquí cuando una tarea necesite más.
export interface D1Resultado<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: { last_row_id?: number; changes?: number };
}
export interface D1Sentencia {
  bind(...valores: unknown[]): D1Sentencia;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Resultado<T>>;
  run(): Promise<D1Resultado>;
}
export interface D1Database {
  prepare(consulta: string): D1Sentencia;
  batch(sentencias: D1Sentencia[]): Promise<D1Resultado[]>;
}

export type VuelosEnv = {
  DB: D1Database;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_CHAT_ID_COLABORADOR?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  VUELOS_REMITENTE_AVISOS?: string;
  VUELOS_ACTIVO?: string;
};

/** El servicio solo funciona con el interruptor en "1" y toda la configuración presente. */
export function vuelosActivo(env: Partial<VuelosEnv>): boolean {
  return (
    env.VUELOS_ACTIVO === "1" &&
    Boolean(env.DB) &&
    Boolean(env.TELEGRAM_BOT_TOKEN) &&
    Boolean(env.TELEGRAM_CHAT_ID) &&
    Boolean(env.TELEGRAM_CHAT_ID_COLABORADOR) &&
    Boolean(env.TELEGRAM_WEBHOOK_SECRET)
  );
}

/** Entorno de Cloudflare desde rutas de Next (route handlers). */
export async function entornoVuelos(): Promise<VuelosEnv> {
  return (await getCloudflareContext({ async: true })).env as unknown as VuelosEnv;
}

// Tipo mínimo del mensaje del evento `email` de Cloudflare Email Routing.
export interface ForwardableEmailMessage {
  readonly from: string;
  readonly to: string;
  readonly raw: ReadableStream<Uint8Array>;
  readonly rawSize?: number;
  readonly headers: Headers;
  setReject(motivo: string): void;
}
