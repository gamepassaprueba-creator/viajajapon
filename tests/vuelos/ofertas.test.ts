import { describe, expect, it } from "vitest";
import { ofertasVisibles, precioDesde } from "@/lib/vuelos/ofertas";
import type { AvisoFila } from "@/lib/vuelos/tipos";

let n = 0;
function aviso(p: Partial<AvisoFila> = {}): AvisoFila {
  n += 1;
  return {
    id: n,
    origen: "Madrid",
    destino: "Tokio",
    ida: "2027-03-10",
    vuelta: "2027-03-24",
    noches: 14,
    precio: 846,
    visto: "2026-12-01",
    visto_en: "2026-12-01T09:00:00.000Z",
    creado: "2026-12-01T10:00:00Z",
    ...p,
  };
}
const HOY = "2026-12-02";
const AHORA = new Date("2026-12-02T10:00:00Z");

describe("ofertasVisibles", () => {
  it("72 horas exactas desde la hora del aviso, no días naturales", () => {
    expect(ofertasVisibles([aviso({ visto: "2026-11-29", visto_en: "2026-11-29T09:59:59.000Z" })], AHORA)).toEqual([]);
    expect(ofertasVisibles([aviso({ visto: "2026-11-29", visto_en: "2026-11-29T10:00:00.000Z" })], AHORA)).toHaveLength(1);
  });
  it("una fecha de aviso que no se entiende no se enseña", () => {
    expect(ofertasVisibles([aviso({ visto_en: "ayer" })], AHORA)).toEqual([]);
  });
  it("dos avisos del mismo día: sale el de la hora más tardía", () => {
    const r = ofertasVisibles(
      [aviso({ visto_en: "2026-12-01T18:00:00.000Z", precio: 900 }), aviso({ visto_en: "2026-12-01T08:00:00.000Z", precio: 846 })],
      AHORA,
    );
    expect(r).toHaveLength(1);
    expect(r[0].precioIberia).toBe(900);
    expect(r[0].visto).toBe("2026-12-01T18:00:00.000Z");
  });
  it("deja fuera la ida igual a hoy o anterior", () => {
    expect(ofertasVisibles([aviso({ ida: HOY }), aviso({ ida: "2026-12-01" })], AHORA)).toEqual([]);
    expect(ofertasVisibles([aviso({ ida: "2026-12-03" })], AHORA)).toHaveLength(1);
  });
  it("con varios avisos de las mismas fechas sale el más reciente", () => {
    const r = ofertasVisibles(
      [
        aviso({ visto: "2026-11-30", visto_en: "2026-11-30T09:00:00.000Z", precio: 900 }),
        aviso({ visto: "2026-12-01", visto_en: "2026-12-01T09:00:00.000Z", precio: 846 }),
      ],
      AHORA,
    );
    expect(r).toHaveLength(1);
    expect(r[0].precioIberia).toBe(846);
    expect(r[0].visto).toBe("2026-12-01T09:00:00.000Z");
  });
  it("las mismas fechas con distinto origen o destino son ofertas distintas", () => {
    const r = ofertasVisibles(
      [aviso({ origen: "Madrid", destino: "Tokio" }), aviso({ origen: "Barcelona", destino: "Tokio" }), aviso({ origen: "Madrid", destino: "Osaka" })],
      AHORA,
    );
    expect(r).toHaveLength(3);
  });
  it("ordena por fecha de ida y devuelve como mucho 3", () => {
    const r = ofertasVisibles(
      [
        aviso({ ida: "2027-05-01", vuelta: "2027-05-15" }),
        aviso({ ida: "2027-02-01", vuelta: "2027-02-15" }),
        aviso({ ida: "2027-04-01", vuelta: "2027-04-15" }),
        aviso({ ida: "2027-03-01", vuelta: "2027-03-15" }),
      ],
      AHORA,
    );
    expect(r.map((o) => o.ida)).toEqual(["2027-02-01", "2027-03-01", "2027-04-01"]);
  });
  it("846 € → precioNuestro 804 y ahorro 42", () => {
    const [o] = ofertasVisibles([aviso()], AHORA);
    expect(o.precioIberia).toBe(846);
    expect(o.precioNuestro).toBe(804);
    expect(o.ahorro).toBe(42);
  });
  it("no sale si no compensa (ahorro por debajo del mínimo)", () => {
    expect(ofertasVisibles([aviso({ precio: 500 })], AHORA)).toEqual([]);
  });
  it("ida el 6 de diciembre → foto del momiji y etiqueta de diciembre", () => {
    const [o] = ofertasVisibles([aviso({ ida: "2026-12-06", vuelta: "2026-12-20" })], AHORA);
    expect(o.temporada).toBe("Diciembre · otoño tardío");
    expect(o.foto.src).toBe("/images/propias/kioto-kiyomizu-momiji-vistas.jpg");
    expect(o.foto.credito).toBeNull();
    expect(o.foto.alt.length).toBeGreaterThan(10);
  });
});

describe("precioDesde", () => {
  it("es el mínimo precioNuestro", () => {
    const r = ofertasVisibles(
      [aviso({ precio: 1000, ida: "2027-02-01", vuelta: "2027-02-15" }), aviso({ precio: 846 })],
      AHORA,
    );
    expect(precioDesde(r)).toBe(804);
  });
  it("es null sin ofertas", () => {
    expect(precioDesde([])).toBeNull();
  });
});
