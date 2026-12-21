"use client";

import { useEffect } from "react";
import { ADSENSE_CLIENT, ADS_ENABLED } from "@/lib/ads";
import { iniciarConsentimientoGoogle, sinConsentimientoGoogle } from "@/lib/google-consent";

const SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

/**
 * Carga adsbygoogle.js una vez, con la página ya pintada y el navegador libre, para no
 * competir con el titular ni la foto (LCP). El script trae también el mensaje RGPD, y Google
 * no pide anuncios en Europa hasta que el lector responde.
 *
 * No se usa next/script porque añade `data-nscript`, que AdSense no admite en su etiqueta.
 */
export function AdSenseLoader() {
  useEffect(() => {
    if (!ADS_ENABLED || document.querySelector("script[data-adsense-loader]")) return;

    const cargar = () => {
      if (document.querySelector("script[data-adsense-loader]")) return;
      iniciarConsentimientoGoogle();
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.crossOrigin = "anonymous";
      s.setAttribute("data-adsense-loader", "");
      s.onerror = () => {
        // Bloqueador de anuncios: sin huecos vacíos (ver .anuncio en globals.css).
        document.documentElement.dataset.anuncios = "off";
        sinConsentimientoGoogle();
      };
      document.head.appendChild(s);
    };

    const enReposo = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cargar, { timeout: 2500 });
      else window.setTimeout(cargar, 1000);
    };

    if (document.readyState === "complete") {
      enReposo();
      return;
    }
    // Una imagen lenta puede retrasar `load` muchos segundos: como mucho se esperan 3.
    window.addEventListener("load", enReposo, { once: true });
    const tope = window.setTimeout(enReposo, 3000);
    return () => {
      window.removeEventListener("load", enReposo);
      window.clearTimeout(tope);
    };
  }, []);

  return null;
}
