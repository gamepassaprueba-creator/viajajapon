"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChatVuelos, tokenGuardado, type InicioChat } from "@/components/vuelos/ChatVuelos";
import { euros } from "@/data/vuelos";
import type { OfertaVisible } from "@/lib/vuelos/ofertas";

// Piezas de cliente de la página de campaña: las ofertas de los avisos (GET /api/vuelos/ofertas, una vez
// por página), el precio «desde» del banner, los botones que abren el chat y el propio chat.

type Campana = { cargado: boolean; activo: boolean; ofertas: OfertaVisible[]; desde: number | null };
const INICIAL: Campana = { cargado: false, activo: false, ofertas: [], desde: null };

let campana = INICIAL;
let pedida = false;
const oyentes = new Set<() => void>();

function avisar(c: Campana) {
  campana = c;
  for (const f of oyentes) f();
}

function cargar() {
  if (pedida) return;
  pedida = true;
  fetch("/api/vuelos/ofertas")
    .then((r) => r.json() as Promise<Partial<Campana>>)
    .then((d) =>
      avisar({ cargado: true, activo: Boolean(d.activo), ofertas: Array.isArray(d.ofertas) ? d.ofertas : [], desde: d.desde ?? null }),
    )
    .catch(() => avisar({ ...INICIAL, cargado: true }));
}

function suscribir(f: () => void) {
  oyentes.add(f);
  cargar();
  return () => {
    oyentes.delete(f);
  };
}

function useCampana(): Campana {
  return useSyncExternalStore(suscribir, () => campana, () => INICIAL);
}

// ---------- abrir el chat desde cualquier botón ----------

type Peticion = { oferta?: OfertaVisible; otrasFechas?: boolean; hablar?: boolean };
const EVENTO = "vj-abrir-chat";

function abrirChat(p: Peticion) {
  window.dispatchEvent(new CustomEvent<Peticion>(EVENTO, { detail: p }));
}

const PAUSA = "Servicio en pausa: vuelve pronto";

/** Botón que abre el chat. Con el servicio apagado queda desactivado y, si se da `pausa`, lo dice. */
export function BotonChat({
  tipo,
  className,
  children,
  pausa,
}: {
  tipo: "otras" | "hablar";
  className: string;
  children: ReactNode;
  pausa?: string;
}) {
  const { cargado, activo } = useCampana();
  const apagado = cargado && !activo;
  return (
    <button
      type="button"
      disabled={apagado}
      title={apagado ? PAUSA : undefined}
      onClick={() => abrirChat(tipo === "hablar" ? { hablar: true } : { otrasFechas: true })}
      className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {apagado && pausa ? pausa : children}
    </button>
  );
}

/** «Ida y vuelta desde X € por persona», solo si hay ofertas. */
export function PrecioDesde() {
  const { desde } = useCampana();
  if (desde === null) return null;
  return (
    <div className="flex flex-wrap items-end gap-x-3.5 gap-y-1">
      <span className="pb-1.5 text-base text-[#f0f0f0] md:pb-2">Ida y vuelta desde</span>
      <span className="text-[52px] leading-[0.9] font-black tracking-[-0.03em] md:text-[72px]">{euros(desde)}</span>
      <span className="pb-1.5 text-base text-[#f0f0f0] md:pb-2">por persona</span>
    </div>
  );
}

// ---------- tarjetas de ofertas ----------

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function dia(f: string): { d: number; m: number; s: number } {
  const [y, m, d] = f.split("-").map(Number);
  return { d, m: m - 1, s: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** "2026-12-06", "2026-12-14" → "Dom 6 dic – lun 14 dic" */
function fechasConDia(ida: string, vuelta: string): string {
  const a = dia(ida);
  const b = dia(vuelta);
  const t = `${DIAS[a.s]} ${a.d} ${MESES[a.m]} – ${DIAS[b.s]} ${b.d} ${MESES[b.m]}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function vistoEl(f: string): string {
  const { d, m } = dia(f);
  return `Precio de Iberia visto el ${d} de ${MESES_LARGOS[m]}`;
}

function TarjetaOferta({ o, activo }: { o: OfertaVisible; activo: boolean }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-[18px] border border-border bg-white shadow-[0_10px_30px_rgba(10,10,10,0.08)]">
      <div className="relative h-[210px]">
        <Image src={o.foto.src} alt={o.foto.alt} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />
        {/* En tarjetas estrechas las dos píldoras no caben en una fila: la del ahorro baja. */}
        <div className="absolute inset-x-3.5 top-3.5 flex flex-wrap items-start justify-between gap-2">
          <span className="rounded-full bg-white px-3 py-1.5 text-xs font-extrabold tracking-[0.06em] text-fg uppercase">
            {o.temporada}
          </span>
          <span className="ml-auto rounded-full bg-success px-3 py-1.5 text-[13px] font-extrabold text-white">
            Ahorras {euros(o.ahorro)}
          </span>
        </div>
      </div>
      <div className="flex flex-grow flex-col gap-2.5 p-5">
        <span className="text-[13px] text-fg-muted">Madrid → Tokio · directo · {o.noches} noches</span>
        <span className="text-xl font-extrabold">{fechasConDia(o.ida, o.vuelta)}</span>
        <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
          <span className="text-[40px] font-black tracking-[-0.03em]">{euros(o.precioNuestro)}</span>
          <span className="text-[15px] text-fg-muted line-through">Iberia {euros(o.precioIberia)}</span>
        </div>
        <span className="text-xs text-fg-muted">
          {vistoEl(o.visto)}. El precio final se confirma en el momento.
        </span>
        <button
          type="button"
          disabled={!activo}
          onClick={() => abrirChat({ oferta: o })}
          className="mt-auto inline-flex min-h-[50px] items-center justify-center rounded-full bg-[#e1352e] text-base font-extrabold text-white hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-60"
        >
          {activo ? "Lo quiero" : PAUSA}
        </button>
      </div>
    </article>
  );
}

function TarjetaOtrasFechas({ ancha }: { ancha: boolean }) {
  return (
    <article
      className={`relative flex flex-col justify-end overflow-hidden rounded-[18px] text-white ${ancha ? "min-h-[360px] md:col-span-full" : "min-h-[460px]"}`}
    >
      <Image
        src="/images/sakura-cerezos.jpg"
        alt="Cerezos en flor con los pétalos rosas en plena primavera japonesa"
        fill
        sizes={ancha ? "100vw" : "(min-width: 1024px) 400px, 100vw"}
        className="object-cover"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0)_30%,rgba(10,10,10,0.85)_100%)]" />
      <div className={`relative flex flex-col gap-2.5 p-[22px] ${ancha ? "max-w-[560px]" : ""}`}>
        <span className="text-xs font-extrabold tracking-[0.1em] uppercase">¿Sakura, verano, otras fechas?</span>
        <span className="text-[26px] leading-[1.1] font-black">Dinos cuándo quieres ir y te buscamos precio</span>
        <BotonChat
          tipo="otras"
          pausa={PAUSA}
          className="inline-flex min-h-[50px] items-center justify-center rounded-full bg-white px-6 text-base font-extrabold text-fg"
        >
          Pedir precio
        </BotonChat>
      </div>
    </article>
  );
}

/** Hasta 3 salidas de los avisos más la tarjeta fija «Dinos cuándo quieres ir». */
export function Ofertas() {
  const { ofertas, activo } = useCampana();
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-[22px]">
      {ofertas.map((o) => (
        <TarjetaOferta key={o.avisoId} o={o} activo={activo} />
      ))}
      <TarjetaOtrasFechas ancha={ofertas.length === 0} />
    </div>
  );
}

// ---------- el chat ----------

/** Abre el chat al pulsar cualquier botón de la página. «Habla con nosotros» retoma la conversación guardada. */
export function ChatHost() {
  const [abierto, setAbierto] = useState<{ n: number; inicio?: InicioChat; token?: string } | null>(null);

  useEffect(() => {
    const abrir = (e: Event) => {
      const p = (e as CustomEvent<Peticion>).detail;
      const guardado = p.hablar ? tokenGuardado() : null;
      setAbierto((prev) => ({
        n: (prev?.n ?? 0) + 1,
        ...(guardado
          ? { token: guardado }
          : { inicio: p.oferta ? { avisoId: p.oferta.avisoId, oferta: p.oferta } : { otrasFechas: true } }),
      }));
    };
    window.addEventListener(EVENTO, abrir);
    return () => window.removeEventListener(EVENTO, abrir);
  }, []);

  // Sin scroll de fondo mientras el chat está abierto.
  useEffect(() => {
    if (!abierto) return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previo;
    };
  }, [abierto]);

  const cerrar = useCallback(() => setAbierto(null), []);
  if (!abierto) return null;
  return <ChatVuelos key={abierto.n} inicio={abierto.inicio} token={abierto.token} modo="panel" onCerrar={cerrar} />;
}
