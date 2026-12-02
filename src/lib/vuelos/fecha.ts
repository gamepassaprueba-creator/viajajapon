/** Fecha de hoy en Madrid como YYYY-MM-DD. */
export function hoyMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(ahora);
}
