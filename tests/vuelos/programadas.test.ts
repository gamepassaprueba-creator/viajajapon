import { describe, expect, it } from "vitest";
import * as db from "@/lib/vuelos/db";
import { TEXTOS_CLIENTE, textoEsperaGrupo, textoEsperaTitular } from "@/lib/vuelos/plantillas";
import { purgarViejas, revisarEsperas } from "@/lib/vuelos/programadas";
import type { Deps } from "@/lib/vuelos/servicio";
import type { Telegram } from "@/lib/vuelos/telegram";
import type { SolicitudFila } from "@/lib/vuelos/tipos";
import { d1Falsa } from "./d1-falsa";

const GRUPO = "grupo-colab";
const TITULAR = "titular";

function montar() {
  const base = d1Falsa();
  const enviados: { chat: string; texto: string; botones?: unknown }[] = [];
  let id = 500;
  const tg = {
    enviar: async (chat: string, texto: string, botones?: unknown) => {
      enviados.push({ chat, texto, ...(botones ? { botones } : {}) });
      return ++id;
    },
  } as unknown as Telegram;
  const deps: Deps = {
    db: base,
    tg,
    env: { DB: base, TELEGRAM_CHAT_ID: TITULAR, TELEGRAM_CHAT_ID_COLABORADOR: GRUPO, TELEGRAM_WEBHOOK_SECRET: "s" },
    ahora: () => new Date(0),
  };
  return { deps, enviados };
}

const fila = (p: Partial<SolicitudFila> = {}): Omit<SolicitudFila, "id"> => ({
  token: `t${Math.random()}`,
  aviso_id: null,
  ida: "2027-03-10",
  vuelta: "2027-03-24",
  personas: 2,
  nombre: "Laura",
  precio_iberia: 846,
  estado: "nueva",
  oferta_pp: null,
  oferta_total: null,
  pago_codigo: null,
  instrucciones: null,
  codigo: null,
  telegram_chat: "cliente-tg",
  justificante_msg_id: null,
  ip_hash: "h",
  avisado_espera: 0,
  esperando_desde: "2026-12-07T08:44:00.000Z", // 9:44 en Madrid
  creado: "2026-12-07T08:44:00.000Z",
  actualizado: "2026-12-07T08:44:00.000Z",
  ...p,
});

const a = (iso: string) => new Date(iso);

describe("revisarEsperas", () => {
  it("a los 15 min avisa una vez al cliente, al titular y al grupo (este sin nombre)", async () => {
    const { deps, enviados } = montar();
    const s = await db.crearSolicitud(deps.db, fila());
    await revisarEsperas(deps, a("2026-12-07T09:00:00Z")); // 10:00

    expect(enviados.map((e) => e.chat).sort()).toEqual(["cliente-tg", GRUPO, TITULAR].sort());
    expect(enviados.find((e) => e.chat === "cliente-tg")!.texto).toBe(TEXTOS_CLIENTE.mirando);
    expect(enviados.find((e) => e.chat === TITULAR)!.texto).toBe(textoEsperaTitular(s));
    const g = enviados.find((e) => e.chat === GRUPO)!.texto;
    expect(g).toBe(textoEsperaGrupo(s));
    expect(g).not.toContain("Laura");
    expect(g).not.toContain("cliente-tg");

    const despues = (await db.solicitudPorId(deps.db, s.id))!;
    expect(despues.avisado_espera).toBe(1);
    const chat = await db.mensajesDesde(deps.db, s.id, 0);
    expect(chat.at(-1)).toMatchObject({ de: "equipo", texto: TEXTOS_CLIENTE.mirando });

    enviados.length = 0;
    await revisarEsperas(deps, a("2026-12-07T09:05:00Z"));
    expect(enviados).toEqual([]);
  });

  it("antes de los 15 min no avisa", async () => {
    const { deps, enviados } = montar();
    await db.crearSolicitud(deps.db, fila());
    await revisarEsperas(deps, a("2026-12-07T08:58:00Z")); // 9:58
    expect(enviados).toEqual([]);
  });

  it("de madrugada no avisa; cuenta desde la apertura (Foco 5)", async () => {
    const { deps, enviados } = montar();
    await db.crearSolicitud(deps.db, fila({ esperando_desde: "2026-12-07T00:50:00.000Z" })); // 1:50
    await revisarEsperas(deps, a("2026-12-07T01:00:00Z")); // 2:00
    expect(enviados).toEqual([]);
    await revisarEsperas(deps, a("2026-12-07T08:14:00Z")); // 9:14
    expect(enviados).toEqual([]);
    await revisarEsperas(deps, a("2026-12-07T08:16:00Z")); // 9:16
    expect(enviados).toHaveLength(3);
  });

  it("«pagada» cuenta igual desde esperando_desde, con el texto del pago", async () => {
    const { deps, enviados } = montar();
    await db.crearSolicitud(deps.db, fila({ estado: "pagada", esperando_desde: "2026-12-07T10:00:00.000Z" }));
    await revisarEsperas(deps, a("2026-12-07T10:10:00Z"));
    expect(enviados).toEqual([]);
    await revisarEsperas(deps, a("2026-12-07T10:15:00Z"));
    expect(enviados.find((e) => e.chat === "cliente-tg")!.texto).toBe(TEXTOS_CLIENTE.mirandoPago);
    // El recordatorio al grupo lleva otra vez los botones del pago: nadie tiene que buscar la foto.
    const alGrupo = enviados.find((e) => e.chat === GRUPO)!;
    expect(alGrupo.texto).toContain("Pago pendiente de comprobar (concepto VJ-");
    expect(alGrupo.botones).toEqual([
      [
        { texto: "Ingreso comprobado", dato: expect.stringMatching(/^pagook:\d+$/) },
        { texto: "No me llega", dato: expect.stringMatching(/^nollega:\d+$/) },
      ],
    ]);
  });

  it("una incidencia sin respuesta también avisa a los 15 minutos", async () => {
    const { deps, enviados } = montar();
    await db.crearSolicitud(deps.db, fila({ estado: "incidencia", esperando_desde: "2026-12-07T10:00:00.000Z" }));
    await revisarEsperas(deps, a("2026-12-07T10:15:00Z"));
    expect(enviados.map((e) => e.chat).sort()).toEqual(["cliente-tg", GRUPO, TITULAR].sort());
    expect(enviados.find((e) => e.chat === GRUPO)!.botones).toBeUndefined();
    expect(enviados.find((e) => e.chat === "cliente-tg")!.texto).toBe(TEXTOS_CLIENTE.incidencia);
  });

  it("no avisa en estados que no esperan al equipo", async () => {
    const { deps, enviados } = montar();
    await db.crearSolicitud(deps.db, fila({ estado: "ofertada" }));
    await db.crearSolicitud(deps.db, fila({ estado: "entregada" }));
    await revisarEsperas(deps, a("2026-12-07T12:00:00Z"));
    expect(enviados).toEqual([]);
  });

  it("si un envío falla, sigue con los demás y no repite", async () => {
    const { deps, enviados } = montar();
    const tg = deps.tg as unknown as { enviar: (c: string, t: string) => Promise<number | null> };
    const original = tg.enviar;
    tg.enviar = async (c, t) => (c === TITULAR ? null : original(c, t));
    await db.crearSolicitud(deps.db, fila());
    await db.crearSolicitud(deps.db, fila());
    await revisarEsperas(deps, a("2026-12-07T09:00:00Z"));
    expect(enviados.filter((e) => e.chat === GRUPO)).toHaveLength(2);
    enviados.length = 0;
    await revisarEsperas(deps, a("2026-12-07T09:10:00Z"));
    expect(enviados).toEqual([]);
  });
});

describe("purgarViejas", () => {
  it("borra lo que lleva más de 30 días sin actividad, con mensajes y borradores", async () => {
    const { deps } = montar();
    const vieja = await db.crearSolicitud(
      deps.db,
      fila({ creado: "2026-10-01T00:00:00.000Z", actualizado: "2026-11-01T00:00:00.000Z" }),
    );
    const activa = await db.crearSolicitud(
      deps.db,
      fila({ creado: "2026-10-01T00:00:00.000Z", actualizado: "2026-11-20T00:00:00.000Z" }),
    );
    await db.anadirMensajeCliente(deps.db, vieja.id, "texto", "hola", "2026-11-01T00:00:00.000Z");
    expect(await purgarViejas(deps, a("2026-12-07T09:00:00Z"))).toBe(1);
    expect(await db.solicitudPorId(deps.db, vieja.id)).toBeNull();
    expect(await db.mensajesDesde(deps.db, vieja.id, 0)).toEqual([]);
    expect(await db.solicitudPorId(deps.db, activa.id)).not.toBeNull();
  });
});
