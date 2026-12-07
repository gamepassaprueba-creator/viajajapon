import * as db from "./db";
import { vuelosConfigurado, type VuelosEnv } from "./entorno";
import { enHorario, venceEspera } from "./horario";
import { TEXTOS_CLIENTE, botonesPago, textoEsperaGrupo, textoEsperaTitular } from "./plantillas";
import { enviarAlCliente, type Deps } from "./servicio";
import { crearTelegram } from "./telegram";

const MINUTO = 60_000;
const ESPERA_MIN = 15;
/** Si el cron se para y vuelve fuera de horario, un aviso vencido hace más de esto espera a la apertura. */
const HOLGURA_MIN = 10;
const DIAS_CONSERVAR = 30;

async function sinRomper(area: string, paso: () => Promise<unknown>) {
  try {
    await paso();
  } catch (e) {
    console.error(`[vuelos] ${area}`, e instanceof Error ? e.name : "error");
  }
}

/**
 * Aviso de los 15 minutos (contados en horario): al cliente «lo estamos mirando», al titular por privado
 * (con el nombre) y al grupo (sin datos del cliente). Una sola vez por espera.
 */
export async function revisarEsperas(deps: Deps, ahora: Date): Promise<number> {
  const candidatas = await db.solicitudesEsperando(deps.db, new Date(ahora.getTime() - ESPERA_MIN * MINUTO).toISOString());
  let avisadas = 0;
  for (const s of candidatas) {
    if (!s.esperando_desde) continue;
    const vence = venceEspera(new Date(s.esperando_desde), undefined, ESPERA_MIN);
    if (ahora < vence) continue;
    if (!enHorario(ahora) && ahora.getTime() - vence.getTime() > HOLGURA_MIN * MINUTO) continue;
    if (!(await db.marcarAvisado(deps.db, s.id, s.esperando_desde))) continue;
    avisadas++;

    const texto =
      s.estado === "pagada" ? TEXTOS_CLIENTE.mirandoPago : s.estado === "incidencia" ? TEXTOS_CLIENTE.incidencia : TEXTOS_CLIENTE.mirando;
    await sinRomper("espera cliente", () => enviarAlCliente(deps, s, { tipo: "aviso", texto }));
    if (deps.env.TELEGRAM_CHAT_ID) {
      const chat = deps.env.TELEGRAM_CHAT_ID;
      await sinRomper("espera titular", () => deps.tg.enviar(chat, textoEsperaTitular(s, ESPERA_MIN)));
    }
    if (deps.env.TELEGRAM_CHAT_ID_COLABORADOR) {
      const grupo = deps.env.TELEGRAM_CHAT_ID_COLABORADOR;
      // Un pago sin comprobar lleva otra vez los botones: así nadie tiene que buscar la foto más arriba.
      const botones = s.estado === "pagada" ? botonesPago(s) : undefined;
      await sinRomper("espera grupo", () => deps.tg.enviar(grupo, textoEsperaGrupo(s, ESPERA_MIN), botones));
    }
  }
  return avisadas;
}

/** Borra solicitudes, mensajes y borradores sin actividad en los últimos 30 días. */
export function purgarViejas(deps: Deps, ahora: Date): Promise<number> {
  return db.purgar(deps.db, new Date(ahora.getTime() - DIAS_CONSERVAR * 24 * 60 * MINUTO).toISOString());
}

/** Cron cada 5 minutos (wrangler.jsonc). Sigue en pausa, por los casos abiertos; sin configurar no hace nada. */
export async function tareasProgramadas(env: VuelosEnv, ahora: Date = new Date()): Promise<void> {
  if (!vuelosConfigurado(env)) return;
  const deps: Deps = { db: env.DB, tg: crearTelegram(env.TELEGRAM_BOT_TOKEN!), env, ahora: () => ahora };
  await sinRomper("esperas", () => revisarEsperas(deps, ahora));
  await sinRomper("borrado", () => purgarViejas(deps, ahora));
}
