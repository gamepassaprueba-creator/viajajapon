import { VUELOS_DOMINIOS_PERMITIDOS } from "@/data/vuelos";

export type Motivo = "porcentaje" | "telefono" | "correo" | "usuario" | "enlace";

const OCULTO = "[oculto]";

const RE_CORREO = /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu;
const RE_USUARIO = /(?<![\p{L}\d_@.])@[A-Za-z0-9_]{3,}/gu;
const RE_FECHA_ISO = /\b\d{4}-\d{2}-\d{2}\b/g;
// Tramo de dígitos con espacios, puntos o guiones, con prefijo opcional. Se cuentan los dígitos después.
const RE_TELEFONO = /(?<![\p{L}\d])\+?\d[\d .\-]{5,}\d(?![\p{L}\d])/gu;
// Cualquier `etiqueta.etiqueta` cuya última etiqueta tenga 2 o más letras, con o sin esquema y ruta.
// Para revisar solo cuenta si la última etiqueta va toda en minúsculas o toda en mayúsculas
// (así «pagado.Gracias», sin espacio tras el punto, no se toma por un enlace).
const RE_ENLACE = /(?<![\p{L}\d@.-])(?:https?:\/\/|www\.)?(?:[\p{L}\d-]+\.)+\p{L}{2,}(?![\p{L}\d-])(?:[/?#:][^\s]*)?/gu;

/** Longitud (sin espacios) del IBAN de cada país habitual. Un IBAN solo se quita si mide justo esto. */
const LONGITUD_IBAN: Record<string, number> = {
  ES: 24, FR: 27, DE: 22, IT: 27, PT: 25, GB: 22, NL: 18, BE: 16, IE: 22, LU: 20, AT: 20, CH: 21, MT: 31, PL: 28,
  SE: 24, DK: 18, FI: 18, GR: 27, CY: 28, LT: 20, LV: 21, EE: 20, SK: 24, SI: 19, HR: 21, CZ: 24, HU: 28, RO: 24, BG: 22,
};

/** Sustituye los IBAN de longitud exacta por `por`; no se come lo que venga detrás (un teléfono pegado). */
function sustituirIban(t: string, por: string): string {
  const re = /(?<![\p{L}\d])([A-Z]{2})\d{2}/gu;
  let salida = "";
  let desde = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const largo = LONGITUD_IBAN[m[1]];
    if (!largo || m.index < desde) continue;
    let cuenta = 0;
    let i = m.index;
    while (i < t.length && cuenta < largo) {
      if (/[A-Z0-9]/.test(t[i])) cuenta++;
      else if (!(t[i] === " " && /[A-Z0-9]/.test(t[i + 1] ?? ""))) break;
      i++;
    }
    if (cuenta !== largo || /[A-Za-z0-9]/.test(t[i] ?? "")) continue;
    salida += t.slice(desde, m.index) + por;
    desde = i;
    re.lastIndex = i;
  }
  return salida + t.slice(desde);
}

function digitos(t: string): number {
  return t.replace(/\D/g, "").length;
}

function hayTelefono(t: string): boolean {
  const limpio = sustituirIban(t, " ").replace(RE_FECHA_ISO, " ");
  for (const m of limpio.matchAll(RE_TELEFONO)) {
    if (digitos(m[0]) >= 7) return true;
  }
  return false;
}

function dominioPermitido(host: string): boolean {
  const h = host.toLowerCase();
  return VUELOS_DOMINIOS_PERMITIDOS.some((d) => h === d || h.endsWith(`.${d}`));
}

function hayEnlaceNoPermitido(t: string): boolean {
  for (const m of t.matchAll(RE_ENLACE)) {
    const host = m[0].replace(/^https?:\/\//i, "").split(/[/?#:]/)[0];
    const ultima = host.split(".").pop() ?? "";
    const claro = /^(?:https?:\/\/|www\.)/i.test(m[0]) || /[/?#]/.test(m[0]) || ultima === ultima.toLowerCase() || ultima === ultima.toUpperCase();
    if (claro && !dominioPermitido(host)) return true;
  }
  return false;
}

/** Comprueba un texto que va al cliente: sin porcentajes, teléfonos, correos, usuarios ni enlaces ajenos. */
export function revisarParaCliente(original: string): { ok: true; texto: string } | { ok: false; motivos: Motivo[] } {
  const texto = original.normalize("NFKC");
  const motivos: Motivo[] = [];
  const sinCorreos = texto.replace(RE_CORREO, " ");
  if (/%|\bpor\s*[- ]?\s*(?:cien|ciento|100)\b/i.test(texto)) motivos.push("porcentaje");
  if (hayTelefono(texto)) motivos.push("telefono");
  if (sinCorreos !== texto) motivos.push("correo");
  if (new RegExp(RE_USUARIO.source, "u").test(sinCorreos)) motivos.push("usuario");
  if (hayEnlaceNoPermitido(sinCorreos)) motivos.push("enlace");
  return motivos.length ? { ok: false, motivos } : { ok: true, texto: original };
}

const VARIANTES: Record<string, string> = { a: "aàáâäã", e: "eèéêë", i: "iìíîï", o: "oòóôöõ", u: "uùúûü", n: "nñ", c: "cç" };

/** Palabra → patrón que ignora mayúsculas y acentos. */
function patronPalabra(palabra: string): string {
  const base = palabra.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return [...base].map((c) => (VARIANTES[c] ? `[${VARIANTES[c]}]` : c)).join(""); // solo letras: no hace falta escapar
}

/**
 * Quita del texto de un cliente su nombre (cada palabra de 3 letras o más), teléfonos, correos, enlaces,
 * IBAN y @usuarios antes de enseñarlo al colaborador.
 */
export function limpiarDeCliente(original: string, nombre: string): string {
  let t = original.normalize("NFKC").replace(RE_CORREO, OCULTO);
  t = t.replace(RE_ENLACE, OCULTO).replace(RE_USUARIO, OCULTO);
  t = sustituirIban(t, OCULTO);
  t = t.replace(RE_TELEFONO, (m) => (digitos(m) >= 7 ? OCULTO : m));
  const palabras = (nombre.normalize("NFKC").match(/\p{L}+/gu) ?? []).filter((w) => w.length >= 3);
  if (palabras.length) {
    t = t.replace(new RegExp(`(?<![\\p{L}\\d])(?:${palabras.map(patronPalabra).join("|")})(?![\\p{L}\\d])`, "giu"), OCULTO);
  }
  return t;
}

/** Código de descuento en mayúsculas (4 a 30 caracteres A-Z, 0-9 o guion), o null. */
export function codigoValido(texto: string): string | null {
  const c = texto.trim().toUpperCase();
  return /^[A-Z0-9-]{4,30}$/.test(c) ? c : null;
}
