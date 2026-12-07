import { describe, expect, it } from "vitest";
import { HORARIO_PROVISIONAL, enHorario, horarioVigente, proximaApertura, textoApertura, venceEspera } from "@/lib/vuelos/horario";

// Diciembre: Madrid = UTC+1. Marzo tras el 28-mar-2027: UTC+2.
const H = { inicio: 9, fin: 22 };
const z = (iso: string) => new Date(iso);

describe("horario", () => {
  it("sin horario configurado se usa el provisional de 9 a 22", () => {
    expect(horarioVigente(null)).toEqual(HORARIO_PROVISIONAL);
    expect(HORARIO_PROVISIONAL).toEqual({ inicio: 9, fin: 22 });
    expect(horarioVigente({ inicio: 8, fin: 20 })).toEqual({ inicio: 8, fin: 20 });
  });

  it("enHorario en hora de Madrid, con el cierre fuera", () => {
    expect(enHorario(z("2026-12-07T08:00:00Z"), H)).toBe(true); // 9:00
    expect(enHorario(z("2026-12-07T07:59:00Z"), H)).toBe(false); // 8:59
    expect(enHorario(z("2026-12-07T20:59:00Z"), H)).toBe(true); // 21:59
    expect(enHorario(z("2026-12-07T21:00:00Z"), H)).toBe(false); // 22:00
    expect(enHorario(z("2026-12-07T01:00:00Z"), H)).toBe(false); // 2:00
  });

  it("enHorario con el cambio de hora de marzo", () => {
    expect(enHorario(z("2027-03-27T07:30:00Z"), H)).toBe(false); // sábado 8:30 (UTC+1)
    expect(enHorario(z("2027-03-28T07:30:00Z"), H)).toBe(true); // domingo 9:30 (UTC+2)
  });

  it("proximaApertura: hoy si es de madrugada, mañana si ya cerró, ahora si está abierto", () => {
    expect(proximaApertura(z("2026-12-07T01:00:00Z"), H).toISOString()).toBe("2026-12-07T08:00:00.000Z");
    expect(proximaApertura(z("2026-12-07T22:30:00Z"), H).toISOString()).toBe("2026-12-08T08:00:00.000Z");
    expect(proximaApertura(z("2026-12-07T10:00:00Z"), H).toISOString()).toBe("2026-12-07T10:00:00.000Z");
    expect(proximaApertura(z("2027-03-28T01:30:00Z"), H).toISOString()).toBe("2027-03-28T07:00:00.000Z");
    // Fin de mes y de año.
    expect(proximaApertura(z("2026-12-31T22:00:00Z"), H).toISOString()).toBe("2027-01-01T08:00:00.000Z");
  });

  it("textoApertura dice hoy o mañana con la hora", () => {
    expect(textoApertura(z("2026-12-07T01:00:00Z"), H)).toBe("hoy a las 9:00");
    expect(textoApertura(z("2026-12-07T22:30:00Z"), H)).toBe("mañana a las 9:00");
  });

  it("venceEspera cuenta solo minutos dentro del horario", () => {
    // 9:44 → 9:59.
    expect(venceEspera(z("2026-12-07T08:44:00Z"), H).toISOString()).toBe("2026-12-07T08:59:00.000Z");
    // 1:50 → abre a las 9:00 → 9:15.
    expect(venceEspera(z("2026-12-07T00:50:00Z"), H).toISOString()).toBe("2026-12-07T08:15:00.000Z");
    // 21:50: 10 min hoy y 5 mañana → 9:05 del día siguiente.
    expect(venceEspera(z("2026-12-07T20:50:00Z"), H).toISOString()).toBe("2026-12-08T08:05:00.000Z");
  });
});
