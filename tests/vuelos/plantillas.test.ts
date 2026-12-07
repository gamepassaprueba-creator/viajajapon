import { afterEach, describe, expect, it, vi } from "vitest";
import { revisarParaCliente } from "@/lib/vuelos/filtro";
import {
  TEXTOS_CLIENTE,
  codigoCliente,
  codigoComoTexto,
  ofertaCliente,
  ofertaComoTexto,
  textoEsperaGrupo,
  textoPagoGrupo,
  textoPreguntaGrupo,
  textoSolicitudGrupo,
} from "@/lib/vuelos/plantillas";
import type { SolicitudFila } from "@/lib/vuelos/tipos";

function sol(p: Partial<SolicitudFila> = {}): SolicitudFila {
  return {
    id: 12,
    token: "tok",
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
    telegram_chat: "99887766",
    justificante_msg_id: null,
    ip_hash: "h4shX9",
    avisado_espera: 0,
    esperando_desde: null,
    creado: "2026-12-01T10:00:00Z",
    actualizado: "2026-12-01T10:00:00Z",
    ...p,
  };
}

const IBAN = "ES91 2100 0418 4502 0005 1332";
const OFERTA = { porPersona: 803.5, pagoCodigo: 80, iban: IBAN };

describe("plantillas del grupo", () => {
  it("textoSolicitudGrupo sigue el lienzo", () => {
    const t = textoSolicitudGrupo(sol(), "2026-12-01");
    expect(t).toContain("n.º 12");
    expect(t).toContain("6 – 14 dic");
    expect(t).toContain("2 personas");
    expect(t).toContain("846 € por persona");
    expect(t).toContain("≈ 804 €");
    expect(t).toContain("Madrid – Tokio directo");
  });
  it("singular y sin precio de Iberia", () => {
    const t = textoSolicitudGrupo(sol({ personas: 1, precio_iberia: null }), "2026-12-01");
    expect(t).toContain("1 persona");
    expect(t).not.toContain("2 personas");
    expect(t).not.toContain("Iberia visto");
  });
  it("la fecha es el día en que se vio el precio, no la de la solicitud", () => {
    const s = sol({ creado: "2026-12-05T10:00:00Z" });
    const t = textoSolicitudGrupo(s, "2026-12-01T09:00:00.000Z");
    expect(t).toContain("Iberia visto: 846 € por persona (1 dic, 10:00)");
    expect(t).not.toContain("5 dic");
  });
  it("sin fecha de visto no se pone ninguna", () => {
    const t = textoSolicitudGrupo(sol({ creado: "2026-12-05T10:00:00Z" }), null);
    expect(t).toContain("Iberia visto: 846 € por persona");
    expect(t).not.toMatch(/\(|5 dic/);
  });
  it("textoEsperaGrupo y textoPagoGrupo", () => {
    expect(textoPagoGrupo(sol())).toBe(
      "n.º 12: el cliente dice que ha pagado con el concepto VJ-12.\nPulsad «Ingreso comprobado» solo cuando el dinero esté en la cuenta: la foto sola no basta.",
    );
    expect(textoPagoGrupo(sol({ pago_codigo: 80 }))).toContain("ha pagado 80 € con el concepto VJ-12.");
    expect(textoEsperaGrupo(sol({ estado: "pagada" }), 15)).toContain("Pago pendiente de comprobar (concepto VJ-12).");
    expect(textoEsperaGrupo(sol({ id: 13 }), 15)).toBe("n.º 13 lleva 15 min sin respuesta. Al cliente le he dicho que lo estamos mirando.");
    expect(textoPreguntaGrupo(sol(), "¿hay maleta incluida?")).toContain("¿hay maleta incluida?");
  });
});

describe("plantillas del bot en el grupo", () => {
  it("pasos, avisos y confirmaciones", async () => {
    const M = await import("@/lib/vuelos/plantillas");
    expect(M.textoPasoGrupo(sol(), "precio")).toBe("n.º 12 · precio final por persona en euros");
    expect(M.textoPasoGrupo(sol(), "codigo", "Ese código no vale.")).toBe("Ese código no vale.\nn.º 12 · código");
    expect(M.textoNoLoEnvioGrupo(["telefono"])).toBe("No lo envío: lleva un teléfono. Escríbelo otra vez.");
    expect(M.textoNoLoEnvioGrupo(["telefono", "correo", "enlace"])).toBe(
      "No lo envío: lleva un teléfono, un correo y un enlace. Escríbelo otra vez.",
    );
    expect(M.textoNoCompensaGrupo(-108, 30)).toBe("No compensa: el ahorro sería de 0 €; mínimo 30 €.");
    expect(M.textoCodigoEntregadoGrupo(sol(), "11:30", 90)).toBe(
      "Código entregado al cliente de n.º 12 a las 11:30: 90 min desde la solicitud.",
    );
  });
});

describe("plantillas del cliente", () => {
  it("ofertaCliente calcula como el lienzo", () => {
    const o = ofertaCliente(sol(), OFERTA);
    expect(o.total).toBe(1607);
    expect(o.pagoCodigo).toBe(80);
    expect(o.pagoIberia).toBe(1527);
    expect(o.vendedor).toBe("BoletoX25 PLC (Malta)");
    expect(o.instrucciones).toBe(`transferencia de 80 € a BoletoX25 PLC, IBAN ${IBAN}, concepto VJ-12`);
    expect(o.totalIberia).toBe(1692);
    expect(o.ahorro).toBe(85);
    expect(o.personas).toBe(2);
    expect(o.fechas).toBe("6 – 14 dic");
    expect(o.ruta).toBe("Madrid – Tokio directo");
    expect(o.validez).toBeNull();
  });
  it("una oferta sobre una solicitud ya ofertada avisa de que sustituye a la anterior", () => {
    const nueva = ofertaComoTexto(ofertaCliente(sol(), OFERTA));
    const otra = ofertaComoTexto(ofertaCliente(sol({ estado: "ofertada" }), OFERTA));
    expect(nueva).not.toContain("sustituye");
    expect(otra.split("\n")[0]).toBe("Oferta actualizada: sustituye a la anterior.");
    expect(revisarParaCliente(otra).ok).toBe(true);
  });
  it("sin precio de Iberia no hay comparación", () => {
    const o = ofertaCliente(sol({ precio_iberia: null }), { ...OFERTA, porPersona: 800 });
    expect(o.totalIberia).toBeNull();
    expect(o.ahorro).toBeNull();
    const t = ofertaComoTexto(o);
    expect(t).toContain("Total: 1.600 €\n");
    expect(t).not.toContain("Ahorro");
    expect(t).toContain("comprueba que el vuelo del 6 al 14 de diciembre sigue disponible");
  });
  it("ofertaComoTexto", () => {
    const t = ofertaComoTexto(ofertaCliente(sol(), OFERTA));
    expect(t).toContain("Tu oferta");
    expect(t).toContain("1.607 €");
    expect(t).toContain("Iberia 1.692 €");
    expect(t).toContain("Ahorro estimado: 85 €");
    expect(t).not.toContain("Ahorras");
    // Resumen completo antes de pagar: a quién, cuánto y en qué orden.
    expect(t).toContain("Código de descuento, a BoletoX25 PLC (Malta): 80 €");
    expect(t).toContain("Billete, a Iberia en iberia.com: 1.527 €");
    expect(t).toContain("1. Antes de pagar, entra en iberia.com y comprueba que el vuelo del 6 al 14 de diciembre sigue costando 1.692 € o menos para 2 personas.");
    expect(t).toContain(`2. Paga el código: transferencia de 80 € a BoletoX25 PLC, IBAN ${IBAN}, concepto VJ-12.`);
    expect(t).toContain("3. Sube aquí el justificante. En cuanto el dinero llegue a la cuenta te mandamos el código.");
  });
  it("codigoCliente con textos genéricos", () => {
    const c = codigoCliente(sol(), "ab-1234");
    expect(c.codigo).toBe("ab-1234");
    expect(c.pasos).toEqual([
      "Busca en iberia.com el vuelo del 6 al 14 de diciembre.",
      "Al pagar en iberia.com, mete el código en la casilla de código promocional o descuento.",
      "Paga el vuelo a tu nombre. ¡Buen viaje!",
      "Si algo falla al usar el código, escríbenos aquí mismo y lo resolvemos contigo.",
    ]);
    expect(codigoComoTexto(c)).toContain("ab-1234");
  });
  it("saludo y pago recibido con el nombre", () => {
    expect(TEXTOS_CLIENTE.recibido(sol())).toBe(
      "Gracias, Laura. Ya lo estamos mirando: en unos minutos te escribimos aquí con el precio final para 2 personas.",
    );
    expect(TEXTOS_CLIENTE.pagoRecibido(sol())).toBe("Recibido, Laura. En cuanto veamos el ingreso en la cuenta te mandamos el código aquí.");
  });
});

// ---- Barrido de TODO lo que exporta plantillas.ts ----

/** Exportaciones que no son textos: no se barren, pero hay que decirlo aquí. */
const EXCLUIDAS: Record<string, string> = {
  fechasCortas: "ayudante de formato de fechas",
  fechasLargas: "ayudante de formato de fechas",
  RUTA_POR_DEFECTO: "constante de ruta; sale dentro de la solicitud de grupo y de la oferta, que sí se barren",
  textoEsperaTitular: "solo va al privado del titular (lleva el nombre a propósito); ni al grupo ni al cliente",
  textoIncidenciaTitular: "solo va al privado del titular (lleva el nombre a propósito)",
  textoBorrarFotoTitular: "solo va al privado del titular",
  VENDEDOR: "constante; sale dentro de la oferta, que sí se barre",
  conceptoPago: "ayudante; sale dentro de la oferta y del pie de la foto, que sí se barren",
  instruccionesPago: "ayudante; sale dentro de la oferta, que sí se barre",
  botonesPago: "botones del grupo, no texto",
  botonIncidencia: "botón del grupo, no texto",
};

const PREGUNTA = "Soy Laura, ¿hay maleta? Mi chat 99887766";
const ARGS_GRUPO: Record<string, (s: SolicitudFila) => unknown[]> = {
  textoSolicitudGrupo: (s) => [s, "2026-12-01T09:00:00.000Z"],
  textoPreguntaGrupo: (s) => [s, PREGUNTA],
  textoPagoGrupo: (s) => [s],
  textoPagoSinFotoGrupo: (s) => [s],
  textoIncidenciaGrupo: (s) => [s],
  textoFaltaConfigGrupo: () => [["el IBAN de cobro", "el texto de devoluciones"]],
  textoImporteNoValeGrupo: () => [1607],
  textoAvisoPrecioGrupo: (s) => [s],
  textoEsperaGrupo: (s) => [s, 15],
  textoPasoGrupo: (s) => [s, "precio", "No compensa"],
  textoVistaPreviaGrupo: () => ["Tu oferta\nTotal: 1.607 €"],
  textoNoLoEnvioGrupo: () => [["porcentaje", "telefono", "correo", "usuario", "enlace"]],
  textoNoCompensaGrupo: () => [22, 30],
  textoHechoGrupo: (s) => [s, "oferta"],
  textoCodigoEntregadoGrupo: (s) => [s, "11:30", 90],
  textoSustituyeGrupo: (s) => [s],
  textoCambiadoGrupo: (s) => [s],
  textoNoEnviadoGrupo: (s) => [s],
};

type Plantillas = typeof import("@/lib/vuelos/plantillas");

/** Recorre Object.entries del módulo y clasifica cada export por nombre; falla si alguno no encaja. */
function barrer(M: Plantillas, s: SolicitudFila) {
  const grupo: string[] = [];
  const cliente: string[] = [];
  const sinClasificar: string[] = [];
  const oferta = M.ofertaCliente(s, { porPersona: 803.5, pagoCodigo: 80, iban: "ES91 2100 0418 4502 0005 1332" });
  const codigo = M.codigoCliente(s, "AB-1234");
  for (const [nombre, valor] of Object.entries(M)) {
    if (nombre in EXCLUIDAS) continue;
    if (/^texto.+Grupo$/.test(nombre) && typeof valor === "function") {
      const args = ARGS_GRUPO[nombre];
      if (!args) {
        sinClasificar.push(`${nombre} (sin argumentos de prueba)`);
        continue;
      }
      const t = (valor as (...a: unknown[]) => string | undefined)(...args(s));
      if (typeof t === "string") grupo.push(t);
    } else if (nombre === "TEXTOS_CLIENTE") {
      for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
        if (typeof v === "string") cliente.push(v);
        else if (typeof v === "function") cliente.push((v as (a: unknown) => string)(k === "fueraDeHorario" ? "mañana a las 9:00" : s));
        else sinClasificar.push(`TEXTOS_CLIENTE.${k}`);
      }
    } else if (nombre === "ofertaCliente") cliente.push(JSON.stringify(oferta));
    else if (nombre === "codigoCliente") cliente.push(JSON.stringify(codigo));
    else if (nombre === "ofertaComoTexto") {
      cliente.push((valor as typeof M.ofertaComoTexto)(oferta));
      cliente.push((valor as typeof M.ofertaComoTexto)(M.ofertaCliente({ ...s, estado: "ofertada" }, { porPersona: 803.5, pagoCodigo: 80, iban: "ES00 0000" })));
    }
    else if (nombre === "codigoComoTexto") cliente.push((valor as typeof M.codigoComoTexto)(codigo));
    else sinClasificar.push(nombre);
  }
  return { grupo, cliente, sinClasificar };
}

async function cargar(valores: Record<string, unknown>): Promise<Plantillas> {
  vi.resetModules();
  vi.doMock("@/data/vuelos", async () => ({ ...(await vi.importActual<object>("@/data/vuelos")), ...valores }));
  return import("@/lib/vuelos/plantillas");
}

afterEach(() => {
  vi.doUnmock("@/data/vuelos");
  vi.resetModules();
});

const VARIANTES: Record<string, Record<string, unknown>> = {
  "con los datos pendientes (null)": {},
  "con validez y casilla del código rellenadas": {
    VUELOS_VALIDEZ_OFERTA: "24 h",
    VUELOS_CAMPO_CODIGO_IBERIA: "la casilla «Código promocional»",
  },
};

describe.each(Object.entries(VARIANTES))("barrido de exportaciones %s", (_n, valores) => {
  it("todo export está clasificado o excluido a propósito", async () => {
    const M = await cargar(valores);
    const { grupo, cliente, sinClasificar } = barrer(M, sol());
    expect(sinClasificar).toEqual([]);
    expect(grupo.length).toBe(18);
    expect(cliente.length).toBe(22);
  });
  it("ningún texto del grupo lleva nombre, chat ni hash", async () => {
    const M = await cargar(valores);
    for (const t of barrer(M, sol()).grupo) {
      expect(t).not.toContain("Laura");
      expect(t).not.toContain("99887766");
      expect(t).not.toContain("h4shX9");
    }
  });
  it("ningún texto del cliente habla del grupo, % ni comisión; el vendedor solo sale como beneficiario del pago", async () => {
    const M = await cargar(valores);
    for (const s of [sol(), sol({ personas: 1, precio_iberia: null })]) {
      for (const t of barrer(M, s).cliente) {
        // El nombre del vendedor tiene que estar en la oferta (es a quien se transfiere: lo verá en su banco),
        // pero solo así, como titular de la cuenta; nunca su contacto, el grupo ni lo que gana nadie.
        const sinVendedor = t.replaceAll(M.VENDEDOR, "").replaceAll("a BoletoX25 PLC, IBAN", "");
        expect(sinVendedor).not.toMatch(/%|boletox|grupo|comisi[oó]n|telegram\.me|t\.me\//i);
      }
    }
  });
  it("los textos del cliente pasan el filtro de seguridad", async () => {
    const M = await cargar(valores);
    for (const t of barrer(M, sol()).cliente) {
      const r = revisarParaCliente(t);
      expect(r.ok, t).toBe(true);
    }
  });
  it("con validez y casilla el texto lo refleja", async () => {
    const M = await cargar(valores);
    const o = M.ofertaCliente(sol(), { porPersona: 800, pagoCodigo: 80, iban: "ES00 0000" });
    expect(o.validez).toBe(valores.VUELOS_VALIDEZ_OFERTA ?? null);
    const pasos = M.codigoCliente(sol(), "AB-1234").pasos.join(" ");
    if (valores.VUELOS_CAMPO_CODIGO_IBERIA) expect(pasos).toContain("Código promocional");
    else expect(pasos).toContain("casilla de código promocional o descuento");
  });
});
