import {
  VUELOS_CAMPO_CODIGO_IBERIA,
  VUELOS_COLABORADOR,
  VUELOS_DEVOLUCIONES,
  VUELOS_VALIDEZ_OFERTA,
  calcularEstimado,
  euros,
} from "@/data/vuelos";
import { hoyMadrid, horaMadrid } from "./fecha";
import { limpiarDeCliente, type Motivo } from "./filtro";
import type { SolicitudFila } from "./tipos";

/**
 * Tarjeta de oferta que ve el cliente (se guarda como JSON en `mensajes.texto`). Lleva todo lo que hay que
 * saber antes de pagar: quién vende el código, qué se paga a quién, los pasos y qué pasa si algo falla.
 */
export type MensajeOferta = {
  ruta: string;
  fechas: string;
  personas: number;
  /** Lo que paga en total: código + billete. */
  total: number;
  /** Precio de iberia.com sin código para todos, comprobado al preparar la oferta. */
  totalIberia: number | null;
  ahorro: number | null;
  porPersona: number;
  /** Al vendedor del código. */
  pagoCodigo: number;
  /** A Iberia, en iberia.com, con el código aplicado. */
  pagoIberia: number;
  vendedor: string;
  /** La transferencia del código: importe, vendedor, IBAN y concepto. */
  instrucciones: string;
  pasos: string[];
  devoluciones: string | null;
  validez: string | null;
  /** true si sustituye a una oferta ya enviada (la solicitud estaba en «ofertada»). */
  actualizada: boolean;
};

/** Tarjeta con el código que ve el cliente. */
export type MensajeCodigo = { codigo: string; pasos: string[] };

/** La solicitud no guarda la ruta: de momento el servicio es solo este vuelo. */
export const RUTA_POR_DEFECTO = "Madrid – Tokio directo";

/** «BoletoX25 PLC (Malta)»: quien vende el código, tal como lo ve el cliente antes de pagar. */
export const VENDEDOR = `${VUELOS_COLABORADOR.nombre} (${VUELOS_COLABORADOR.pais})`;

/** Concepto de la transferencia: con él se comprueba el ingreso en el banco. */
export function conceptoPago(s: Pick<SolicitudFila, "id">): string {
  return `VJ-${s.id}`;
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function partes(f: string): { d: number; m: number } {
  const [, m, d] = f.slice(0, 10).split("-").map(Number);
  return { d, m: m - 1 };
}

/** "2026-12-06", "2026-12-14" → "6 – 14 dic" */
export function fechasCortas(ida: string, vuelta: string): string {
  const a = partes(ida);
  const b = partes(vuelta);
  return a.m === b.m ? `${a.d} – ${b.d} ${MESES_CORTOS[b.m]}` : `${a.d} ${MESES_CORTOS[a.m]} – ${b.d} ${MESES_CORTOS[b.m]}`;
}

/** "2026-12-06", "2026-12-14" → "del 6 al 14 de diciembre" */
export function fechasLargas(ida: string, vuelta: string): string {
  const a = partes(ida);
  const b = partes(vuelta);
  return a.m === b.m
    ? `del ${a.d} al ${b.d} de ${MESES_LARGOS[b.m]}`
    : `del ${a.d} de ${MESES_LARGOS[a.m]} al ${b.d} de ${MESES_LARGOS[b.m]}`;
}

function personas(n: number): string {
  return `${n} ${n === 1 ? "persona" : "personas"}`;
}

function diaCorto(iso: string): string {
  const { d, m } = partes(iso);
  return `${d} ${MESES_CORTOS[m]}`;
}

// ---------- Textos para el grupo del colaborador: sin nombre, contacto ni identificadores ----------

/** «6 dic, 10:14» (hora de Madrid) de un instante ISO. */
function cuandoCorto(iso: string): string {
  const d = new Date(iso);
  return `${diaCorto(hoyMadrid(d))}, ${horaMadrid(d)}`;
}

/** `visto` = instante ISO en que se vio el precio de Iberia (avisos.visto_en); sin él no se pone fecha. */
export function textoSolicitudGrupo(s: SolicitudFila, visto: string | null): string {
  const lineas = [`Nueva solicitud n.º ${s.id}`, `${RUTA_POR_DEFECTO} · ${fechasCortas(s.ida, s.vuelta)} · ${personas(s.personas)}`];
  if (s.precio_iberia !== null) {
    lineas.push(`Iberia visto: ${euros(s.precio_iberia)} por persona${visto ? ` (${cuandoCorto(visto)})` : ""}`);
    const e = calcularEstimado(String(s.precio_iberia), 1);
    if (e) lineas.push(`Mostrado al cliente: ≈ ${euros(e.total)} por persona`);
  }
  return lineas.join("\n");
}

export function textoPreguntaGrupo(s: SolicitudFila, texto: string): string {
  return `n.º ${s.id}: el cliente pregunta\n${limpiarDeCliente(texto, s.nombre)}`;
}

const COMPROBAR_INGRESO = "Pulsad «Ingreso comprobado» solo cuando el dinero esté en la cuenta: la foto sola no basta.";

/** Pie de la foto del justificante. */
export function textoPagoGrupo(s: SolicitudFila): string {
  const importe = s.pago_codigo !== null ? `${euros(s.pago_codigo)} ` : "";
  return `n.º ${s.id}: el cliente dice que ha pagado ${importe}con el concepto ${conceptoPago(s)}.\n${COMPROBAR_INGRESO}`;
}

/** Si la foto no llega al grupo: el pago se comprueba igual, en el banco. */
export function textoPagoSinFotoGrupo(s: SolicitudFila): string {
  return `${textoPagoGrupo(s)}\nLa foto del justificante no ha llegado aquí; mirad el ingreso por el concepto.`;
}

export function textoEsperaGrupo(s: SolicitudFila, minutos = 15): string {
  const pago = s.estado === "pagada" ? ` Pago pendiente de comprobar (concepto ${conceptoPago(s)}).` : "";
  return `n.º ${s.id} lleva ${minutos} min sin respuesta. Al cliente le he dicho que lo estamos mirando.${pago}`;
}

/** Botones de un pago por comprobar (en la foto del justificante o en el aviso de espera). */
export function botonesPago(s: Pick<SolicitudFila, "id">) {
  return [
    [
      { texto: "Ingreso comprobado", dato: `pagook:${s.id}` },
      { texto: "No me llega", dato: `nollega:${s.id}` },
    ],
  ];
}

export function botonIncidencia(s: Pick<SolicitudFila, "id">) {
  return [[{ texto: "Abrir incidencia", dato: `incidencia:${s.id}` }]];
}

export function textoIncidenciaGrupo(s: SolicitudFila): string {
  return `n.º ${s.id}: incidencia abierta. Contestad al cliente respondiendo a sus mensajes; cuando esté resuelta (código nuevo o devolución hecha), pulsad «Cerrar incidencia».`;
}

/** Solo para el privado del titular: puede llevar el nombre de pila del cliente. */
export function textoIncidenciaTitular(s: SolicitudFila): string {
  return `n.º ${s.id} (${s.nombre}): incidencia abierta en el grupo.`;
}

/** Solo para el privado del titular. */
export function textoBorrarFotoTitular(s: SolicitudFila): string {
  return `n.º ${s.id}: no he podido borrar del grupo la foto del justificante (Telegram no deja pasadas 48 h). Bórrala a mano.`;
}

export function textoFaltaConfigGrupo(falta: string[]): string {
  return `Todavía no se pueden enviar ofertas: falta ${falta.join(" y ")}. Avisad al titular.`;
}

export function textoImporteNoValeGrupo(total: number): string {
  return `El código tiene que costar más de 0 € y menos que el total (${euros(total)}).`;
}

/** Solo para el privado del titular: puede llevar el nombre de pila del cliente. */
export function textoEsperaTitular(s: SolicitudFila, minutos = 15): string {
  return `n.º ${s.id} (${s.nombre}) lleva ${minutos} min sin respuesta del grupo.`;
}

/** Lo que el bot pide al grupo en cada paso (con respuesta forzada). */
export type PasoGrupo = "precio_iberia" | "precio" | "importe" | "codigo" | "respuesta";

const PREGUNTAS_GRUPO: Record<PasoGrupo, string> = {
  precio_iberia: "precio de Iberia en iberia.com ahora, por persona en euros",
  precio: "precio final por persona en euros",
  importe: "lo que paga el cliente por el código, en total, en euros",
  codigo: "código",
  respuesta: "respuesta al cliente",
};

/** Pista al abrir una oferta: el precio del aviso, para comparar con el de ahora. */
export function textoAvisoPrecioGrupo(s: SolicitudFila): string | undefined {
  return s.precio_iberia === null ? undefined : `Último precio visto: ${euros(s.precio_iberia)} por persona. Comprueba el de ahora.`;
}

/** «n.º 12 · precio final por persona en euros», con un aviso delante si se vuelve a preguntar. */
export function textoPasoGrupo(s: SolicitudFila, paso: PasoGrupo, aviso?: string): string {
  return `${aviso ? `${aviso}\n` : ""}n.º ${s.id} · ${PREGUNTAS_GRUPO[paso]}`;
}

/** `textoCliente` es exactamente lo que recibirá el cliente (ya pasado por el filtro). */
export function textoVistaPreviaGrupo(textoCliente: string): string {
  return `Vista previa de lo que verá el cliente:\n\n${textoCliente}`;
}

const MOTIVOS_GRUPO: Record<Motivo, string> = {
  porcentaje: "un porcentaje",
  telefono: "un teléfono",
  correo: "un correo",
  usuario: "un @usuario",
  enlace: "un enlace",
};

export function textoNoLoEnvioGrupo(motivos: Motivo[]): string {
  const p = motivos.map((m) => MOTIVOS_GRUPO[m] ?? m);
  const lista = p.length > 1 ? `${p.slice(0, -1).join(", ")} y ${p.at(-1)}` : (p[0] ?? "algo que no puede ir");
  return `No lo envío: lleva ${lista}. Escríbelo otra vez.`;
}

export function textoNoCompensaGrupo(ahorro: number, minimo: number): string {
  return `No compensa: el ahorro sería de ${euros(Math.max(0, ahorro))}; mínimo ${euros(minimo)}.`;
}

export type HechoGrupo = "oferta" | "respuesta" | "sinPlazas" | "noLlega" | "incidenciaCerrada";

export function textoHechoGrupo(s: SolicitudFila, que: HechoGrupo): string {
  switch (que) {
    case "oferta":
      return `Oferta enviada al cliente de n.º ${s.id}.`;
    case "respuesta":
      return `Respuesta enviada al cliente de n.º ${s.id}.`;
    case "sinPlazas":
      return `n.º ${s.id}: le he dicho al cliente que ahora no hay plazas.`;
    case "noLlega":
      return `n.º ${s.id}: le he pedido al cliente que mande el justificante otra vez.`;
    case "incidenciaCerrada":
      return `n.º ${s.id}: incidencia cerrada.`;
  }
}

export function textoSustituyeGrupo(s: SolicitudFila): string {
  return `n.º ${s.id} ya tiene una oferta enviada; esta la sustituirá.`;
}

export function textoCambiadoGrupo(s: SolicitudFila): string {
  return `n.º ${s.id} ha cambiado de estado; no lo envío.`;
}

export function textoNoEnviadoGrupo(s: SolicitudFila): string {
  return `Guardada pero no se pudo enviar: n.º ${s.id}. Pulsa otra vez.`;
}

/** `hora` en Madrid (HH:MM); `minutos` desde que se creó la solicitud. */
export function textoCodigoEntregadoGrupo(s: SolicitudFila, hora: string, minutos: number): string {
  return `Código entregado al cliente de n.º ${s.id} a las ${hora}: ${minutos} min desde la solicitud.`;
}

// ---------- Textos para el cliente: siempre «el equipo de ViajaJapón» ----------

export const TEXTOS_CLIENTE = {
  recibido: (s: SolicitudFila) =>
    `Gracias, ${s.nombre}. Ya lo estamos mirando: en unos minutos te escribimos aquí con el precio final para ${personas(s.personas)}.`,
  mirando: "Seguimos con ello: en cuanto tengamos el precio final te escribimos aquí.",
  mirandoPago: "Seguimos con ello: en cuanto comprobemos el pago te mandamos el código aquí.",
  sinPlazas:
    "Hemos mirado esas fechas y ahora mismo no podemos mejorarte el precio. Si quieres, prueba con otras fechas y lo volvemos a mirar.",
  noLlega:
    "Todavía no nos consta el pago. Comprueba que lo has hecho tal como indica la oferta y mándanos el justificante otra vez.",
  pagoRecibido: (s: SolicitudFila) =>
    `Recibido, ${s.nombre}. En cuanto veamos el ingreso en la cuenta te mandamos el código aquí.`,
  incidencia: "Lo estamos revisando con prioridad. Te escribimos aquí en cuanto lo tengamos resuelto.",
  incidenciaCerrada: "Damos el caso por resuelto. Si necesitas algo más, escríbenos aquí.",
  ofertaActualizada: "Oferta actualizada: sustituye a la anterior.",
  telegramEnlazado: "Hecho: a partir de ahora también te escribimos aquí.",
  enlaceOcupado: "Este enlace ya está conectado a otro Telegram. Si eres tú, escríbenos desde la web.",
  // Respuestas fijas del chat privado de Telegram (no llevan datos de ninguna solicitud).
  sinSolicitud: "Para hablar con nosotros entra en viajajapon.com/vuelos-a-japon",
  comoFoto: "Mándalo como foto, por favor.",
  sinOfertaPendiente: "Todavía no hay una oferta pendiente de pago.",
  reintentar: "No nos ha llegado bien. Prueba otra vez en un momento.",
  mensajeLargo: "Es demasiado largo: escríbelo en menos de 1.000 caracteres.",
  /** `apertura` ya viene escrita en español («mañana a las 9:00»); darle formato es cosa de quien llama. */
  fueraDeHorario: (apertura: string) => `Ahora mismo estamos fuera de horario. Te respondemos ${apertura}.`,
};

/** La transferencia del código, con el concepto para comprobar el ingreso. */
export function instruccionesPago(s: Pick<SolicitudFila, "id">, pagoCodigo: number, iban: string): string {
  return `transferencia de ${euros(pagoCodigo)} a ${VUELOS_COLABORADOR.nombre}, IBAN ${iban}, concepto ${conceptoPago(s)}`;
}

export function ofertaCliente(
  s: SolicitudFila,
  o: { porPersona: number; pagoCodigo: number; iban: string; ruta?: string },
): MensajeOferta {
  const total = Math.round(o.porPersona * s.personas);
  const totalIberia = s.precio_iberia === null ? null : s.precio_iberia * s.personas;
  const pagoIberia = total - o.pagoCodigo;
  const instrucciones = instruccionesPago(s, o.pagoCodigo, o.iban);
  const comprobar =
    totalIberia === null
      ? `Antes de pagar, entra en iberia.com y comprueba que el vuelo ${fechasLargas(s.ida, s.vuelta)} sigue disponible.`
      : `Antes de pagar, entra en iberia.com y comprueba que el vuelo ${fechasLargas(s.ida, s.vuelta)} sigue costando ${euros(totalIberia)} o menos para ${personas(s.personas)}. Si ha subido, escríbenos aquí antes de pagar nada.`;
  return {
    ruta: o.ruta ?? RUTA_POR_DEFECTO,
    fechas: fechasCortas(s.ida, s.vuelta),
    personas: s.personas,
    total,
    totalIberia,
    ahorro: totalIberia === null ? null : totalIberia - total,
    porPersona: o.porPersona,
    pagoCodigo: o.pagoCodigo,
    pagoIberia,
    vendedor: VENDEDOR,
    instrucciones,
    pasos: [
      comprobar,
      `Paga el código: ${instrucciones}.`,
      "Sube aquí el justificante. En cuanto el dinero llegue a la cuenta te mandamos el código.",
      `Con el código compras el billete a tu nombre en iberia.com: te costará unos ${euros(pagoIberia)}.`,
    ],
    devoluciones: VUELOS_DEVOLUCIONES,
    validez: VUELOS_VALIDEZ_OFERTA,
    actualizada: s.estado === "ofertada",
  };
}

export function codigoCliente(s: SolicitudFila, codigo: string): MensajeCodigo {
  return {
    codigo,
    pasos: [
      `Busca en iberia.com el vuelo ${fechasLargas(s.ida, s.vuelta)}.`,
      VUELOS_CAMPO_CODIGO_IBERIA
        ? `Al pagar, mete el código en ${VUELOS_CAMPO_CODIGO_IBERIA}.`
        : "Al pagar en iberia.com, mete el código en la casilla de código promocional o descuento.",
      "Paga el vuelo a tu nombre. ¡Buen viaje!",
      "Si algo falla al usar el código, escríbenos aquí mismo y lo resolvemos contigo.",
    ],
  };
}

/** Misma tarjeta en texto plano, para quien sigue la conversación por Telegram. */
export function ofertaComoTexto(m: MensajeOferta): string {
  const lineas = [
    ...(m.actualizada ? [TEXTOS_CLIENTE.ofertaActualizada] : []),
    m.validez ? `Tu oferta · válida ${m.validez}` : "Tu oferta",
    `${m.ruta} · ${m.fechas} · ${personas(m.personas)}`,
    m.totalIberia === null ? `Total: ${euros(m.total)}` : `Total: ${euros(m.total)} (Iberia ${euros(m.totalIberia)})`,
  ];
  if (m.ahorro !== null && m.ahorro > 0) lineas.push(`Ahorro estimado: ${euros(m.ahorro)}`);
  lineas.push(
    `Código de descuento, a ${m.vendedor}: ${euros(m.pagoCodigo)}`,
    `Billete, a Iberia en iberia.com: ${euros(m.pagoIberia)}`,
    "Cómo seguir:",
    ...m.pasos.map((p, i) => `${i + 1}. ${p}`),
  );
  if (m.devoluciones) lineas.push(m.devoluciones);
  return lineas.join("\n");
}

export function codigoComoTexto(m: MensajeCodigo): string {
  return [`Pago confirmado. Tu código de descuento: ${m.codigo}`, ...m.pasos.map((p, i) => `${i + 1}. ${p}`)].join("\n");
}
