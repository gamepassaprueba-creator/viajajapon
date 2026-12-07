"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Image as ImageIcon, Paperclip, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { VUELOS_BOT_TELEGRAM, VUELOS_JUSTIFICANTE_MAX, VUELOS_JUSTIFICANTE_TIPOS, VUELOS_FOTOS_TEMPORADA, euros } from "@/data/vuelos";
import type { OfertaVisible } from "@/lib/vuelos/ofertas";
import type { MensajeCodigo, MensajeOferta } from "@/lib/vuelos/plantillas";
import { RUTA_POR_DEFECTO, fechasCortas } from "@/lib/vuelos/plantillas";
import type { MensajeFila } from "@/lib/vuelos/tipos";

// Chat del cliente con «el equipo de ViajaJapón» (maquetas ChatPedir y ChatPagar del lienzo).
// Sin token: pregunta fechas (si son otras), personas y nombre, y crea la solicitud.
// Con token: lee la conversación cada 4 s (30 s con la pestaña oculta) hasta que termina.

export type InicioChat = { avisoId?: number; otrasFechas?: boolean; oferta?: OfertaVisible };

type Props = {
  inicio?: InicioChat;
  token?: string;
  /** «panel»: se abre sobre la página (pantalla completa en móvil, 420 px a la derecha en escritorio). */
  modo?: "panel" | "pagina";
  onCerrar?: () => void;
};

type Solicitud = {
  ida: string;
  vuelta: string;
  personas: number;
  nombre: string;
  estado: string;
  precioIberia: number | null;
  precioNuestro: number | null;
};
// Solo lectura: el chat nunca escribe mensajes del equipo (puerta única en servicio.ts).
type Mensaje = Pick<MensajeFila, "id" | "de" | "tipo" | "texto" | "creado">;
type Horario = { abierto: boolean; apertura: string | null };
type Local = { id: string; texto: string };

const CLAVE_TOKEN = "vj-vuelos-chat";
/** Solo «sin plazas» cierra la conversación: con el código entregado se sigue atendiendo (incidencias). */
const TERMINADOS = ["sin_plazas"];
const RE_NOMBRE = /^[\p{L}][\p{L} '’-]*$/u;
const CADA_VISIBLE = 4_000;
const CADA_OCULTA = 30_000;

/** Token del último chat abierto en este navegador (para volver a abrirlo desde /vuelos-a-japon). */
export function tokenGuardado(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_TOKEN);
  } catch {
    return null;
  }
}

function guardarToken(token: string) {
  try {
    window.localStorage.setItem(CLAVE_TOKEN, token);
  } catch {
    // Sin almacenamiento (modo privado): el enlace sigue sirviendo.
  }
}

function hoyIso(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

function personasTexto(n: number): string {
  return `${n} ${n === 1 ? "persona" : "personas"}`;
}

function leerJson<T>(texto: string): T | null {
  try {
    return JSON.parse(texto) as T;
  } catch {
    return null;
  }
}

const ERRORES_CREAR: Record<number, string> = {
  400: "Revisa el nombre: solo letras, entre 2 y 40.",
  409: "Ese precio ya no está disponible. Elige otra fecha o pídenos precio para otras fechas.",
  429: "Has pedido varios precios seguidos. Prueba otra vez dentro de un rato.",
  503: "Servicio en pausa: vuelve pronto.",
};
const ERROR_ENVIO = "No nos ha llegado. Prueba otra vez en un momento.";

// ---------- piezas visuales ----------

function BurbujaEquipo({ children, ancha }: { children: ReactNode; ancha?: boolean }) {
  return (
    <div
      className={`self-start ${ancha ? "max-w-[85%]" : "max-w-[80%]"} rounded-[16px_16px_16px_4px] bg-white px-3.5 py-2.5 text-[15px] leading-[1.45] text-fg`}
    >
      {children}
    </div>
  );
}

function BurbujaCliente({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-[80%] items-center gap-2.5 self-end rounded-[16px_16px_4px_16px] bg-secondary px-3.5 py-2.5 text-[15px] text-white">
      {children}
    </div>
  );
}

function Chip({ activo, onClick, children, deshabilitado }: { activo?: boolean; onClick: () => void; children: ReactNode; deshabilitado?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      aria-pressed={activo}
      className={`min-h-11 min-w-12 rounded-full bg-white px-3 text-[15px] disabled:cursor-default ${
        activo ? "border-2 border-[#e1352e] font-bold" : "border border-border"
      }`}
    >
      {children}
    </button>
  );
}

function BotonRojo({ children, onClick, href }: { children: ReactNode; onClick?: () => void; href?: string }) {
  const clase =
    "inline-flex min-h-11 items-center rounded-full border-0 bg-[#e1352e] px-4 text-sm font-bold text-white no-underline hover:bg-primary-strong hover:text-white";
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={clase}>
        {children}
      </a>
    );
  return (
    <button type="button" onClick={onClick} className={clase}>
      {children}
    </button>
  );
}

function BotonBorde({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 items-center rounded-full border border-secondary bg-white px-4 text-sm font-bold text-fg"
    >
      {children}
    </button>
  );
}

function useCopiar(): [string | null, (clave: string, texto: string) => void] {
  const [copiado, setCopiado] = useState<string | null>(null);
  const copiar = useCallback((clave: string, texto: string) => {
    void navigator.clipboard?.writeText(texto).then(
      () => {
        setCopiado(clave);
        window.setTimeout(() => setCopiado((c) => (c === clave ? null : c)), 2000);
      },
      () => undefined,
    );
  }, []);
  return [copiado, copiar];
}

function TarjetaVuelo({
  foto,
  ida,
  vuelta,
  precioIberia,
  precioNuestro,
}: {
  foto: { src: string; alt: string; credito: string | null };
  ida: string;
  vuelta: string;
  precioIberia: number | null;
  precioNuestro: number | null;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[14px] border border-border bg-white">
      <div className="relative h-[110px] w-full">
        <Image src={foto.src} alt={foto.alt} fill sizes="420px" className="object-cover" />
        {foto.credito && (
          <span className="absolute right-1.5 bottom-1 rounded bg-black/55 px-1.5 text-[10px] leading-4 text-white">
            Foto: {foto.credito}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-[3px] px-3.5 pt-2.5 pb-3">
        <span className="text-xs font-bold tracking-[0.08em] text-primary uppercase">Tu vuelo</span>
        <span className="text-[15px] font-bold">
          {RUTA_POR_DEFECTO} · {fechasCortas(ida, vuelta)}
        </span>
        {precioIberia !== null && (
          <span className="text-sm text-fg-muted">
            Iberia {euros(precioIberia)}
            {precioNuestro !== null && <> · con nosotros ≈ {euros(precioNuestro)} por persona</>}
          </span>
        )}
      </div>
    </div>
  );
}

function TarjetaOferta({ o }: { o: MensajeOferta }) {
  return (
    <div className="box-border flex w-[88%] flex-col gap-1.5 self-start rounded-[16px_16px_16px_4px] border-2 border-[#e1352e] bg-white px-3.5 py-3">
      {o.actualizada && <span className="text-[13px] font-bold text-fg">Oferta actualizada: sustituye a la anterior.</span>}
      <span className="text-xs font-bold tracking-[0.08em] text-primary uppercase">
        Tu oferta{o.validez ? ` · válida ${o.validez}` : ""}
      </span>
      <span className="text-sm text-fg-muted">
        {o.ruta} · {o.fechas} · {personasTexto(o.personas)}
      </span>
      <div className="flex flex-wrap items-baseline gap-2.5">
        <span className="text-[28px] font-extrabold">{euros(o.total)}</span>
        {o.totalIberia !== null && <span className="text-sm text-fg-muted line-through">Iberia {euros(o.totalIberia)}</span>}
      </div>
      {o.ahorro !== null && o.ahorro > 0 && <span className="text-sm font-bold text-success">Ahorro estimado: {euros(o.ahorro)}</span>}
      <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 rounded-[10px] bg-surface px-3 py-2 text-sm">
        <dt>Código de descuento, a {o.vendedor}</dt>
        <dd className="m-0 text-right font-bold">{euros(o.pagoCodigo)}</dd>
        <dt>Billete, a Iberia en iberia.com</dt>
        <dd className="m-0 text-right font-bold">{euros(o.pagoIberia)}</dd>
      </dl>
      <span className="text-sm font-bold">Cómo seguir:</span>
      <ol className="m-0 flex list-decimal flex-col gap-0.5 pl-[18px] text-sm leading-normal break-words">
        {(o.pasos ?? []).map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      {o.devoluciones && <span className="text-[13px] leading-[1.45] text-fg-muted">{o.devoluciones}</span>}
    </div>
  );
}

function TarjetaCodigo({ c, copiado, copiar }: { c: MensajeCodigo; copiado: boolean; copiar: () => void }) {
  return (
    <div className="box-border flex w-[88%] flex-col gap-2 self-start rounded-[16px_16px_16px_4px] bg-white px-3.5 py-3">
      <span className="text-xs font-bold tracking-[0.08em] text-success uppercase">Pago confirmado</span>
      <span className="text-sm">Tu código de descuento:</span>
      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-surface px-3 py-2.5">
        <span className="font-mono text-[17px] font-bold tracking-[0.06em] break-all">{c.codigo}</span>
        <button
          type="button"
          onClick={copiar}
          className="min-h-11 shrink-0 rounded-full border border-secondary bg-white px-3.5 text-[13px] font-bold"
        >
          {copiado ? "Copiado" : "Copiar"}
        </button>
      </div>
      <ol className="m-0 flex list-decimal flex-col gap-0.5 pl-[18px] text-sm leading-normal">
        {c.pasos.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
    </div>
  );
}

// ---------- el chat ----------

export function ChatVuelos({ inicio, token: tokenInicial, modo = "panel", onCerrar }: Props) {
  const otrasFechas = Boolean(inicio?.otrasFechas);
  const [token, setToken] = useState<string | null>(tokenInicial ?? null);
  const [recienCreada, setRecienCreada] = useState(false);
  const [eleccionHecha, setEleccionHecha] = useState(false);

  // Pasos de «pedir» (solo sin token).
  const [paso, setPaso] = useState<"fechas" | "personas" | "exactas" | "nombre" | "enviando">(otrasFechas ? "fechas" : "personas");
  const [ida, setIda] = useState("");
  const [vuelta, setVuelta] = useState("");
  const [fechasOk, setFechasOk] = useState<{ ida: string; vuelta: string } | null>(null);
  const [personas, setPersonas] = useState<number | null>(null);
  const [masDeTres, setMasDeTres] = useState(false);
  const [nombre, setNombre] = useState<string | null>(null);

  // Conversación.
  const [solicitud, setSolicitud] = useState<Solicitud | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [horario, setHorario] = useState<Horario>({ abierto: true, apertura: null });
  const [estadoChat, setEstadoChat] = useState<"cargando" | "ok" | "no_existe" | "pausa">(tokenInicial ? "cargando" : "ok");

  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [locales, setLocales] = useState<Local[]>([]);
  const [copiado, copiar] = useCopiar();

  const entrada = useRef<HTMLInputElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const ultimoId = useRef(0);
  const leyendo = useRef(false);

  const hoy = hoyIso();
  const minIda = sumarDias(hoy, 1);
  const maxIda = sumarDias(hoy, 365);

  // ---- lectura periódica ----
  const leer = useCallback(async (t: string) => {
    if (leyendo.current) return null;
    leyendo.current = true;
    try {
      const r = await fetch(`/api/vuelos/chat/${encodeURIComponent(t)}?desde=${ultimoId.current}`, { cache: "no-store" });
      if (r.status === 404) {
        setEstadoChat("no_existe");
        return "fin";
      }
      if (r.status === 503) {
        setEstadoChat("pausa");
        return "fin";
      }
      if (!r.ok) return null;
      const d = (await r.json()) as { solicitud: Solicitud; mensajes: Mensaje[]; horario: Horario };
      setSolicitud(d.solicitud);
      setHorario(d.horario);
      setEstadoChat("ok");
      if (d.mensajes.length) {
        setError(null); // llegó algo nuevo: el aviso de un fallo anterior ya no aplica
        ultimoId.current = Math.max(ultimoId.current, ...d.mensajes.map((m) => m.id));
        setMensajes((prev) => {
          const vistos = new Set(prev.map((m) => m.id));
          return [...prev, ...d.mensajes.filter((m) => !vistos.has(m.id))];
        });
      }
      return TERMINADOS.includes(d.solicitud.estado) ? "fin" : null;
    } catch {
      return null;
    } finally {
      leyendo.current = false;
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let parado = false;
    let espera: number | undefined;
    const vuelta = async () => {
      const r = await leer(token);
      if (parado || r === "fin") return;
      espera = window.setTimeout(vuelta, document.visibilityState === "visible" ? CADA_VISIBLE : CADA_OCULTA);
    };
    const alVolver = () => {
      if (document.visibilityState !== "visible" || parado) return;
      window.clearTimeout(espera);
      void vuelta();
    };
    void vuelta();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      parado = true;
      window.clearTimeout(espera);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [token, leer]);

  // Baja al último mensaje cuando llega algo nuevo.
  const cuantos = mensajes.length + locales.length + (paso === "enviando" ? 1 : 0);
  useEffect(() => {
    const el = lista.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [cuantos, personas, masDeTres, nombre, fechasOk, eleccionHecha]);

  // Escape cierra el panel.
  useEffect(() => {
    if (modo !== "panel" || !onCerrar) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [modo, onCerrar]);

  // ---- pedir ----
  function elegirFechas(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!ida || !vuelta || ida < minIda || ida > maxIda || vuelta <= ida) {
      setError("Revisa las fechas: la ida a partir de mañana y la vuelta después de la ida.");
      return;
    }
    setFechasOk({ ida, vuelta });
    setPaso("personas");
  }

  function elegirPersonas(n: number | "mas") {
    setError(null);
    if (n === "mas") {
      setMasDeTres(true);
      setPersonas(null);
      setPaso("exactas");
      return;
    }
    setPersonas(n);
    setPaso("nombre");
    window.setTimeout(() => entrada.current?.focus(), 0);
  }

  async function crear(nombreLimpio: string) {
    setPaso("enviando");
    setError(null);
    const cuerpo = otrasFechas
      ? { ida: fechasOk?.ida, vuelta: fechasOk?.vuelta, personas, nombre: nombreLimpio, website: "" }
      : { avisoId: inicio?.avisoId ?? inicio?.oferta?.avisoId, personas, nombre: nombreLimpio, website: "" };
    try {
      const r = await fetch("/api/vuelos/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      if (!r.ok) {
        setError(ERRORES_CREAR[r.status] ?? ERROR_ENVIO);
        setNombre(null);
        setPaso("nombre");
        return;
      }
      const { token: t } = (await r.json()) as { token: string };
      guardarToken(t);
      setRecienCreada(true);
      setToken(t);
    } catch {
      setError(ERROR_ENVIO);
      setNombre(null);
      setPaso("nombre");
    }
  }

  // ---- conversación ----
  async function enviarTexto(t: string) {
    if (!token) return;
    setEnviando(true);
    setError(null);
    const id = `l${Date.now()}`;
    setLocales((l) => [...l, { id, texto: t }]);
    try {
      const r = await fetch(`/api/vuelos/chat/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: t }),
      });
      if (!r.ok) throw new Error(String(r.status));
      await leer(token);
    } catch {
      setError(ERROR_ENVIO);
    } finally {
      setLocales((l) => l.filter((x) => x.id !== id));
      setEnviando(false);
    }
  }

  async function subirJustificante(f: File) {
    if (!token) return;
    setError(null);
    const tipos: readonly string[] = VUELOS_JUSTIFICANTE_TIPOS;
    if (!tipos.includes(f.type) || f.size > VUELOS_JUSTIFICANTE_MAX) {
      setError("Manda una imagen (JPG, PNG o WebP) de menos de 5 MB.");
      return;
    }
    setEnviando(true);
    const fd = new FormData();
    fd.append("imagen", f);
    try {
      const r = await fetch(`/api/vuelos/chat/${encodeURIComponent(token)}/justificante`, { method: "POST", body: fd });
      if (!r.ok) throw new Error(String(r.status));
      await leer(token);
    } catch {
      setError(ERROR_ENVIO);
    } finally {
      setEnviando(false);
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || enviando) return;
    if (!token) {
      if (paso !== "nombre") return;
      if (t.length < 2 || t.length > 40 || !RE_NOMBRE.test(t)) {
        setError(ERRORES_CREAR[400]);
        return;
      }
      setNombre(t);
      setTexto("");
      void crear(t);
      return;
    }
    if (t.length > 1000) {
      setError("Es demasiado largo: escríbelo en menos de 1.000 caracteres.");
      return;
    }
    setTexto("");
    void enviarTexto(t);
  }

  // ---- qué se pinta ----
  const terminada = solicitud ? TERMINADOS.includes(solicitud.estado) : false;
  const puedePagar = solicitud?.estado === "ofertada";
  const ultimaOferta = [...mensajes].reverse().find((m) => m.de !== "cliente" && m.tipo === "oferta")?.id;
  const enlace = token ? `viajajapon.com/vuelos/c/${token}` : "";

  const placeholder = !token
    ? paso === "nombre"
      ? "Tu nombre"
      : "Elige una opción"
    : terminada
      ? "Conversación terminada"
      : "Escribe un mensaje";
  const entradaActiva = token ? !terminada && estadoChat === "ok" : paso === "nombre";

  const foto =
    inicio?.oferta?.foto ??
    (solicitud ? VUELOS_FOTOS_TEMPORADA[Number(solicitud.ida.slice(5, 7))] : VUELOS_FOTOS_TEMPORADA[1]);
  // «Tu vuelo»: la oferta con la que se abrió el chat o, al volver con el enlace, la de la solicitud.
  const vuelo = inicio?.oferta
    ? { ida: inicio.oferta.ida, vuelta: inicio.oferta.vuelta, precioIberia: inicio.oferta.precioIberia, precioNuestro: inicio.oferta.precioNuestro }
    : token && solicitud && !recienCreada
      ? { ida: solicitud.ida, vuelta: solicitud.vuelta, precioIberia: solicitud.precioIberia, precioNuestro: solicitud.precioNuestro }
      : null;
  const tarjeta = vuelo ? <TarjetaVuelo foto={foto} {...vuelo} /> : null;

  const subtitulo =
    horario.abierto || !horario.apertura ? "Respondemos en menos de 1 hora" : `Fuera de horario · te respondemos ${horario.apertura}`;

  const cabecera = (
    <div className="flex items-center gap-3 border-b border-border bg-white px-4 pt-4 pb-3.5">
      {modo === "panel" && onCerrar ? (
        <button type="button" onClick={onCerrar} aria-label="Volver" className="inline-flex h-11 w-11 items-center justify-center text-fg">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
      ) : (
        <Link href="/vuelos-a-japon" aria-label="Volver" className="inline-flex h-11 w-11 items-center justify-center text-fg">
          <ChevronLeft size={22} aria-hidden="true" />
        </Link>
      )}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e1352e]" aria-hidden="true">
        <div className="h-3 w-3 rotate-45 bg-white" />
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-base font-extrabold">Equipo de ViajaJapón</span>
        <span className="text-xs text-fg-muted">{subtitulo}</span>
      </div>
    </div>
  );

  let cuerpo: ReactNode;
  if (estadoChat === "no_existe" || estadoChat === "pausa") {
    cuerpo = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px]">
          {estadoChat === "no_existe" ? "Esta conversación ya no existe." : "Servicio en pausa: vuelve pronto."}
        </p>
        <Link href="/vuelos-a-japon" className="font-bold">
          Ver los vuelos a Japón
        </Link>
      </div>
    );
  } else {
    const pidiendo = !token || recienCreada;
    cuerpo = (
      <div ref={lista} role="log" aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-4 [&>*]:shrink-0">
        {estadoChat === "cargando" && <p className="text-sm text-fg-muted">Cargando la conversación…</p>}
        {tarjeta}

        {pidiendo && otrasFechas && (
          <>
            <BurbujaEquipo>¡Hola! ¿Qué días quieres ir? Dinos la ida y la vuelta.</BurbujaEquipo>
            {fechasOk ? (
              <BurbujaCliente>{fechasCortas(fechasOk.ida, fechasOk.vuelta)}</BurbujaCliente>
            ) : (
              <form onSubmit={elegirFechas} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs font-bold text-fg-muted">
                  Ida
                  <input
                    type="date"
                    required
                    min={minIda}
                    max={maxIda}
                    value={ida}
                    onChange={(e) => setIda(e.target.value)}
                    className="min-h-11 rounded-full border border-border bg-white px-4 text-[15px] font-normal text-fg"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-fg-muted">
                  Vuelta
                  <input
                    type="date"
                    required
                    min={ida || minIda}
                    value={vuelta}
                    onChange={(e) => setVuelta(e.target.value)}
                    className="min-h-11 rounded-full border border-border bg-white px-4 text-[15px] font-normal text-fg"
                  />
                </label>
                <button type="submit" className="min-h-11 rounded-full bg-[#e1352e] px-4 text-sm font-bold text-white">
                  Seguir
                </button>
              </form>
            )}
          </>
        )}

        {pidiendo && (!otrasFechas || fechasOk) && (
          <>
            <BurbujaEquipo>{otrasFechas ? "¿Cuántas personas viajáis?" : "¡Hola! ¿Cuántas personas viajáis?"}</BurbujaEquipo>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((n) => (
                <Chip key={n} activo={personas === n && !masDeTres} deshabilitado={Boolean(token)} onClick={() => elegirPersonas(n)}>
                  {n}
                </Chip>
              ))}
              <Chip activo={masDeTres} deshabilitado={Boolean(token)} onClick={() => elegirPersonas("mas")}>
                4 o más
              </Chip>
            </div>
            {masDeTres && (
              <>
                <BurbujaCliente>4 o más</BurbujaCliente>
                <BurbujaEquipo>¿Cuántas exactamente?</BurbujaEquipo>
                <div className="flex flex-wrap gap-2">
                  {[4, 5, 6, 7, 8, 9].map((n) => (
                    <Chip key={n} activo={personas === n} deshabilitado={Boolean(token)} onClick={() => {
                      setPersonas(n);
                      setPaso("nombre");
                      window.setTimeout(() => entrada.current?.focus(), 0);
                    }}>
                      {n}
                    </Chip>
                  ))}
                </div>
              </>
            )}
            {personas !== null && (
              <>
                <BurbujaCliente>{personas}</BurbujaCliente>
                <BurbujaEquipo>¿Cómo te llamas? Solo el nombre, para dirigirnos a ti.</BurbujaEquipo>
                {nombre && <BurbujaCliente>{nombre}</BurbujaCliente>}
              </>
            )}
            {paso === "enviando" && !token && <p className="text-sm text-fg-muted">Enviando…</p>}
          </>
        )}

        {mensajes.map((m, i) => {
          const nodos: ReactNode[] = [];
          if (m.de === "cliente") {
            nodos.push(
              m.tipo === "justificante" ? (
                <BurbujaCliente key={m.id}>
                  <ImageIcon size={20} aria-hidden="true" />
                  <span>Ya he pagado · justificante</span>
                </BurbujaCliente>
              ) : (
                <BurbujaCliente key={m.id}>
                  <span className="break-words">{m.texto}</span>
                </BurbujaCliente>
              ),
            );
          } else if (m.tipo === "oferta") {
            const o = leerJson<MensajeOferta>(m.texto);
            if (o) {
              nodos.push(<TarjetaOferta key={m.id} o={o} />);
              if (m.id === ultimaOferta && puedePagar)
                nodos.push(
                  <div key={`${m.id}-b`} className="flex flex-wrap gap-2">
                    <BotonRojo onClick={() => archivo.current?.click()}>Ya he pagado</BotonRojo>
                    <BotonBorde onClick={() => entrada.current?.focus()}>Tengo una duda</BotonBorde>
                  </div>,
                );
            }
          } else if (m.tipo === "codigo") {
            const c = leerJson<MensajeCodigo>(m.texto);
            if (c)
              nodos.push(
                <TarjetaCodigo key={m.id} c={c} copiado={copiado === `c${m.id}`} copiar={() => copiar(`c${m.id}`, c.codigo)} />,
              );
          } else {
            nodos.push(
              <BurbujaEquipo key={m.id} ancha>
                {m.texto}
              </BurbujaEquipo>,
            );
          }
          // Tras el «recibido» de una solicitud recién creada: el enlace privado y cómo seguir.
          if (recienCreada && i === 0 && token) {
            nodos.push(
              <BurbujaEquipo key="enlace" ancha>
                <span className="flex flex-col gap-2.5">
                  <span>Si cierras la página, vuelve con este enlace o te avisamos por Telegram:</span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[13px] whitespace-nowrap text-fg-muted">viajajapon.com/vuelos/c/••••••</span>
                    <button
                      type="button"
                      onClick={() => copiar("enlace", `https://${enlace}`)}
                      className="min-h-8 rounded-full border border-border px-3 text-xs font-bold"
                    >
                      {copiado === "enlace" ? "Copiado" : "Copiar"}
                    </button>
                  </span>
                  {!eleccionHecha && (
                    <span className="flex flex-wrap gap-2">
                      <BotonRojo href={`https://t.me/${VUELOS_BOT_TELEGRAM}?start=${token}`}>Seguir por Telegram</BotonRojo>
                      <BotonBorde
                        onClick={() => {
                          setEleccionHecha(true);
                          entrada.current?.focus();
                        }}
                      >
                        Seguir aquí
                      </BotonBorde>
                    </span>
                  )}
                </span>
              </BurbujaEquipo>,
            );
          }
          return nodos;
        })}

        {locales.map((l) => (
          <BurbujaCliente key={l.id}>
            <span className="break-words opacity-70">{l.texto}</span>
          </BurbujaCliente>
        ))}
        {error && (
          <p role="alert" className="text-sm font-bold text-primary">
            {error}
          </p>
        )}
      </div>
    );
  }

  const barra = (
    <form onSubmit={enviar} className="flex items-center gap-2 border-t border-border bg-white px-3 pt-2.5 pb-[18px]">
      <label htmlFor="vj-chat-msg" className="sr-only">
        {placeholder}
      </label>
      <input
        id="vj-chat-msg"
        ref={entrada}
        type="text"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={placeholder}
        disabled={!entradaActiva}
        autoComplete={!token && paso === "nombre" ? "given-name" : "off"}
        maxLength={token ? 1000 : 40}
        className="min-h-11 min-w-0 flex-grow rounded-full border border-border px-4 text-[15px] disabled:bg-surface"
      />
      {puedePagar && (
        <>
          <input
            ref={archivo}
            type="file"
            accept={VUELOS_JUSTIFICANTE_TIPOS.join(",")}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void subirJustificante(f);
            }}
          />
          <button
            type="button"
            aria-label="Adjuntar justificante"
            onClick={() => archivo.current?.click()}
            disabled={enviando}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-white text-fg"
          >
            <Paperclip size={20} aria-hidden="true" />
          </button>
        </>
      )}
      <button
        type="submit"
        aria-label="Enviar"
        disabled={!entradaActiva || enviando || !texto.trim()}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-[#e1352e] text-white disabled:opacity-50"
      >
        <Send size={20} aria-hidden="true" />
      </button>
    </form>
  );

  const columna = (
    <div className="flex h-full w-full flex-col bg-surface text-fg">
      {cabecera}
      {cuerpo}
      {estadoChat !== "no_existe" && estadoChat !== "pausa" && barra}
    </div>
  );

  if (modo === "pagina") {
    return (
      <div className="fixed inset-0 z-[60] flex justify-center bg-surface md:bg-[#e9e9e9]">
        <div className="h-[100dvh] w-full md:max-w-[420px] md:border-x md:border-border">{columna}</div>
      </div>
    );
  }
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chat con el equipo de ViajaJapón"
      className="fixed inset-0 z-[60] h-[100dvh] md:left-auto md:w-[420px] md:border-l md:border-border md:shadow-2xl"
    >
      {columna}
    </div>
  );
}
