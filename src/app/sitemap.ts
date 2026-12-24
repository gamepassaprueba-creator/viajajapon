import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { getArticles } from "@/lib/content";
import { VUELOS_EN_PAUSA } from "@/data/vuelos";

type CF = MetadataRoute.Sitemap[number]["changeFrequency"];

const CONTENT_PILLARS = ["logistica", "blog", "itinerarios", "destinos", "gastronomia", "cultura"] as const;
const EMERGENT_PILLARS = new Set(["itinerarios", "destinos", "gastronomia", "cultura"]);

export default function sitemap(): MetadataRoute.Sitemap {
  const fixed = new Date("2026-06-02");
  const trustUpdated = new Date("2026-08-16");
  // Fechas reales de la última edición de cada página fija (actualizar al tocarlas).
  const calculatorUpdated = new Date("2026-09-25");
  const legalUpdated = new Date("2026-07-15");
  const privacyUpdated = new Date("2026-11-21");
  const allMod = CONTENT_PILLARS.flatMap((p) => getArticles(p).map((a) => a.dateModified)).sort();
  const latest = allMod.length ? new Date(allMod[allMod.length - 1]) : fixed;
  const entries: MetadataRoute.Sitemap = [];

  const staticRoutes: { path: string; cf: CF; p: number; mod: Date }[] = [
    { path: "/", cf: "daily", p: 1, mod: latest },
    { path: "/herramientas/jr-pass-calculadora", cf: "monthly", p: 0.9, mod: calculatorUpdated },
    { path: "/herramientas/calculadora-presupuesto", cf: "monthly", p: 0.9, mod: new Date("2026-10-26") },
    { path: "/herramientas", cf: "monthly", p: 0.6, mod: new Date("2026-10-13") },
    { path: "/cambio-yen-euro", cf: "daily", p: 0.8, mod: latest },
    { path: "/blog", cf: "daily", p: 0.7, mod: latest },
    { path: "/logistica", cf: "weekly", p: 0.7, mod: latest },
    // Con el servicio en pausa la página es un aviso con noindex: fuera del sitemap.
    ...(VUELOS_EN_PAUSA ? [] : [{ path: "/vuelos-a-japon", cf: "monthly" as CF, p: 0.7, mod: new Date("2026-11-21") }]),
    { path: "/nuestro-viaje-japon", cf: "yearly", p: 0.6, mod: new Date("2026-09-25") },
    { path: "/sergio", cf: "yearly", p: 0.4, mod: new Date("2026-12-24") },
    { path: "/sobre-nosotros", cf: "yearly", p: 0.3, mod: new Date("2026-12-24") },
    { path: "/contacto", cf: "yearly", p: 0.3, mod: trustUpdated },
    { path: "/politica-editorial", cf: "yearly", p: 0.3, mod: trustUpdated },
    { path: "/prensa", cf: "yearly", p: 0.3, mod: new Date("2026-10-26") },
    { path: "/afiliados-divulgacion", cf: "yearly", p: 0.2, mod: legalUpdated },
    { path: "/aviso-legal", cf: "yearly", p: 0.1, mod: legalUpdated },
    { path: "/privacidad", cf: "yearly", p: 0.1, mod: privacyUpdated },
    { path: "/cookies", cf: "yearly", p: 0.1, mod: privacyUpdated },
  ];
  for (const r of staticRoutes) {
    entries.push({ url: `${SITE.url}${r.path}`, lastModified: r.mod, changeFrequency: r.cf, priority: r.p });
  }

  for (const pillar of CONTENT_PILLARS) {
    const posts = getArticles(pillar);
    if (EMERGENT_PILLARS.has(pillar) && posts.length > 0) {
      entries.push({ url: `${SITE.url}/${pillar}`, lastModified: latest, changeFrequency: "weekly", priority: 0.6 });
    }
    for (const a of posts) {
      entries.push({
        url: `${SITE.url}/${pillar}/${a.slug}`,
        lastModified: new Date(a.dateModified),
        changeFrequency: pillar === "blog" ? "weekly" : "monthly",
        priority: pillar === "blog" ? 0.6 : 0.8,
      });
    }
  }

  return entries;
}
