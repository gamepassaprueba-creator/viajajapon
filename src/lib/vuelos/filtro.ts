import { VUELOS_DOMINIOS_PERMITIDOS } from "@/data/vuelos";

export type Motivo = "porcentaje" | "telefono" | "correo" | "usuario" | "enlace";

const OCULTO = "[oculto]";

const RE_CORREO = /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu;
const RE_USUARIO = /(?<![\p{L}\d_@.])@[A-Za-z0-9_]{3,}/gu;
// IBAN: país + 2 dígitos + 3 a 7 grupos de 4, con un último grupo corto opcional.
const RE_IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g;
const RE_FECHA_ISO = /\b\d{4}-\d{2}-\d{2}\b/g;
// Tramo de dígitos con espacios, puntos o guiones, con prefijo opcional. Se cuentan los dígitos después.
const RE_TELEFONO = /(?<![\p{L}\d])\+?\d[\d .\-]{5,}\d(?![\p{L}\d])/gu;
const TLDS =
  "com|es|net|org|me|io|app|link|ly|gl|co|eu|jp|xyz|info|to|cc|tv|ai|dev|page|site|online|store|biz|us|uk|fr|de|it|pt|mx|ar|cl|ch|nl|be|ie|ru|cn|in|gg|sh|ws|click|top|live|shop|tech";
const RE_ENLACE = new RegExp(
  `(?<![\\p{L}\\d@.-])(?:https?:\\/\\/|www\\.)?(?:[a-z0-9-]+\\.)+(?:${TLDS})(?![\\p{L}\\d-])(?:[/?#:][^\\s]*)?`,
  "giu",
);

function digitos(t: string): number {
  return t.replace(/\D/g, "").length;
}

function quitarIban(t: string): string {
  return t.replace(RE_IBAN, " ");
}

function hayTelefono(t: string): boolean {
  const limpio = quitarIban(t).replace(RE_FECHA_ISO, " ");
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
    if (!dominioPermitido(host)) return true;
  }
  return false;
}

/** Comprueba un texto que va al cliente: sin porcentajes, teléfonos, correos, usuarios ni enlaces ajenos. */
export function revisarParaCliente(texto: string): { ok: true; texto: string } | { ok: false; motivos: Motivo[] } {
  const motivos: Motivo[] = [];
  const sinCorreos = texto.replace(RE_CORREO, " ");
  if (/%|\bpor\s?ciento\b/i.test(texto)) motivos.push("porcentaje");
  if (hayTelefono(texto)) motivos.push("telefono");
  if (sinCorreos !== texto) motivos.push("correo");
  if (new RegExp(RE_USUARIO.source, "u").test(sinCorreos)) motivos.push("usuario");
  if (hayEnlaceNoPermitido(sinCorreos)) motivos.push("enlace");
  return motivos.length ? { ok: false, motivos } : { ok: true, texto };
}

function escapar(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Quita del texto de un cliente su nombre de pila, teléfonos, correos y @usuarios antes de enseñarlo al colaborador. */
export function limpiarDeCliente(texto: string, nombre: string): string {
  let t = texto.replace(RE_CORREO, OCULTO).replace(RE_USUARIO, OCULTO);
  t = quitarIban(t); // un IBAN no es un teléfono, pero tampoco hace falta dejarlo: se oculta con los demás datos
  t = t.replace(RE_TELEFONO, (m) => (digitos(m) >= 7 ? OCULTO : m));
  const pila = nombre.trim().split(/\s+/)[0];
  if (pila) {
    t = t.replace(new RegExp(`(?<![\\p{L}\\d])${escapar(pila)}(?![\\p{L}\\d])`, "giu"), OCULTO);
  }
  return t;
}

/** Código de descuento en mayúsculas (4 a 30 caracteres A-Z, 0-9 o guion), o null. */
export function codigoValido(texto: string): string | null {
  const c = texto.trim().toUpperCase();
  return /^[A-Z0-9-]{4,30}$/.test(c) ? c : null;
}
