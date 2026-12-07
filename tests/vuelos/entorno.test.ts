import { describe, expect, it } from "vitest";
import { vuelosActivo, vuelosConfigurado, type VuelosEnv } from "@/lib/vuelos/entorno";

const completo = {
  DB: {} as VuelosEnv["DB"],
  TELEGRAM_BOT_TOKEN: "t",
  TELEGRAM_CHAT_ID: "1",
  TELEGRAM_CHAT_ID_COLABORADOR: "2",
  TELEGRAM_WEBHOOK_SECRET: "s",
  VUELOS_ACTIVO: "1",
} satisfies Partial<VuelosEnv>;

describe("vuelosActivo", () => {
  it("es false con el entorno vacío", () => {
    expect(vuelosActivo({})).toBe(false);
  });
  it("es true con todas las claves y VUELOS_ACTIVO=1", () => {
    expect(vuelosActivo(completo)).toBe(true);
  });
  it("es false con VUELOS_ACTIVO=0, pero sigue configurado para los casos abiertos", () => {
    expect(vuelosActivo({ ...completo, VUELOS_ACTIVO: "0" })).toBe(false);
    expect(vuelosConfigurado({ ...completo, VUELOS_ACTIVO: "0" })).toBe(true);
  });
  it("es false sin TELEGRAM_CHAT_ID_COLABORADOR", () => {
    const sin: Partial<typeof completo> = { ...completo };
    delete sin.TELEGRAM_CHAT_ID_COLABORADOR;
    expect(vuelosActivo(sin)).toBe(false);
  });
  it("es false sin DB, token, chat o secreto del webhook", () => {
    for (const clave of ["DB", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TELEGRAM_WEBHOOK_SECRET"] as const) {
      const sin = { ...completo };
      delete (sin as Partial<typeof completo>)[clave];
      expect(vuelosActivo(sin)).toBe(false);
    }
  });
});
