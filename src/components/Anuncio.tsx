"use client";

import { useEffect, useRef } from "react";
import { ADSENSE_CLIENT, ADS_ENABLED, ADS_TEST, AD_SLOTS, type AdSlot } from "@/lib/ads";

/**
 * Bloque de anuncio. Reserva la altura para que el texto no salte al cargar (CLS) y se
 * pliega solo si Google no tiene anuncio o el lector usa bloqueador (.anuncio en globals.css).
 * Se vuelve a pedir en cada guía aunque se navegue sin recargar, porque el componente se
 * monta de nuevo.
 */
export function Anuncio({ slot }: { slot: AdSlot }) {
  const pedido = useRef(false);

  useEffect(() => {
    if (!ADS_ENABLED || ADS_TEST || pedido.current) return;
    pedido.current = true;
    const w = window as Window & { adsbygoogle?: unknown[] };
    try {
      (w.adsbygoogle = w.adsbygoogle ?? []).push({});
    } catch {
      // Un fallo del anuncio no debe afectar a la guía.
    }
  }, []);

  if (!ADS_ENABLED) return null;

  return (
    <aside className="anuncio my-10 print:hidden" aria-label="Publicidad">
      <p className="mb-1.5 text-center font-mono text-[10px] uppercase tracking-[0.15em] text-fg-muted">Publicidad</p>
      {ADS_TEST ? (
        <div className="flex min-h-[280px] items-center justify-center border border-dashed border-border bg-muted text-sm text-fg-muted">
          Hueco de anuncio: {slot}
        </div>
      ) : (
        <div className="min-h-[280px]">
          <ins
            className="adsbygoogle"
            style={{ display: "block", textAlign: "center" }}
            data-ad-client={ADSENSE_CLIENT}
            data-ad-slot={AD_SLOTS[slot]}
            {...(slot === "guiaMedio"
              ? { "data-ad-layout": "in-article", "data-ad-format": "fluid" }
              : { "data-ad-format": "auto", "data-full-width-responsive": "true" })}
          />
        </div>
      )}
    </aside>
  );
}
