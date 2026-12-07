// Entrada propia del Worker (patrón «Custom Worker» de OpenNext para Cloudflare):
// el sitio sigue sirviéndose con el handler generado y se añaden los eventos
// `email` (avisos de Iberia) y `scheduled` (cron cada 5 minutos).
import handler from "./.open-next/worker.js";
import { recibirCorreo } from "./src/lib/vuelos/correo";
import type { ForwardableEmailMessage, VuelosEnv } from "./src/lib/vuelos/entorno";
import { tareasProgramadas } from "./src/lib/vuelos/programadas";

// Clases de Durable Objects que OpenNext exporta siempre desde su worker.
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

const entrada = {
  fetch: handler.fetch,

  async email(mensaje: ForwardableEmailMessage, env: VuelosEnv): Promise<void> {
    await recibirCorreo(mensaje, env, new Date());
  },

  async scheduled(evento: unknown, env: VuelosEnv): Promise<void> {
    void evento;
    await tareasProgramadas(env);
  },
};

export default entrada;
