import "./reportaje.css";
import "./reportaje-coria.css";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { EsquemaRio, MapaEuropa, MapaViaje } from "@/components/coria/MapaEmbajada";
import { JsonLd } from "@/components/JsonLd";
import {
  CITAS, CONSULTA_INE, CRONOLOGIA, FICHA, FOTOS_CORIA, FUENTES, GRABADO, INDICE, INE, LLEGAR, LLEGAR_ENLACES, PAPELES, SIGUE, VER, type FotoCoria,
} from "@/data/coria-del-rio";
import { getAllArticles, getArticle } from "@/lib/content";
import { articleLd } from "@/lib/jsonld";
import { SITE } from "@/lib/site";

/*
 * Reportaje de Coria del Río (página «Coria del Río» del lienzo de diseño). Comparte cabecera, ficha, prosa y cierre con
 * el resto de reportajes (reportaje.css); los mapas, la cronología, el río y el gráfico son módulos propios
 * (reportaje-coria.css, clases cor-*). El texto vive en el MDX; las fechas, fuentes y fotos, en src/data/coria-del-rio.ts.
 */

const HREF = "/cultura/coria-del-rio-japon";
const num = new Intl.NumberFormat("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);

function Fuera({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return <a href={href} className={className} target="_blank" rel="noopener">{children}</a>;
}

function Enlace({ href = "", children }: { href?: string; children?: ReactNode }) {
  return href.startsWith("/") ? <Link href={href}>{children}</Link> : <Fuera href={href}>{children}</Fuera>;
}

function Credito({ foto }: { foto: FotoCoria }) {
  const f = FOTOS_CORIA[foto];
  return <>Foto: <Fuera href={f.origen}>{f.autor}</Fuera>, <Fuera href={f.licencia.url}>{f.licencia.nombre}</Fuera>, recortada</>;
}

function Enlaces({ items }: { items: { texto: string; href: string }[] }) {
  return (
    <div className="rep-enlaces">
      {items.map((e) => <Fuera key={e.href} href={e.href}>{e.texto}<span aria-hidden="true">↗</span></Fuera>)}
    </div>
  );
}

function Datos({ items }: { items: { que: string; detalle: string }[] }) {
  return (
    <dl className="rep-datos">
      {items.map((d) => <div key={d.que}><dt>{d.que}</dt><dd>{d.detalle}</dd></div>)}
    </dl>
  );
}

function Intro({ children }: { children: ReactNode }) {
  return (
    <section className="rep-caja rep-intro">
      <div className="rep-prosa">{children}</div>
      <nav aria-label="En este reportaje" className="cor-indice border-[2px] border-[#0a0a0a] bg-[#f5f5f5] p-5">
        <p className="kicker text-fg-muted">En este reportaje</p>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {INDICE.map((i) => (
            <li key={i.id}><a href={`#${i.id}`} className="text-sm font-medium text-primary underline underline-offset-2">{i.texto}</a></li>
          ))}
        </ul>
      </nav>
    </section>
  );
}

function Samurai({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rep-caja rep-seccion rep-pegado-arriba cor-samurai">
      <div className="rep-dialogo">
        <figure className="rep-pegada">
          <Image src={GRABADO.src} width={GRABADO.w} height={GRABADO.h} alt={GRABADO.alt} sizes="(max-width: 860px) 460px, 480px" />
          <figcaption className="rep-credito">
            Hasekura con dos sables y un rosario. El grabado lo llama «Philippus Franciscus Faxicura»: el nombre con el que lo bautizaron en
            Madrid y lo que en Europa entendieron por Hasekura. <Fuera href={GRABADO.origen}>Raphaël Sadeler II, 1615</Fuera>. Rijksmuseum, dominio público.
          </figcaption>
        </figure>
        <div>
          <h2 className="rep-h2 cor-h2-prosa">{titulo}</h2>
          <div className="rep-prosa">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Hecho({ que, barco }: { que: string; barco?: string }) {
  if (!barco) return que;
  const [antes, despues] = que.split("{barco}");
  return <>{antes}<i>{barco}</i>{despues}</>;
}

function Viaje({ titulo, etapa, children }: { titulo: string; etapa: string; children: ReactNode }) {
  return (
    <section className="rep-oscuro" id="viaje">
      <div className="rep-caja rep-seccion">
        <div className="cor-cab">
          <h2 className="rep-h2">{titulo}</h2>
          <p className="cor-leyenda"><span>Ida, 1613-1615</span><span className="cor-l-vuelta">Vuelta, 1616-1620</span></p>
        </div>
        <MapaViaje />
        <div className="cor-etapa">
          <div>
            <h3>{etapa}</h3>
            <div className="rep-prosa">{children}</div>
            <p className="rep-credito">Mapas propios de ViajaJapón. Las líneas unen las escalas documentadas; el rumbo en el mar es aproximado.</p>
          </div>
          <MapaEuropa />
        </div>
        <ol className="cor-crono">
          {CRONOLOGIA.map((c) => (
            <li key={c.ano}>
              <h3>{c.ano}</h3>
              <dl>{c.hechos.map((h) => <div key={h.cuando}><dt>{h.cuando}</dt><dd><Hecho {...h} /></dd></div>)}</dl>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Parada({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rep-caja rep-seccion" id="parada">
      <div className="rep-dialogo rep-dialogo-par">
        <div>
          <h2 className="rep-h2 cor-h2-prosa">{titulo}</h2>
          <div className="rep-prosa">{children}</div>
        </div>
        <EsquemaRio />
      </div>
    </section>
  );
}

function Papeles({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rep-linea" id="apellido">
      <div className="rep-caja rep-seccion">
        <h2 className="rep-h2">{titulo}</h2>
        <div className="cor-sub">{children}</div>
        <ol className="cor-papeles">
          {PAPELES.map((p) => (
            <li key={p.ano}>
              <time>{p.ano}</time>
              <p className="cor-nombre">{p.nombre} <b>Japón</b>{p.segundo && ` ${p.segundo}`}</p>
              <p className="cor-acto">{p.acto}</p>
            </li>
          ))}
        </ol>
        <p className="rep-credito">
          Personas documentadas con el mismo apellido. No es un árbol genealógico. Fuentes: Archivo Histórico Provincial de Sevilla y Ayuntamiento de Coria del Río.
        </p>
      </div>
    </section>
  );
}

function Descendientes({ titulo, entrada, children }: { titulo: string; entrada: string; children: ReactNode }) {
  return (
    <section className="rep-caja rep-seccion rep-pegado-arriba" id="descendientes">
      <h2 className="rep-h2">{titulo}</h2>
      <p className="cor-sub">{entrada}</p>
      {children}
    </section>
  );
}

function Tarjetas({ children }: { children: ReactNode }) {
  return <div className="cor-tres">{children}</div>;
}

const TIPOS = {
  documentado: { texto: "Documentado", clase: "tag-dark" },
  hipotesis: { texto: "Hipótesis", clase: "tag-manga" },
  "no-se-sabe": { texto: "No se sabe", clase: "cor-tag-gris" },
};

function Tarjeta({ tipo, titulo, children }: { tipo: keyof typeof TIPOS; titulo: string; children: ReactNode }) {
  return (
    <div className="cor-tarjeta">
      <span className={TIPOS[tipo].clase}>{TIPOS[tipo].texto}</span>
      <h3>{titulo}</h3>
      {children}
    </div>
  );
}

function Adn({ cifra, titulo, children }: { cifra: string; titulo: string; children: ReactNode }) {
  return (
    <aside className="rep-shitsurai cor-adn">
      <span className="cor-cifra">{cifra}</span>
      <div><h3>{titulo}</h3>{children}</div>
    </aside>
  );
}

/** Un punto por persona. Cada fila es una línea de puntos redondos (guion de longitud 0 cada 10 unidades), así pesa casi nada. */
function Puntos({ filas, columnas, rojosDe, totalDe, className }: {
  filas: number;
  columnas: number;
  rojosDe: (fila: number) => number;
  totalDe: (fila: number) => number;
  className: string;
}) {
  const f = Array.from({ length: filas }, (_, i) => i);
  const tramo = (fila: number, desde: number, cuantos: number) => (cuantos > 0 ? `M${desde * 10 + 5} ${fila * 10 + 5}h${(cuantos - 1) * 10 + 1}` : "");
  return (
    <div className={className}>
      <svg viewBox={`0 0 ${columnas * 10} ${filas * 10}`} width={columnas * 10} height={filas * 10} aria-hidden="true">
        <path className="cor-p-n" d={f.map((i) => tramo(i, rojosDe(i), totalDe(i) - rojosDe(i))).join("")} />
        <path className="cor-p-r" d={f.map((i) => tramo(i, 0, rojosDe(i))).join("")} />
      </svg>
    </div>
  );
}

/** Escritorio: 12 filas que se llenan por columnas. Móvil: 48 columnas que se llenan por filas. */
const FILAS_PC = 12;
const COLUMNAS_MOVIL = 48;
const porColumnas = (n: number) => (fila: number) => Math.ceil((n - fila) / FILAS_PC);
const porFilas = (n: number) => (fila: number) => Math.max(0, Math.min(COLUMNAS_MOVIL, n - fila * COLUMNAS_MOVIL));

function Cuantos({ titulo, nota }: { titulo: string; nota: string }) {
  const resto = INE.espana - INE.coria;
  return (
    <section className="cor-ine" id="cuantos">
      <div className="rep-caja rep-seccion">
        <h2 className="rep-h2">{titulo}</h2>
        <div
          className="cor-puntos"
          role="img"
          aria-label={`${num.format(INE.espana)} puntos: ${INE.coria} en rojo, los residentes en Coria del Río, y ${num.format(resto)} en negro, los del resto de España`}
        >
          <Puntos className="cor-solo-pc" filas={FILAS_PC} columnas={Math.ceil(INE.espana / FILAS_PC)} rojosDe={porColumnas(INE.coria)} totalDe={porColumnas(INE.espana)} />
          <Puntos className="cor-solo-movil" filas={Math.ceil(INE.espana / COLUMNAS_MOVIL)} columnas={COLUMNAS_MOVIL} rojosDe={porFilas(INE.coria)} totalDe={porFilas(INE.espana)} />
        </div>
        <div className="cor-cuentas">
          <p className="cor-roja"><b>{INE.coria}</b>vivían en Coria del Río</p>
          <p><b>{num.format(resto)}</b>vivían en el resto de España</p>
        </div>
        <p className="rep-credito">{nota}</p>
      </div>
    </section>
  );
}

function FotoConPie({ foto, children }: { foto: FotoCoria; children: ReactNode }) {
  const f = FOTOS_CORIA[foto];
  return (
    <figure>
      <Image src={f.src} width={f.w} height={f.h} alt={f.alt} sizes="(max-width: 860px) 100vw, 320px" />
      <figcaption className="rep-credito">{children} <Credito foto={foto} />.</figcaption>
    </figure>
  );
}

function Cerezo({ children }: { children: ReactNode }) {
  return <section className="rep-caja rep-seccion">{children}</section>;
}

function CerezoTexto({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="rep-dialogo">
      <div>
        <h2 className="rep-h2 cor-h2-prosa">{titulo}</h2>
        <div className="rep-prosa">{children}</div>
      </div>
      <div className="cor-fotos">
        <FotoConPie foto="cerezo">El cerezo en 2014, un año después de plantarlo.</FotoConPie>
        <FotoConPie foto="estatua">Hasekura, de frente, en 2009.</FotoConPie>
      </div>
    </div>
  );
}

function Ficcion({ children }: { children: ReactNode }) {
  return (
    <aside className="rep-aviso cor-ficcion">
      <span className="tag-dark">Esto es ficción</span>
      <h3><i>Los Japón</i>, la película</h3>
      {children}
    </aside>
  );
}

function Citas({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rep-linea" id="citas">
      <div className="rep-caja rep-seccion">
        <h2 className="rep-h2">{titulo}</h2>
        <div className="cor-sub">{children}</div>
        <ul className="cor-cuatro">
          {CITAS.map((c) => (
            <li key={c.nombre} className="cor-tarjeta">
              <span className="tag-dark">{c.epoca}</span>
              <h3>{c.nombre}</h3>
              <p>{c.texto}</p>
              <dl className="cor-fechas">
                <div><dt>2026</dt><dd>{c.fecha2026}</dd></div>
                <div className={c.fecha2027 ? undefined : "cor-sin"}><dt>2027</dt><dd>{c.fecha2027 ?? "Fechas sin confirmar"}</dd></div>
              </dl>
              <Fuera href={c.fuente.url} className="cor-fuente">{c.fuente.nombre} ↗</Fuera>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Visita({ titulo, aviso, avisoTexto, ver }: { titulo: string; aviso: string; avisoTexto: string; ver: string }) {
  return (
    <section className="rep-caja rep-seccion rep-pegado-arriba" id="llegar">
      <div className="rep-visita">
        <div>
          <h2 className="rep-h2">{titulo}</h2>
          <Datos items={LLEGAR} />
        </div>
        <div>
          <div className="rep-aviso"><h3>{aviso}</h3><p>{avisoTexto}</p></div>
          <Enlaces items={LLEGAR_ENLACES} />
        </div>
      </div>
      <h2 className="rep-h2 cor-h2-sub" id="ver">{ver}</h2>
      <Datos items={VER} />
    </section>
  );
}

function Metodo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rep-como">
      <div className="rep-caja">
        <div><h2>{titulo}</h2>{children}</div>
        <div><h2>Fuentes</h2><Enlaces items={FUENTES} /><p className="cor-consulta">{CONSULTA_INE}</p></div>
      </div>
    </section>
  );
}

/** Las mismas tarjetas que cierran las guías (Article.tsx), con guías de varios pilares. */
function SigueLeyendo() {
  const todas = getAllArticles();
  const guias = SIGUE.flatMap(([pilar, slug]) => todas.filter((a) => a.pillar === pilar && a.slug === slug));
  return (
    <section className="border-t-[3px] border-[#0a0a0a] bg-[#f5f5f5]">
      <div className="mx-auto max-w-[1180px] px-4 py-10">
        <h2 className="display-md text-2xl text-[#0a0a0a]">Sigue leyendo</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {guias.map((a) => (
            <li key={a.slug}>
              <Link
                href={`/${a.pillar}/${a.slug}`}
                className="flex h-full flex-col border-[3px] border-[#0a0a0a] bg-white transition-all hover:translate-x-0.5 hover:translate-y-0.5"
              >
                {a.hero && (
                  <span className="relative block h-36 border-b-[3px] border-[#0a0a0a]">
                    <Image src={a.hero} alt="" fill sizes="(max-width: 640px) 100vw, 380px" className="object-cover" />
                  </span>
                )}
                <span className="flex flex-col p-4">
                  <span className="kicker text-[#d32f2f]">{a.kicker}</span>
                  <span className="mt-1 font-black text-[#0a0a0a]">{a.title}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const componentes = {
  a: Enlace, Intro, Samurai, Viaje, Parada, Papeles, Descendientes, Tarjetas, Tarjeta, Adn, Cuantos, Cerezo, CerezoTexto, Ficcion, Citas, Visita, Metodo,
};

const FECHA_LARGA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export async function ReportajeCoria({ pillar, slug }: { pillar: string; slug: string }) {
  const article = await getArticle(pillar, slug);
  if (!article) notFound();
  const { meta, content } = article;
  const hero = FOTOS_CORIA.monumento;

  return (
    <Fragment>
      <article className="rep rep-coria">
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
                  { name: "Coria del Río y Japón", href: HREF },
                ]}
              />
            </div>
            <div className="rep-titular">
              <p className="rep-mono">{meta.kicker}</p>
              <h1>{meta.title}</h1>
              <p className="rep-dek">{meta.excerpt}</p>
              <p className="rep-firma">
                Por <Link href={SITE.redaccion.href}>{SITE.redaccion.name}</Link> · {FECHA_LARGA.format(new Date(meta.datePublished))}
                <br />
                Foto: {hero.autor}, 2014
              </p>
            </div>
            <div className="rep-cartela">
              <b>Monumento a Hasekura Tsunenaga</b>
              <span>Paseo Carlos de Mesa, Coria del Río</span>
              <span>Fotografía de 2014</span>
              <span className="rep-autor"><Credito foto="monumento" /></span>
            </div>
          </div>
        </header>

        <section className="rep-ficha" aria-label="Datos clave">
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
          data={{
            ...articleLd({
              title: meta.title,
              description: meta.description,
              slug: HREF,
              datePublished: meta.datePublished,
              dateModified: meta.dateModified,
              image: hero.src,
            }),
            // Lo firma la redacción, no una persona.
            author: { "@type": "Organization", name: SITE.redaccion.name, url: `${SITE.url}${SITE.redaccion.href}` },
          }}
        />
      </article>
      <SigueLeyendo />
    </Fragment>
  );
}
