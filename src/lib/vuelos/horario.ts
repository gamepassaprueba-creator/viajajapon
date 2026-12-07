import { VUELOS_HORARIO } from "@/data/vuelos";
import { hoyMadrid } from "./fecha";

export type Horario = { inicio: number; fin: number };

/** Mientras el titular no fije el horario del colaborador (VUELOS_HORARIO = null), se atiende de 9:00 a 22:00. */
export const HORARIO_PROVISIONAL: Horario = { inicio: 9, fin: 22 };

const MINUTO = 60_000;

export function horarioVigente(h: Horario | null = VUELOS_HORARIO): Horario {
  return h ?? HORARIO_PROVISIONAL;
}

/** Hora y minuto en Madrid (el cambio de hora lo resuelve Intl). */
function horaMinutoMadrid(d: Date): { h: number; m: number } {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const v = (t: string) => Number(partes.find((p) => p.type === t)?.value ?? 0);
  return { h: v("hour"), m: v("minute") };
}

/** El instante UTC de `fecha` (YYYY-MM-DD) a la hora `hora`:00 en Madrid (UTC+1 o UTC+2). */
function enMadrid(fecha: string, hora: number): Date {
  const [y, mes, d] = fecha.split("-").map(Number);
  for (const desfase of [1, 2]) {
    const c = new Date(Date.UTC(y, mes - 1, d, hora - desfase));
    if (hoyMadrid(c) === fecha && horaMinutoMadrid(c).h === hora) return c;
  }
  // Hora que no existe ese día (no pasa con horas de oficina): la aproximación de invierno.
  return new Date(Date.UTC(y, mes - 1, d, hora - 1));
}

function diaSiguiente(fecha: string): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export function enHorario(ahora: Date, h: Horario | null = VUELOS_HORARIO): boolean {
  const { inicio, fin } = horarioVigente(h);
  const { h: hora } = horaMinutoMadrid(ahora);
  return hora >= inicio && hora < fin;
}

/** `ahora` si está abierto; si no, el próximo momento en que abre. */
export function proximaApertura(ahora: Date, h: Horario | null = VUELOS_HORARIO): Date {
  const hv = horarioVigente(h);
  if (enHorario(ahora, hv)) return ahora;
  const hoy = hoyMadrid(ahora);
  const dia = horaMinutoMadrid(ahora).h < hv.inicio ? hoy : diaSiguiente(hoy);
  return enMadrid(dia, hv.inicio);
}

/** «hoy a las 9:00» o «mañana a las 9:00», para el chat del cliente. */
export function textoApertura(ahora: Date, h: Horario | null = VUELOS_HORARIO): string {
  const apertura = proximaApertura(ahora, h);
  const cuando = hoyMadrid(apertura) === hoyMadrid(ahora) ? "hoy" : "mañana";
  const { h: hora, m } = horaMinutoMadrid(apertura);
  return `${cuando} a las ${hora}:${String(m).padStart(2, "0")}`;
}

/**
 * Cuándo se cumplen `minutos` de espera contando solo el tiempo dentro del horario: lo pedido a la 1:50
 * vence a las 9:15, y lo pedido a las 21:50 vence a las 9:05 del día siguiente.
 */
export function venceEspera(desde: Date, h: Horario | null = VUELOS_HORARIO, minutos = 15): Date {
  const hv = horarioVigente(h);
  let t = desde;
  let queda = minutos * MINUTO;
  for (let i = 0; i < 4; i++) {
    t = proximaApertura(t, hv);
    const cierre = enMadrid(hoyMadrid(t), hv.fin);
    if (t.getTime() + queda <= cierre.getTime()) return new Date(t.getTime() + queda);
    queda -= cierre.getTime() - t.getTime();
    t = cierre;
  }
  return new Date(t.getTime() + queda);
}
