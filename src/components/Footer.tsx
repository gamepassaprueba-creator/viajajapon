import Link from "next/link";
import { SITE } from "@/lib/site";
import { CookiePreferencesButton } from "@/components/CookiePreferencesButton";
import { Logo } from "@/components/Logo";

const COLS = [
  {
    title: "Planifica tu viaje",
    links: [
      { label: "Itinerario de 7 días", href: "/itinerarios/itinerario-japon-7-dias" },
      { label: "Itinerario de 10 días", href: "/itinerarios/itinerario-japon-10-dias" },
      { label: "Itinerario de 15 días", href: "/itinerarios/itinerario-japon-15-dias" },
      { label: "Itinerario de 3 semanas", href: "/itinerarios/itinerario-japon-3-semanas" },
      { label: "Itinerario de 1 mes", href: "/itinerarios/itinerario-japon-1-mes" },
      { label: "Calculadora del JR Pass", href: "/herramientas/jr-pass-calculadora" },
      { label: "Todas las herramientas", href: "/herramientas" },
      { label: "Cuánto cuesta viajar a Japón", href: "/logistica/cuanto-cuesta-viajar-japon" },
      { label: "Mejor época para viajar", href: "/logistica/mejor-epoca-viajar-japon" },
      { label: "Vuelos a Japón desde España", href: "/logistica/vuelos-a-japon-desde-espana" },
    ],
  },
  {
    title: "Destinos",
    links: [
      { label: "Qué ver en Japón", href: "/destinos/que-ver-en-japon" },
      { label: "Dónde dormir en Tokio", href: "/destinos/donde-dormir-en-tokio" },
      { label: "Dónde dormir en Kioto", href: "/destinos/donde-dormir-en-kioto" },
      { label: "Dónde dormir en Osaka", href: "/destinos/donde-dormir-en-osaka" },
      { label: "Ryokan en Japón", href: "/destinos/ryokan-en-japon" },
      { label: "Japón por libre (empieza aquí)", href: "/logistica/japon-por-libre-primer-viaje" },
      { label: "Desde México y Latinoamérica", href: "/logistica/japon-desde-mexico-y-latinoamerica" },
      { label: "Todos los destinos", href: "/destinos" },
    ],
  },
  {
    title: "Información útil",
    links: [
      { label: "Cultura y costumbres", href: "/cultura" },
      { label: "Gastronomía", href: "/gastronomia" },
      { label: "Cómo pagar en Japón", href: "/logistica/como-pagar-en-japon" },
      { label: "Cambio del yen", href: "/cambio-yen-euro" },
      { label: "Sakura 2027: cuándo florecen", href: "/logistica/sakura-japon" },
      { label: "eSIM para Japón", href: "/logistica/esim-japon" },
      { label: "Aduanas al volver de Japón", href: "/logistica/aduanas-volver-de-japon" },
      { label: "Consejos prácticos", href: "/logistica" },
    ],
  },
  {
    title: "ViajaJapón",
    links: [
      { label: "Quién es Sergio", href: "/sergio" },
      { label: "Sobre nosotros", href: "/sobre-nosotros" },
      { label: "Nuestro viaje a Japón", href: "/nuestro-viaje-japon" },
      { label: "Contacto y correcciones", href: "/contacto" },
      { label: "Política editorial", href: "/politica-editorial" },
      { label: "Divulgación de afiliados", href: "/afiliados-divulgacion" },
      { label: "Prensa y colaboraciones", href: "/prensa" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t-2 border-fg bg-fg text-white">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-center justify-between border-b-2 border-white/20 px-4 py-4 sm:px-6">
          <Logo tono="claro" />
          <p className="hidden font-mono text-[9px] text-white/30 sm:block">
            Guías, herramientas y datos para viajar a Japón
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x-2 divide-y-2 divide-white/10 lg:grid-cols-4 lg:divide-y-0">
          {COLS.map((col) => (
            <div key={col.title} className="p-4 sm:p-6 lg:p-8">
              <p className="mb-3 font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-white/40">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-xs text-white/60 transition-colors hover:text-white sm:text-sm">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t-2 border-white/10 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[9px] text-white/30">
              © 2026-2027 ViajaJapón.com · Algunos enlaces pueden ser de afiliado.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href={SITE.social.pinterest} target="_blank" rel="noopener noreferrer me" className="font-mono text-[9px] text-white/30 hover:text-white">Pinterest</a>
              <Link href="/aviso-legal" className="font-mono text-[9px] text-white/30 hover:text-white">Legal</Link>
              <Link href="/privacidad" className="font-mono text-[9px] text-white/30 hover:text-white">Privacidad</Link>
              <Link href="/cookies" className="font-mono text-[9px] text-white/30 hover:text-white">Cookies</Link>
              <CookiePreferencesButton />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
