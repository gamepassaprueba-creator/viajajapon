import { solicitudPorToken } from "@/lib/vuelos/db";
import { mensajeDeCliente, respuestaChat } from "@/lib/vuelos/servicio";
import { apagado, depsVuelos, json, noExiste, origenPermitido, prohibido, respuestaError } from "@/lib/vuelos/web";

// Chat de un cliente, identificado solo por el token de su enlace.
type Contexto = { params: Promise<{ token: string }> };

const RE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export async function GET(req: Request, { params }: Contexto) {
  const deps = await depsVuelos();
  if (!deps) return apagado();
  try {
    const { token } = await params;
    const s = RE_TOKEN.test(token) ? await solicitudPorToken(deps.db, token) : null;
    if (!s) return noExiste();
    const desde = Number(new URL(req.url).searchParams.get("desde"));
    return json(await respuestaChat(deps, s, Number.isInteger(desde) && desde > 0 ? desde : 0));
  } catch (e) {
    return respuestaError(e, "chat");
  }
}

export async function POST(req: Request, { params }: Contexto) {
  if (!origenPermitido(req)) return prohibido();
  const deps = await depsVuelos();
  if (!deps) return apagado();
  try {
    const { token } = await params;
    const s = RE_TOKEN.test(token) ? await solicitudPorToken(deps.db, token) : null;
    if (!s) return noExiste();

    const largo = Number(req.headers.get("content-length") ?? 0);
    if (!Number.isFinite(largo) || largo > 8192) return json({ error: "datos" }, 400);
    const bruto = await req.text();
    let texto: unknown;
    try {
      texto = bruto.length <= 8192 ? (JSON.parse(bruto) as { texto?: unknown })?.texto : undefined;
    } catch {
      texto = undefined;
    }
    if (typeof texto !== "string") return json({ error: "datos" }, 400);
    await mensajeDeCliente(deps, s, texto);
    return json({ ok: true });
  } catch (e) {
    return respuestaError(e, "chat");
  }
}
