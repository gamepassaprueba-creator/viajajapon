import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// La única puerta hacia el cliente es servicio.enviarAlCliente: solo servicio.ts y db.ts pueden
// escribir mensajes «equipo». Este test falla si otro archivo de src/ los menciona.
const SRC = fileURLToPath(new URL("../../src", import.meta.url));
const PERMITIDOS = new Set(["lib/vuelos/servicio.ts", "lib/vuelos/db.ts", "lib/vuelos/tipos.ts"]);

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return e.name === "generated" ? [] : archivos(ruta);
    return /\.(ts|tsx)$/.test(e.name) ? [ruta] : [];
  });
}

describe("puerta única hacia el cliente", () => {
  it("nadie más que servicio.ts y db.ts escribe mensajes del equipo", () => {
    const fuera = archivos(SRC)
      .map((f) => relative(SRC, f).replaceAll("\\", "/"))
      .filter((f) => !PERMITIDOS.has(f))
      .filter((f) => {
        const t = readFileSync(join(SRC, f), "utf8");
        return t.includes("guardarMensajeEquipo") || t.includes('"equipo"');
      });
    expect(fuera).toEqual([]);
  });
});
