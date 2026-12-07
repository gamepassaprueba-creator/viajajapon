"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import { cargarCampana, fechasConDia, useCampana, vistoEl } from "@/components/vuelos/campana";
import { euros } from "@/data/vuelos";

// Entradas a la campaña de vuelos (/vuelos-a-japon#ofertas) desde las guías y la calculadora. No pintan
// nada con el servicio apagado: lo dice GET /api/vuelos/ofertas, que se pide una sola vez por página y
// solo cuando el bloque está a punto de verse.

const DESTINO = "/vuelos-a-japon#ofertas";

/** Estado de la campaña; la petición espera a que `ref` se acerque a la pantalla. */
function useCampanaAlVer<T extends Element>() {
  const ref = useRef<T>(null);
  const campana = useCampana(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        obs.disconnect();
        void cargarCampana();
      },
      { rootMargin: "400px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return { ref, campana };
}

/**
 * Bloque para las guías (MDX): `<VuelosCTA />`. Con `ofertas` enseña además las próximas salidas en
 * una tabla compacta (la guía de vuelos); sin salidas recientes queda solo el bloque.
 */
export function VuelosCTA({
  titulo = "¿Vas a volar a Japón? El directo Madrid–Tokio, más barato",
  texto = "Te enseñamos las próximas salidas del directo de Iberia con nuestro precio. Lo pides por chat, te contestamos en menos de 1 hora y compras el billete a tu nombre en iberia.com.",
  ofertas: conOfertas = false,
}: {
  titulo?: string;
  texto?: string;
  ofertas?: boolean;
}) {
  const { ref, campana } = useCampanaAlVer<HTMLDivElement>();
  const ruta = usePathname();
  const clic = () => trackEvent("vuelos_cta_click", { origen: ruta ?? "" });
  const filas = conOfertas ? campana.ofertas : [];
  return (
    <div ref={ref} className="not-prose">
      {campana.activo && (
        <aside className="my-8 flex flex-col gap-5 border-[3px] border-[#0a0a0a] bg-[#fff7f6] p-5 shadow-[6px_6px_0_#e1352e] sm:p-6">
          <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-2">
              <span className="self-start bg-[#e1352e] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                Vuelos
              </span>
              <p className="text-xl font-black leading-tight text-[#0a0a0a] sm:text-2xl">{titulo}</p>
              <p className="text-sm leading-relaxed text-[#333]">
                {texto}
                {campana.desde !== null && <b className="text-[#0a0a0a]"> Ida y vuelta desde {euros(campana.desde)} por persona.</b>}
              </p>
            </div>
            <Link
              href={DESTINO}
              onClick={clic}
              className="flex min-h-12 items-center justify-center border-[3px] border-[#0a0a0a] bg-[#e1352e] px-5 font-mono text-[13px] font-bold uppercase text-white"
            >
              Mira los precios →
            </Link>
          </div>

          {filas.length > 0 && (
            <ul className="flex flex-col border-[2px] border-[#0a0a0a] bg-white">
              {filas.map((o) => (
                <li
                  key={o.avisoId}
                  className="grid items-center gap-x-4 gap-y-1 border-b-[2px] border-[#0a0a0a] p-3.5 last:border-b-0 sm:grid-cols-[1fr_auto]"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-[#0a0a0a]">{fechasConDia(o.ida, o.vuelta)}</span>
                    <span className="text-sm text-[#333]">
                      <span className="line-through">Iberia {euros(o.precioIberia)}</span> · con nosotros ≈{" "}
                      <b className="text-[#0a0a0a]">{euros(o.precioNuestro)}</b> por persona
                    </span>
                    <span className="text-xs text-[#555]">{vistoEl(o.visto)}. El precio final se confirma en el momento.</span>
                  </div>
                  <Link
                    href={DESTINO}
                    onClick={clic}
                    className="mt-2 flex min-h-11 items-center justify-center border-[2px] border-[#0a0a0a] px-4 font-mono text-xs font-bold uppercase text-[#0a0a0a] hover:bg-[#f5f5f5] sm:mt-0"
                  >
                    Lo quiero →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}
    </div>
  );
}

/** Línea de la calculadora de presupuesto, junto a la barra del vuelo. */
export function VuelosLineaCalculadora({ vueloEur }: { vueloEur: string }) {
  const { ref, campana } = useCampanaAlVer<HTMLDivElement>();
  return (
    <div ref={ref}>
      {campana.activo && (
        <Link
          href={DESTINO}
          onClick={() => trackEvent("vuelos_cta_click", { origen: "calculadora-presupuesto" })}
          className="flex items-center justify-between gap-4 border-[2px] border-[#0a0a0a] px-4 py-3 hover:bg-[#f5f5f5]"
        >
          <span className="text-sm leading-snug">
            <b>Vuelo: {vueloEur} por persona.</b>{" "}
            <span className="text-fg-muted">
              {campana.desde !== null
                ? `El directo Madrid–Tokio con nosotros, desde ${euros(campana.desde)}.`
                : "Mira los precios del directo Madrid–Tokio con nosotros."}
            </span>
          </span>
          <span className="whitespace-nowrap font-bold text-primary">Ver precios →</span>
        </Link>
      )}
    </div>
  );
}
