import { VUELOS_JUSTIFICANTE_MAX } from "@/data/vuelos";
import { solicitudPorToken } from "@/lib/vuelos/db";
import { justificanteDeCliente } from "@/lib/vuelos/servicio";
import { apagado, depsVuelos, json, noExiste, origenPermitido, prohibido, respuestaError } from "@/lib/vuelos/web";

// Justificante de pago: multipart con el campo «imagen» (jpeg, png o webp, hasta 5 MB).
type Contexto = { params: Promise<{ token: string }> };

const RE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const MAX_CUERPO = VUELOS_JUSTIFICANTE_MAX + 64 * 1024;

export async function POST(req: Request, { params }: Contexto) {
  if (!origenPermitido(req)) return prohibido();
  const deps = await depsVuelos();
  if (!deps) return apagado();
  try {
    const { token } = await params;
    const s = RE_TOKEN.test(token) ? await solicitudPorToken(deps.db, token) : null;
    if (!s) return noExiste();

    const largo = Number(req.headers.get("content-length"));
    if (!Number.isFinite(largo) || largo <= 0 || largo > MAX_CUERPO) return json({ error: "datos" }, 400);
    let imagen: unknown;
    try {
      imagen = (await req.formData()).get("imagen");
    } catch {
      return json({ error: "datos" }, 400);
    }
    if (!(imagen instanceof Blob)) return json({ error: "datos" }, 400);

    await justificanteDeCliente(deps, s, imagen);
    return json({ ok: true });
  } catch (e) {
    return respuestaError(e, "justificante");
  }
}
