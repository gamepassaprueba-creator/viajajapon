import { VUELOS_AVISO_MAX_HORAS, VUELOS_FOTOS_TEMPORADA, calcularEstimado } from "@/data/vuelos";
import { hoyMadrid } from "./fecha";
import type { AvisoFila } from "./tipos";

export type OfertaVisible = {
  avisoId: number;
  ida: string;
  vuelta: string;
  noches: number;
  precioIberia: number;
  precioNuestro: number;
  ahorro: number;
  /** Instante ISO en que se vio el precio de Iberia. */
  visto: string;
  temporada: string;
  foto: { src: string; alt: string; credito: string | null };
};

const HORA_MS = 60 * 60 * 1000;

/** Instante (ISO) desde el que un aviso sigue vigente: `ahora` menos 72 horas. */
export function vigenteDesde(ahora: Date): string {
  return new Date(ahora.getTime() - VUELOS_AVISO_MAX_HORAS * HORA_MS).toISOString();
}

/**
 * Avisos que enseña la web: vistos en las últimas 72 horas (hora exacta del aviso), con la ida a partir
 * de mañana (Madrid), uno por ruta y pareja de fechas (el más reciente), solo los que compensan, por
 * fecha de ida. Un aviso más viejo nunca sustituye a uno más nuevo.
 */
export function ofertasVisibles(avisos: AvisoFila[], ahora: Date, max = 3): OfertaVisible[] {
  const hoy = hoyMadrid(ahora);
  const desde = Date.parse(vigenteDesde(ahora));
  const porFechas = new Map<string, AvisoFila>();
  for (const a of avisos) {
    const t = Date.parse(a.visto_en);
    if (!(t >= desde) || a.ida <= hoy) continue;
    const clave = `${a.origen}|${a.destino}|${a.ida}|${a.vuelta}`;
    const previo = porFechas.get(clave);
    const tp = previo ? Date.parse(previo.visto_en) : -Infinity;
    if (!previo || t > tp || (t === tp && a.id > previo.id)) porFechas.set(clave, a);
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
      visto: a.visto_en,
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
