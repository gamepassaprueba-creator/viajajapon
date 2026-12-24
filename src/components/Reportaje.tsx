import "./reportaje.css";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { HastaFecha } from "@/components/HastaFecha";
import { JsonLd } from "@/components/JsonLd";
import { FOTOGRAFO, FOTOS_WINTER_GARDEN, WINTER_GARDEN, type FotoWinterGarden } from "@/data/winter-garden";
import { getArticle } from "@/lib/content";
import { articleLd } from "@/lib/jsonld";
import { SITE } from "@/lib/site";

/*
 * Reportaje especial (frontmatter `formato: "reportaje"`): entrevista propia al Park Hotel Tokyo.
 * Sin anuncios, afiliados ni caja de ofertas, a propósito. El texto vive en el MDX; las fotos y las
 * fechas, en src/data/winter-garden.ts; los estilos, en reportaje.css (réplica del lienzo de diseño).
 */

function Img({ foto, sizes }: { foto: FotoWinterGarden; sizes: string }) {
  const f = FOTOS_WINTER_GARDEN[foto];
  return <Image src={f.src} width={f.w} height={f.h} alt={f.alt} sizes={sizes} />;
}

const MEDIA = "(max-width: 860px) 100vw, 600px";

function Jp({ children }: { children: ReactNode }) {
  return <span className="font-jp" lang="ja">{children}</span>;
}

interface Obra {
  titulo: string;
  jp?: string;
  tecnica: string;
  datos: string;
}

/** Cartela de sala: la misma tarjeta negra que acompaña a cada obra en el hotel. */
function Cartela({ obra, pie }: { obra: Obra; pie?: ReactNode }) {
  return (
    <div className="rep-cartela">
      <b>{obra.titulo}{obra.jp && <> <Jp>{obra.jp}</Jp></>}</b>
      <span>{obra.tecnica}</span>
      <span>{obra.datos}</span>
      {pie && <span className="rep-autor">{pie}</span>}
    </div>
  );
}

function Intro({ children }: { children: ReactNode }) {
  return (
    <section className="rep-caja rep-intro">
      <div className="rep-prosa">{children}</div>
    </section>
  );
}

function Pregunta({ texto }: { texto: string }) {
  return (
    <div className="rep-pregunta">
      <p className="rep-mono">ViajaJapón pregunta</p>
      <h2>{texto}</h2>
    </div>
  );
}

function Respuesta({ de = "Responde Park Hotel Tokyo", children }: { de?: string; children: ReactNode }) {
  return (
    <>
      <p className="rep-mono rep-responde">{de}</p>
      <div className="rep-prosa">{children}</div>
    </>
  );
}

/** Pregunta con foto fija a la izquierda y la respuesta a la derecha. */
function DialogoConFoto({ foto, pie, children }: { foto: FotoWinterGarden; pie: string; children: ReactNode }) {
  return (
    <section className="rep-caja rep-seccion rep-pegado-arriba">
      <div className="rep-dialogo">
        <figure className="rep-pegada">
          <Img foto={foto} sizes="(max-width: 860px) 100vw, 500px" />
          <figcaption className="rep-credito">{pie} Foto: {FOTOGRAFO}.</figcaption>
        </figure>
        <div>{children}</div>
      </div>
    </section>
  );
}

/** Pregunta y respuesta a la izquierda, foto a la derecha. */
function DialogoPar({ foto, pie, children }: { foto: FotoWinterGarden; pie: string; children: ReactNode }) {
  return (
    <section className="rep-caja rep-seccion">
      <div className="rep-dialogo rep-dialogo-par">
        <div>{children}</div>
        <figure>
          <Img foto={foto} sizes={MEDIA} />
          <figcaption className="rep-credito">{pie} Foto: {FOTOGRAFO}.</figcaption>
        </figure>
      </div>
    </section>
  );
}

function Concepto({ kanji, titulo, children }: { kanji: string; titulo: string; children: ReactNode }) {
  return (
    <aside className="rep-shitsurai">
      <span className="font-jp" lang="ja" aria-hidden="true">{kanji}</span>
      <div>
        <h3>{titulo}</h3>
        {children}
        <p className="rep-credito">Explicación del hotel.</p>
      </div>
    </aside>
  );
}

function Frase({ foto, pie, children }: { foto: FotoWinterGarden; pie: string; children: ReactNode }) {
  return (
    <section className="rep-sangre">
      <Img foto={foto} sizes="(max-width: 860px) 190vw, 100vw" />
      <div className="rep-caja rep-frase">
        <blockquote>{children}</blockquote>
        <p className="rep-credito">{pie} Foto: {FOTOGRAFO}.</p>
      </div>
    </section>
  );
}

function Sala({ children }: { children: ReactNode }) {
  return (
    <section className="rep-oscuro">
      <div className="rep-caja rep-seccion rep-pegado-frase">{children}</div>
    </section>
  );
}

function DosColumnas({ pregunta, de, children }: { pregunta: string; de: string; children: ReactNode }) {
  return (
    <div className="rep-qa">
      <Pregunta texto={pregunta} />
      <div><Respuesta de={de}>{children}</Respuesta></div>
    </div>
  );
}

function SalaTitulo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="rep-sala-cab">
      <h3>{titulo}</h3>
      <div className="rep-prosa">{children}</div>
    </div>
  );
}

function Muro({ foto, obras }: { foto: FotoWinterGarden; obras: Obra[] }) {
  return (
    <figure className="rep-muro">
      <Img foto={foto} sizes="(max-width: 1240px) 100vw, 1192px" />
      <div className="rep-fila">
        {obras.map((o) => <Cartela key={o.titulo} obra={o} />)}
      </div>
      <figcaption className="rep-credito">De izquierda a derecha. Foto: {FOTOGRAFO}.</figcaption>
    </figure>
  );
}

function Obras({ items }: { items: (Obra & { foto: FotoWinterGarden; ancha?: boolean })[] }) {
  return (
    <div className="rep-obras">
      {items.map((o) => (
        <figure key={o.foto} className={o.ancha ? "rep-obra-ancha" : undefined}>
          <Img foto={o.foto} sizes={o.ancha ? "(max-width: 860px) 100vw, 880px" : MEDIA} />
          <figcaption><Cartela obra={o} pie={`Foto: ${FOTOGRAFO}`} /></figcaption>
        </figure>
      ))}
    </div>
  );
}

function Nota({ children }: { children: ReactNode }) {
  return <div className="rep-prosa rep-nota">{children}</div>;
}

function Artistas({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rep-linea">
      <div className="rep-caja rep-seccion">
        <div className="rep-siete-cab"><h2 className="rep-h2">{titulo}</h2></div>
        {children}
      </div>
    </section>
  );
}

function ArtistasIntro({ children }: { children: ReactNode }) {
  return <div className="rep-prosa rep-siete-intro">{children}</div>;
}

function ArtistasLista({ children }: { children: ReactNode }) {
  return <ul className="rep-siete">{children}</ul>;
}

function Artista({ foto, nombre, jp, children }: { foto: FotoWinterGarden; nombre: string; jp: string; children: ReactNode }) {
  return (
    <li>
      <Img foto={foto} sizes={MEDIA} />
      <h3>{nombre} <Jp>{jp}</Jp></h3>
      {children}
    </li>
  );
}

function Ventana({ foto, pie }: { foto: FotoWinterGarden; pie: string }) {
  return (
    <figure className="rep-oscuro rep-ventana">
      <Img foto={foto} sizes="(max-width: 860px) 190vw, 100vw" />
      <figcaption className="rep-caja rep-credito">{pie} Foto: {FOTOGRAFO}.</figcaption>
    </figure>
  );
}

function Enlaces({ items }: { items: { texto: string; href: string }[] }) {
  return (
    <div className="rep-enlaces">
      {items.map((e) =>
        e.href.startsWith("/") ? (
          <Link key={e.href} href={e.href}>{e.texto}<span aria-hidden="true">→</span></Link>
        ) : (
          <a key={e.href} href={e.href} target="_blank" rel="noopener">{e.texto}<span aria-hidden="true">↗</span></a>
        ),
      )}
    </div>
  );
}

function Visita({ titulo, datos, aviso, avisoTexto, enlaces }: {
  titulo: string;
  datos: { que: string; detalle: string }[];
  aviso: string;
  avisoTexto: string;
  enlaces: { texto: string; href: string }[];
}) {
  return (
    <section className="rep-caja rep-seccion" id="visita">
      <div className="rep-visita">
        <div>
          <h2 className="rep-h2">{titulo}</h2>
          <dl className="rep-datos">
            {datos.map((d) => <div key={d.que}><dt>{d.que}</dt><dd>{d.detalle}</dd></div>)}
          </dl>
        </div>
        <div>
          <div className="rep-aviso"><h3>{aviso}</h3><p>{avisoTexto}</p></div>
          <Enlaces items={enlaces} />
        </div>
      </div>
    </section>
  );
}

function Cierre({ titulo, enlaces, children }: { titulo: string; enlaces: { texto: string; href: string }[]; children: ReactNode }) {
  return (
    <section className="rep-como">
      <div className="rep-caja">
        <div><h2>{titulo}</h2>{children}</div>
        <div><h2>Sigue leyendo</h2><Enlaces items={enlaces} /></div>
      </div>
    </section>
  );
}

const componentes = {
  Jp, Intro, Pregunta, Respuesta, DialogoConFoto, DialogoPar, Concepto, Frase, Sala, DosColumnas, SalaTitulo,
  Muro, Obras, Nota, Artistas, ArtistasIntro, ArtistasLista, Artista, Ventana, Visita, Cierre,
};

const FECHA_LARGA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const FICHA = [
  { que: "Exposición", valor: WINTER_GARDEN.nombre, nota: "Colectiva, ocho artistas" },
  { que: "Hasta el", valor: "21 de febrero", nota: "de 2027" },
  { que: "Horario", valor: "11:00 a 20:00", nota: "Cierra el 6 de enero" },
  { que: "Entrada", valor: "Gratis", nota: "Sin alojarte en el hotel" },
];

export async function Reportaje({ pillar, slug }: { pillar: string; slug: string }) {
  const article = await getArticle(pillar, slug);
  if (!article) notFound();
  const { meta, content } = article;
  const url = `/${pillar}/${slug}`;
  const hero = FOTOS_WINTER_GARDEN.daydream;

  return (
    <article className="rep">
      <header className="rep-hero">
        <div className="rep-hero-foto">
          <Image src={hero.src} alt={hero.alt} fill preload sizes="(max-width: 1120px) 100vw, 82vw" />
        </div>
        <div className="rep-caja rep-hero-in">
          <div className="rep-migas">
            <Breadcrumbs
              variant="onDark"
              items={[
                { name: "Inicio", href: "/" },
                { name: "Cultura", href: "/cultura" },
                { name: "Yoshitaka Amano en Tokio", href: url },
              ]}
            />
          </div>
          <div className="rep-titular">
            <p className="rep-mono">{meta.kicker}</p>
            <h1>{meta.title}</h1>
            <p className="rep-dek">{meta.excerpt}</p>
            <p className="rep-firma">
              Por <Link href={SITE.author.href}>{SITE.author.name}, de {SITE.name}</Link> · {FECHA_LARGA.format(new Date(meta.datePublished))}
              <br />
              Fotos: {FOTOGRAFO}
            </p>
          </div>
          <Cartela
            obra={{ titulo: "Daydream", tecnica: "Jarrón de cerámica pintado bajo cubierta", datos: "2018 · 28 × 41 × 40 cm" }}
            pie={<>AMANO Yoshitaka / <Jp>天野喜孝</Jp></>}
          />
        </div>
      </header>

      <HastaFecha
        hasta={WINTER_GARDEN.hasta}
        despues={
          <div className="rep-fin">
            <p className="rep-caja"><strong>La exposición terminó el 21 de febrero de 2027.</strong> Dejamos aquí la entrevista y las fotos.</p>
          </div>
        }
      />

      <section className="rep-ficha" aria-label="Datos de la exposición">
        <div className="rep-caja">
          <dl>
            {FICHA.map((f) => (
              <div key={f.que}>
                <dt className="rep-mono">{f.que}</dt>
                <dd>{f.valor}<small>{f.nota}</small></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <MDXRemote source={content} components={componentes} options={{ blockJS: false }} />

      <JsonLd
        data={[
          articleLd({
            title: meta.title,
            description: meta.description,
            slug: url,
            datePublished: meta.datePublished,
            dateModified: meta.dateModified,
            image: hero.src,
          }),
          {
            "@context": "https://schema.org",
            "@type": "ExhibitionEvent",
            name: "Winter Garden (ART colours Vol. 50)",
            description: "Exposición colectiva de ocho artistas de Mizuma Art Gallery, con obras de Yoshitaka Amano, en el atrio del Park Hotel Tokyo.",
            startDate: WINTER_GARDEN.desde,
            endDate: WINTER_GARDEN.hasta,
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            isAccessibleForFree: true,
            url: WINTER_GARDEN.fuente,
            image: `${SITE.url}${hero.src}`,
            organizer: { "@type": "Organization", name: "Park Hotel Tokyo", url: "https://parkhoteltokyo.com" },
            location: {
              "@type": "Place",
              name: "Park Hotel Tokyo, planta 25",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Shiodome Media Tower, 1-7-1 Higashi Shimbashi",
                addressLocality: "Minato",
                addressRegion: "Tokio",
                addressCountry: "JP",
              },
            },
          },
        ]}
      />
    </article>
  );
}
