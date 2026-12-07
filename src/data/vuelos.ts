/**
 * Servicio «Te mejoramos el vuelo a Japón» (acuerdo con un colaborador que vende códigos de
 * descuento de Iberia; el lector compra el vuelo a su nombre en iberia.com).
 *
 * El servicio está APAGADO mientras GET /api/vuelos no diga lo contrario: hace falta
 * VUELOS_ACTIVO=1 y el bot de avisos configurado (TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID).
 * El colaborador recibe la solicitud con el nombre y el contacto del lector y es quien le escribe.
 * Las solicitudes llegan solo al titular por Telegram y él se las reenvía al colaborador.
 * Plan completo: marketing/planes/plan-vuelos-boletox-2026-11-16.md
 * (privado, fuera del repositorio).
 */
export const VUELOS = {
  /** Plazo de respuesta que se promete al lector, en horas. */
  respuestaHoras: 24,
  /** Horas que la oferta mantiene el precio una vez enviada. */
  validezHoras: 24,
  /** Quién vende el código y atiende al lector. Sin nombre, la página muestra «pendiente de confirmar». */
  colaborador: { nombre: "BoletoX25 PLC", pais: "Malta", nif: "" },
  /** WhatsApp público en formato internacional sin «+» ni espacios (p. ej. "34600000000"). Vacío = sin botón. */
  whatsapp: "",
  /** Usuario público de Telegram sin «@». Vacío = sin botón. */
  telegram: "",
} as const;

/** Mensaje que se abre ya escrito en WhatsApp o Telegram. */
export const VUELOS_MENSAJE_DIRECTO =
  "Hola, quiero que me mejoréis el precio de un vuelo a Japón.\n" +
  "Salgo de: \nFechas (ida y vuelta): \nPersonas: \nMaletas por persona: \nPrecio que he visto y dónde: ";

export function whatsappHref() {
  return VUELOS.whatsapp ? `https://wa.me/${VUELOS.whatsapp}?text=${encodeURIComponent(VUELOS_MENSAJE_DIRECTO)}` : null;
}
export function telegramHref() {
  return VUELOS.telegram ? `https://t.me/${VUELOS.telegram}` : null;
}

export const VUELOS_ORIGENES = ["Madrid", "Barcelona"] as const;
export const VUELOS_DESTINOS = ["Tokio", "Osaka", "Me da igual"] as const;
export const VUELOS_FLEXIBILIDAD = ["Fechas fijas", "Puedo mover 3 días", "Soy flexible"] as const;
export const VUELOS_CLASES = ["Turista", "Turista Premium", "Business"] as const;
export const VUELOS_VISTO_EN = ["iberia.com", "Skyscanner", "Google Flights", "Otro sitio"] as const;
export const VUELOS_PRIORIDAD = ["Vuelo directo", "El precio", "Las maletas"] as const;
export const VUELOS_CANALES = ["WhatsApp", "Telegram", "Correo"] as const;
export const VUELOS_MALETAS = ["1", "2", "3 o más"] as const;

/** Tamaño máximo de la captura (bytes). */
export const VUELOS_CAPTURA_MAX = 5 * 1024 * 1024;
export const VUELOS_CAPTURA_TIPOS = ["image/jpeg", "image/png", "image/webp"] as const;

/**
 * Precio estimado del formulario (fase 1, diseño «VuelosEstimado» del lienzo): el lector escribe lo
 * que le sale en iberia.com y ve al momento lo que pagaría con el colaborador. Con `null` la caja
 * no se muestra. Ejemplos:
 *   Solo ahorro neto: { descuento: 0.05, codigo: null, ahorroMinimo: 30 }
 *   Con desglose:     { descuento: 0.1, codigo: { tipo: "porcentaje", valor: 0.045 }, ahorroMinimo: 30 }
 */
export type ReglaEstimado = {
  /** Con `codigo`, descuento del código sobre el total de Iberia; sin él, ahorro neto que se enseña. */
  descuento: number;
  /** Lo que paga el lector por el código (% del total de Iberia o importe fijo). `null` = no se enseña el desglose. */
  codigo: { tipo: "porcentaje"; valor: number } | { tipo: "fijo"; valor: number; porPersona: boolean } | null;
  /** Por debajo de este ahorro neto (en euros) se dice que el código no compensa. */
  ahorroMinimo: number;
};

/**
 * Regla del titular (22-nov-2026): el código es de hasta un 10 %; al cliente se le mejora un 5-6 % y
 * el resto se reparte entre el colaborador y ViajaJapón. Se enseña solo el ahorro neto, por lo bajo
 * (5 %), para que la oferta real nunca sea peor que la estimación. Ni el 10 % ni el reparto salen en la web.
 */
export const VUELOS_ESTIMADO: ReglaEstimado | null = { descuento: 0.05, codigo: null, ahorroMinimo: 30 };

export type Estimado = {
  precio: number;
  descuento: number;
  coste: number;
  total: number;
  porPersona: number;
  precioPorPersona: number;
  ahorro: number;
  compensa: boolean;
};

/** "2.400", "2400", "1.240,50" o "1240.5" → número en euros, o null. */
export function leerPrecio(texto: string): number | null {
  const t = texto.replace(/[\s€]/g, "");
  if (!t) return null;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t;
  const n = Number(normal);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Cuenta del precio estimado con la regla del colaborador; null sin regla o sin precio válido. */
export function calcularEstimado(precioTexto: string, personas: number, regla: ReglaEstimado | null = VUELOS_ESTIMADO): Estimado | null {
  const precio = leerPrecio(precioTexto);
  if (!regla || precio === null || personas < 1) return null;
  const descuento = Math.round(precio * regla.descuento);
  const c = regla.codigo;
  const coste = c ? Math.round(c.tipo === "porcentaje" ? precio * c.valor : c.valor * (c.porPersona ? personas : 1)) : 0;
  const total = Math.round(precio - descuento + coste);
  const ahorro = Math.round(precio - total);
  return {
    precio: Math.round(precio),
    descuento,
    coste,
    total,
    porPersona: Math.round(total / personas),
    precioPorPersona: Math.round(precio / personas),
    ahorro,
    compensa: ahorro >= regla.ahorroMinimo,
  };
}

/** 2400 → "2.400 €" */
export function euros(n: number): string {
  // A mano: Intl en es-ES no agrupa los números de cuatro cifras («2400»).
  const signo = n < 0 ? "−" : "";
  return `${signo}${Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;
}

/** Días que un aviso de precio sigue siendo «reciente» para enseñarlo en la web. */
export const VUELOS_AVISO_MAX_DIAS = 7;

export type VuelosFotoTemporada = {
  etiqueta: string;
  src: string;
  alt: string;
  credito: string | null;
};

const FOTO_MOMIJI = {
  src: "/images/propias/kioto-kiyomizu-momiji-vistas.jpg",
  alt: "Arces rojos en otoño con las vistas de Kioto desde el templo Kiyomizu-dera",
  credito: null,
};
const FOTO_FUSHIMI = {
  src: "/images/fushimi-inari-toriis.jpg",
  alt: "Pasillo de torii naranjas en el santuario Fushimi Inari de Kioto",
  credito: "Basile Morin, CC BY-SA 4.0",
};
const FOTO_SAKURA = {
  src: "/images/sakura-cerezos.jpg",
  alt: "Cerezos en flor con los pétalos rosas en plena primavera japonesa",
  credito: "Suicasmo, CC BY-SA 4.0",
};
const FOTO_SHIBUYA = {
  src: "/images/tokio-shibuya-noche.jpg",
  alt: "El cruce de Shibuya en Tokio de noche, lleno de luces y de gente",
  credito: "Maarten Heerlien, CC BY 2.0",
};

/** Foto, etiqueta y crédito por mes (1 = enero) de la fecha de ida. */
export const VUELOS_FOTOS_TEMPORADA: Record<number, VuelosFotoTemporada> = {
  1: { etiqueta: "Enero · invierno", ...FOTO_FUSHIMI },
  2: { etiqueta: "Febrero · invierno", ...FOTO_FUSHIMI },
  3: { etiqueta: "Marzo · sakura", ...FOTO_SAKURA },
  4: { etiqueta: "Abril · sakura", ...FOTO_SAKURA },
  5: { etiqueta: "Mayo · primavera", ...FOTO_SHIBUYA },
  6: { etiqueta: "Junio · lluvias", ...FOTO_SHIBUYA },
  7: { etiqueta: "Julio · verano", ...FOTO_SHIBUYA },
  8: { etiqueta: "Agosto · verano", ...FOTO_SHIBUYA },
  9: { etiqueta: "Septiembre · fin del verano", ...FOTO_SHIBUYA },
  10: { etiqueta: "Octubre · otoño", ...FOTO_SHIBUYA },
  11: { etiqueta: "Noviembre · momiji", ...FOTO_MOMIJI },
  12: { etiqueta: "Diciembre · otoño tardío", ...FOTO_MOMIJI },
};

/** Dominios a los que puede enlazar un texto para el cliente (los subdominios también valen). */
export const VUELOS_DOMINIOS_PERMITIDOS = ["iberia.com", "viajajapon.com"] as const;

/** Horario de atención en horas de Europe/Madrid (de `inicio`:00 a `fin`:00). `null` = provisional de 9 a 22 (horario.ts). */
export const VUELOS_HORARIO: { inicio: number; fin: number } | null = null;

/** Cuánto dura la oferta, tal como se escribe en la tarjeta («24 h»). `null` = no se dice. */
export const VUELOS_VALIDEZ_OFERTA: string | null = null;

/** Usuario del bot de Telegram (enlace «Seguir por Telegram» del chat: t.me/<bot>?start=<token>). */
export const VUELOS_BOT_TELEGRAM = "viajajaponbot";

/** Cómo se llama la casilla del código en iberia.com. `null` = texto genérico. */
export const VUELOS_CAMPO_CODIGO_IBERIA: string | null = null;
