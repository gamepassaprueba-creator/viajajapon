import { VUELOS_AVISO_MAX_DIAS, VUELOS_FOTOS_TEMPORADA, calcularEstimado } from "@/data/vuelos";
import type { AvisoFila } from "./tipos";

export type OfertaVisible = {
  avisoId: number;
  ida: string;
  vuelta: string;
  noches: number;
  precioIberia: number;
  precioNuestro: number;
  ahorro: number;
  visto: string;
  temporada: string;
  foto: { src: string; alt: string; credito: string | null };
};

const DIA_MS = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` menos `dias` días, también como `YYYY-MM-DD` (en UTC, sin horario de verano). */
function restarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) - dias * DIA_MS).toISOString().slice(0, 10);
}

/**
 * Avisos que enseña la web: vistos en los últimos días, con la ida todavía por llegar,
 * uno por ruta y pareja de fechas (el más reciente), solo los que compensan, por fecha de ida.
 * `hoy` es `YYYY-MM-DD` en Europe/Madrid.
 */
export function ofertasVisibles(avisos: AvisoFila[], hoy: string, max = 3): OfertaVisible[] {
  const desde = restarDias(hoy, VUELOS_AVISO_MAX_DIAS);
  const porFechas = new Map<string, AvisoFila>();
  for (const a of avisos) {
    if (a.visto < desde || a.ida <= hoy) continue;
    const clave = `${a.origen}|${a.destino}|${a.ida}|${a.vuelta}`;
    const previo = porFechas.get(clave);
    if (!previo || a.visto > previo.visto || (a.visto === previo.visto && a.id > previo.id)) porFechas.set(clave, a);
  }

  const ofertas: OfertaVisible[] = [];
  for (const a of porFechas.values()) {
    const est = calcularEstimado(String(a.precio), 1);
    if (!est || !est.compensa) continue;
    const mes = Number(a.ida.slice(5, 7));
    const { etiqueta, ...foto } = VUELOS_FOTOS_TEMPORADA[mes] ?? VUELOS_FOTOS_TEMPORADA[5];
    ofertas.push({
      avisoId: a.id,
      ida: a.ida,
      vuelta: a.vuelta,
      noches: a.noches,
      precioIberia: a.precio,
      precioNuestro: est.porPersona,
      ahorro: est.ahorro,
      visto: a.visto,
      temporada: etiqueta,
      foto,
    });
  }
  ofertas.sort((x, y) => x.ida.localeCompare(y.ida) || x.vuelta.localeCompare(y.vuelta));
  return ofertas.slice(0, max);
}

/** Precio «desde»: el menor precioNuestro, o null sin ofertas. */
export function precioDesde(ofertas: OfertaVisible[]): number | null {
  return ofertas.length ? Math.min(...ofertas.map((o) => o.precioNuestro)) : null;
}
