import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { leerAvisoGoogleFlights } from "@/lib/vuelos/avisos-correo";
import { recibirCorreo } from "@/lib/vuelos/correo";
import type { VuelosEnv } from "@/lib/vuelos/entorno";

const muestra = readFileSync(new URL("../fixtures/aviso-google-flights.txt", import.meta.url), "utf8");

describe("leerAvisoGoogleFlights", () => {
  it("lee el vuelo directo de Iberia de la muestra real", () => {
    expect(leerAvisoGoogleFlights(muestra, 2026, 12)).toEqual([
      { origen: "MAD", destino: "NRT", ida: "2026-12-06", vuelta: "2026-12-14", noches: 8, precio: 846 },
    ]);
  });

  it("no saca nada del bloque «Los más bajos»", () => {
    const filas = leerAvisoGoogleFlights(muestra, 2026, 12);
    expect(filas.some((f) => f.precio === 694 || f.precio === 728 || f.precio === 930)).toBe(false);
  });

  it("sin bloque «Directos» devuelve []", () => {
    const sinDirectos = muestra.replace("Directos", "Otros");
    expect(leerAvisoGoogleFlights(sinDirectos, 2026, 12)).toEqual([]);
  });

  it("ignora otras aerolíneas dentro de «Directos»", () => {
    const t = muestra.replace("Iberia · Directo", "Air Europa · Directo");
    expect(leerAvisoGoogleFlights(t, 2026, 12)).toEqual([]);
  });

  it("tolera espacios colapsados, NBSP, guion simple, viñeta, miles con punto y dos vuelos", () => {
    const t =
      "Hola Directos dom, 6 dic - lun, 14 dic Desde 1.024 € Ver Iberia • Directo • MAD-HND • 15 h " +
      "mar 8 dic – mié 16 dic Desde 900 € Ver Iberia · Directo · MAD–NRT · 14 h " +
      "Los más bajos sáb, 5 dic – lun, 14 dic AHORRA UN 21 %Desde 694 € Ver Korean Air · 1 parada · MAD–HND · 18 h";
    expect(leerAvisoGoogleFlights(t, 2026, 12)).toEqual([
      { origen: "MAD", destino: "HND", ida: "2026-12-06", vuelta: "2026-12-14", noches: 8, precio: 1024 },
      { origen: "MAD", destino: "NRT", ida: "2026-12-08", vuelta: "2026-12-16", noches: 8, precio: 900 },
    ]);
  });

  it("una fecha de enero leída en diciembre sale con el año siguiente", () => {
    const t = "Directos\nmar, 29 dic – mar, 12 ene\nDesde 1.024 €\nVer\nIberia · Directo · MAD–NRT · 15 h";
    expect(leerAvisoGoogleFlights(t, 2026, 12)).toEqual([
      { origen: "MAD", destino: "NRT", ida: "2026-12-29", vuelta: "2027-01-12", noches: 14, precio: 1024 },
    ]);
    const u = "Directos\nmar, 12 ene – mar, 20 ene\nDesde 700 €\nVer\nIberia · Directo · MAD–NRT · 15 h";
    expect(leerAvisoGoogleFlights(u, 2026, 12)[0].ida).toBe("2027-01-12");
    expect(leerAvisoGoogleFlights(u, 2026, 12)[0].ida).toBe("2027-01-12");
  });

  it("un aviso visto en junio con fechas de junio y julio se queda en 2026", () => {
    const t =
      "Directos\njue, 18 jun – vie, 26 jun\nDesde 800 €\nVer\nIberia · Directo · MAD–NRT · 15 h\n" +
      "mié, 1 jul – jue, 9 jul\nDesde 900 €\nVer\nIberia · Directo · MAD–HND · 15 h";
    const r = leerAvisoGoogleFlights(t, 2026, 6);
    expect(r.map((a) => [a.ida, a.vuelta])).toEqual([
      ["2026-06-18", "2026-06-26"],
      ["2026-07-01", "2026-07-09"],
    ]);
  });

  it("ignora trayectos que no son Madrid a Tokio", () => {
    const t = "Directos\ndom, 6 dic – lun, 14 dic\nDesde 846 €\nVer\nIberia · Directo · BCN–NRT · 15 h";
    expect(leerAvisoGoogleFlights(t, 2026, 12)).toEqual([]);
  });
});

type Llamada = { sql: string; args: unknown[] };

function dbFalsa() {
  const llamadas: Llamada[] = [];
  const DB = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            async run() {
              llamadas.push({ sql, args });
              return { results: [], success: true, meta: {} };
            },
          };
        },
      };
    },
  };
  return { DB: DB as unknown as VuelosEnv["DB"], llamadas };
}

function mensaje(from: string, asunto: string, cuerpo: string, fecha = "Tue, 1 Dec 2026 23:30:00 +0000") {
  const mime =
    `From: Google Flights <${from}>\r\nTo: x@example.com\r\nSubject: ${asunto}\r\nDate: ${fecha}\r\n` +
    `MIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${cuerpo}`;
  const bytes = new TextEncoder().encode(mime);
  return {
    from,
    to: "avisos@example.com",
    headers: new Headers(),
    raw: new Response(bytes).body as ReadableStream<Uint8Array>,
    rawSize: bytes.length,
    setReject: vi.fn(),
  };
}

function montar() {
  const { DB, llamadas } = dbFalsa();
  const enviar = vi.fn(async () => 1 as number | null);
  const env: VuelosEnv = {
    DB,
    TELEGRAM_BOT_TOKEN: "tok",
    TELEGRAM_CHAT_ID: "titular",
    VUELOS_REMITENTE_AVISOS: "Remitente@Example.com",
  };
  const deps = { crearTelegram: vi.fn(() => ({ enviar })) };
  return { env, llamadas, enviar, deps };
}

const ahora = new Date("2026-12-02T10:00:00Z");

describe("recibirCorreo", () => {
  it("remitente bueno y aviso válido: 1 fila con visto en fecha de Madrid y la hora exacta del correo", async () => {
    const { env, llamadas, deps } = montar();
    const m = mensaje("remitente@example.com", "Vuelos a Tokio", muestra);
    await recibirCorreo(m, env, ahora, deps);
    expect(m.setReject).not.toHaveBeenCalled();
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].sql).toMatch(/INSERT OR IGNORE INTO avisos/);
    // 23:30 UTC del 1-dic es ya el 2-dic en Madrid.
    expect(llamadas[0].args).toEqual([
      "MAD", "NRT", "2026-12-06", "2026-12-14", 8, 846, "2026-12-02", "2026-12-01T23:30:00.000Z", "2026-12-02T10:00:00.000Z",
    ]);
  });

  it("un correo con fecha futura o ilegible cuenta como visto ahora (no alarga las 72 horas)", async () => {
    for (const fecha of ["Fri, 1 Jan 2027 10:00:00 +0000", "no es una fecha"]) {
      const { env, llamadas, deps } = montar();
      await recibirCorreo(mensaje("remitente@example.com", "Vuelos a Tokio", muestra, fecha), env, ahora, deps);
      expect(llamadas[0].args[7]).toBe(ahora.toISOString());
    }
  });

  it("remitente malo: setReject y 0 filas", async () => {
    const { env, llamadas, deps } = montar();
    const m = mensaje("otro@example.com", "x", muestra);
    await recibirCorreo(m, env, ahora, deps);
    expect(m.setReject).toHaveBeenCalledWith("no aceptado");
    expect(llamadas).toHaveLength(0);
  });

  it("sin secreto de remitente rechaza todo", async () => {
    const { env, llamadas, deps } = montar();
    delete env.VUELOS_REMITENTE_AVISOS;
    const m = mensaje("remitente@example.com", "x", muestra);
    await recibirCorreo(m, env, ahora, deps);
    expect(m.setReject).toHaveBeenCalled();
    expect(llamadas).toHaveLength(0);
  });

  it("remitente bueno pero sin marcas de Google Flights: rechaza", async () => {
    const { env, llamadas, deps } = montar();
    const m = mensaje("remitente@example.com", "hola", "Esto es publicidad cualquiera.");
    await recibirCorreo(m, env, ahora, deps);
    expect(m.setReject).toHaveBeenCalled();
    expect(llamadas).toHaveLength(0);
  });

  it("confirmación de reenvío de Gmail: va al titular y no guarda nada", async () => {
    const { env, llamadas, enviar, deps } = montar();
    delete env.VUELOS_REMITENTE_AVISOS;
    const m = mensaje("forwarding-noreply@google.com", "Confirmación de reenvío", "Código 123456");
    await recibirCorreo(m, env, ahora, deps);
    expect(m.setReject).not.toHaveBeenCalled();
    expect(llamadas).toHaveLength(0);
    expect(enviar).toHaveBeenCalledTimes(1);
    const [chat, texto] = enviar.mock.calls[0] as unknown as [string, string];
    expect(chat).toBe("titular");
    expect(texto).toContain("Confirmación de reenvío");
    expect(texto).toContain("123456");
  });

  it("aviso parecido a Google Flights que no se lee: avisa al titular solo con el asunto", async () => {
    const { env, llamadas, enviar, deps } = montar();
    const cuerpo = "Viajes de 1 semana en diciembre\nDirectos\nformato nuevo e ilegible SECRETO-CUERPO";
    const m = mensaje("remitente@example.com", "Precios a Tokio", cuerpo);
    await recibirCorreo(m, env, ahora, deps);
    expect(llamadas).toHaveLength(0);
    expect(m.setReject).not.toHaveBeenCalled();
    expect(enviar).toHaveBeenCalledTimes(1);
    const [chat, texto] = enviar.mock.calls[0] as unknown as [string, string];
    expect(chat).toBe("titular");
    expect(texto).toBe("No he podido leer un aviso de Google Flights (asunto: Precios a Tokio). Revisa el formato.");
    expect(texto).not.toContain("SECRETO-CUERPO");
  });

  it("recorta el reenvío de Gmail a 3500 caracteres conservando el inicio", async () => {
    const { env, enviar, deps } = montar();
    const m = mensaje("forwarding-noreply@google.com", "Confirmación", "Código 123456 " + "x".repeat(6000));
    await recibirCorreo(m, env, ahora, deps);
    const texto = (enviar.mock.calls[0] as unknown as [string, string])[1];
    expect(texto.length).toBeLessThanOrEqual(3500);
    expect(texto).toContain("123456");
  });

  it("si falla la base de datos avisa al titular, registra solo el nombre y no lanza", async () => {
    const { env, enviar, deps } = montar();
    env.DB = {
      prepare() {
        throw new TypeError("detalle SECRETO-ERROR");
      },
    } as unknown as VuelosEnv["DB"];
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const m = mensaje("remitente@example.com", "Vuelos a Tokio", muestra);
    await expect(recibirCorreo(m, env, ahora, deps)).resolves.toBeUndefined();
    expect(enviar).toHaveBeenCalledWith("titular", "Error al leer un aviso de Google Flights (asunto: Vuelos a Tokio).");
    expect(log).toHaveBeenCalledWith("[vuelos] error leyendo aviso", "TypeError");
    expect(JSON.stringify(log.mock.calls)).not.toContain("SECRETO-ERROR");
    log.mockRestore();
  });
});
