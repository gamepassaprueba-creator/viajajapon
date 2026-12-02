import { describe, expect, it } from "vitest";
import * as db from "@/lib/vuelos/db";
import type { SolicitudFila } from "@/lib/vuelos/tipos";
import { d1Falsa } from "./d1-falsa";

const base = (p: Partial<SolicitudFila> = {}): Omit<SolicitudFila, "id"> => ({
  token: `t${Math.random()}`,
  aviso_id: null,
  ida: "2027-05-01",
  vuelta: "2027-05-15",
  personas: 2,
  nombre: "Laura",
  precio_iberia: null,
  estado: "nueva",
  oferta_pp: null,
  oferta_total: null,
  instrucciones: null,
  codigo: null,
  telegram_chat: null,
  ip_hash: "h",
  avisado_espera: 0,
  esperando_desde: null,
  creado: "2026-12-02T10:00:00.000Z",
  actualizado: "2026-12-02T10:00:00.000Z",
  ...p,
});

describe("db", () => {
  it("crea y busca solicitudes por id, token y chat de Telegram (la más reciente)", async () => {
    const d = d1Falsa();
    const a = await db.crearSolicitud(d, base({ telegram_chat: "7" }));
    const b = await db.crearSolicitud(d, base({ telegram_chat: "7" }));
    expect(b.id).toBeGreaterThan(a.id);
    expect((await db.solicitudPorToken(d, a.token))!.id).toBe(a.id);
    expect((await db.solicitudPorId(d, b.id))!.token).toBe(b.token);
    expect((await db.solicitudPorTelegram(d, "7"))!.id).toBe(b.id);
    expect(await db.solicitudPorToken(d, "nada")).toBeNull();
    expect(await db.solicitudPorTelegram(d, "8")).toBeNull();
  });

  it("actualizarSolicitud solo toca columnas permitidas", async () => {
    const d = d1Falsa();
    const a = await db.crearSolicitud(d, base());
    await db.actualizarSolicitud(d, a.id, { estado: "ofertada", oferta_pp: 803.5 });
    const s = (await db.solicitudPorId(d, a.id))!;
    expect(s).toMatchObject({ estado: "ofertada", oferta_pp: 803.5, token: a.token });
    await expect(db.actualizarSolicitud(d, a.id, { token: "x" } as never)).rejects.toThrow();
  });

  it("mensajesDesde devuelve solo los posteriores, en orden", async () => {
    const d = d1Falsa();
    const a = await db.crearSolicitud(d, base());
    const m1 = await db.anadirMensaje(d, a.id, "cliente", "texto", "uno");
    const m2 = await db.anadirMensaje(d, a.id, "equipo", "texto", "dos");
    expect((await db.mensajesDesde(d, a.id, 0)).map((m) => m.texto)).toEqual(["uno", "dos"]);
    expect((await db.mensajesDesde(d, a.id, m1.id)).map((m) => m.texto)).toEqual(["dos"]);
    expect(await db.mensajesDesde(d, a.id, m2.id)).toEqual([]);
  });

  it("borradores: por pregunta, por vista y actualización", async () => {
    const d = d1Falsa();
    const a = await db.crearSolicitud(d, base());
    const b = await db.crearBorrador(d, { solicitud_id: a.id, tipo: "oferta", paso: "precio", datos: "{}", pregunta_msg_id: 11, vista_msg_id: null, estado: "abierto" });
    expect((await db.borradorPorPregunta(d, 11))!.id).toBe(b.id);
    expect(await db.borradorPorVista(d, 22)).toBeNull();
    await db.actualizarBorrador(d, b.id, { vista_msg_id: 22, estado: "vista", datos: '{"x":1}' });
    expect(await db.borradorPorVista(d, 22)).toMatchObject({ id: b.id, estado: "vista", datos: '{"x":1}' });
  });

  it("solicitudesEsperando, contarSolicitudesIp y purgar", async () => {
    const d = d1Falsa();
    const vieja = await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:00:00.000Z", creado: "2026-10-01T00:00:00.000Z" }));
    await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:55:00.000Z" }));
    await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:00:00.000Z", avisado_espera: 1 }));
    await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:00:00.000Z", estado: "entregada" }));
    const esperando = await db.solicitudesEsperando(d, "2026-12-02T09:45:00.000Z");
    expect(esperando.map((s) => s.id)).toEqual([vieja.id]);
    expect(await db.contarSolicitudesIp(d, "h", "2026-12-02T09:30:00.000Z")).toBe(3);
    expect(await db.contarSolicitudesIp(d, "h", "2026-12-02T10:30:00.000Z")).toBe(0);
    await db.anadirMensaje(d, vieja.id, "cliente", "texto", "x");
    await db.crearBorrador(d, { solicitud_id: vieja.id, tipo: "respuesta", paso: "p", datos: "{}", pregunta_msg_id: 1, vista_msg_id: null, estado: "abierto" });
    expect(await db.purgar(d, "2026-11-01T00:00:00.000Z")).toBe(1);
    expect(await db.solicitudPorId(d, vieja.id)).toBeNull();
    expect(await db.mensajesDesde(d, vieja.id, 0)).toEqual([]);
    expect(await db.borradorPorPregunta(d, 1)).toBeNull();
  });
});
