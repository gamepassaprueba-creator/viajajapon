import { useSyncExternalStore } from "react";
import type { OfertaVisible } from "@/lib/vuelos/ofertas";

// Datos de la campaña de vuelos en el navegador: GET /api/vuelos/ofertas una sola vez por página.
// Lo usan la página /vuelos-a-japon, los bloques de las guías, la calculadora y el aviso de los itinerarios.

export type Campana = { cargado: boolean; activo: boolean; ofertas: OfertaVisible[]; desde: number | null };
const INICIAL: Campana = { cargado: false, activo: false, ofertas: [], desde: null };

let campana = INICIAL;
let pedida: Promise<Campana> | null = null;
const oyentes = new Set<() => void>();

function avisar(c: Campana) {
  campana = c;
  for (const f of oyentes) f();
  return c;
}

/** Pide los datos (una vez) y los devuelve; un fallo cuenta como servicio apagado. */
export function cargarCampana(): Promise<Campana> {
  pedida ??= fetch("/api/vuelos/ofertas")
    .then((r) => r.json() as Promise<Partial<Campana>>)
    .then((d) =>
      avisar({ cargado: true, activo: Boolean(d.activo), ofertas: Array.isArray(d.ofertas) ? d.ofertas : [], desde: d.desde ?? null }),
    )
    .catch(() => avisar({ ...INICIAL, cargado: true }));
  return pedida;
}

function suscribirSinCargar(f: () => void) {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

function suscribir(f: () => void) {
  const fuera = suscribirSinCargar(f);
  void cargarCampana();
  return fuera;
}

/** Estado de la campaña; con `perezoso` no pide nada hasta que alguien llame a `cargarCampana()`. */
export function useCampana(perezoso = false): Campana {
  return useSyncExternalStore(perezoso ? suscribirSinCargar : suscribir, () => campana, () => INICIAL);
}

// ---------- fechas y textos de las tarjetas ----------

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function dia(f: string): { d: number; m: number; s: number } {
  const [y, m, d] = f.split("-").map(Number);
  return { d, m: m - 1, s: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** "2026-12-06", "2026-12-14" → "Dom 6 dic – lun 14 dic" */
export function fechasConDia(ida: string, vuelta: string): string {
  const a = dia(ida);
  const b = dia(vuelta);
  const t = `${DIAS[a.s]} ${a.d} ${MESES[a.m]} – ${DIAS[b.s]} ${b.d} ${MESES[b.m]}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** "2026-12-06T09:14:00Z" → "Precio de Iberia visto el 6 de diciembre a las 10:14" (hora de Madrid) */
export function vistoEl(iso: string): string {
  const t = new Date(iso);
  const diaMadrid = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(t);
  const hora = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
  const { d, m } = dia(diaMadrid);
  return `Precio de Iberia visto el ${d} de ${MESES_LARGOS[m]} a las ${hora}`;
}
