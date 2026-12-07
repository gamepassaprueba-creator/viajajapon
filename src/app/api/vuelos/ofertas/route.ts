import { entornoVuelos, vuelosActivo, type VuelosEnv } from "@/lib/vuelos/entorno";
import { ofertasVisibles, precioDesde, vigenteDesde, type OfertaVisible } from "@/lib/vuelos/ofertas";
import { avisosRecientes } from "@/lib/vuelos/db";
import { hoyMadrid } from "@/lib/vuelos/fecha";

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
    const ahora = new Date();
    const results = await avisosRecientes(env.DB, vigenteDesde(ahora), hoyMadrid(ahora));
    const ofertas = ofertasVisibles(results, ahora);
    return responder({ activo: vuelosActivo(env), ofertas, desde: precioDesde(ofertas) });
  } catch (e) {
    console.error("[vuelos] ofertas", e instanceof Error ? e.name : "error");
    return responder(VACIA, CABECERAS_VACIA);
  }
}
