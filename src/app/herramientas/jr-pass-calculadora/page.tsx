import type { Metadata } from "next";
import { withSocial } from "@/lib/seo";
import Link from "next/link";
import { JrPassCalculator } from "./JrPassCalculator";
import { JsonLd } from "@/components/JsonLd";
import { faqLd } from "@/lib/jsonld";
import { Anuncio } from "@/components/Anuncio";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SITE } from "@/lib/site";
import { affiliateUrl, isMonetized, type PartnerKey } from "@/lib/affiliates";

export const metadata: Metadata = withSocial("/herramientas/jr-pass-calculadora", {
  title: "Calculadora JR Pass 2027: ¿te compensa? (en euros)",
  description:
    "Calcula en 30 segundos si el JR Pass te sale a cuenta según TU ruta, en euros y con precios actualizados. Compara billetes sueltos, pase nacional y pases regionales.",
  alternates: { canonical: "/herramientas/jr-pass-calculadora" },
});

const FAQS = [
  {
    q: "¿Cuánto cuesta el JR Pass en 2027?",
    a: "La compra online oficial mantiene ¥50.000 (7 días), ¥80.000 (14 días) y ¥100.000 (21 días). Desde el 1 de octubre de 2026, los Exchange Orders comprados en agencias extranjeras pasan a ¥53.000/84.000/105.000; JR Group mantiene temporalmente sin cambios el precio online oficial.",
  },
  {
    q: "¿Merece la pena el JR Pass tras la subida de precio?",
    a: "Depende de tu ruta. Para un viaje corto centrado en Tokio-Kioto-Osaka casi nunca compensa el pase nacional; suele salir más barato comprar billetes sueltos o un pase regional. Si marcas la casilla, la calculadora compara también el Kansai-Hiroshima Area Pass: suma el pase para los trayectos de Kansai e Hiroshima y billetes sueltos para el resto (por ejemplo, Tokio → Kioto).",
  },
  {
    q: "¿El JR Pass cubre el Nozomi y el Mizuho?",
    a: "El pase nacional permite usar Nozomi y Mizuho pagando un suplemento; en Hikari, Sakura y Kodama viaja sin coste extra. La calculadora asume tarifa de asiento reservado estándar.",
  },
];

function calcAffiliate(partner: PartnerKey, destino?: string) {
  return {
    href: affiliateUrl(partner, destino),
    partner,
    monetized: isMonetized(partner, destino),
  };
}

export default function Page() {
  // Resolución server-side: el navegador recibe URL + estado de monetización,
  // nunca nombres de variables ni secretos.
  const aff = {
    // Solo socios que pagan (3-nov-2026): JR Pass y billetes sueltos, en Trip.com.
    jrpass: calcAffiliate("tripcom", "tren-jr-pass"),
    trenes: calcAffiliate("tripcom", "tren-japon"),
    tours: calcAffiliate("getyourguide"),
    iati: calcAffiliate("iati"),
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Breadcrumbs items={[{ name: "Inicio", href: "/" }, { name: "Herramientas", href: "/herramientas" }, { name: "Calculadora JR Pass 2027", href: "/herramientas/jr-pass-calculadora" }]} />
      <p className="kicker mt-4 text-primary">Herramienta · Transporte</p>
      <h1 className="mt-2 text-4xl font-bold sm:text-5xl">¿Merece la pena el JR Pass en 2027?</h1>
      <p className="mt-4 text-lg leading-relaxed text-fg-muted">
        Marca tu ruta y la calculadora suma los billetes sueltos reales, los compara con el pase nacional
        y los pases regionales, y te dice en una frase cuánto ahorras con cada opción — todo en euros y con
        precios actualizados.
      </p>

      <JrPassCalculator aff={aff} />

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Preguntas frecuentes</h2>
        <dl className="mt-4 divide-y divide-border border-y border-border">
          {FAQS.map((f) => (
            <div key={f.q} className="py-4">
              <dt className="font-semibold text-fg">{f.q}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-fg-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Anuncio slot="herramientas" />

      <p className="mt-8 text-sm text-fg-muted">
        ¿Buscas el desglose ruta por ruta?{" "}
        <Link href="/logistica/jr-pass-2026" className="text-primary underline underline-offset-2">
          Lee la guía del JR Pass 2027
        </Link>
        .
      </p>

      <JsonLd
        data={[
          faqLd(FAQS),
          {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Calculadora JR Pass 2027",
            applicationCategory: "TravelApplication",
            operatingSystem: "Web",
            inLanguage: "es-ES",
            url: `${SITE.url}/herramientas/jr-pass-calculadora`,
            offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
          },
        ]}
      />
    </article>
  );
}
