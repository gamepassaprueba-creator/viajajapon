import type { Metadata } from "next";
import { withSocial } from "@/lib/seo";
import Link from "next/link";
import { Anuncio } from "@/components/Anuncio";
import { JsonLd } from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import { ClientConversorYen } from "./ClientConversorYen";

export const metadata: Metadata = withSocial("/cambio-yen-euro", {
  title: "Cambio yen-euro hoy: ¿a cuánto está el yen?",
  description:
    "Cambio yen japonés a euro actualizado (referencia BCE) y qué supone para el presupuesto de tu viaje a Japón. Con calculadora de presupuesto.",
  alternates: { canonical: "/cambio-yen-euro" },
});

const EMBED_CODE = `<iframe src="https://viajajapon.com/embed/cambio-yen" width="340" height="280" style="border:0;max-width:100%" title="Cambio yen-euro - ViajaJapon" loading="lazy"></iframe>
<p>Conversor del yen por <a href="https://viajajapon.com">ViajaJapon</a></p>`;

export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="kicker text-primary">Datos · Dato vivo</p>
      <h1 className="mt-2 text-4xl font-black text-[#0a0a0a] sm:text-5xl">¿A cuánto está el yen hoy?</h1>

      <ClientConversorYen />

      <div className="mt-8 space-y-4 text-lg leading-relaxed text-fg-muted">
        <p>
          El yen se mueve a diario y es lo que más afecta al presupuesto de un viaje a Japón. Cuanto más débil
          está el yen frente al euro, más barato te sale todo sobre el terreno: comida, transporte, alojamiento y
          compras.
        </p>
        <p>
          Para traducirlo a tu viaje real, usa la{" "}
          <Link href="/herramientas/jr-pass-calculadora" className="text-primary underline underline-offset-2">
            calculadora de presupuesto y JR Pass
          </Link>
          : estima el coste total en euros con el cambio de hoy.
        </p>
      </div>

      <Anuncio slot="herramientas" />

      <section className="mt-12 border-[2px] border-[#0a0a0a] bg-[#f5f5f5] p-6">
        <h2 className="text-xl font-black text-[#0a0a0a]">Pon este conversor en tu web</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#555]">
          ¿Tienes un blog o una web de viajes? Puedes incrustar este conversor del yen gratis. Copia y pega este
          código donde quieras que aparezca:
        </p>
        <pre className="mt-4 overflow-x-auto border-[2px] border-[#0a0a0a] bg-white p-4 font-mono text-xs leading-relaxed text-[#0a0a0a]">
          <code>{EMBED_CODE}</code>
        </pre>
        <p className="mt-2 text-xs text-fg-muted">
          Se actualiza solo con el cambio de referencia del BCE. Solo te pedimos mantener el enlace de atribución.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Cambio yen-euro hoy",
          inLanguage: "es-ES",
          url: `${SITE.url}/cambio-yen-euro`,
          mainEntity: {
            "@type": "Dataset",
            name: "Conversor de Tipo de cambio EUR/JPY",
            description: "Herramienta viva para calcular el tipo de cambio entre el euro y el yen japonés.",
          },
        }}
      />
    </article>
  );
}
