import { entornoVuelos, vuelosActivo, type VuelosEnv } from "@/lib/vuelos/entorno";
import { ofertasVisibles, precioDesde, type OfertaVisible } from "@/lib/vuelos/ofertas";
import { avisosRecientes } from "@/lib/vuelos/db";
import { hoyMadrid } from "@/lib/vuelos/fecha";
import { VUELOS_AVISO_MAX_DIAS } from "@/data/vuelos";

// Ofertas que enseña la web a partir de los avisos de precio guardados en D1.
const CABECERAS = { "Cache-Control": "public, max-age=300" };
// Las respuestas vacías por error no se cachean: así la web se recupera en cuanto vuelve el servicio.
const CABECERAS_VACIA = { "Cache-Control": "no-store" };

type Respuesta = { activo: boolean; ofertas: OfertaVisible[]; desde: number | null };
const VACIA: Respuesta = { activo: false, ofertas: [], desde: null };

function responder(cuerpo: Respuesta, cabeceras = CABECERAS) {
  return Response.json(cuerpo, { headers: cabeceras });
}

export async function GET() {
  let env: VuelosEnv;
  try {
    env = await entornoVuelos();
  } catch {
    return responder(VACIA, CABECERAS_VACIA);
  }
  if (!env?.DB) return responder(VACIA, CABECERAS_VACIA);

  try {
    const hoy = hoyMadrid();
    // Margen amplio en SQL; el filtro exacto lo hace ofertasVisibles.
    const margen = new Date(Date.parse(`${hoy}T00:00:00Z`) - (VUELOS_AVISO_MAX_DIAS + 1) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const results = await avisosRecientes(env.DB, margen, hoy);
    const ofertas = ofertasVisibles(results, hoy);
    return responder({ activo: vuelosActivo(env), ofertas, desde: precioDesde(ofertas) });
  } catch (e) {
    console.error("[vuelos] ofertas", e instanceof Error ? e.name : "error");
    return responder(VACIA, CABECERAS_VACIA);
  }
}
