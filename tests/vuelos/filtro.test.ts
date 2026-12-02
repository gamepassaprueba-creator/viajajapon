import { describe, expect, it } from "vitest";
import { codigoValido, limpiarDeCliente, revisarParaCliente } from "@/lib/vuelos/filtro";

function motivos(t: string) {
  const r = revisarParaCliente(t);
  return r.ok ? [] : r.motivos;
}

describe("revisarParaCliente", () => {
  it("detecta porcentajes", () => {
    expect(motivos("Ahorras un 5 %")).toContain("porcentaje");
    expect(motivos("Ahorras un 5%")).toContain("porcentaje");
  });
  it("detecta teléfonos", () => {
    expect(motivos("llámame al 612 345 678")).toContain("telefono");
    expect(motivos("+34612345678")).toContain("telefono");
    expect(motivos("Bizum al 612345678")).toContain("telefono");
    expect(motivos("al 612.345.678")).toContain("telefono");
    expect(motivos("al 612-345-678")).toContain("telefono");
  });
  it("detecta correos y usuarios", () => {
    expect(motivos("escribe a a@b.com")).toEqual(["correo"]);
    expect(motivos("habla con @boletox")).toEqual(["usuario"]);
  });
  it("detecta enlaces, también sin https", () => {
    expect(motivos("https://wa.me/34600000000")).toContain("enlace");
    expect(motivos("revolut.me/x")).toContain("enlace");
    expect(motivos("t.me/alguien")).toContain("enlace");
    expect(motivos("https://iberia.com.malo.com/x")).toContain("enlace");
  });
  it("deja pasar los dominios permitidos y sus subdominios", () => {
    expect(revisarParaCliente("https://www.iberia.com/es/").ok).toBe(true);
    expect(revisarParaCliente("viajajapon.com/vuelos").ok).toBe(true);
  });
  it("deja pasar un IBAN", () => {
    expect(revisarParaCliente("Transferencia a ES91 2100 0418 4502 0005 1332, concepto VJ12").ok).toBe(true);
    expect(revisarParaCliente("IBAN ES9121000418450200051332").ok).toBe(true);
  });
  it("deja pasar precios, fechas y referencias", () => {
    for (const t of [
      "1.607 €",
      "Iberia 1.692 €",
      "6-14 dic",
      "6 – 14 dic",
      "válida 24 h",
      "n.º 12",
      "del 6 al 14 de diciembre",
      "2027-03-10",
      "Tu oferta · 2 personas · 1.607 € · Ahorras 85 €",
    ]) {
      expect(revisarParaCliente(t).ok, t).toBe(true);
    }
  });
  it("no confunde el @ de un correo con un usuario", () => {
    expect(motivos("a@b.com")).toEqual(["correo"]);
  });
  it("devuelve el texto cuando es válido", () => {
    expect(revisarParaCliente("Hola")).toEqual({ ok: true, texto: "Hola" });
  });
});

describe("limpiarDeCliente", () => {
  it("quita nombre, teléfono y correo", () => {
    const r = limpiarDeCliente("Soy Laura, mi móvil 612345678 y laura@x.es", "Laura");
    expect(r).not.toMatch(/Laura|612345678|laura@x\.es/i);
    expect(r).toContain("[oculto]");
  });
  it("quita @usuarios y respeta acentos y palabras mayores", () => {
    expect(limpiarDeCliente("soy @laura_g", "Laura")).not.toContain("@laura_g");
    expect(limpiarDeCliente("Soy JOSÉ", "José García")).not.toMatch(/JOSÉ/);
    expect(limpiarDeCliente("Laurana y Lauras", "Laura")).toBe("Laurana y Lauras");
  });
});

describe("codigoValido", () => {
  it("acepta códigos de 4 a 30 caracteres en mayúsculas", () => {
    expect(codigoValido(" ab-12cd ")).toBe("AB-12CD");
    expect(codigoValido("ABCD")).toBe("ABCD");
  });
  it("rechaza lo demás", () => {
    expect(codigoValido("abc")).toBeNull();
    expect(codigoValido("hola que tal")).toBeNull();
    expect(codigoValido("A".repeat(31))).toBeNull();
    expect(codigoValido("AB_12")).toBeNull();
  });
});
