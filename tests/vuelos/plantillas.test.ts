import { describe, expect, it } from "vitest";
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
    instrucciones: null,
    codigo: null,
    telegram_chat: "99887766",
    ip_hash: "abc",
    avisado_espera: 0,
    esperando_desde: null,
    creado: "2026-12-01T10:00:00Z",
    actualizado: "2026-12-01T10:00:00Z",
    ...p,
  };
}

const INSTR = "Transferencia a ES91 2100 0418 4502 0005 1332, concepto VJ12";

function textosCliente(s: SolicitudFila): string[] {
  const o = ofertaCliente(s, { porPersona: 803.5, instrucciones: INSTR });
  const c = codigoCliente(s, "ab-1234");
  return [
    TEXTOS_CLIENTE.recibido(s),
    TEXTOS_CLIENTE.mirando,
    TEXTOS_CLIENTE.sinPlazas,
    TEXTOS_CLIENTE.noLlega,
    TEXTOS_CLIENTE.pagoRecibido(s),
    TEXTOS_CLIENTE.fueraDeHorario("mañana a las 9:00"),
    ofertaComoTexto(o),
    codigoComoTexto(c),
    JSON.stringify(o),
    JSON.stringify(c),
  ];
}

describe("plantillas del grupo", () => {
  it("textoSolicitudGrupo sigue el lienzo", () => {
    const t = textoSolicitudGrupo(sol());
    expect(t).toContain("n.º 12");
    expect(t).toContain("6 – 14 dic");
    expect(t).toContain("2 personas");
    expect(t).toContain("846 € por persona");
    expect(t).toContain("≈ 804 €");
    expect(t).toContain("Madrid – Tokio directo");
  });
  it("singular y sin precio de Iberia", () => {
    const t = textoSolicitudGrupo(sol({ personas: 1, precio_iberia: null }));
    expect(t).toContain("1 persona");
    expect(t).not.toContain("2 personas");
    expect(t).not.toContain("Iberia visto");
  });
  it("ninguna plantilla de grupo lleva nombre, chat ni hash", () => {
    const s = sol();
    const textos = [
      textoSolicitudGrupo(s),
      textoPreguntaGrupo(s, "Soy Laura, ¿hay maleta incluida? Mi correo laura@x.es y 612345678"),
      textoPagoGrupo(s),
      textoEsperaGrupo(s),
    ];
    for (const t of textos) {
      expect(t).not.toContain("Laura");
      expect(t).not.toContain("99887766");
      expect(t).not.toContain("abc");
      expect(t).not.toContain("laura@x.es");
      expect(t).not.toContain("612345678");
    }
    expect(textos[1]).toContain("n.º 12");
    expect(textos[1]).toContain("¿hay maleta incluida?");
    expect(textos[2]).toBe("n.º 12: el cliente dice que ha pagado");
    expect(textoEsperaGrupo(sol({ id: 13 }), 15)).toBe("n.º 13 lleva 15 min sin respuesta. Al cliente le he dicho que lo estamos mirando.");
  });
});

describe("plantillas del cliente", () => {
  it("ofertaCliente calcula como el lienzo", () => {
    const o = ofertaCliente(sol(), { porPersona: 803.5, instrucciones: INSTR });
    expect(o.total).toBe(1607);
    expect(o.totalIberia).toBe(1692);
    expect(o.ahorro).toBe(85);
    expect(o.personas).toBe(2);
    expect(o.fechas).toBe("6 – 14 dic");
    expect(o.ruta).toBe("Madrid – Tokio directo");
    expect(o.validez).toBeNull();
  });
  it("sin precio de Iberia no hay comparación", () => {
    const o = ofertaCliente(sol({ precio_iberia: null }), { porPersona: 800, instrucciones: "x" });
    expect(o.totalIberia).toBeNull();
    expect(o.ahorro).toBeNull();
    expect(ofertaComoTexto(o)).not.toContain("Iberia");
  });
  it("ofertaComoTexto", () => {
    const t = ofertaComoTexto(ofertaCliente(sol(), { porPersona: 803.5, instrucciones: INSTR }));
    expect(t).toContain("Tu oferta");
    expect(t).toContain("1.607 €");
    expect(t).toContain("Iberia 1.692 €");
    expect(t).toContain("Ahorras 85 €");
    expect(t).toContain("Cómo pagar: " + INSTR);
  });
  it("codigoCliente con textos genéricos", () => {
    const c = codigoCliente(sol(), "ab-1234");
    expect(c.codigo).toBe("ab-1234");
    expect(c.pasos).toEqual([
      "Busca en iberia.com el vuelo del 6 al 14 de diciembre.",
      "Al pagar en iberia.com, mete el código en la casilla de código promocional o descuento.",
      "Paga el vuelo a tu nombre. ¡Buen viaje!",
    ]);
    expect(codigoComoTexto(c)).toContain("ab-1234");
  });
  it("saludo y pago recibido con el nombre", () => {
    expect(TEXTOS_CLIENTE.recibido(sol())).toBe(
      "Gracias, Laura. Ya lo estamos mirando: en unos minutos te escribimos aquí con el precio final para 2 personas.",
    );
    expect(TEXTOS_CLIENTE.pagoRecibido(sol())).toBe("Recibido, Laura. Lo comprobamos y te mandamos el código aquí.");
  });
  it("ningún texto del cliente nombra al colaborador, grupo, % ni comisión", () => {
    for (const s of [sol(), sol({ personas: 1, precio_iberia: null })]) {
      for (const t of textosCliente(s)) {
        expect(t).not.toMatch(/%|boletox|boletox25|grupo|comisi[oó]n/i);
      }
    }
  });
  it("los textos para Telegram pasan el filtro", () => {
    const s = sol();
    for (const t of textosCliente(s).slice(0, 8)) {
      const r = revisarParaCliente(t);
      expect(r.ok, t).toBe(true);
    }
  });
});
