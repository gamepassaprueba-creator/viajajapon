import type { Metadata } from "next";
import { withSocial } from "@/lib/seo";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SITE } from "@/lib/site";

export const metadata: Metadata = withSocial("/politica-editorial", {
  title: "Política editorial: fuentes y correcciones",
  description:
    "Cómo se crea y verifica el contenido de ViajaJapón: experiencia propia, fuentes oficiales, actualizaciones, correcciones, IA y monetización.",
  alternates: { canonical: "/politica-editorial" },
});

export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="kicker text-primary">Transparencia</p>
      <h1 className="mt-2 text-balance text-4xl font-bold sm:text-5xl">Política editorial</h1>
      <p className="mt-5 text-lg leading-relaxed text-fg-muted">
        ViajaJapón mezcla experiencia de primera mano y documentación. No hemos estado personalmente en cada lugar
        del país ni pretendemos haberlo hecho. Cuando una recomendación nace de nuestro viaje a Japón lo señalamos;
        cuando depende de tarifas, leyes, calendarios o datos externos, la contrastamos con fuentes adecuadas.
      </p>

      <div className="mt-10 space-y-8 leading-relaxed text-fg-muted">
        <section>
          <h2 className="text-2xl font-bold text-fg">Quién escribe</h2>
          <p className="mt-3">
            El responsable editorial es{" "}
            <Link href="/sergio" className="font-bold text-primary underline underline-offset-2">
              Sergio
            </Link>
            . Puedes conocer el viaje
            que dio origen al proyecto, qué partes fueron experiencia propia y qué criterios seguimos en{" "}
            <Link href="/sobre-nosotros" className="text-primary underline underline-offset-2">
              Sobre nosotros
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-fg">Fuentes y verificación</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Para <strong className="text-fg">visados, entrada, impuestos, transporte y normas</strong>, priorizamos
              organismos públicos, operadores oficiales y documentación primaria.
            </li>
            <li>
              Los <strong className="text-fg">precios y tipos de cambio</strong> se acompañan de fecha o contexto y se
              presentan como referencia cuando pueden variar.
            </li>
            <li>
              En temas donde una fuente oficial no responde a una pregunta práctica, podemos complementar con
              experiencia propia y fuentes secundarias fiables, diferenciando hechos de recomendaciones.
            </li>
            <li>
              Las guías sensibles al tiempo muestran una fecha de actualización. Esa fecha cambia cuando hay una
              revisión material, no por una actualización automática vacía.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-fg">Fuentes primarias que consultamos</h2>
          <p className="mt-3">
            No usamos una única fuente para todo. Según el tema, contrastamos con organismos y operadores que publican
            la información original. Entre las referencias habituales están:
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <a href="https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html" className="text-primary underline underline-offset-2">
                Ministerio de Asuntos Exteriores de Japón (MOFA)
              </a>{" "}
              para exenciones de visado y requisitos de entrada.
            </li>
            <li>
              <a href="https://www.digital.go.jp/en/policies/visit_japan_web" className="text-primary underline underline-offset-2">
                Digital Agency de Japón
              </a>{" "}
              para Visit Japan Web y trámites digitales de llegada.
            </li>
            <li>
              <a href="https://japanrailpass.net/en/" className="text-primary underline underline-offset-2">
                JR Group / JAPAN RAIL PASS
              </a>{" "}
              y los operadores regionales para precios, cobertura y condiciones ferroviarias.
            </li>
            <li>
              <a href="https://www.jma.go.jp/jma/kokusai/multi.html" className="text-primary underline underline-offset-2">
                Japan Meteorological Agency (JMA)
              </a>{" "}
              para meteorología, terremotos, tsunamis y avisos de riesgo.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-fg">Uso de herramientas de IA</h2>
          <p className="mt-3">
            Podemos utilizar herramientas de inteligencia artificial como apoyo para investigación, organización,
            comparación de fuentes, edición técnica o revisión. No las tratamos como fuente factual. Las afirmaciones
            que pueden cambiar —por ejemplo precios, reglas de entrada o calendarios— deben contrastarse con una fuente
            externa adecuada antes de publicarse o actualizarse.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-fg">Correcciones</h2>
          <p className="mt-3">
            Si detectas un error, escríbenos. Revisamos la información y, cuando procede, corregimos el contenido y su
            fecha de modificación. No ocultamos una corrección válida porque una versión anterior fuese nuestra.
          </p>
          <p className="mt-3">
            El canal está en{" "}
            <Link href="/contacto" className="text-primary underline underline-offset-2">
              Contacto y correcciones
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-fg">Artículos invitados</h2>
          <p className="mt-3">
            Algunas guías las firma un autor invitado, y se indica en la cabecera y en la caja de autor. Las editamos,
            contrastamos sus datos con fuentes oficiales y el autor aprueba la versión final. No son contenido pagado y
            el enlace a su web va marcado como nofollow. Las condiciones están en{" "}
            <Link href="/prensa" className="text-primary underline underline-offset-2">
              Prensa y colaboraciones
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-fg">Afiliados, publicidad e independencia</h2>
          <p className="mt-3">
            ViajaJapón puede financiarse mediante publicidad y enlaces de afiliación. Una comisión no cambia el precio
            para el lector y no convierte automáticamente a un proveedor en recomendado. Cuando una herramienta o una
            comparación concluye que una compra no compensa, esa conclusión debe mantenerse aunque reduzca los ingresos.
            Consulta también nuestra{" "}
            <Link href="/afiliados-divulgacion" className="text-primary underline underline-offset-2">
              divulgación de afiliados
            </Link>
            .
          </p>
        </section>
      </div>

      <p className="mt-10 text-xs text-fg-muted">Última actualización: 26 de octubre de 2026.</p>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Política editorial de ViajaJapón",
          url: `${SITE.url}/politica-editorial`,
          inLanguage: "es-ES",
          about: {
            "@type": "Organization",
            name: SITE.name,
            url: SITE.url,
          },
        }}
      />
    </article>
  );
}
