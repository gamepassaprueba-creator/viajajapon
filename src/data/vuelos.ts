/**
 * Servicio de vuelos directos a Japón: el lector ve en /vuelos-a-japon los vuelos de Iberia con fecha y
 * precio, pide el suyo por el chat de la web o por Telegram, paga el código de descuento a quien lo vende
 * y compra el billete a su nombre en iberia.com.
 *
 * Apagado mientras VUELOS_ACTIVO no sea "1" (con la base D1 y el bot de Telegram configurados): la web
 * enseña la campaña con los botones en pausa y las API responden 503. GET /api/vuelos/ofertas lo dice.
 */
export const VUELOS_COLABORADOR = { nombre: "BoletoX25 PLC", pais: "Malta" } as const;

/** Justificante de pago que sube el cliente: tamaño máximo (bytes) y tipos admitidos. */
export const VUELOS_JUSTIFICANTE_MAX = 5 * 1024 * 1024;
export const VUELOS_JUSTIFICANTE_TIPOS = ["image/jpeg", "image/png", "image/webp"] as const;

/**
 * Precio «con nosotros ≈» que se enseña junto al de Iberia: el ahorro neto, por lo bajo, para que la
 * oferta real nunca sea peor que lo enseñado. Por debajo del ahorro mínimo la salida no se enseña.
 */
export type ReglaEstimado = {
  /** Ahorro neto sobre el precio de Iberia (0.05 = 5 %). */
  descuento: number;
  /** Ahorro mínimo en euros para que compense. */
  ahorroMinimo: number;
};

export const VUELOS_ESTIMADO: ReglaEstimado | null = { descuento: 0.05, ahorroMinimo: 30 };

export type Estimado = {
  precio: number;
  total: number;
  porPersona: number;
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

/** Precio con nosotros a partir del de Iberia; null sin regla o sin precio válido. */
export function calcularEstimado(precioTexto: string, personas: number, regla: ReglaEstimado | null = VUELOS_ESTIMADO): Estimado | null {
  const precio = leerPrecio(precioTexto);
  if (!regla || precio === null || personas < 1) return null;
  const total = Math.round(precio - Math.round(precio * regla.descuento));
  const ahorro = Math.round(precio - total);
  return {
    precio: Math.round(precio),
    total,
    porPersona: Math.round(total / personas),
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

/** Horas que un precio visto sigue en la web (desde la hora exacta del aviso); después se retira solo. */
export const VUELOS_AVISO_MAX_HORAS = 72;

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

/**
 * Qué pasa si el código falla, el precio sube antes de comprar o el cliente se echa atrás: texto que va en
 * cada oferta, antes del pago. Lo pacta el titular con el colaborador. Con `null` el bot no deja enviar
 * ofertas (no se cobra nada sin decir antes cómo se devuelve).
 */
export const VUELOS_DEVOLUCIONES: string | null = null;

/** Cómo se llama la casilla del código en iberia.com. `null` = texto genérico. */
export const VUELOS_CAMPO_CODIGO_IBERIA: string | null = null;
