export type AvisoLeido = {
  origen: "MAD";
  destino: "NRT" | "HND";
  ida: string;
  vuelta: string;
  noches: number;
  precio: number;
};

const MESES: Record<string, number> = {
  ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6,
  jul: 7, ago: 8, sep: 9, sept: 9, set: 9, oct: 10, nov: 11, dic: 12,
};

const DIA = "(?:[a-záéíóúñ]{2,4}\\.?,?\\s+)?";
const FECHA = `${DIA}(\\d{1,2})\\s+([a-záéíóúñ]{3,4})\\.?`;
// «dom, 6 dic – lun, 14 dic  [AHORRA UN 21 %]  Desde 846 €  [Ver]  Iberia · Directo · MAD–NRT · 15 h»
const ENTRADA = new RegExp(
  `${FECHA}\\s*[–—-]\\s*${FECHA}[^€]{0,60}?Desde\\s+(\\d{1,3}(?:\\.\\d{3})*|\\d+)\\s*€\\s*(?:Ver\\s+)?` +
    `([^·•]{1,40}?)\\s*[·•]\\s*Directo\\s*[·•]\\s*([A-Z]{3})\\s*[–—-]\\s*([A-Z]{3})`,
  "gi",
);

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Lee el bloque «Directos» de un aviso de Google Flights (texto plano):
 * solo Iberia y solo Madrid → Tokio (NRT/HND). `mesReferencia` es el mes (1-12)
 * en que se ve el aviso; un mes de ida anterior sale con el año siguiente.
 * Sin él, los meses de enero a junio se leen como año siguiente.
 */
export function leerAvisoGoogleFlights(
  texto: string,
  anioReferencia: number,
  mesReferencia?: number,
): AvisoLeido[] {
  const plano = texto.replace(/[\s  ]+/g, " ");
  const inicio = plano.search(/\bDirectos\b/i);
  if (inicio < 0) return [];
  let bloque = plano.slice(inicio + "Directos".length);
  const fin = bloque.search(/Los más bajos|Ver más vuelos/i);
  if (fin >= 0) bloque = bloque.slice(0, fin);

  const avisos: AvisoLeido[] = [];
  for (const m of bloque.matchAll(ENTRADA)) {
    const [, d1, m1, d2, m2, precioTxt, aerolinea, origen, destino] = m;
    if (!/^iberia$/i.test(aerolinea.trim())) continue;
    if (origen.toUpperCase() !== "MAD") continue;
    const dest = destino.toUpperCase();
    if (dest !== "NRT" && dest !== "HND") continue;
    const mesIda = MESES[m1.toLowerCase()];
    const mesVuelta = MESES[m2.toLowerCase()];
    if (!mesIda || !mesVuelta) continue;

    const siguiente = mesReferencia ? mesIda < mesReferencia : mesIda <= 6;
    const anioIda = anioReferencia + (siguiente ? 1 : 0);
    const ida = Date.UTC(anioIda, mesIda - 1, Number(d1));
    let vuelta = Date.UTC(anioIda, mesVuelta - 1, Number(d2));
    if (vuelta < ida) vuelta = Date.UTC(anioIda + 1, mesVuelta - 1, Number(d2));
    const fecha = (t: number) => {
      const d = new Date(t);
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    };
    avisos.push({
      origen: "MAD",
      destino: dest,
      ida: fecha(ida),
      vuelta: fecha(vuelta),
      noches: Math.round((vuelta - ida) / 86_400_000),
      precio: Number(precioTxt.replace(/\./g, "")),
    });
  }
  return avisos;
}
