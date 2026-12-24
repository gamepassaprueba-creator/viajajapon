/**
 * Exposición Winter Garden (ART colours Vol. 50) del Park Hotel Tokyo: datos y fotos del reportaje
 * /cultura/yoshitaka-amano-tokio-winter-garden y de su banda en la portada.
 *
 * FOTOS: de Hironori Tomino, cedidas por el hotel para este reportaje. La banda de portada que lo enlaza usa la del jarrón, con crédito. No usarlas en otras
 * páginas, redes ni material promocional sin preguntar antes al hotel, y nunca sin el crédito.
 */
export const WINTER_GARDEN = {
  href: "/cultura/yoshitaka-amano-tokio-winter-garden",
  nombre: "Winter Garden",
  desde: "2026-11-16",
  /** Último día de la exposición (incluido). Después, la portada retira la banda y el reportaje avisa de que terminó. */
  hasta: "2027-02-21",
  fuente: "https://parkhoteltokyo.com/art-at-park-hotel-tokyo/exhibitions/art-colours-20261116",
} as const;

export const FOTOGRAFO = "Hironori Tomino";

const D = "/images/winter-garden/";

export const FOTOS_WINTER_GARDEN = {
  daydream: { src: `${D}amano-daydream-jarron.jpg`, w: 2000, h: 1333, alt: "Jarrón Daydream, de Yoshitaka Amano, iluminado sobre un pedestal: una mujer de melena blanca y ropa roja flota sobre la cerámica clara" },
  atrio: { src: `${D}atrio-proyeccion-winter-garden.jpg`, w: 1442, h: 2000, alt: "Atrio del Park Hotel Tokyo de noche, con el cartel de Winter Garden proyectado en una pared de varios pisos" },
  te: { src: `${D}amano-blue-kimono-te.jpg`, w: 2000, h: 1334, alt: "Una mujer con kimono claro prepara té delante de Blue I y Blue II, dos pinturas de gran formato de Amano" },
  pared: { src: `${D}amano-blue-pared-atrio.jpg`, w: 2000, h: 1333, alt: "Pared del atrio con tres obras de Amano: dos pinturas apaisadas de gran formato y un panel azul más pequeño" },
  cilindrico: { src: `${D}amano-daydream-jarron-cilindrico.jpg`, w: 2000, h: 1333, alt: "Jarrón cilíndrico Daydream con un rostro dibujado a trazo negro, sobre un pedestal redondo, y las pinturas de Amano al fondo" },
  winter: { src: `${D}amano-winter-kakejiku.jpg`, w: 2000, h: 1333, alt: "Rollo colgante Winter, con tinta sobre papel y montura negra, junto a un mostrador del hotel" },
  autumn: { src: `${D}amano-autumn-kakejiku.jpg`, w: 2000, h: 1333, alt: "Rollo colgante Autumn, de trazos verticales de tinta, tras un mostrador del hotel" },
  recepcion: { src: `${D}atrio-recepcion-proyeccion.jpg`, w: 2000, h: 1397, alt: "Dos empleados trabajan en la recepción mientras una escultura de Koji Tanada se proyecta en la pared del atrio" },
  miyanaga: { src: `${D}miyanaga-figuras-vidrio.jpg`, w: 2000, h: 1389, alt: "Figuras de vidrio translúcido sobre un mostrador curvo iluminado, entre plantas" },
  tanada: { src: `${D}tanada-almanac-torso-february.jpg`, w: 2000, h: 1334, alt: "Escultura de madera de una figura femenina sobre un pedestal, frente a una ventana con vistas a Tokio" },
  yamaguchi: { src: `${D}yamaguchi-aeropuerto-narita.jpg`, w: 2000, h: 1333, alt: "Dos estampas de Akira Yamaguchi con vistas del aeropuerto de Narita entre nubes doradas" },
  yamamoto: { src: `${D}yamamoto-fotografias.jpg`, w: 2000, h: 1333, alt: "Tres fotografías enmarcadas de Masao Yamamoto; la del centro es un búho blanco" },
  kaneko: { src: `${D}kaneko-spiral-serpent.jpg`, w: 2000, h: 1333, alt: "Salón con sofás oscuros y una pintura apaisada de una serpiente enroscada en espiral" },
  mori: { src: `${D}mori-esculturas-onice.jpg`, w: 2000, h: 1333, alt: "Tres esculturas pequeñas de ónice en una vitrina iluminada" },
  namonaki: { src: `${D}namonaki-pasillo.jpg`, w: 2000, h: 1381, alt: "Pasillo de piedra clara con pinturas de colores a ambos lados" },
  atardecer: { src: `${D}atrio-atardecer-torre-tokio.jpg`, w: 2000, h: 1333, alt: "Salón del atrio al atardecer, con la Torre de Tokio en la ventana" },
} as const;

export type FotoWinterGarden = keyof typeof FOTOS_WINTER_GARDEN;
