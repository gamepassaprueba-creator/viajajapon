/** Fecha de hoy en Madrid como YYYY-MM-DD. */
export function hoyMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(ahora);
}

/** Hora en Madrid como HH:MM (24 h). */
export function horaMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ahora);
}
