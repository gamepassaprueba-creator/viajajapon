/**
 * Configuración de Google AdSense. Los identificadores son públicos (van en el HTML de
 * cualquier web con anuncios), así que viven aquí y no en secrets.
 *
 * INTERRUPTOR: mientras algún bloque no tenga ID, no se carga nada de Google ni se pinta
 * ningún hueco. Para apagar los anuncios, vaciar los tres IDs.
 *
 * Los anuncios automáticos deben seguir DESACTIVADOS en el panel (Anuncios > Por sitio):
 * el ancla inferior taparía la barra de navegación del móvil y provocaría clics accidentales.
 */
export const ADSENSE_CLIENT = "ca-pub-7277317479691987";

export type AdSlot = "guiaMedio" | "guiaFinal" | "herramientas";

export const AD_SLOTS: Record<AdSlot, string> = {
  /** In-article, entre secciones de una guía. */
  guiaMedio: "9995237956",
  /** Display adaptable, al terminar la guía. */
  guiaFinal: "7538438886",
  /** Display adaptable, debajo de las calculadoras y el conversor. */
  herramientas: "1955453066",
};

/** Solo en local: enseña los huecos sin pedir anuncios reales a Google. */
export const ADS_TEST = process.env.NEXT_PUBLIC_ADSENSE_TEST === "1";

export const ADS_ENABLED = ADS_TEST || Object.values(AD_SLOTS).every((id) => id !== "");

/**
 * Guías cuyo negocio es la reserva (hoteles y seguro). Una reserva deja mucho más que un
 * clic en un anuncio, así que ahí solo va el bloque del final.
 */
const SOLO_FINAL = /^(donde-dormir-|alojamiento-|ryokan-|seguro-viaje-)/;

/** Secciones que tienen que quedar entre dos anuncios de la misma guía. */
const SEPARACION = 3;
const MAX_INTERMEDIOS = 3;

/**
 * Inserta `<Anuncio slot="guiaMedio" />` delante de algunos `## ` del MDX. Reglas:
 *  - nunca antes de la segunda sección (arriba van la respuesta rápida y las cajas de afiliado);
 *  - solo si lo anterior es texto, para no quedar pegado a una caja de afiliado, un mapa o
 *    una calculadora (evita clics accidentales, que Google penaliza);
 *  - como mucho tres por guía, separados por varias secciones.
 */
export function conAnuncios(content: string, slug: string): string {
  if (!ADS_ENABLED || SOLO_FINAL.test(slug)) return content;

  const lines = content.split(/\r?\n/);
  const out: string[] = [];
  let enCodigo = false;
  let seccion = 0;
  let ultima = -Infinity;
  let puestos = 0;
  let previa = "";

  for (const line of lines) {
    if (line.startsWith("```")) enCodigo = !enCodigo;
    if (!enCodigo && line.startsWith("## ")) {
      seccion += 1;
      const trasTexto = !/^[<}\]]/.test(previa) && !/(\/>|<\/\w+>)$/.test(previa);
      if (seccion >= 2 && puestos < MAX_INTERMEDIOS && seccion - ultima >= SEPARACION && trasTexto) {
        out.push('<Anuncio slot="guiaMedio" />', "");
        ultima = seccion;
        puestos += 1;
      }
    }
    out.push(line);
    if (line.trim()) previa = line.trim();
  }
  return out.join("\n");
}
