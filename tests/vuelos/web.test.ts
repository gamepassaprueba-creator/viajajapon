import { describe, expect, it, vi } from "vitest";
import { ErrorVuelos } from "@/lib/vuelos/servicio";
import { origenPermitido, respuestaError } from "@/lib/vuelos/web";

const conOrigen = (o?: string) => new Request("https://viajajapon.com/x", { headers: o ? { origin: o } : {} });

describe("web", () => {
  it("solo acepta los orígenes de la lista", () => {
    expect(origenPermitido(conOrigen("https://viajajapon.com"))).toBe(true);
    expect(origenPermitido(conOrigen("http://localhost:3000"))).toBe(true);
    expect(origenPermitido(conOrigen("https://otro.example"))).toBe(false);
    expect(origenPermitido(conOrigen())).toBe(false);
  });

  it("traduce los errores del servicio y oculta los inesperados", async () => {
    const casos: [ErrorVuelos["codigo"], number][] = [["limite", 429], ["caducado", 409], ["estado", 409], ["datos", 400]];
    for (const [codigo, status] of casos) {
      const r = respuestaError(new ErrorVuelos(codigo), "t");
      expect(r.status).toBe(status);
      expect(await r.json()).toEqual({ error: codigo });
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = respuestaError(new Error("SELECT secreto FROM x"), "chat");
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ error: "interno" });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("secreto");
    spy.mockRestore();
  });
});
