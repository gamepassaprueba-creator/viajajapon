import "./reportaje.css";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { BookFeature, LECTURAS_SATORI, mdxComponents } from "@/components/mdx";
import { getArticle } from "@/lib/content";
import { articleLd } from "@/lib/jsonld";
import { SITE } from "@/lib/site";

const FECHA = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "Europe/Madrid" });

/** Biblioteca editorial: misma gramática visual que los reportajes (Park Hotel), sin publicidad. */
export async function ReportajeLectura({ pillar, slug }: { pillar: string; slug: string }) {
  const article = await getArticle(pillar, slug);
  if (!article || !article.meta.libroSatori) notFound();
  const { meta, content } = article;
  const libro = meta.libroSatori;
  if (!libro || !(libro in LECTURAS_SATORI)) notFound();
  const b = LECTURAS_SATORI[libro];
  const url = `/${pillar}/${slug}`;
  const otro = libro === "geek"
    ? { href: "/cultura/tokio-vida-nocturna-underground", titulo: "El otro Tokio: la vida nocturna que esconden los neones" }
    : { href: "/cultura/tokio-friki-mas-alla-de-akihabara", titulo: "Tokio friki más allá de Akihabara: cinco mundos que merecen un viaje" };

  return (
    <article className="rep rep-lectura" data-libro={libro}>
      <header className="rep-hero">
        <div className="rep-caja rep-hero-in">
          <div className="rep-migas">
            <Breadcrumbs variant="onDark" items={[
              { name: "Inicio", href: "/" },
              { name: "Cultura", href: "/cultura" },
              { name: meta.title, href: url },
            ]} />
          </div>
          <div className="rep-titular">
            <p className="rep-mono">{meta.kicker}</p>
            <h1>{meta.title}</h1>
            <p className="rep-dek">{meta.excerpt}</p>
            <p className="rep-firma">Por <Link href={SITE.author.href}>{SITE.author.name}, de {SITE.name}</Link> · {FECHA.format(new Date(meta.datePublished))}</p>
          </div>
          <figure className="rep-lectura-media">
            {libro === "noche" ? (
              <>
                <div className="rep-lectura-arte">
                  <Image src="/images/satori/diario-nocturno-cubierta.jpg" alt="Ilustración de dos mujeres caminando por una calle nocturna de Tokio entre farolillos y neones" fill preload sizes="(max-width: 860px) 92vw, (max-width: 1560px) 55vw, 880px" />
                </div>
                <figcaption className="rep-lectura-credito">Ilustración de Enrica Zaggia · detalle de la cubierta de Diario nocturno de Tokio, Satori Ediciones</figcaption>
              </>
            ) : (
              <>
                <Image src={b.foto} alt={`Fotografía del ejemplar de ${b.titulo} recibido de Satori Ediciones`} width={720} height={960} preload sizes="(max-width: 860px) 78vw, 440px" className="rep-lectura-fotolibro" />
                <figcaption className="rep-lectura-credito">Ejemplar facilitado por Satori Ediciones · Fotografía de ViajaJapón</figcaption>
              </>
            )}
          </figure>
          <p className="rep-mono rep-lectura-edicion">Biblioteca ViajaJapón · Lecturas de Japón · {b.numero}</p>
        </div>
      </header>

      <section className="rep-ficha" aria-label="Ficha de lectura">
        <div className="rep-caja">
          <dl>
            <div><dt className="rep-mono">Libro</dt><dd>{b.titulo}<small>Ejemplar de cortesía</small></dd></div>
            <div><dt className="rep-mono">Autoría de la obra</dt><dd>{b.autor}</dd></div>
            <div><dt className="rep-mono">Editorial</dt><dd>Satori<small>{b.datos}</small></dd></div>
            <div><dt className="rep-mono">Enfoque</dt><dd>{b.tema}<small>Contexto y fuentes comprobadas</small></dd></div>
          </dl>
        </div>
      </section>

      <div className="rep-caja rep-lectura-body">
        <div className="rep-prosa">
          <MDXRemote source={content} components={mdxComponents} options={{ mdxOptions: { remarkPlugins: [remarkGfm] }, blockJS: false }} />
          <BookFeature libro={libro} />
        </div>
      </div>

      <section className="rep-como" aria-label="Lecturas relacionadas">
        <div className="rep-caja">
          <div>
            <p className="rep-mono">Continúa explorando</p>
            <h2>Tokio no termina aquí</h2>
            <p>Dos miradas culturales de una misma ciudad. Vuelve a nuestras guías prácticas para preparar el viaje.</p>
          </div>
          <div className="rep-enlaces">
            <Link href={otro.href}>{otro.titulo}<span aria-hidden="true">→</span></Link>
            <Link href="/cultura/japon-friki-guia-otaku">La guía del Japón friki<span aria-hidden="true">→</span></Link>
            <Link href="/destinos/que-ver-en-tokio">Qué ver en Tokio<span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <JsonLd data={articleLd({ title: meta.title, description: meta.description, slug: url, datePublished: meta.datePublished, dateModified: meta.dateModified, image: meta.hero ?? b.foto })} />
    </article>
  );
}
