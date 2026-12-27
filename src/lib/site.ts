export const SITE = {
  name: "ViajaJapón",
  url: "https://viajajapon.com",
  tagline: "Guía práctica para viajar a Japón en 2027",
  description:
    "Planifica tu viaje a Japón en 2027: calculadora del JR Pass, presupuesto en euros, reservas, transporte y consejos prácticos con datos actualizados y experiencia real.",
  locale: "es_ES",
  author: {
    name: "Sergio",
    url: "https://viajajapon.com/sergio",
    href: "/sergio",
    avatar: "/avatares/sergio-osaka.webp",
    photo: "/images/propias/sergio-dotonbori.jpg",
  },
  /** Firma de las piezas que no son experiencia propia de Sergio (frontmatter `firma: "redaccion"`). */
  redaccion: { name: "Redacción de ViajaJapón", href: "/sobre-nosotros" },
  social: {
    pinterest: "https://www.pinterest.com/viajajapon/",
  },
  nav: [
    { href: "/itinerarios", label: "Planifica" },
    { href: "/destinos", label: "Destinos" },
    { href: "/cultura", label: "Cultura" },
    { href: "/gastronomia", label: "Gastronomía" },
    { href: "/blog", label: "Blog" },
    { href: "/logistica", label: "Consejos" },
  ],
} as const;
