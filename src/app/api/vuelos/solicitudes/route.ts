import { crearToken, hashIp, nuevaSolicitud } from "@/lib/vuelos/servicio";
import { apagado, depsVuelos, json, origenPermitido, prohibido, respuestaError } from "@/lib/vuelos/web";

// Crea una solicitud de precio (con un aviso de la web o con otras fechas) y devuelve el token del chat.
const MAX_CUERPO = 4096;

function aEntero(v: unknown): number | undefined {
  return typeof v === "number" || typeof v === "string" ? Number(v) : undefined;
}

export async function POST(req: Request) {
  if (!origenPermitido(req)) return prohibido();
  const deps = await depsVuelos({ nuevas: true });
  if (!deps) return apagado();

  const largo = Number(req.headers.get("content-length") ?? 0);
  if (!Number.isFinite(largo) || largo > MAX_CUERPO) return json({ error: "datos" }, 400);

  try {
    const bruto = await req.text();
    if (bruto.length > MAX_CUERPO) return json({ error: "datos" }, 400);
    let cuerpo: Record<string, unknown>;
    try {
      cuerpo = JSON.parse(bruto);
      if (cuerpo === null || typeof cuerpo !== "object" || Array.isArray(cuerpo)) throw new Error();
    } catch {
      return json({ error: "datos" }, 400);
    }

    // Honeypot: un humano no rellena «website». Se responde como si fuera bien, sin crear nada.
    if (typeof cuerpo.website === "string" && cuerpo.website.trim() !== "") {
      return json({ token: crearToken() });
    }

    const ip = req.headers.get("cf-connecting-ip") ?? "desconocida";
    const ipHash = await hashIp(ip, deps.env.TELEGRAM_WEBHOOK_SECRET!);
    const avisoId = cuerpo.avisoId === undefined || cuerpo.avisoId === null ? null : aEntero(cuerpo.avisoId);
    if (avisoId !== null && (avisoId === undefined || !Number.isInteger(avisoId))) return json({ error: "datos" }, 400);

    const { token } = await nuevaSolicitud(deps, {
      avisoId,
      ida: typeof cuerpo.ida === "string" ? cuerpo.ida : undefined,
      vuelta: typeof cuerpo.vuelta === "string" ? cuerpo.vuelta : undefined,
      personas: aEntero(cuerpo.personas) ?? Number.NaN,
      nombre: typeof cuerpo.nombre === "string" ? cuerpo.nombre : "",
      ipHash,
    });
    return json({ token });
  } catch (e) {
    return respuestaError(e, "solicitudes");
  }
}
