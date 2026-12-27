/**
 * Añade a los enlaces de afiliado la página desde la que se pulsan, para que el informe de ventas de
 * cada red diga qué guía la generó (`sid` en CJ, `cmp` en GetYourGuide). Solo identifica la página:
 * nunca a la persona, así que no depende de las cookies ni de GA4.
 *
 * Comprobado el 27-dic-2026: con `sid`, el enlace de CJ acaba en la misma página de Trip.com y conserva
 * nuestro allianceid. `cmp` es el nombre de campaña de los enlaces de partner de GetYourGuide.
 */

/** Dominios de clic de CJ (los reparte entre programas; todos admiten `sid`). */
const CJ_CLICK = /^https:\/\/www\.(tkqlhce|anrdoezrs|dpbolvw|jdoqocy|kqzyfj)\.(com|net)\/click-/;

/** "/itinerarios/itinerario-japon-1-mes" → "itinerario-japon-1-mes", igual que `content_slug` en GA4. */
export function pageId(pathname: string): string {
  const slug = pathname.split("/").filter(Boolean).at(-1) ?? "home";
  return slug.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 64) || "home";
}

export function withPageId(href: string, pathname: string): string {
  if (CJ_CLICK.test(href) && !/[?&]sid=/.test(href)) {
    return `${href}${href.includes("?") ? "&" : "?"}sid=${pageId(pathname)}`;
  }
  if (href.startsWith("https://www.getyourguide.com/") && href.includes("partner_id=") && !/[?&]cmp=/.test(href)) {
    return `${href}&cmp=${pageId(pathname)}`;
  }
  return href;
}
