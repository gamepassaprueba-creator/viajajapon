import { entornoVuelos, vuelosActivo, type VuelosEnv } from "@/lib/vuelos/entorno";
import { ofertasVisibles, precioDesde, type OfertaVisible } from "@/lib/vuelos/ofertas";
import type { AvisoFila } from "@/lib/vuelos/tipos";
import { VUELOS_AVISO_MAX_DIAS } from "@/data/vuelos";

// Ofertas que enseña la web a partir de los avisos de precio guardados en D1.
const CABECERAS = { "Cache-Control": "public, max-age=300" };

type Respuesta = { activo: boolean; ofertas: OfertaVisible[]; desde: number | null };
const VACIA: Respuesta = { activo: false, ofertas: [], desde: null };

function responder(cuerpo: Respuesta) {
  return Response.json(cuerpo, { headers: CABECERAS });
}

/** Fecha de hoy en Madrid como YYYY-MM-DD. */
function hoyMadrid(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

export async function GET() {
  let env: VuelosEnv;
  try {
    env = await entornoVuelos();
  } catch {
    return responder(VACIA);
  }
  if (!env?.DB) return responder(VACIA);

  try {
    const hoy = hoyMadrid();
    // Margen amplio en SQL; el filtro exacto lo hace ofertasVisibles.
    const margen = new Date(Date.parse(`${hoy}T00:00:00Z`) - (VUELOS_AVISO_MAX_DIAS + 1) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const { results } = await env.DB.prepare(
      "SELECT id, origen, destino, ida, vuelta, noches, precio, visto, creado FROM avisos WHERE visto >= ? AND ida > ? ORDER BY ida",
    )
      .bind(margen, hoy)
      .all<AvisoFila>();
    const ofertas = ofertasVisibles(results, hoy);
    return responder({ activo: vuelosActivo(env), ofertas, desde: precioDesde(ofertas) });
  } catch (e) {
    console.error("[vuelos] ofertas", e instanceof Error ? e.name : "error");
    return responder(VACIA);
  }
}
