import { describe, expect, it, vi } from "vitest";

// El texto de devoluciones lo decide el titular con Boletox (requisito de lanzamiento); aquí uno de prueba.
const conf = vi.hoisted(() => ({ devoluciones: "Devoluciones: de prueba." as string | null }));
vi.mock("@/data/vuelos", async (original) => {
  const real = await original<typeof import("@/data/vuelos")>();
  return {
    ...real,
    get VUELOS_DEVOLUCIONES() {
      return conf.devoluciones;
    },
  };
});

import { procesarUpdate } from "@/lib/vuelos/bot";
import * as db from "@/lib/vuelos/db";
import { TEXTOS_CLIENTE } from "@/lib/vuelos/plantillas";
import type { Deps } from "@/lib/vuelos/servicio";
import type { Botones, Telegram, TelegramMensaje, TelegramUpdate } from "@/lib/vuelos/telegram";
import type { SolicitudFila } from "@/lib/vuelos/tipos";
import { atenderWebhook } from "@/lib/vuelos/webhook";
import { d1Falsa } from "./d1-falsa";

const GRUPO = "-100500";
const TITULAR = "4242";
const CLIENTE = "99887766";
const SECRETO = "secreto-de-prueba";
// 10:30 UTC = 11:30 en Madrid (diciembre); la solicitud es de las 9:00 UTC → 90 minutos.
const AHORA = new Date("2026-12-02T10:30:00Z");
const TOKEN = "Tk_".padEnd(43, "x");
const IBAN = "ES91 2100 0418 4502 0005 1332";
/** Instrucciones de una oferta anterior (solo para las filas de partida). */
const INSTR = `transferencia de 80 € a BoletoX25 PLC, IBAN ${IBAN}, concepto VJ-12`;

type Llamada = {
  metodo: string;
  chat?: string;
  texto?: string;
  botones?: Botones | null;
  responde?: number;
  forzar?: boolean;
  archivo?: unknown;
  id: number | null;
};

function montar() {
  const base = d1Falsa();
  let siguiente = 1000;
  const llamadas: Llamada[] = [];
  const contestados: string[] = [];
  const control = { borrarOk: true };
  const tg: Telegram = {
    async enviar(chat, texto, botones) {
      const id = ++siguiente;
      llamadas.push({ metodo: "enviar", chat, texto, botones, id });
      return id;
    },
    async responderA(chat, msgId, texto, forzar) {
      const id = ++siguiente;
      llamadas.push({ metodo: "responderA", chat, texto, responde: msgId, forzar, id });
      return id;
    },
    async editarBotones(chat, msgId, botones) {
      llamadas.push({ metodo: "editarBotones", chat, responde: msgId, botones, id: null });
      return true;
    },
    async foto(chat, archivo, texto, botones) {
      const id = ++siguiente;
      llamadas.push({ metodo: "foto", chat, texto, botones, archivo, id });
      return id;
    },
    async contestarBoton(cbId) {
      contestados.push(cbId);
      return true;
    },
    async borrar(chat, msgId) {
      llamadas.push({ metodo: "borrar", chat, responde: msgId, id: null });
      return control.borrarOk;
    },
  };
  const env = {
    DB: base,
    VUELOS_ACTIVO: "1",
    TELEGRAM_BOT_TOKEN: "token-de-prueba",
    TELEGRAM_CHAT_ID: TITULAR,
    TELEGRAM_CHAT_ID_COLABORADOR: GRUPO,
    TELEGRAM_WEBHOOK_SECRET: SECRETO,
    VUELOS_IBAN: IBAN,
  } as Deps["env"];
  const deps: Deps = { db: base, tg, env, ahora: () => AHORA };

  let n = 0;
  const chatDe = (chat: string, type: string) => ({ id: Number(chat), type });
  const u = {
    boton: (dato: string, chat = GRUPO, msgId = 1): TelegramUpdate => ({
      update_id: ++n,
      callback_query: { id: `cb${n}`, data: dato, message: { message_id: msgId, chat: chatDe(chat, chat.startsWith("-") ? "supergroup" : "private") } },
    }),
    respuesta: (aMsg: number, text: string, chat = GRUPO): TelegramUpdate => ({
      update_id: ++n,
      message: { message_id: 500 + ++n, chat: chatDe(chat, "supergroup"), text, reply_to_message: { message_id: aMsg } },
    }),
    privado: (extra: Partial<TelegramMensaje>, chat = CLIENTE): TelegramUpdate => ({
      update_id: ++n,
      message: { message_id: 700 + ++n, chat: chatDe(chat, "private"), ...extra },
    }),
  };
  const ir = (up: TelegramUpdate) => procesarUpdate(up, deps);
  const alGrupo = () => llamadas.filter((l) => l.chat === GRUPO);
  const alCliente = () => llamadas.filter((l) => l.chat === CLIENTE);
  const ultima = (f: (l: Llamada) => boolean) => [...llamadas].reverse().find(f);
  const ultimaPregunta = () => ultima((l) => l.metodo === "responderA")!;
  const ultimaVista = () => ultima((l) => l.metodo === "enviar" && l.chat === GRUPO && Boolean(l.botones))!;
  return { deps, llamadas, contestados, control, u, ir, alGrupo, alCliente, ultimaPregunta, ultimaVista };
}
type M = ReturnType<typeof montar>;

async function solicitud(deps: Deps, p: Partial<SolicitudFila> = {}): Promise<SolicitudFila> {
  const s: SolicitudFila = {
    id: 12,
    token: TOKEN,
    aviso_id: null,
    ida: "2026-12-06",
    vuelta: "2026-12-14",
    personas: 2,
    nombre: "Laura",
    precio_iberia: 846,
    estado: "nueva",
    oferta_pp: null,
    oferta_total: null,
    pago_codigo: null,
    instrucciones: null,
    codigo: null,
    telegram_chat: CLIENTE,
    justificante_msg_id: null,
    ip_hash: "h4shX9",
    avisado_espera: 0,
    esperando_desde: "2026-12-02T09:00:00Z",
    creado: "2026-12-02T09:00:00Z",
    actualizado: "2026-12-02T09:00:00Z",
    ...p,
  };
  const cols = Object.keys(s) as (keyof SolicitudFila)[];
  await deps.db
    .prepare(`INSERT INTO solicitudes (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
    .bind(...cols.map((c) => s[c]))
    .run();
  return s;
}

const fila = async (m: M, id = 12) => (await db.solicitudPorId(m.deps.db, id))!;
const mensajesEquipo = async (m: M, id = 12) =>
  (await db.mensajesDesde(m.deps.db, id, 0)).filter((x) => x.de !== "cliente");

/** oferta:12 → precio de iberia.com ahora → precio final → importe del código; devuelve la vista previa. */
async function hastaVista(m: M, precio = "803,5", importe = "80", iberia = "846") {
  await m.ir(m.u.boton("oferta:12"));
  await m.ir(m.u.respuesta(m.ultimaPregunta().id!, iberia));
  await m.ir(m.u.respuesta(m.ultimaPregunta().id!, precio));
  await m.ir(m.u.respuesta(m.ultimaPregunta().id!, importe));
  return m.ultimaVista();
}
const dato = (l: Llamada, i: number) => l.botones![0][i].dato;

describe("oferta desde el grupo", () => {
  it("recorrido completo: el cliente recibe una única oferta con total 1.607 €", async () => {
    const m = montar();
    await solicitud(m.deps);

    await m.ir(m.u.boton("oferta:12", GRUPO, 77));
    const p0 = m.ultimaPregunta();
    expect(p0).toMatchObject({ chat: GRUPO, responde: 77, forzar: true });
    // Siempre el precio de ahora: el del aviso va de pista, puede haber cambiado.
    expect(p0.texto).toBe("Último precio visto: 846 € por persona. Comprueba el de ahora.\nn.º 12 · precio de Iberia en iberia.com ahora, por persona en euros");

    await m.ir(m.u.respuesta(p0.id!, "846"));
    const p1 = m.ultimaPregunta();
    expect(p1.texto).toContain("n.º 12 · precio final por persona en euros");

    await m.ir(m.u.respuesta(p1.id!, "803,5"));
    const p2 = m.ultimaPregunta();
    expect(p2.texto).toContain("n.º 12 · lo que paga el cliente por el código, en total, en euros");
    expect(p2.forzar).toBe(true);

    await m.ir(m.u.respuesta(p2.id!, "80"));
    const vista = m.ultimaVista();
    expect(vista.texto).toContain("Vista previa de lo que verá el cliente:");
    expect(vista.texto).toContain("Total: 1.607 € (Iberia 1.692 €)");
    expect(vista.texto).toContain("Ahorro estimado: 85 €");
    expect(vista.texto).toContain("Código de descuento, a BoletoX25 PLC (Malta): 80 €");
    expect(vista.texto).toContain("Billete, a Iberia en iberia.com: 1.527 €");
    // El IBAN y el concepto los pone el bot, no se escriben a mano.
    expect(vista.texto).toContain(`IBAN ${IBAN}, concepto VJ-12`);
    expect(vista.texto).toContain("Antes de pagar, entra en iberia.com");
    expect(vista.texto).toContain("Devoluciones: de prueba.");
    expect(vista.botones![0].map((b) => b.texto)).toEqual(["Enviar al cliente", "Corregir"]);
    expect(dato(vista, 0)).toMatch(/^enviar:\d+$/);
    expect(dato(vista, 1)).toMatch(/^corregir:\d+$/);
    expect(m.alCliente()).toEqual([]); // nada sale sin «Enviar al cliente»

    await m.ir(m.u.boton(dato(vista, 0), GRUPO, vista.id!));
    const alCliente = m.alCliente();
    expect(alCliente).toHaveLength(1);
    expect(alCliente[0].texto).toContain("Total: 1.607 €");
    expect(alCliente[0].texto).toContain(INSTR);

    const guardados = await mensajesEquipo(m);
    expect(guardados).toHaveLength(1);
    expect(guardados[0].tipo).toBe("oferta");
    expect(JSON.parse(guardados[0].texto)).toMatchObject({ total: 1607, porPersona: 803.5, totalIberia: 1692, ahorro: 85, pagoCodigo: 80, pagoIberia: 1527 });

    const s = await fila(m);
    expect(s).toMatchObject({ estado: "ofertada", oferta_pp: 803.5, oferta_total: 1607, pago_codigo: 80, instrucciones: INSTR });
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "editarBotones", chat: GRUPO, responde: vista.id, botones: null }));
    expect(m.alGrupo().at(-1)!.texto).toBe("Oferta enviada al cliente de n.º 12.");
  });

  it("enviar:B dos veces seguidas (o a la vez) → el cliente recibe 1 mensaje", async () => {
    const m = montar();
    await solicitud(m.deps);
    const vista = await hastaVista(m);
    await m.ir(m.u.boton(dato(vista, 0)));
    await m.ir(m.u.boton(dato(vista, 0)));
    await Promise.all([m.ir(m.u.boton(dato(vista, 0))), m.ir(m.u.boton(dato(vista, 0)))]);
    expect(m.alCliente()).toHaveLength(1);
    expect(await mensajesEquipo(m)).toHaveLength(1);
    expect(m.contestados).toHaveLength(5); // oferta + 4 enviar: todos los botones contestados (sin rueda girando)
  });

  it("el precio de iberia.com de ahora sustituye al del aviso (y sin aviso no hay pista)", async () => {
    const m = montar();
    await solicitud(m.deps, { precio_iberia: null });
    await m.ir(m.u.boton("oferta:12"));
    expect(m.ultimaPregunta().texto).toBe("n.º 12 · precio de Iberia en iberia.com ahora, por persona en euros");
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "900"));
    expect(m.ultimaPregunta().texto).toContain("precio final por persona en euros");
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "850"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "85"));
    const vista = m.ultimaVista();
    expect(vista.texto).toContain("Total: 1.700 € (Iberia 1.800 €)");
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(await fila(m)).toMatchObject({ estado: "ofertada", precio_iberia: 900, oferta_total: 1700 });
  });

  it("precio que no es número, mayor que Iberia o con poco ahorro → avisa y vuelve a preguntar", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("oferta:12"));
    const casos: [string, RegExp][] = [
      ["mucho", /número/],
      ["900", /No compensa: el ahorro sería de 0 €; mínimo 30 €\./],
      ["835", /No compensa: el ahorro sería de 22 €; mínimo 30 €\./],
    ];
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "846"));
    for (const [precio, aviso] of casos) {
      const antes = m.ultimaPregunta();
      await m.ir(m.u.respuesta(antes.id!, precio));
      const p = m.ultimaPregunta();
      expect(p.id).not.toBe(antes.id);
      expect(p.texto).toMatch(aviso);
      expect(p.texto).toContain("precio final por persona en euros");
      expect(p.forzar).toBe(true);
    }
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "830")); // (846 − 830) × 2 = 32 €
    expect(m.ultimaPregunta().texto).toContain("lo que paga el cliente por el código");
  });

  it("importe del código que no es número, 0 o igual al total → avisa y vuelve a preguntar", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("oferta:12"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "846"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "803,5"));
    const casos: [string, RegExp][] = [
      ["Bizum al 612345678", /número/],
      ["1607", /más de 0 € y menos que el total \(1\.607 €\)/],
      ["2000", /menos que el total/],
    ];
    for (const [importe, aviso] of casos) {
      await m.ir(m.u.respuesta(m.ultimaPregunta().id!, importe));
      expect(m.ultimaPregunta().texto).toMatch(aviso);
      expect(m.ultimaPregunta().texto).toContain("lo que paga el cliente por el código");
    }
    expect(m.alGrupo().some((l) => l.botones)).toBe(false);
    expect(m.alCliente()).toEqual([]);
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "80"));
    expect(m.ultimaVista().texto).toContain("Vista previa");
  });

  it("sin IBAN o sin texto de devoluciones no se abre ninguna oferta", async () => {
    const m = montar();
    await solicitud(m.deps);
    m.deps.env.VUELOS_IBAN = " ";
    await m.ir(m.u.boton("oferta:12"));
    expect(m.alGrupo().at(-1)!.texto).toBe("Todavía no se pueden enviar ofertas: falta el IBAN de cobro. Avisad al titular.");
    m.deps.env.VUELOS_IBAN = IBAN;
    conf.devoluciones = null;
    try {
      await m.ir(m.u.boton("oferta:12"));
      expect(m.alGrupo().at(-1)!.texto).toBe("Todavía no se pueden enviar ofertas: falta el texto de devoluciones. Avisad al titular.");
    } finally {
      conf.devoluciones = "Devoluciones: de prueba.";
    }
    expect(m.llamadas.filter((l) => l.metodo === "responderA")).toEqual([]);
    expect(m.alCliente()).toEqual([]);
  });

  it("corregir:B descarta la vista previa y vuelve a empezar; su enviar ya no vale", async () => {
    const m = montar();
    await solicitud(m.deps);
    const vista = await hastaVista(m);
    await m.ir(m.u.boton(dato(vista, 1)));
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "editarBotones", responde: vista.id, botones: null }));
    expect(m.ultimaPregunta().texto).toContain("precio de Iberia en iberia.com ahora");
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toEqual([]);
    // La nueva oferta sí sale.
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "846"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "810"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "80"));
    await m.ir(m.u.boton(dato(m.ultimaVista(), 0)));
    expect(m.alCliente()).toHaveLength(1);
    expect(m.alCliente()[0].texto).toContain("Total: 1.620 €");
  });

  it("si el filtro bloquea al enviar, avisa al grupo y descarta el borrador", async () => {
    const m = montar();
    await solicitud(m.deps);
    const vista = await hastaVista(m);
    m.deps.env.VUELOS_IBAN = "llama al 612 345 678"; // un IBAN mal puesto entre la vista y «Enviar»
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toEqual([]);
    expect(m.alGrupo().at(-1)!.texto).toContain("No lo envío: lleva un teléfono");
    expect((await db.borradorPorVista(m.deps.db, vista.id!))!.estado).toBe("descartado");
    expect((await fila(m)).estado).toBe("nueva");
  });

  it("cualquier acción del grupo quita la espera", async () => {
    const m = montar();
    await solicitud(m.deps, { avisado_espera: 1 });
    await m.ir(m.u.boton("oferta:12"));
    expect(await fila(m)).toMatchObject({ avisado_espera: 0, esperando_desde: null });
  });

  it("oferta sobre una solicitud ya entregada no abre nada", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "entregada" });
    await m.ir(m.u.boton("oferta:12"));
    expect(m.llamadas.filter((l) => l.metodo === "responderA")).toEqual([]);
    expect(m.contestados).toHaveLength(1);
  });

  it("los mensajes del grupo que no contestan al bot se ignoran", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir({ update_id: 1, message: { message_id: 3, chat: { id: Number(GRUPO), type: "supergroup" }, text: "hola" } });
    await m.ir(m.u.respuesta(99999, "803,5"));
    expect(m.llamadas).toEqual([]);
  });
});

describe("seguridad del bot", () => {
  const conLog = () => vi.spyOn(console, "error").mockImplementation(() => {});

  it("un botón desde un chat que no es el grupo no hace nada (pero se contesta)", async () => {
    const m = montar();
    await solicitud(m.deps);
    const log = conLog();
    await m.ir(m.u.boton("oferta:12", "-100999"));
    await m.ir(m.u.boton("oferta:12", CLIENTE));
    expect(m.llamadas).toEqual([]);
    expect(m.contestados).toHaveLength(2);
    expect(await m.deps.db.prepare("SELECT COUNT(*) AS n FROM borradores").first<{ n: number }>()).toEqual({ n: 0 });
    // Solo el grupo ajeno deja rastro (sin ids); el privado no.
    expect(log.mock.calls).toEqual([["[vuelos] bot", "grupo"]]);
    log.mockRestore();
  });

  it("una respuesta desde otro grupo a una pregunta del bot no cuenta y se registra", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("oferta:12"));
    const p = m.ultimaPregunta();
    const log = conLog();
    await m.ir(m.u.respuesta(p.id!, "803,5", "-100999"));
    expect(m.ultimaPregunta()).toBe(p);
    expect(log.mock.calls).toEqual([["[vuelos] bot", "grupo"]]);
    log.mockRestore();
  });

  it("el aviso de migración del grupo se registra y no hace nada más", async () => {
    const m = montar();
    await solicitud(m.deps);
    const log = conLog();
    await m.ir({ update_id: 1, message: { message_id: 9, chat: { id: Number(GRUPO), type: "group" }, migrate_to_chat_id: -100600 } });
    expect(m.llamadas).toEqual([]);
    expect(log.mock.calls).toEqual([["[vuelos] bot", "grupo"]]);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/100600|100500/);
    log.mockRestore();
  });

  it("un administrador anónimo (escribe «como el grupo») cuenta como el grupo", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("oferta:12"));
    const p = m.ultimaPregunta();
    const comoGrupo = (sender: string): TelegramUpdate => ({
      update_id: 50,
      message: {
        message_id: 600,
        chat: { id: Number(GRUPO), type: "supergroup" },
        from: { id: 1087968824, is_bot: true },
        sender_chat: { id: Number(sender), type: "supergroup" },
        text: "803,5",
        reply_to_message: { message_id: p.id! },
      },
    });
    await m.ir(comoGrupo("-100999"));
    expect(m.ultimaPregunta()).toBe(p); // otro bot u otro chat: no
    await m.ir(comoGrupo(GRUPO));
    expect(m.ultimaPregunta().texto).toContain("precio final por persona");
  });

  it("contestar a una pregunta que ya no está activa → pista para usar la última", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("oferta:12"));
    const vieja = m.ultimaPregunta();
    await m.ir(m.u.boton("oferta:12")); // descarta el borrador de la primera
    const nueva = m.ultimaPregunta();
    await m.ir(m.u.respuesta(vieja.id!, "803,5"));
    const pista = m.llamadas.at(-1)!;
    expect(pista).toMatchObject({ metodo: "responderA", chat: GRUPO, texto: "Esa pregunta ya no está activa; usa la última." });
    expect(pista.forzar).toBeFalsy();
    // La nueva sigue funcionando.
    await m.ir(m.u.respuesta(nueva.id!, "846"));
    expect(m.ultimaPregunta().texto).toContain("precio final por persona");
  });

  it("contestar a la pregunta anterior a una repregunta también da la pista", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("oferta:12"));
    const primera = m.ultimaPregunta();
    await m.ir(m.u.respuesta(primera.id!, "mucho")); // repregunta: la primera deja de estar activa
    const up = m.u.respuesta(primera.id!, "803,5");
    up.message!.reply_to_message = { message_id: primera.id!, text: primera.texto, from: { id: 7, is_bot: true } };
    await m.ir(up);
    expect(m.llamadas.at(-1)!.texto).toBe("Esa pregunta ya no está activa; usa la última.");
  });
});

describe("transiciones seguras al enviar", () => {
  /** Hace que guardar mensajes del equipo falle `veces` veces (fallo de la BD, no del filtro). */
  function bdQueFalla(m: M, veces: number) {
    const real = m.deps.db;
    let quedan = veces;
    m.deps.db = {
      ...real,
      prepare: (sql: string) => {
        if (sql.startsWith("INSERT INTO mensajes") && quedan > 0) {
          quedan--;
          throw new Error("D1_ERROR");
        }
        return real.prepare(sql);
      },
    };
  }

  it("un pago que llega entre la vista previa y «Enviar» de una reoferta → no se envía", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "ofertada", oferta_pp: 810, oferta_total: 1620, instrucciones: INSTR });
    const vista = await hastaVista(m, "800");
    await db.actualizarSolicitud(m.deps.db, 12, { estado: "pagada" }); // el cliente mandó el justificante
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toEqual([]);
    expect(m.alGrupo().at(-1)!.texto).toBe("n.º 12 ha cambiado de estado; no lo envío.");
    expect(await fila(m)).toMatchObject({ estado: "pagada", oferta_pp: 810, oferta_total: 1620 });
    expect((await db.borradorPorVista(m.deps.db, vista.id!))!.estado).toBe("descartado");
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "editarBotones", responde: vista.id, botones: null }));
  });

  it("código: si «No me llega» lo devolvió a ofertada, «Enviar» no manda el código", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada" });
    await m.ir(m.u.boton("pagook:12", GRUPO, 88));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "AB-1234"));
    const vista = m.ultimaVista();
    await db.actualizarSolicitud(m.deps.db, 12, { estado: "ofertada" }); // nollega pulsado a la vez
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toEqual([]);
    expect(m.alGrupo().at(-1)!.texto).toBe("n.º 12 ha cambiado de estado; no lo envío.");
    expect(await fila(m)).toMatchObject({ estado: "ofertada", codigo: null });
  });

  it("el filtro al enviar deshace el cambio de la solicitud", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "ofertada", oferta_pp: 810, oferta_total: 1620, instrucciones: INSTR, avisado_espera: 1 });
    const vista = await hastaVista(m, "803,5", "90");
    m.deps.env.VUELOS_IBAN = "llama al 612 345 678";
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toEqual([]);
    expect(await fila(m)).toMatchObject({ estado: "ofertada", oferta_pp: 810, oferta_total: 1620, pago_codigo: null, instrucciones: INSTR });
  });

  it("otro fallo al enviar: queda guardada, el grupo puede pulsar otra vez y sale una sola", async () => {
    const m = montar();
    await solicitud(m.deps);
    const vista = await hastaVista(m);
    bdQueFalla(m, 1);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toEqual([]);
    expect(m.alGrupo().at(-1)!.texto).toBe("Guardada pero no se pudo enviar: n.º 12. Pulsa otra vez.");
    expect(await fila(m)).toMatchObject({ estado: "ofertada", oferta_total: 1607 });
    expect((await db.borradorPorVista(m.deps.db, vista.id!))!.estado).toBe("vista");
    expect(log).toHaveBeenCalledWith("[vuelos] bot", "Error");
    log.mockRestore();
    await m.ir(m.u.boton(dato(vista, 0)));
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toHaveLength(1);
    expect(m.alCliente()[0].texto).not.toContain("sustituye"); // el reintento no es una oferta nueva
    expect(m.alGrupo().at(-1)!.texto).toBe("Oferta enviada al cliente de n.º 12.");
  });

  it("lo mismo con el código: el reintento lo entrega aunque ya esté en «entregada»", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada" });
    await m.ir(m.u.boton("pagook:12"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "AB-1234"));
    const vista = m.ultimaVista();
    bdQueFalla(m, 1);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await m.ir(m.u.boton(dato(vista, 0)));
    log.mockRestore();
    expect(await fila(m)).toMatchObject({ estado: "entregada", codigo: "AB-1234" });
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente().map((l) => l.texto).filter((x) => x?.includes("AB-1234"))).toHaveLength(1);
    expect(m.alGrupo().at(-1)!.texto).toMatch(/^Código entregado al cliente de n\.º 12/);
  });
});

describe("reoferta", () => {
  it("en «ofertada» el grupo sabe que sustituye y el cliente lo lee primero", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "ofertada", oferta_pp: 810, oferta_total: 1620, instrucciones: INSTR });
    await m.ir(m.u.boton("oferta:12", GRUPO, 77));
    const aviso = m.alGrupo().find((l) => l.metodo === "enviar")!;
    expect(aviso.texto).toBe("n.º 12 ya tiene una oferta enviada; esta la sustituirá.");
    expect(m.llamadas.indexOf(aviso)).toBeLessThan(m.llamadas.indexOf(m.ultimaPregunta()));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "846"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "800"));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "80"));
    const vista = m.ultimaVista();
    expect(vista.texto).toContain("Vista previa de lo que verá el cliente:\n\nOferta actualizada: sustituye a la anterior.\nTu oferta");
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toHaveLength(1);
    expect(m.alCliente()[0].texto!.startsWith("Oferta actualizada: sustituye a la anterior.\n")).toBe(true);
    expect(await fila(m)).toMatchObject({ estado: "ofertada", oferta_pp: 800, oferta_total: 1600 });
  });

  it("la primera oferta no lleva el aviso", async () => {
    const m = montar();
    await solicitud(m.deps);
    const vista = await hastaVista(m);
    expect(vista.texto).not.toContain("sustituye");
    expect(m.alGrupo().some((l) => l.texto?.includes("sustituirá"))).toBe(false);
  });
});

describe("webhook /api/telegram", () => {
  const peticion = (cuerpo: unknown, cabeceras: Record<string, string> = {}) =>
    new Request("https://viajajapon.com/api/telegram", {
      method: "POST",
      headers: { "content-type": "application/json", ...cabeceras },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    });
  const conSecreto = (cuerpo: unknown, secreto = SECRETO) => peticion(cuerpo, { "x-telegram-bot-api-secret-token": secreto });

  it("sin cabecera secreta, con otra o sin secreto configurado → 401", async () => {
    const m = montar();
    await solicitud(m.deps);
    const up = m.u.boton("oferta:12");
    expect((await atenderWebhook(peticion(up), m.deps.env, () => m.deps)).status).toBe(401);
    expect((await atenderWebhook(conSecreto(up, "otro"), m.deps.env, () => m.deps)).status).toBe(401);
    expect((await atenderWebhook(conSecreto(up, SECRETO + "x"), m.deps.env, () => m.deps)).status).toBe(401);
    const sinSecreto = { ...m.deps.env, TELEGRAM_WEBHOOK_SECRET: undefined };
    expect((await atenderWebhook(conSecreto(up, ""), sinSecreto, () => m.deps)).status).toBe(401);
    expect((await atenderWebhook(conSecreto(up), null, () => m.deps)).status).toBe(401);
    expect(m.llamadas).toEqual([]);
  });

  it("con el secreto procesa y contesta 200", async () => {
    const m = montar();
    await solicitud(m.deps);
    const r = await atenderWebhook(conSecreto(m.u.boton("oferta:12")), m.deps.env, () => m.deps);
    expect(r.status).toBe(200);
    expect(m.ultimaPregunta().texto).toContain("n.º 12");
  });

  it("en pausa el grupo sigue atendiendo los casos abiertos", async () => {
    const m = montar();
    await solicitud(m.deps);
    const env = { ...m.deps.env, VUELOS_ACTIVO: "0" };
    const r = await atenderWebhook(conSecreto(m.u.boton("oferta:12")), env, () => m.deps);
    expect(r.status).toBe(200);
    expect(m.ultimaPregunta().texto).toContain("n.º 12");
  });

  it("sin configurar → 200 sin hacer nada", async () => {
    const m = montar();
    await solicitud(m.deps);
    const env = { ...m.deps.env, TELEGRAM_CHAT_ID_COLABORADOR: undefined };
    const r = await atenderWebhook(conSecreto(m.u.boton("oferta:12")), env, () => m.deps);
    expect(r.status).toBe(200);
    expect(m.llamadas).toEqual([]);
  });

  it("cuerpo roto, enorme o un fallo interno → 200 y solo el nombre del error en el log", async () => {
    const m = montar();
    await solicitud(m.deps);
    expect((await atenderWebhook(conSecreto("{no es json"), m.deps.env, () => m.deps)).status).toBe(200);
    const enorme = { update_id: 1, message: { message_id: 1, chat: { id: 1, type: "private" }, text: "x".repeat(70_000) } };
    expect((await atenderWebhook(conSecreto(enorme), m.deps.env, () => m.deps)).status).toBe(200);
    expect(m.llamadas).toEqual([]);

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const roto: Deps = { ...m.deps, db: { ...m.deps.db, prepare: () => { throw new TypeError("SELECT secreto"); } } };
    const r = await atenderWebhook(conSecreto(m.u.boton("oferta:12")), m.deps.env, () => roto);
    expect(r.status).toBe(200);
    expect(spy).toHaveBeenCalledWith("[vuelos] bot", "TypeError");
    expect(JSON.stringify(spy.mock.calls)).not.toContain("secreto");
    spy.mockRestore();
  });
});

describe("pago y código", () => {
  it("pagook → código → vista previa → enviar: entregada y aviso con hora y minutos", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada", codigo: null, justificante_msg_id: 88 });
    await m.ir(m.u.boton("pagook:12", GRUPO, 88));
    const p = m.ultimaPregunta();
    expect(p).toMatchObject({ responde: 88, forzar: true });
    expect(p.texto).toContain("n.º 12 · código");

    await m.ir(m.u.respuesta(p.id!, "ab 12"));
    expect(m.ultimaPregunta().texto).toMatch(/código no vale/);
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "ab-1234"));
    const vista = m.ultimaVista();
    expect(vista.texto).toContain("Vista previa de lo que verá el cliente:");
    expect(vista.texto).toContain("AB-1234");
    expect(m.alCliente()).toEqual([]);

    await m.ir(m.u.boton(dato(vista, 0)));
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente()).toHaveLength(1);
    expect(m.alCliente()[0].texto).toContain("Tu código de descuento: AB-1234");
    expect(await fila(m)).toMatchObject({ estado: "entregada", codigo: "AB-1234", esperando_desde: null });
    expect(m.alGrupo().at(-1)!.texto).toBe("Código entregado al cliente de n.º 12 a las 11:30: 90 min desde la solicitud.");
    expect(m.alGrupo().at(-1)!.botones).toEqual([[{ texto: "Abrir incidencia", dato: "incidencia:12" }]]);
    // La foto del justificante sale del grupo (una sola vez, aunque se pulse dos veces).
    expect(m.llamadas.filter((l) => l.metodo === "borrar")).toEqual([expect.objectContaining({ chat: GRUPO, responde: 88 })]);
    expect((await fila(m)).justificante_msg_id).toBeNull();
  });

  it("pagook desde el recordatorio de los 15 minutos: borra la foto y quita los botones del recordatorio", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada", justificante_msg_id: 88 });
    await m.ir(m.u.boton("pagook:12", GRUPO, 95));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "AB-1234"));
    await m.ir(m.u.boton(dato(m.ultimaVista(), 0)));
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "borrar", responde: 88 }));
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "editarBotones", responde: 95, botones: null }));
  });

  it("si Telegram ya no deja borrar la foto (más de 48 h), quita sus botones y avisa al titular", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada", justificante_msg_id: 88 });
    m.control.borrarOk = false;
    await m.ir(m.u.boton("nollega:12", GRUPO, 88));
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "editarBotones", responde: 88, botones: null }));
    const aviso = m.llamadas.find((l) => l.chat === TITULAR)!;
    expect(aviso.texto).toContain("n.º 12: no he podido borrar del grupo la foto del justificante");
    expect(aviso.texto).not.toContain("Laura");
  });

  it("pagook fuera de «pagada» no pregunta nada", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "ofertada" });
    await m.ir(m.u.boton("pagook:12"));
    expect(m.llamadas.filter((l) => l.metodo === "responderA")).toEqual([]);
  });

  it("nollega: texto fijo al cliente una sola vez y vuelve a «ofertada»", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada", justificante_msg_id: 88 });
    await m.ir(m.u.boton("nollega:12", GRUPO, 88));
    await m.ir(m.u.boton("nollega:12", GRUPO, 88));
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.noLlega]);
    expect(await fila(m)).toMatchObject({ estado: "ofertada", esperando_desde: null, avisado_espera: 0, justificante_msg_id: null });
    expect(m.llamadas.filter((l) => l.metodo === "borrar")).toHaveLength(1);
  });

  it("sinplazas: texto fijo al cliente una sola vez y estado sin_plazas", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.boton("sinplazas:12"));
    await m.ir(m.u.boton("sinplazas:12"));
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.sinPlazas]);
    expect((await fila(m)).estado).toBe("sin_plazas");
  });

  it("sinplazas con el pago ya hecho no hace nada", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "pagada" });
    await m.ir(m.u.boton("sinplazas:12"));
    expect(m.alCliente()).toEqual([]);
    expect((await fila(m)).estado).toBe("pagada");
  });
});

describe("incidencias", () => {
  it("«Abrir incidencia»: protege el caso, avisa al cliente, al grupo y al titular; «Cerrar» lo cierra una vez", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "entregada", codigo: "AB-1234", esperando_desde: null });
    await m.ir(m.u.boton("incidencia:12", GRUPO, 60));
    await m.ir(m.u.boton("incidencia:12", GRUPO, 60)); // doble pulsación
    expect((await fila(m)).estado).toBe("incidencia");
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.incidencia]);
    expect(m.llamadas).toContainEqual(expect.objectContaining({ metodo: "editarBotones", responde: 60, botones: null }));
    const enGrupo = m.alGrupo().find((l) => l.texto?.includes("incidencia abierta"))!;
    expect(enGrupo.texto).not.toContain("Laura");
    expect(enGrupo.botones).toEqual([[{ texto: "Cerrar incidencia", dato: "resuelta:12" }]]);
    expect(m.llamadas.filter((l) => l.chat === TITULAR).map((l) => l.texto)).toEqual(["n.º 12 (Laura): incidencia abierta en el grupo."]);

    await m.ir(m.u.boton("resuelta:12", GRUPO, enGrupo.id!));
    await m.ir(m.u.boton("resuelta:12", GRUPO, enGrupo.id!));
    expect((await fila(m)).estado).toBe("cerrada");
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.incidencia, TEXTOS_CLIENTE.incidenciaCerrada]);
    expect(m.alGrupo().at(-1)!.texto).toBe("n.º 12: incidencia cerrada.");
  });

  it("solo con el código ya entregado: antes no hay incidencia que abrir", async () => {
    const m = montar();
    for (const estado of ["nueva", "ofertada", "pagada"]) {
      await m.deps.db.prepare("DELETE FROM solicitudes").run();
      await solicitud(m.deps, { estado });
      await m.ir(m.u.boton("incidencia:12"));
      expect((await fila(m)).estado).toBe(estado);
    }
    expect(m.alCliente()).toEqual([]);
  });

  it("durante la incidencia el cliente sigue escribiendo y el grupo responde con vista previa", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "incidencia", codigo: "AB-1234", esperando_desde: null });
    await m.ir(m.u.privado({ text: "Me sigue dando error el código" }));
    const pregunta = m.alGrupo().at(-1)!;
    expect(pregunta.texto).toContain("n.º 12: el cliente pregunta");
    await m.ir(m.u.respuesta(pregunta.id!, "Te mandamos otro en 10 minutos."));
    await m.ir(m.u.boton(dato(m.ultimaVista(), 0)));
    expect(m.alCliente().at(-1)!.texto).toBe("Te mandamos otro en 10 minutos.");
    expect((await fila(m)).estado).toBe("incidencia");
  });
});

describe("chat privado del cliente", () => {
  it("/start <token> enlaza el chat, confirma y reenvía el último mensaje del equipo", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: null, estado: "ofertada" });
    await m.deps.db
      .prepare("INSERT INTO mensajes (solicitud_id, de, tipo, texto, creado) VALUES (12, 'equipo', 'texto', 'Seguimos con ello.', ?)")
      .bind("2026-12-02T10:00:00Z")
      .run();

    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }));
    expect((await fila(m)).telegram_chat).toBe(CLIENTE);
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.telegramEnlazado, "Seguimos con ello."]);
    // La confirmación queda en el chat de la web; el reenvío no se guarda otra vez.
    expect((await mensajesEquipo(m)).map((x) => x.texto)).toEqual(["Seguimos con ello.", TEXTOS_CLIENTE.telegramEnlazado]);
  });

  it("después, un texto del cliente llega limpio al grupo y la respuesta pasa por vista previa", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: null });
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }));
    await m.ir(m.u.privado({ text: "Soy Laura, ¿va la maleta? Escribidme a laura@correo.es" }));
    const pregunta = m.alGrupo().at(-1)!;
    expect(pregunta.texto).toContain("n.º 12: el cliente pregunta");
    expect(pregunta.texto).not.toContain("Laura");
    expect(pregunta.texto).not.toContain("laura@correo.es");

    await m.ir(m.u.respuesta(pregunta.id!, "Sí, una maleta de 23 kg por persona."));
    const vista = m.ultimaVista();
    expect(vista.texto).toContain("Vista previa de lo que verá el cliente:\n\nSí, una maleta de 23 kg por persona.");
    const antes = m.alCliente().length;
    await m.ir(m.u.boton(dato(vista, 0)));
    await m.ir(m.u.boton(dato(vista, 0)));
    expect(m.alCliente().slice(antes).map((l) => l.texto)).toEqual(["Sí, una maleta de 23 kg por persona."]);
    expect(m.alGrupo().at(-1)!.texto).toBe("Respuesta enviada al cliente de n.º 12.");
  });

  it("una respuesta del grupo con teléfono no tiene vista previa", async () => {
    const m = montar();
    await solicitud(m.deps);
    await m.ir(m.u.privado({ text: "¿hay maleta?" }));
    const pregunta = m.alGrupo().at(-1)!;
    await m.ir(m.u.respuesta(pregunta.id!, "Llámanos al 612 345 678"));
    expect(m.alGrupo().some((l) => l.botones)).toBe(false);
    expect(m.ultimaPregunta().texto).toContain("No lo envío: lleva un teléfono");
    expect(m.ultimaPregunta().texto).toContain("n.º 12 · respuesta al cliente");
  });

  it("foto → justificante con el file_id más grande; documento con imagen → que la mande como foto", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "ofertada" });
    await m.ir(m.u.privado({ document: { file_id: "doc1", mime_type: "image/jpeg" } }));
    expect(m.alCliente().at(-1)!.texto).toBe(TEXTOS_CLIENTE.comoFoto);

    await m.ir(
      m.u.privado({
        photo: [
          { file_id: "peq", width: 90, height: 90, file_size: 1000 },
          { file_id: "gra", width: 1280, height: 960, file_size: 90000 },
          { file_id: "med", width: 320, height: 240, file_size: 9000 },
        ],
      }),
    );
    const foto = m.llamadas.find((l) => l.metodo === "foto")!;
    expect(foto).toMatchObject({ chat: GRUPO, archivo: "gra" });
    expect(foto.texto).toContain("n.º 12: el cliente dice que ha pagado");
    expect(foto.texto).toContain("concepto VJ-12");
    expect(foto.texto).toContain("la foto sola no basta");
    expect(await fila(m)).toMatchObject({ estado: "pagada", justificante_msg_id: foto.id });
  });

  it("foto sin oferta pendiente → texto fijo", async () => {
    const m = montar();
    await solicitud(m.deps, { estado: "nueva" });
    await m.ir(m.u.privado({ photo: [{ file_id: "f", width: 10, height: 10 }] }));
    expect(m.llamadas.filter((l) => l.metodo === "foto")).toEqual([]);
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.sinOfertaPendiente]);
  });

  it("chat sin solicitud, token desconocido o solicitud sin plazas → dirige a la web", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: null, estado: "sin_plazas" });
    await m.ir(m.u.privado({ text: "hola" }, "1111"));
    await m.ir(m.u.privado({ text: "/start " + "Z".repeat(43) }, "1111"));
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }, "1111"));
    const a1111 = m.llamadas.filter((l) => l.chat === "1111").map((l) => l.texto);
    expect(a1111).toEqual(Array(3).fill(TEXTOS_CLIENTE.sinSolicitud));
    expect(TEXTOS_CLIENTE.sinSolicitud).toBe("Para hablar con nosotros entra en viajajapon.com/vuelos-a-japon");
    expect((await fila(m)).telegram_chat).toBeNull();
  });

  it("/start con un enlace ya conectado a otro Telegram → no se reenlaza", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: "5555" });
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }));
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.enlaceOcupado]);
    expect((await fila(m)).telegram_chat).toBe("5555");
    expect(m.llamadas.filter((l) => l.chat === "5555")).toEqual([]);
    expect(await mensajesEquipo(m)).toEqual([]);
  });

  it("/start desde el mismo chat ya enlazado sí vale", async () => {
    const m = montar();
    await solicitud(m.deps); // telegram_chat = CLIENTE
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }));
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.telegramEnlazado]);
  });

  it("/start no enlaza una solicitud sin plazas; con el código entregado sí (por si falla)", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: null, estado: "sin_plazas" });
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }));
    expect(m.alCliente().map((l) => l.texto)).toEqual([TEXTOS_CLIENTE.sinSolicitud]);
    expect((await fila(m)).telegram_chat).toBeNull();
    for (const estado of ["entregada", "cerrada"]) {
      const m2 = montar();
      await solicitud(m2.deps, { telegram_chat: null, estado });
      await m2.ir(m2.u.privado({ text: `/start ${TOKEN}` }));
      expect((await fila(m2)).telegram_chat).toBe(CLIENTE);
    }
  });

  it("el chat privado del titular no se trata como cliente", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: null });
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }, TITULAR));
    await m.ir(m.u.privado({ text: "hola" }, TITULAR));
    expect(m.llamadas).toEqual([]);
    expect((await fila(m)).telegram_chat).toBeNull();
  });
});

describe("regla de información", () => {
  it("en todo el recorrido el grupo nunca ve nombre, chat ni hash del cliente; el cliente recibe 1 oferta y 1 código", async () => {
    const m = montar();
    await solicitud(m.deps, { telegram_chat: null });
    await m.ir(m.u.privado({ text: `/start ${TOKEN}` }));
    await m.ir(m.u.privado({ text: `Hola, soy Laura (chat ${CLIENTE}). ¿Va la maleta?` }));
    await m.ir(m.u.respuesta(m.alGrupo().at(-1)!.id!, "Sí, una de 23 kg."));
    await m.ir(m.u.boton(dato(m.ultimaVista(), 0)));

    const vista = await hastaVista(m);
    await m.ir(m.u.boton(dato(vista, 0)));
    await m.ir(m.u.boton(dato(vista, 0)));

    await m.ir(m.u.privado({ photo: [{ file_id: "f1", width: 800, height: 600 }] }));
    const foto = m.llamadas.find((l) => l.metodo === "foto")!;
    await m.ir(m.u.boton("pagook:12", GRUPO, foto.id!));
    await m.ir(m.u.respuesta(m.ultimaPregunta().id!, "AB-1234"));
    const vistaCodigo = m.ultimaVista();
    await m.ir(m.u.boton(dato(vistaCodigo, 0)));
    await m.ir(m.u.boton(dato(vistaCodigo, 0)));

    const grupo = m.alGrupo();
    expect(grupo.length).toBeGreaterThan(10);
    for (const l of grupo) {
      const t = JSON.stringify(l);
      expect(t).not.toContain("Laura");
      expect(t).not.toContain(CLIENTE);
      expect(t).not.toContain("h4shX9");
    }
    const textos = m.alCliente().map((l) => l.texto ?? "");
    expect(textos.filter((t) => t.includes("Tu oferta"))).toHaveLength(1);
    expect(textos.filter((t) => t.includes("Tu código de descuento"))).toHaveLength(1);
    const tipos = (await mensajesEquipo(m)).map((x) => x.tipo);
    expect(tipos.filter((t) => t === "oferta")).toHaveLength(1);
    expect(tipos.filter((t) => t === "codigo")).toHaveLength(1);
    expect((await fila(m)).estado).toBe("entregada");
  });
});
