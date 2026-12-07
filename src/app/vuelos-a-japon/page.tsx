import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Clock, CreditCard, MessageSquare, Plane, ShieldCheck, type LucideIcon } from "lucide-react";
import { FAQ } from "@/components/mdx";
import { VUELOS_COLABORADOR } from "@/data/vuelos";
import { horarioVigente } from "@/lib/vuelos/horario";
import { withSocial } from "@/lib/seo";
import { BotonChat, ChatHost, Ofertas, PrecioDesde } from "./Campana";

// Página de campaña (maqueta Main.dc.html del lienzo de vuelos). Las ofertas y el «desde» salen de los
// avisos de Iberia (GET /api/vuelos/ofertas); con el servicio apagado los botones del chat se desactivan.
export const metadata: Metadata = withSocial("/vuelos-a-japon", {
  title: "Vuelos directos a Japón más baratos: Madrid–Tokio con Iberia",
  description:
    "Fechas y precios del vuelo directo Madrid–Tokio de Iberia con lo que te cuesta con nosotros. Pulsa «Lo quiero» y en menos de 1 hora tienes el precio final por chat. Compras tú en iberia.com.",
  alternates: { canonical: "/vuelos-a-japon" },
});

const { inicio, fin } = horarioVigente();
const HORARIO = `de ${inicio}:00 a ${fin}:00`;

const CONFIANZA: { icono: LucideIcon; t: string; d: string }[] = [
  { icono: Plane, t: "Vuelo directo Iberia", d: "Madrid – Narita, sin escalas" },
  { icono: CreditCard, t: "Billete a tu nombre", d: "Lo compras tú en iberia.com" },
  { icono: Clock, t: "Respuesta en menos de 1 hora", d: `Por chat, ${HORARIO}` },
  { icono: ShieldCheck, t: "Sin compromiso", d: "No pagas nada hasta aceptar" },
];

const PASOS = [
  { t: "Elige fechas", d: "Pulsa «Lo quiero» en la salida que te guste o pídenos las tuyas." },
  { t: "Te confirmamos el precio", d: "En el chat, en menos de una hora, con el precio final para todos." },
  { t: "Recibes tu código y vuelas", d: "Lo usas al comprar en iberia.com y el billete queda a tu nombre." },
];

const DESTINOS = [
  {
    href: "/destinos/que-ver-en-tokio",
    src: "/images/propias/tokio-torre-noche.jpg",
    alt: "La Torre de Tokio iluminada en naranja de noche",
    nombre: "Tokio",
    texto: "Neón, templos y la mejor comida del mundo",
  },
  {
    href: "/destinos/que-ver-en-kioto",
    src: "/images/propias/kioto-yasaka-pagoda-noche.jpg",
    alt: "La pagoda de Yasaka de noche entre casas de madera en Kioto",
    nombre: "Kioto",
    texto: "Templos, geishas y calles de madera",
  },
  {
    href: "/destinos/que-ver-en-osaka",
    src: "/images/osaka-dotonbori-canal-noche.jpg",
    alt: "El canal de Dotonbori de noche con sus carteles luminosos",
    nombre: "Osaka",
    texto: "Dotonbori, takoyaki y vida de noche",
  },
  {
    href: "/destinos/monte-fuji",
    src: "/images/hero-fuji.jpg",
    alt: "El monte Fuji con la pagoda Chureito",
    nombre: "Monte Fuji",
    texto: "Excursión de un día desde Tokio",
  },
];

const { nombre: COLABORADOR, pais: PAIS } = VUELOS_COLABORADOR;

const PREGUNTAS = [
  {
    q: "¿Quién vende el código y a quién le pago?",
    a: `El código de descuento lo vende ${COLABORADOR} (${PAIS}), y es a quien se lo pagas, con las instrucciones que te damos en el chat. El vuelo se lo pagas a Iberia en iberia.com. ViajaJapón recibe una comisión de quien vende el código: a ti no te cuesta más.`,
  },
  {
    q: "¿El billete va a mi nombre?",
    a: "Sí. Lo compras tú en iberia.com con tus datos y tu tarjeta: el billete y la factura son tuyos y lo gestionas en tu cuenta de Iberia como cualquier otro vuelo.",
  },
  {
    q: "¿El precio de la web es el final?",
    a: "Es el precio de Iberia que vimos en la fecha y hora que indica cada salida (nunca enseñamos uno de hace más de 72 horas) y lo que te costaría con nosotros. Los precios de los vuelos cambian: antes de que pagues nada, en el chat te damos el precio final con el desglose de lo que pagas a cada uno, y tú compruebas en iberia.com que el vuelo sigue a ese precio.",
  },
  {
    q: "¿Pedir precio me compromete a algo?",
    a: "No. Pedirlo es gratis y solo pagas si aceptas la oferta.",
  },
  {
    q: "¿Cuánto tardáis en contestar?",
    a: `Menos de 1 hora, ${HORARIO} (hora de España). Fuera de ese horario, el chat te dice a qué hora te contestamos.`,
  },
  {
    q: "¿Qué hacéis con mis datos?",
    a: "Solo te pedimos el nombre de pila. Guardamos tu solicitud y la conversación 30 días desde la última actividad para atenderte (más si hay un pago por comprobar o una incidencia abierta), y después se borran. Quien vende el código ve las fechas, las personas, tus preguntas sin tu nombre y el justificante de pago; como en cualquier transferencia, también el nombre del titular de la cuenta desde la que pagas. Tienes los detalles en la política de privacidad.",
  },
  {
    q: "¿Y si el código no funciona?",
    a: "Escríbenos en el mismo chat, también después de recibir el código. Lo revisamos con prioridad con quien lo vende y lo resolvemos contigo: con otro código o con la devolución de lo que pagaste por él, según las condiciones de devolución que te damos en la oferta antes de pagar.",
  },
  {
    q: "¿Qué pasa si Iberia cambia o cancela el vuelo?",
    a: "Los cambios y las cancelaciones se gestionan con Iberia, según las condiciones de tu tarifa.",
  },
  {
    q: "¿Para qué vuelos sirve?",
    a: "Para el vuelo directo de Iberia de Madrid a Tokio (Narita), comprado en iberia.com. Si quieres otras fechas, pídenoslas en el chat.",
  },
];

const KICKER = "text-[13px] font-extrabold tracking-[0.12em] text-primary uppercase";

export default function Page() {
  return (
    <>
      {/* Accesos de la campaña bajo la cabecera de la web. */}
      <nav aria-label="Secciones de la página" className="border-b border-border bg-white">
        <div className="mx-auto flex min-h-[60px] max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 md:px-6">
          <div className="flex gap-6 text-[15px] font-medium">
            <a href="#destinos" className="text-fg no-underline hover:text-primary">
              Destinos
            </a>
            <a href="#ofertas" className="text-fg no-underline hover:text-primary">
              Vuelos
            </a>
            <a href="#como" className="text-fg no-underline hover:text-primary">
              Cómo funciona
            </a>
          </div>
          <BotonChat
            tipo="hablar"
            className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-secondary px-[18px] text-sm font-bold text-white"
          >
            <MessageSquare size={18} aria-hidden="true" />
            Habla con nosotros
          </BotonChat>
        </div>
      </nav>

      <section className="relative flex min-h-[560px] items-end overflow-hidden bg-[#1a1a1a] md:min-h-[620px] md:items-center">
        <Image
          src="/images/hero-fuji.jpg"
          alt="El monte Fuji nevado detrás de la pagoda roja de Chureito, con cerezos en flor"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[70%_40%] md:object-[center_40%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(10,10,10,0.88)_0%,rgba(10,10,10,0.6)_55%,rgba(10,10,10,0.1)_100%)] md:bg-[linear-gradient(90deg,rgba(10,10,10,0.82)_0%,rgba(10,10,10,0.55)_42%,rgba(10,10,10,0)_75%)]" />
        <div className="relative mx-auto box-border w-full max-w-[1240px] px-4 pt-24 pb-12 text-white md:px-6 md:py-[72px]">
          <div className="flex max-w-[600px] flex-col gap-5">
            <span className="self-start rounded-full bg-[#e1352e] px-3.5 py-[7px] text-[13px] font-extrabold tracking-[0.1em] uppercase">
              Vuelos directos a Japón
            </span>
            <h1 className="m-0 text-[40px] leading-none font-black tracking-[-0.035em] text-balance md:text-[64px]">
              Japón, sin escalas y más barato
            </h1>
            <p className="m-0 text-lg leading-normal text-[#f0f0f0] md:text-xl">
              Madrid – Tokio con Iberia en 15 horas. Te mejoramos el precio y tú compras el billete a tu nombre en iberia.com.
            </p>
            <PrecioDesde />
            <div className="flex flex-wrap gap-3">
              <a
                href="#ofertas"
                className="inline-flex min-h-[54px] items-center rounded-full bg-[#e1352e] px-[30px] text-[17px] font-extrabold text-white no-underline hover:bg-primary-strong hover:text-white"
              >
                Ver fechas y precios
              </a>
              <BotonChat
                tipo="otras"
                className="inline-flex min-h-[54px] items-center rounded-full border-2 border-white bg-transparent px-[26px] text-[17px] font-bold text-white"
              >
                Pídenos otras fechas
              </BotonChat>
            </div>
          </div>
        </div>
        <span className="absolute right-4 bottom-2.5 text-[11px] text-white/80">Foto: bruchez, CC BY-SA 2.0</span>
      </section>

      <section className="bg-secondary text-white">
        <ul className="mx-auto m-0 grid max-w-[1240px] list-none grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-[18px] px-4 py-[22px] md:px-6">
          {CONFIANZA.map(({ icono: Icono, t, d }) => (
            <li key={t} className="flex items-center gap-3">
              <Icono size={28} color="#ff6b5f" aria-hidden="true" className="shrink-0" />
              <span className="flex flex-col">
                <b className="text-[15px]">{t}</b>
                <span className="text-[13px] text-[#c9c9c9]">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section id="ofertas" className="mx-auto box-border max-w-[1240px] scroll-mt-24 px-4 pt-[72px] pb-6 md:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className={KICKER}>Próximas salidas</span>
            <h2 className="m-0 text-[32px] leading-[1.05] font-black tracking-[-0.03em] md:text-[40px]">
              Elige tus fechas y vuela a Tokio
            </h2>
          </div>
          <span className="text-sm text-fg-muted">Precio por persona, ida y vuelta, en turista</span>
        </div>
        <Ofertas />
      </section>

      <section id="como" className="mx-auto box-border max-w-[1240px] scroll-mt-24 px-4 py-16 md:px-6">
        <h2 className="m-0 mb-7 text-[30px] font-black tracking-[-0.03em] md:text-[34px]">Así de fácil</h2>
        <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-[22px] p-0">
          {PASOS.map((p, i) => (
            <li key={p.t} className="flex flex-col gap-2.5 rounded-[18px] bg-surface p-[26px]">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e1352e] text-xl font-black text-white">
                {i + 1}
              </span>
              <b className="text-[19px]">{p.t}</b>
              <span className="text-[15px] leading-normal text-[#333333]">{p.d}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="destinos" className="scroll-mt-24 bg-surface">
        <div className="mx-auto box-border max-w-[1240px] px-4 py-16 md:px-6">
          <div className="mb-[26px] flex flex-col gap-2">
            <span className={KICKER}>Cuando aterrices</span>
            <h2 className="m-0 text-[30px] font-black tracking-[-0.03em] md:text-[34px]">Lo que te espera en Japón</h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-[18px]">
            {DESTINOS.map((d) => (
              <Link
                key={d.nombre}
                href={d.href}
                className="relative block h-[340px] overflow-hidden rounded-[18px] text-white no-underline hover:text-white"
              >
                <Image src={d.src} alt={d.alt} fill sizes="(min-width: 1024px) 300px, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0)_45%,rgba(10,10,10,0.8)_100%)]" />
                <div className="absolute right-5 bottom-[18px] left-5 flex flex-col gap-1">
                  <span className="text-[26px] font-black">{d.nombre}</span>
                  <span className="text-sm text-[#eeeeee]">{d.texto}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto box-border grid max-w-[1240px] grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-center gap-10 px-4 py-16 md:px-6">
        <div className="relative h-[300px] overflow-hidden rounded-[18px] md:h-[440px]">
          <Image
            src="/images/propias/shinkansen-fuji-desde-ventanilla.jpg"
            alt="El monte Fuji visto desde la ventanilla del shinkansen, sobre campos de arroz"
            fill
            sizes="(min-width: 1024px) 600px, 100vw"
            className="object-cover"
          />
        </div>
        <div className="flex flex-col gap-3.5">
          <span className={KICKER}>Somos viajeros, no un buscador</span>
          <h2 className="m-0 text-[30px] leading-[1.1] font-black tracking-[-0.03em] md:text-[34px]">
            Recorrimos Japón en diciembre de 2025 y lo contamos todo
          </h2>
          <p className="m-0 text-[17px] leading-[1.6] text-[#333333]">
            Tokio, Kioto, Osaka, Himeji y Yokohama en quince días. Nuestras guías tienen los precios que pagamos y las fotos
            que hicimos, como esta del Fuji desde el shinkansen.
          </p>
          <Link
            href="/nuestro-viaje-japon"
            className="inline-flex min-h-12 items-center self-start rounded-full border-2 border-secondary px-[22px] text-[15px] font-extrabold text-fg no-underline hover:text-fg"
          >
            Ver nuestro viaje
          </Link>
        </div>
      </section>

      <section className="mx-auto box-border max-w-[1240px] px-4 pb-8 md:px-6">
        <div className="max-w-[820px]">
          <h2 className="m-0 text-[30px] font-black tracking-[-0.03em] md:text-[34px]">Preguntas frecuentes</h2>
          <FAQ items={PREGUNTAS} />
        </div>
      </section>

      <footer className="border-t border-border">
        <p className="mx-auto box-border max-w-[1240px] px-4 pt-7 pb-10 text-[13px] leading-[1.6] text-fg-muted md:px-6">
          Precios de Iberia vistos el día indicado en cada salida: pueden cambiar y se confirman antes de pagar. El código de
          descuento lo vende {COLABORADOR} ({PAIS}), que es a quien se lo pagas; ViajaJapón recibe una comisión y a ti no te
          cuesta más. No somos Iberia ni una agencia de viajes.{" "}
          <Link href="/afiliados-divulgacion" className="underline underline-offset-2">
            Cómo nos financiamos
          </Link>
          . Fotos: bruchez (CC BY-SA 2.0), Suicasmo (CC BY-SA 4.0), Ray in Manila (CC BY 2.0), Maarten Heerlien (CC BY 2.0),
          Basile Morin (CC BY-SA 4.0) y ViajaJapón.
        </p>
      </footer>

      <ChatHost />
    </>
  );
}
