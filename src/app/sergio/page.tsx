import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { withSocial } from "@/lib/seo";
import { SITE } from "@/lib/site";

const DESCRIPCION =
  "Sergio vive en Madrid y es quien lleva ViajaJapón. En diciembre de 2025 recorrió Japón con su madre durante quince días: aquí cuenta quién es y cómo trabaja.";

export const metadata: Metadata = withSocial("/sergio", {
  title: "Sergio, la persona detrás de ViajaJapón",
  description: DESCRIPCION,
  alternates: { canonical: "/sergio" },
});

const FICHA = [
  { que: "Vivo en", valor: "Madrid", nota: "35 años" },
  { que: "Mi viaje", valor: "15 días", nota: "Diciembre de 2025" },
  { que: "Con quién", valor: "Con mi madre", nota: "Por su 70 cumpleaños" },
  { que: "Por dónde", valor: "Tokio, Kioto y Osaka", nota: "Con parada en Yokohama" },
];

/* Solo anécdotas ya contadas en las guías (docs/EXPERIENCIAS-DOCUMENTADAS.md). No inventar ninguna. */
const MOMENTOS = [
  {
    src: "/images/propias/asakusa-omikuji-autor.jpg",
    alt: "Sergio fotografía su papel de omikuji junto a los cajoncitos numerados del templo Senso-ji",
    lugar: "Asakusa, Tokio",
    titulo: "El día de los 23.268 pasos",
    texto: "Empezamos en el Senso-ji y acabamos en Akihabara: 15 km a pie y ampollas con mis zapatillas más cómodas.",
    href: "/destinos/que-ver-en-tokio",
    enlace: "Qué ver en Tokio",
    encuadre: "object-center",
  },
  {
    src: "/images/propias/kioto-ryokan-kagihei-autor.jpg",
    alt: "Sergio con yukata en la habitación de tatami de un ryokan de Kioto, con los futones en el suelo",
    lugar: "Kioto",
    titulo: "Tres noches sobre tatami",
    texto: "Dormimos en un ryokan. Al despedirnos, la dueña le regaló a mi madre una figurita de cristal «para la suerte».",
    href: "/destinos/ryokan-en-japon",
    enlace: "Dormir en un ryokan",
    encuadre: "object-[65%_50%]",
  },
  {
    src: "/images/propias/osaka-castillo-noche-madre-autor.jpg",
    alt: "Sergio y su madre, con abrigo, ante el castillo de Osaka iluminado de noche",
    lugar: "Osaka",
    titulo: "Okonomiyaki y castillo de noche",
    texto: "Cenamos en un local de barrio donde todos los demás clientes eran japoneses. Después fuimos a ver el castillo iluminado.",
    href: "/destinos/que-ver-en-osaka",
    enlace: "Qué ver en Osaka",
    encuadre: "object-[50%_80%]",
  },
  {
    src: "/images/propias/yokohama-minatomirai-autor.jpg",
    alt: "Sergio mira por la ventana la bahía de Minato Mirai al atardecer",
    lugar: "Yokohama",
    titulo: "Setenta años con vistas a la bahía",
    texto: "El hotel sorprendió a mi madre con una tarta y le cantó el cumpleaños feliz. Ella no sabía nada.",
    href: "/destinos/que-ver-en-yokohama",
    enlace: "Qué ver en Yokohama",
    encuadre: "object-right",
  },
];

const TRABAJO = [
  {
    titulo: "Lo vivido va señalado",
    texto: "Si una guía cuenta algo que nos pasó, lo dice. Si no he estado en un sitio, tampoco lo disimulo.",
    href: "/politica-editorial",
    enlace: "Política editorial",
  },
  {
    titulo: "Los precios llevan fecha",
    texto: "Tarifas, horarios y normas salen de fuentes oficiales siempre que las hay, y se revisan cuando cambian.",
    href: "/logistica/cuanto-cuesta-viajar-japon",
    enlace: "Cuánto cuesta el viaje",
  },
  {
    titulo: "Los errores se corrigen",
    texto: "Si ves un dato mal, escríbeme y lo reviso. Es la forma más rápida de mejorar una guía.",
    href: "/contacto",
    enlace: "Escribirme",
  },
];

export default function Page() {
  return (
    <article>
      <header className="border-b-[3px] border-[#0a0a0a] bg-white">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col justify-center px-4 py-8 lg:py-16 lg:pr-14">
            <Breadcrumbs items={[{ name: "Inicio", href: "/" }, { name: "Sergio", href: "/sergio" }]} />
            <p className="kicker mt-6 text-primary">Quién lleva ViajaJapón</p>
            <h1 className="mt-3 text-balance text-[44px] font-black leading-[1.02] tracking-[-0.03em] text-[#0a0a0a] sm:text-6xl">
              Hola, soy Sergio
            </h1>
            <p className="mt-5 max-w-[560px] text-pretty text-lg leading-relaxed text-fg-muted sm:text-xl">
              Durante un año preparé el viaje que mi madre soñaba desde niña. En diciembre de 2025 recorrimos Japón juntos,
              y de aquella preparación nació esta web.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/nuestro-viaje-japon" className="border-[2px] border-[#0a0a0a] bg-[#d32f2f] px-5 py-3 font-bold text-white hover:bg-[#b8271f]">
                Ver nuestro viaje
              </Link>
              <Link href="/contacto" className="border-[2px] border-[#0a0a0a] bg-white px-5 py-3 font-bold text-[#0a0a0a] hover:bg-[#f5f5f5]">
                Escribirme
              </Link>
            </div>
          </div>
          <figure className="relative aspect-square border-t-[3px] border-[#0a0a0a] lg:border-l-[3px] lg:border-t-0">
            <Image
              src={SITE.author.photo}
              alt="Sergio, con abrigo oscuro y gafas, entre los carteles luminosos de Dotonbori"
              fill
              preload
              sizes="(max-width: 1024px) 100vw, 530px"
              className="object-cover"
            />
            <figcaption className="kicker absolute bottom-3 left-3 border-[2px] border-[#0a0a0a] bg-white px-2.5 py-1.5 text-[#0a0a0a]">
              Dotonbori, Osaka · dic. 2025
            </figcaption>
          </figure>
        </div>
      </header>

      <section aria-label="Datos de Sergio" className="border-b-[3px] border-[#0a0a0a] bg-[#0a0a0a] text-white">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-white/25 lg:grid-cols-4">
          {FICHA.map((f) => (
            <div key={f.que} className="bg-[#0a0a0a] px-4 py-5 lg:py-6">
              <dt className="kicker text-white/70">{f.que}</dt>
              <dd className="mt-1.5 text-xl font-black leading-tight sm:text-2xl">
                {f.valor}
                <span className="mt-1 block text-sm font-normal text-white/75">{f.nota}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
        <h2 className="text-balance text-3xl font-black tracking-tight sm:text-4xl">De un regalo de cumpleaños a una web</h2>
        <div className="mt-6 space-y-5 text-lg leading-relaxed text-fg-muted">
          <p>
            Se lo regalé a mi madre cuando cumplió 69 años, en un folleto hecho con Canva. Después vinieron meses de alertas de
            vuelos hasta que, una madrugada sin poder dormir, saltó el directo desde Madrid por{" "}
            <strong className="text-fg">690 € cada uno</strong>. Compré los dos billetes en ese momento.
          </p>
          <p>
            Lo organicé todo por libre: vuelos, hoteles, trenes y reservas. Al volver vi que ese trabajo, con sus cifras y sus
            errores, podía ahorrarle tiempo a otra gente. Eso es ViajaJapón.
          </p>
          <p>
            También meto la pata. Compré en la máquina los billetes a Kioto y, sin darme cuenta, saqué{" "}
            <Link href="/logistica/shinkansen-tren-bala-japon" className="font-bold text-primary underline underline-offset-2">
              primera clase en el tren bala
            </Link>
            . Lo cuento para que a ti te pase solo si quieres.
          </p>
          <p>
            La historia completa está en{" "}
            <Link href="/sobre-nosotros" className="font-bold text-primary underline underline-offset-2">
              cómo nació la web
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="border-y-[3px] border-[#0a0a0a] bg-[#f5f5f5]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
          <h2 className="text-balance text-3xl font-black tracking-tight sm:text-4xl">Cuatro momentos de aquel viaje</h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {MOMENTOS.map((m) => (
              <li key={m.href} className="flex flex-col border-[3px] border-[#0a0a0a] bg-white">
                <div className="relative aspect-[4/5] border-b-[3px] border-[#0a0a0a]">
                  <Image src={m.src} alt={m.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 310px" className={`object-cover ${m.encuadre}`} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="kicker text-primary">{m.lugar}</p>
                  <h3 className="mt-2 text-xl font-black leading-tight text-[#0a0a0a]">{m.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-fg-muted">{m.texto}</p>
                  <Link href={m.href} className="mt-auto pt-4 font-bold text-[#0a0a0a] underline underline-offset-4">
                    {m.enlace} →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
        <h2 className="text-balance text-3xl font-black tracking-tight sm:text-4xl">Cómo trabajo</h2>
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          {TRABAJO.map((t) => (
            <div key={t.href} className="border-t-[3px] border-[#0a0a0a] pt-4">
              <h3 className="text-xl font-black text-[#0a0a0a]">{t.titulo}</h3>
              <p className="mt-2 leading-relaxed text-fg-muted">{t.texto}</p>
              <Link href={t.href} className="mt-3 inline-block py-1 font-bold text-primary underline underline-offset-4">
                {t.enlace}
              </Link>
            </div>
          ))}
        </div>
        <p className="mt-10 max-w-3xl text-lg leading-relaxed text-fg-muted">
          <strong className="text-fg">Lo próximo:</strong> más fotos de aquel viaje en las guías y, en el siguiente, muchas más.
        </p>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name: SITE.author.name,
            url: SITE.author.url,
            image: `${SITE.url}${SITE.author.photo}`,
            homeLocation: { "@type": "Place", name: "Madrid, España" },
            description: DESCRIPCION,
            knowsAbout: ["Viajes a Japón", "JR Pass", "Tokio", "Kioto", "planificación de viajes"],
          },
        }}
      />
    </article>
  );
}
