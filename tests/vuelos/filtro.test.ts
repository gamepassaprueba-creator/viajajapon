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

describe("revisarParaCliente: casos de la revisión", () => {
  it("un IBAN no se come el teléfono que lo sigue", () => {
    expect(motivos("ES91 2100 0418 4502 0005 1332 612 345 678")).toContain("telefono");
    expect(motivos("ES91 2100 0418 4502 0005 1332 612345678")).toContain("telefono");
    expect(motivos("ES9121000418450200051332 612345678")).toContain("telefono");
    expect(revisarParaCliente("ES91 2100 0418 4502 0005 1332").ok).toBe(true);
  });
  it("porcentaje en formas raras", () => {
    for (const t of ["５％", "5 ％", "cinco por cien", "5 por 100", "10 por-ciento", "un 5 por ciento"]) {
      expect(motivos(t), t).toContain("porcentaje");
    }
  });
  it("cifras de ancho completo cuentan como cifras", () => {
    expect(motivos("６１２３４５６７８")).toContain("telefono");
  });
  it("cualquier dominio con punto es un enlace salvo los permitidos", () => {
    expect(motivos("foo.travel/x")).toContain("enlace");
    expect(motivos("mira foo.travel")).toContain("enlace");
    expect(motivos("T.ME/x")).toContain("enlace");
    expect(motivos("iberia.es")).toContain("enlace");
    expect(revisarParaCliente("www.iberia.com").ok).toBe(true);
    expect(revisarParaCliente("Busca en iberia.com el vuelo.").ok).toBe(true);
  });
  it("no explota con la copia habitual", () => {
    for (const t of [
      "n.º 12",
      "Lo hemos pagado.Gracias",
      "Total 1.607 € y 6.12",
      "Al pagar en iberia.com, mete el código en la casilla de código promocional o descuento.",
      "Paga el vuelo a tu nombre. ¡Buen viaje!",
    ]) {
      expect(revisarParaCliente(t).ok, t).toBe(true);
    }
  });
});

describe("limpiarDeCliente", () => {
  it("oculta enlaces y dominios", () => {
    expect(limpiarDeCliente("mi telegram es t.me/laura_g", "Pepe")).toBe("mi telegram es [oculto]");
    for (const l of ["t.me/laura", "wa.me/34612345678", "instagram.com/laura", "https://www.iberia.com/es/"]) {
      expect(limpiarDeCliente(`mira ${l} ok`, "Pepe"), l).toBe("mira [oculto] ok");
    }
  });
  it("un IBAN y el teléfono pegado se ocultan los dos", () => {
    const r = limpiarDeCliente("ES91 2100 0418 4502 0005 1332 612345678", "Pepe");
    expect(r).not.toMatch(/\d{4}|612345678/);
  });
  it("oculta todas las palabras del nombre, sin mirar acentos ni mayúsculas", () => {
    expect(limpiarDeCliente("Soy maria jose, o Mª José", "María José")).not.toMatch(/maria|jos[eé]/i);
    const r = limpiarDeCliente("Me llaman Mari o Ana", "Ana (Mari)");
    expect(r).toBe("Me llaman [oculto] o [oculto]");
  });
  it("normaliza antes de limpiar", () => {
    expect(limpiarDeCliente("llámame al ６１２３４５６７８", "Pepe")).not.toMatch(/[0-9６-９]{6}/);
  });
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
