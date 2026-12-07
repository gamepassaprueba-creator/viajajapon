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
  pago_codigo: null,
  instrucciones: null,
  codigo: null,
  telegram_chat: null,
  justificante_msg_id: null,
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
    const m1 = await db.anadirMensajeCliente(d, a.id, "texto", "uno");
    const m2 = await db.guardarMensajeEquipo(d, a.id, "texto", "dos");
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
    const vieja = await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:00:00.000Z", creado: "2026-10-01T00:00:00.000Z", actualizado: "2026-10-01T00:00:00.000Z" }));
    await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:55:00.000Z" }));
    await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:00:00.000Z", avisado_espera: 1 }));
    await db.crearSolicitud(d, base({ esperando_desde: "2026-12-02T09:00:00.000Z", estado: "entregada" }));
    const esperando = await db.solicitudesEsperando(d, "2026-12-02T09:45:00.000Z");
    expect(esperando.map((s) => s.id)).toEqual([vieja.id]);
    expect(await db.contarSolicitudesIp(d, "h", "2026-12-02T09:30:00.000Z")).toBe(3);
    expect(await db.contarSolicitudesIp(d, "h", "2026-12-02T10:30:00.000Z")).toBe(0);
    await db.anadirMensajeCliente(d, vieja.id, "texto", "x");
    await db.crearBorrador(d, { solicitud_id: vieja.id, tipo: "respuesta", paso: "p", datos: "{}", pregunta_msg_id: 1, vista_msg_id: null, estado: "abierto" });
    expect(await db.purgar(d, "2026-11-01T00:00:00.000Z")).toBe(1);
    expect(await db.solicitudPorId(d, vieja.id)).toBeNull();
    expect(await db.mensajesDesde(d, vieja.id, 0)).toEqual([]);
    expect(await db.borradorPorPregunta(d, 1)).toBeNull();
  });

  it("purgar nunca borra un caso con dinero o asistencia pendiente", async () => {
    const d = d1Falsa();
    const viejo = { creado: "2026-10-01T00:00:00.000Z", actualizado: "2026-10-01T00:00:00.000Z" };
    const pagada = await db.crearSolicitud(d, base({ ...viejo, estado: "pagada" }));
    const incidencia = await db.crearSolicitud(d, base({ ...viejo, estado: "incidencia" }));
    // Justificante subido y el código nunca entregado (p. ej. «No me llega» y vuelta a ofertada): se queda.
    const conJustificante = await db.crearSolicitud(d, base({ ...viejo, estado: "ofertada" }));
    await db.anadirMensajeCliente(d, conJustificante.id, "justificante", "justificante", viejo.creado);
    // Terminadas de verdad: se borran a los 30 días.
    const entregada = await db.crearSolicitud(d, base({ ...viejo, estado: "entregada", codigo: "ABC" }));
    const sinPlazas = await db.crearSolicitud(d, base({ ...viejo, estado: "sin_plazas" }));
    expect(await db.purgar(d, "2026-11-01T00:00:00.000Z")).toBe(2);
    for (const s of [pagada, incidencia, conJustificante]) expect(await db.solicitudPorId(d, s.id)).not.toBeNull();
    for (const s of [entregada, sinPlazas]) expect(await db.solicitudPorId(d, s.id)).toBeNull();
    expect((await db.mensajesDesde(d, conJustificante.id, 0)).length).toBe(1);
  });
  it("transiciones condicionales: solo una cambia la fila", async () => {
    const d = d1Falsa();
    const a = await db.crearSolicitud(d, base({ avisado_espera: 1, esperando_desde: "2026-12-02T10:00:00.000Z" }));
    expect(await db.cambiarEstadoSolicitud(d, a.id, ["nueva", "ofertada"], "sin_plazas", { avisado_espera: 0, esperando_desde: null })).toBe(true);
    expect(await db.cambiarEstadoSolicitud(d, a.id, ["nueva", "ofertada"], "sin_plazas")).toBe(false);
    expect(await db.solicitudPorId(d, a.id)).toMatchObject({ estado: "sin_plazas", avisado_espera: 0, esperando_desde: null });
    await expect(db.cambiarEstadoSolicitud(d, a.id, ["sin_plazas"], "nueva", { token: "x" } as never)).rejects.toThrow("no editable");

    const fila = { solicitud_id: a.id, paso: "vista", datos: "{}", pregunta_msg_id: null, vista_msg_id: 5, estado: "vista" };
    const b = await db.crearBorrador(d, { ...fila, tipo: "oferta" });
    const r = await db.crearBorrador(d, { ...fila, tipo: "respuesta" });
    expect((await db.borradorPorId(d, b.id))!.tipo).toBe("oferta");
    expect(await db.cambiarEstadoBorrador(d, b.id, "vista", "enviado")).toBe(true);
    expect(await db.cambiarEstadoBorrador(d, b.id, "vista", "enviado")).toBe(false);
    const c = await db.crearBorrador(d, { ...fila, tipo: "oferta", estado: "abierto" });
    expect(await db.descartarBorradores(d, a.id, "oferta")).toBe(1); // la enviada no se toca
    expect((await db.borradorPorId(d, c.id))!.estado).toBe("descartado");
    expect((await db.borradorPorId(d, b.id))!.estado).toBe("enviado");
    expect((await db.borradorPorId(d, r.id))!.estado).toBe("vista");
  });

  it("ultimoMensajeEquipo: el más reciente del equipo, o el anterior a un id", async () => {
    const d = d1Falsa();
    const a = await db.crearSolicitud(d, base());
    const m1 = await db.guardarMensajeEquipo(d, a.id, "texto", "uno");
    await db.anadirMensajeCliente(d, a.id, "texto", "pregunta");
    const m2 = await db.guardarMensajeEquipo(d, a.id, "texto", "dos");
    expect((await db.ultimoMensajeEquipo(d, a.id))!.id).toBe(m2.id);
    expect((await db.ultimoMensajeEquipo(d, a.id, m2.id))!.id).toBe(m1.id);
    expect(await db.ultimoMensajeEquipo(d, a.id, m1.id)).toBeNull();
  });
});
