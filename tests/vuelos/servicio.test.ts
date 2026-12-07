import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ErrorVuelos,
  enviarAlCliente,
  hashIp,
  justificanteDeCliente,
  mensajeDeCliente,
  nuevaSolicitud,
  respuestaChat,
  type Deps,
} from "@/lib/vuelos/servicio";
import * as db from "@/lib/vuelos/db";
import {
  botonesPago,
  codigoCliente,
  ofertaCliente,
  TEXTOS_CLIENTE,
  textoPagoGrupo,
  textoPagoSinFotoGrupo,
  textoPreguntaGrupo,
  textoSolicitudGrupo,
} from "@/lib/vuelos/plantillas";
import type { Telegram } from "@/lib/vuelos/telegram";
import type { SolicitudFila } from "@/lib/vuelos/tipos";
import { d1Falsa } from "./d1-falsa";

const AHORA = new Date("2026-12-02T10:00:00Z");
const GRUPO = "grupo-colab";

function montar() {
  const base = d1Falsa();
  let nextId = 100;
  const llamadas: { metodo: string; args: unknown[] }[] = [];
  const respuestas: { ok: boolean } = { ok: true };
  const reg = (metodo: string) => async (...args: unknown[]) => {
    llamadas.push({ metodo, args });
    return respuestas.ok ? ++nextId : null;
  };
  const tg: Telegram = {
    enviar: reg("enviar") as Telegram["enviar"],
    responderA: reg("responderA") as Telegram["responderA"],
    foto: reg("foto") as Telegram["foto"],
    editarBotones: (async (...args: unknown[]) => {
      llamadas.push({ metodo: "editarBotones", args });
      return true;
    }) as Telegram["editarBotones"],
    contestarBoton: (async () => true) as Telegram["contestarBoton"],
    borrar: (async (...args: unknown[]) => {
      llamadas.push({ metodo: "borrar", args });
      return true;
    }) as Telegram["borrar"],
  };
  const deps: Deps = {
    db: base,
    tg,
    env: { DB: base, TELEGRAM_CHAT_ID: "titular", TELEGRAM_CHAT_ID_COLABORADOR: GRUPO, TELEGRAM_WEBHOOK_SECRET: "sec" },
    ahora: () => AHORA,
  };
  return { deps, llamadas, respuestas };
}

async function conAviso(deps: Deps, p: Partial<{ ida: string; vuelta: string; precio: number; visto: string; visto_en: string }> = {}) {
  const a = { ida: "2027-03-10", vuelta: "2027-03-24", precio: 846, visto: "2026-12-01", ...p };
  const vistoEn = a.visto_en ?? `${a.visto}T09:00:00.000Z`;
  await deps.db
    .prepare("INSERT OR IGNORE INTO avisos (origen, destino, ida, vuelta, noches, precio, visto, visto_en, creado) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind("Madrid", "Tokio", a.ida, a.vuelta, 14, a.precio, a.visto, vistoEn, "2026-12-01T10:00:00Z")
    .run();
  const fila = await deps.db
    .prepare("SELECT id FROM avisos WHERE ida = ? AND vuelta = ? AND visto_en = ?")
    .bind(a.ida, a.vuelta, vistoEn)
    .first<{ id: number }>();
  return fila!.id;
}

const DATOS = { personas: 2, nombre: "Laura", ipHash: "ip1" };

async function crear(deps: Deps, extra: Partial<Parameters<typeof nuevaSolicitud>[1]> = {}) {
  const avisoId = await conAviso(deps);
  const { token } = await nuevaSolicitud(deps, { ...DATOS, avisoId, ...extra });
  return (await db.solicitudPorToken(deps.db, token))!;
}

async function enEstado(deps: Deps, s: SolicitudFila, estado: string, extra: Record<string, unknown> = {}) {
  await db.actualizarSolicitud(deps.db, s.id, { estado, ...extra });
  return (await db.solicitudPorId(deps.db, s.id))!;
}

describe("nuevaSolicitud", () => {
  let m: ReturnType<typeof montar>;
  beforeEach(() => {
    m = montar();
  });

  it("con avisoId crea la fila nueva, copia el precio y avisa al grupo con los botones", async () => {
    const s = await crear(m.deps);
    expect(s.estado).toBe("nueva");
    expect(s.precio_iberia).toBe(846);
    expect(s.ida).toBe("2027-03-10");
    expect(s.aviso_id).not.toBeNull();
    expect(s.ip_hash).toBe("ip1");
    const envio = m.llamadas.find((l) => l.metodo === "enviar")!;
    expect(envio.args[0]).toBe(GRUPO);
    expect(envio.args[1]).toBe(textoSolicitudGrupo(s, "2026-12-01T09:00:00.000Z"));
    expect(envio.args[2]).toEqual([
      [
        { texto: "Hacer oferta", dato: `oferta:${s.id}` },
        { texto: "No hay plazas", dato: `sinplazas:${s.id}` },
      ],
    ]);
  });

  it("el mensaje del grupo no lleva el nombre ni el chat del cliente", async () => {
    const s = await crear(m.deps);
    const envio = m.llamadas.find((l) => l.metodo === "enviar")!;
    expect(String(envio.args[1])).not.toContain("Laura");
    expect(JSON.stringify(envio.args)).not.toContain("ip1");
    expect(s.telegram_chat).toBeNull();
  });

  it("guarda el «recibido» como mensaje del equipo", async () => {
    const s = await crear(m.deps);
    const msgs = await db.mensajesDesde(m.deps.db, s.id, 0);
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatchObject({ de: "equipo", tipo: "texto", texto: TEXTOS_CLIENTE.recibido(s) });
  });

  it("el token es base64url de 43 caracteres y no se repite", async () => {
    const a = await crear(m.deps);
    const b = await crear(m.deps, { ipHash: "ip2" });
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.token).not.toBe(b.token);
  });

  it("un aviso caducado o inexistente da «caducado»", async () => {
    const viejo = await conAviso(m.deps, { visto: "2026-11-20", ida: "2027-04-01", vuelta: "2027-04-10" });
    await expect(nuevaSolicitud(m.deps, { ...DATOS, avisoId: viejo })).rejects.toMatchObject({ codigo: "caducado" });
    await expect(nuevaSolicitud(m.deps, { ...DATOS, avisoId: 9999 })).rejects.toMatchObject({ codigo: "caducado" });
    expect(m.llamadas).toHaveLength(0);
  });

  it("si el aviso pedido fue sustituido por otro más nuevo con las mismas fechas, usa el vigente", async () => {
    const viejo = await conAviso(m.deps, { visto: "2026-11-30", precio: 900 });
    const nuevo = await conAviso(m.deps, { visto: "2026-12-01", precio: 846 });
    const { token } = await nuevaSolicitud(m.deps, { ...DATOS, avisoId: viejo });
    const s = (await db.solicitudPorToken(m.deps.db, token))!;
    expect(s.aviso_id).toBe(nuevo);
    expect(s.precio_iberia).toBe(846);
    expect(String(m.llamadas[0].args[1])).toContain("(1 dic, 10:00)");
  });

  it("un aviso de otra ruta con las mismas fechas no lo sustituye", async () => {
    const viejo = await conAviso(m.deps, { visto: "2026-11-20", ida: "2027-04-01", vuelta: "2027-04-10" });
    await m.deps.db
      .prepare("INSERT INTO avisos (origen, destino, ida, vuelta, noches, precio, visto, visto_en, creado) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind("Barcelona", "Tokio", "2027-04-01", "2027-04-10", 9, 846, "2026-12-01", "2026-12-01T09:00:00.000Z", "2026-12-01T10:00:00Z")
      .run();
    await expect(nuevaSolicitud(m.deps, { ...DATOS, avisoId: viejo })).rejects.toMatchObject({ codigo: "caducado" });
  });

  it("un nombre que haría bloquear el «recibido» se rechaza sin crear nada", async () => {
    await expect(
      nuevaSolicitud(m.deps, { ...DATOS, nombre: "Porciento", ida: "2027-05-01", vuelta: "2027-05-15" }),
    ).rejects.toMatchObject({ codigo: "datos" });
    expect(await db.solicitudPorId(m.deps.db, 1)).toBeNull();
    expect(m.llamadas).toHaveLength(0);
  });

  it("otras fechas: sin precio ni visto, y valida las fechas", async () => {
    const { token } = await nuevaSolicitud(m.deps, { ...DATOS, ida: "2027-05-01", vuelta: "2027-05-15" });
    const s = (await db.solicitudPorToken(m.deps.db, token))!;
    expect(s.precio_iberia).toBeNull();
    expect(s.aviso_id).toBeNull();
    expect(String(m.llamadas[0].args[1])).not.toContain("Iberia visto");
    const mal = [
      { ida: "2026-12-02", vuelta: "2026-12-20" }, // ida = hoy
      { ida: "2027-05-10", vuelta: "2027-05-10" }, // vuelta = ida
      { ida: "2027-05-10", vuelta: "2027-05-01" },
      { ida: "2027-12-03", vuelta: "2027-12-20" }, // más de 365 días
      { ida: "mañana", vuelta: "2027-12-20" },
      { ida: "2027-02-30", vuelta: "2027-03-10" },
    ];
    for (const f of mal) await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f })).rejects.toMatchObject({ codigo: "datos" });
    await expect(nuevaSolicitud(m.deps, { ...DATOS, ida: "2027-12-02", vuelta: "2027-12-20" })).resolves.toBeTruthy();
  });

  it("valida personas y nombre", async () => {
    const f = { ida: "2027-05-01", vuelta: "2027-05-15" };
    for (const personas of [0, 10, 1.5, Number.NaN]) {
      await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f, personas })).rejects.toMatchObject({ codigo: "datos" });
    }
    for (const nombre of ["A", "", "Ana123", "x".repeat(41), "Ana <b>", "a@b.com"]) {
      await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f, nombre })).rejects.toMatchObject({ codigo: "datos" });
    }
    await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f, nombre: "  María-José O'Neil " })).resolves.toBeTruthy();
    const s = await db.solicitudPorId(m.deps.db, 1);
    expect(s!.nombre).toBe("María-José O'Neil");
  });

  it("la sexta solicitud de la misma IP en una hora da «limite»", async () => {
    const f = { ida: "2027-05-01", vuelta: "2027-05-15" };
    for (let i = 0; i < 5; i++) await nuevaSolicitud(m.deps, { ...DATOS, ...f, personas: i + 1 });
    await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f, personas: 6 })).rejects.toMatchObject({ codigo: "limite" });
    await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f, ipHash: "otra" })).resolves.toBeTruthy();
  });

  it("la misma petición repetida (doble clic, recarga) devuelve el mismo chat y no avisa otra vez al grupo", async () => {
    const f = { ida: "2027-05-01", vuelta: "2027-05-15" };
    const a = await nuevaSolicitud(m.deps, { ...DATOS, ...f });
    const b = await nuevaSolicitud(m.deps, { ...DATOS, ...f });
    expect(b.token).toBe(a.token);
    expect(m.llamadas.filter((l) => l.metodo === "enviar")).toHaveLength(1);
    // Otra IP, otras personas o una solicitud ya pagada sí cuentan como nuevas.
    expect((await nuevaSolicitud(m.deps, { ...DATOS, ...f, ipHash: "otra" })).token).not.toBe(a.token);
    expect((await nuevaSolicitud(m.deps, { ...DATOS, ...f, personas: 3 })).token).not.toBe(a.token);
    await m.deps.db.prepare("UPDATE solicitudes SET estado = 'pagada' WHERE token = ?").bind(a.token).run();
    expect((await nuevaSolicitud(m.deps, { ...DATOS, ...f })).token).not.toBe(a.token);
  });

  it("las solicitudes de hace más de una hora no cuentan", async () => {
    const f = { ida: "2027-05-01", vuelta: "2027-05-15" };
    for (let i = 0; i < 5; i++) await nuevaSolicitud(m.deps, { ...DATOS, ...f, personas: i + 1 });
    await m.deps.db.prepare("UPDATE solicitudes SET creado = ?").bind("2026-12-02T08:59:00.000Z").run();
    await expect(nuevaSolicitud(m.deps, { ...DATOS, ...f, personas: 6 })).resolves.toBeTruthy();
  });

  it("si Telegram falla, la solicitud se queda y devuelve el token", async () => {
    m.respuestas.ok = false;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { token } = await nuevaSolicitud(m.deps, { ...DATOS, ida: "2027-05-01", vuelta: "2027-05-15" });
    expect(await db.solicitudPorToken(m.deps.db, token)).not.toBeNull();
    expect(spy).toHaveBeenCalledWith("[vuelos] telegram", expect.any(String));
    expect(JSON.stringify(spy.mock.calls)).not.toContain("Laura");
    spy.mockRestore();
  });
});

describe("mensajeDeCliente", () => {
  it("guarda el original, manda al grupo el texto limpio y crea el borrador", async () => {
    const m = montar();
    const s = await crear(m.deps);
    m.llamadas.length = 0;
    const texto = "Soy Laura, mi móvil es 612 345 678, ¿hay maleta?";
    await mensajeDeCliente(m.deps, s, texto);
    const msgs = await db.mensajesDesde(m.deps.db, s.id, 0);
    const mio = msgs.find((x) => x.de === "cliente")!;
    expect(mio).toMatchObject({ tipo: "texto", texto });
    const envio = m.llamadas[0];
    expect(envio.args[0]).toBe(GRUPO);
    expect(envio.args[1]).toBe(textoPreguntaGrupo(s, texto));
    expect(String(envio.args[1])).not.toContain("612");
    expect(String(envio.args[1])).not.toContain("Laura");
    const b = await db.borradorPorPregunta(m.deps.db, 102);
    expect(b).toMatchObject({ solicitud_id: s.id, tipo: "respuesta", paso: "pregunta", estado: "abierto", datos: "{}" });
  });

  it("rechaza texto vacío, de más de 1000 caracteres y «sin plazas»", async () => {
    const m = montar();
    let s = await crear(m.deps);
    await expect(mensajeDeCliente(m.deps, s, "   ")).rejects.toMatchObject({ codigo: "datos" });
    await expect(mensajeDeCliente(m.deps, s, "a".repeat(1001))).rejects.toMatchObject({ codigo: "datos" });
    await expect(mensajeDeCliente(m.deps, s, "a".repeat(1000))).resolves.toBeUndefined();
    s = await enEstado(m.deps, s, "sin_plazas");
    await expect(mensajeDeCliente(m.deps, s, "hola")).rejects.toMatchObject({ codigo: "estado" });
    s = await enEstado(m.deps, s, "ofertada");
    await expect(mensajeDeCliente(m.deps, s, "hola")).resolves.toBeUndefined();
  });

  it("con el código ya entregado se le sigue atendiendo, con el botón «Abrir incidencia»", async () => {
    const m = montar();
    let s = await crear(m.deps);
    for (const estado of ["entregada", "cerrada"]) {
      s = await enEstado(m.deps, s, estado);
      m.llamadas.length = 0;
      await mensajeDeCliente(m.deps, s, "El código no funciona");
      expect(m.llamadas[0].args[2]).toEqual([[{ texto: "Abrir incidencia", dato: `incidencia:${s.id}` }]]);
    }
  });

  it("en una incidencia, la pregunta vuelve a contar la espera de 15 minutos", async () => {
    const m = montar();
    let s = await enEstado(m.deps, await crear(m.deps), "incidencia", { esperando_desde: null, avisado_espera: 1 });
    await mensajeDeCliente(m.deps, s, "¿Hay novedades?");
    s = (await db.solicitudPorId(m.deps.db, s.id))!;
    expect(s).toMatchObject({ esperando_desde: AHORA.toISOString(), avisado_espera: 0 });
  });
});

describe("justificanteDeCliente", () => {
  const png = () => new Blob([new Uint8Array(1000)], { type: "image/png" });

  it("solo en estado ofertada", async () => {
    const m = montar();
    const s = await crear(m.deps);
    await expect(justificanteDeCliente(m.deps, s, png())).rejects.toMatchObject({ codigo: "estado" });
    expect(m.llamadas.filter((l) => l.metodo === "foto")).toHaveLength(0);
  });

  it("si en la BD ya no está en ofertada (dos justificantes a la vez), falla sin mandar nada", async () => {
    const m = montar();
    const s = await enEstado(m.deps, await crear(m.deps), "ofertada");
    await db.actualizarSolicitud(m.deps.db, s.id, { estado: "pagada" }); // otro justificante ganó
    const antes = m.llamadas.length;
    await expect(justificanteDeCliente(m.deps, s, png())).rejects.toMatchObject({ codigo: "estado" });
    expect(m.llamadas.slice(antes)).toEqual([]);
    expect((await db.mensajesDesde(m.deps.db, s.id, 0)).filter((x) => x.tipo === "justificante")).toEqual([]);
  });

  it("manda solo la foto al grupo, pasa a pagada y contesta al cliente", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "ofertada");
    m.llamadas.length = 0;
    const archivo = png();
    await justificanteDeCliente(m.deps, s, archivo);
    const f = m.llamadas.find((l) => l.metodo === "foto")!;
    expect(f.args[0]).toBe(GRUPO);
    expect(f.args[1]).toBe(archivo);
    expect(f.args[2]).toBe(textoPagoGrupo(s));
    expect(f.args[3]).toEqual([
      [
        { texto: "Ingreso comprobado", dato: `pagook:${s.id}` },
        { texto: "No me llega", dato: `nollega:${s.id}` },
      ],
    ]);
    const despues = (await db.solicitudPorId(m.deps.db, s.id))!;
    expect(despues.estado).toBe("pagada");
    expect(despues.esperando_desde).toBe(AHORA.toISOString());
    expect(despues.avisado_espera).toBe(0);
    const msgs = await db.mensajesDesde(m.deps.db, s.id, 0);
    expect(msgs.find((x) => x.tipo === "justificante")).toMatchObject({ de: "cliente", texto: "justificante" });
    expect(msgs[msgs.length - 1]).toMatchObject({ de: "equipo", texto: TEXTOS_CLIENTE.pagoRecibido(s) });
  });

  it("si la confirmación al cliente falla, el pago queda registrado y no hay error", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "ofertada", { nombre: "Porciento" });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(justificanteDeCliente(m.deps, s, png())).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledWith("[vuelos] cliente", "ErrorVuelos");
    spy.mockRestore();
    expect((await db.solicitudPorId(m.deps.db, s.id))!.estado).toBe("pagada");
  });

  it("acepta un file_id de Telegram y rechaza archivos malos", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "ofertada");
    await expect(justificanteDeCliente(m.deps, s, new Blob(["x"], { type: "application/pdf" }))).rejects.toMatchObject({ codigo: "datos" });
    await expect(
      justificanteDeCliente(m.deps, s, new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" })),
    ).rejects.toMatchObject({ codigo: "datos" });
    expect((await db.solicitudPorId(m.deps.db, s.id))!.estado).toBe("ofertada");
    await expect(justificanteDeCliente(m.deps, s, "AgACAgQ-file-id")).resolves.toBeUndefined();
  });

  it("si la foto no llega al grupo, el pago no se pierde: sigue en pagada y el grupo recibe el aviso sin foto", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "ofertada");
    m.llamadas.length = 0;
    m.deps.tg.foto = (async () => null) as Telegram["foto"];
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(justificanteDeCliente(m.deps, s, png())).resolves.toBeUndefined();
    spy.mockRestore();
    expect((await db.solicitudPorId(m.deps.db, s.id))!.estado).toBe("pagada");
    const aviso = m.llamadas.find((l) => l.metodo === "enviar" && l.args[0] === GRUPO)!;
    expect(aviso.args[1]).toBe(textoPagoSinFotoGrupo(s));
    expect(aviso.args[2]).toEqual(botonesPago(s));
    // Un segundo justificante ya no entra: el pago está en curso.
    await expect(justificanteDeCliente(m.deps, s, png())).rejects.toMatchObject({ codigo: "estado" });
  });
});

describe("enviarAlCliente", () => {
  it("bloquea un texto con teléfono: no guarda ni envía nada", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "nueva", { telegram_chat: "555" });
    const antes = (await db.mensajesDesde(m.deps.db, s.id, 0)).length;
    m.llamadas.length = 0;
    const e = await enviarAlCliente(m.deps, s, { tipo: "texto", texto: "Llámame al 612 345 678" }).catch((x) => x);
    expect(e).toBeInstanceOf(ErrorVuelos);
    expect(e.codigo).toBe("filtro");
    expect(e.motivos).toContain("telefono");
    expect(m.llamadas).toHaveLength(0);
    expect(await db.mensajesDesde(m.deps.db, s.id, 0)).toHaveLength(antes);
  });

  it("bloquea ofertas con porcentaje o enlaces ajenos, y códigos con el mismo filtro", async () => {
    const m = montar();
    const s = await crear(m.deps);
    const mala = ofertaCliente(s, { porPersona: 800, pagoCodigo: 80, iban: "https://estafa.example/ya, un 15 % menos" });
    await expect(enviarAlCliente(m.deps, s, { tipo: "oferta", oferta: mala })).rejects.toMatchObject({ codigo: "filtro" });
    const cod = { codigo: "ABC123", pasos: ["Escríbeme a juan@example.com"] };
    await expect(enviarAlCliente(m.deps, s, { tipo: "codigo", codigo: cod })).rejects.toMatchObject({ codigo: "filtro" });
    expect(m.llamadas).toHaveLength(1); // solo el aviso al grupo de la solicitud
  });

  it("guarda oferta y código como JSON y manda texto plano por Telegram si hay chat", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "nueva", { telegram_chat: "555" });
    m.llamadas.length = 0;
    const oferta = ofertaCliente(s, { porPersona: 800, pagoCodigo: 80, iban: "ES00 0000 0000 0000 0000 0000" });
    await enviarAlCliente(m.deps, s, { tipo: "oferta", oferta });
    await enviarAlCliente(m.deps, s, { tipo: "codigo", codigo: codigoCliente(s, "VIAJA-1234") });
    await enviarAlCliente(m.deps, s, { tipo: "aviso", texto: TEXTOS_CLIENTE.mirando });
    const msgs = (await db.mensajesDesde(m.deps.db, s.id, 0)).slice(1);
    expect(msgs.map((x) => [x.de, x.tipo])).toEqual([
      ["equipo", "oferta"],
      ["equipo", "codigo"],
      ["equipo", "aviso"],
    ]);
    expect(JSON.parse(msgs[0].texto).porPersona).toBe(800);
    expect(JSON.parse(msgs[1].texto).codigo).toBe("VIAJA-1234");
    expect(msgs[2].texto).toBe(TEXTOS_CLIENTE.mirando);
    expect(m.llamadas.map((l) => l.args[0])).toEqual(["555", "555", "555"]);
    expect(String(m.llamadas[0].args[1])).toContain("Tu oferta");
    expect(String(m.llamadas[1].args[1])).toContain("VIAJA-1234");
  });

  it("sin telegram_chat no manda nada por Telegram", async () => {
    const m = montar();
    const s = await crear(m.deps);
    m.llamadas.length = 0;
    await enviarAlCliente(m.deps, s, { tipo: "texto", texto: "Hola, Laura." });
    expect(m.llamadas).toHaveLength(0);
  });
});

describe("respuestaChat", () => {
  it("devuelve lo del cliente y nunca ip_hash, telegram_chat ni token", async () => {
    const m = montar();
    let s = await crear(m.deps);
    s = await enEstado(m.deps, s, "nueva", { telegram_chat: "555" });
    await mensajeDeCliente(m.deps, s, "hola");
    const r = await respuestaChat(m.deps, s, 0);
    const json = JSON.stringify(r);
    for (const prohibido of ["ip1", "555", s.token, "ip_hash", "telegram_chat", "token", "solicitud_id", "borrador"]) {
      expect(json).not.toContain(prohibido);
    }
    expect(r.solicitud).toEqual({
      ida: "2027-03-10",
      vuelta: "2027-03-24",
      personas: 2,
      nombre: "Laura",
      estado: "nueva",
      precioIberia: 846,
      precioNuestro: expect.any(Number),
    });
    expect(r.mensajes.map((x) => x.de)).toEqual(["equipo", "cliente"]);
    expect(r.horario).toEqual({ abierto: true, apertura: null });
    expect((await respuestaChat(m.deps, s, r.mensajes[0].id)).mensajes).toHaveLength(1);
  });

  it("fuera de horario, el chat dice cuándo se contesta y respuestaChat lo marca cerrado", async () => {
    const m = montar();
    const deMadrugada = new Date("2026-12-02T01:00:00Z"); // 2:00 en Madrid
    m.deps.ahora = () => deMadrugada;
    const s = await crear(m.deps);
    const msgs = await db.mensajesDesde(m.deps.db, s.id, 0);
    expect(msgs.map((x) => x.texto)).toEqual([TEXTOS_CLIENTE.recibido(s), TEXTOS_CLIENTE.fueraDeHorario("hoy a las 9:00")]);
    expect((await respuestaChat(m.deps, s, 0)).horario).toEqual({ abierto: false, apertura: "hoy a las 9:00" });
  });

  it("dentro de horario no añade el aviso de horario", async () => {
    const m = montar();
    const s = await crear(m.deps);
    expect((await db.mensajesDesde(m.deps.db, s.id, 0)).map((x) => x.texto)).toEqual([TEXTOS_CLIENTE.recibido(s)]);
  });

  it("sin precio de Iberia, precioNuestro es null", async () => {
    const m = montar();
    const { token } = await nuevaSolicitud(m.deps, { ...DATOS, ida: "2027-05-01", vuelta: "2027-05-15" });
    const s = (await db.solicitudPorToken(m.deps.db, token))!;
    const r = await respuestaChat(m.deps, s, 0);
    expect(r.solicitud.precioIberia).toBeNull();
    expect(r.solicitud.precioNuestro).toBeNull();
  });
});

describe("hashIp", () => {
  it("es un SHA-256 hex que depende de la IP y del secreto, y no contiene la IP", async () => {
    const a = await hashIp("203.0.113.9", "sec");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain("203");
    expect(await hashIp("203.0.113.9", "sec")).toBe(a);
    expect(await hashIp("203.0.113.9", "otro")).not.toBe(a);
    expect(await hashIp("203.0.113.10", "sec")).not.toBe(a);
  });
});
