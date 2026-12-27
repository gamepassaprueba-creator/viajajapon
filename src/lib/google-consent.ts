import { type AnalyticsConsent, readAnalyticsConsent, setAnalyticsConsent } from "@/lib/analytics";
import { ADS_ENABLED } from "@/lib/ads";

/**
 * Puente con el mensaje RGPD de Google (AdSense > Privacidad y mensajes), que es la CMP
 * certificada que se enseña en el EEE, Reino Unido y Suiza.
 *
 * Objetivo: que el lector europeo vea UN solo aviso. Si el mensaje de Google ya recoge el
 * permiso de analítica (modo de consentimiento activado en el panel), esa respuesta manda y
 * nuestro banner no sale. Tampoco sale si el lector rechaza las cookies en el mensaje de Google.
 * En el resto de casos (fuera de Europa, bloqueador de anuncios, fallo de red o modo de
 * consentimiento sin activar) decide nuestro banner, como hasta ahora.
 *
 * API: https://developers.google.com/funding-choices/fc-api-docs
 */

type TcData = { gdprApplies?: boolean; eventStatus?: string };

type ConsentWindow = Window & {
  googlefc?: {
    callbackQueue?: unknown[];
    showRevocationMessage?: () => void;
    getGoogleConsentModeValues?: () => {
      adStoragePurposeConsentStatus?: number;
      analyticsStoragePurposeConsentStatus?: number;
    };
  };
  __tcfapi?: (cmd: string, version: number, cb: (data: TcData, ok: boolean) => void) => void;
};

// googlefc.ConsentModePurposeStatusEnum
const GRANTED = 1;
const DENIED = 2;

const ESPERA_CMP_MS = 6000;
const ESPERA_VALORES_MS = 2000;

let iniciado = false;
let europa = false;
let googleLlevaAnalitica = false;
let decidePropio = !ADS_ENABLED;
let pendientes: (() => void)[] = [];

function pasarAlBannerPropio() {
  if (decidePropio) return;
  decidePropio = true;
  const cola = pendientes;
  pendientes = [];
  cola.forEach((fn) => fn());
}

/** Ejecuta `fn` cuando se sepa que la analítica la tiene que preguntar nuestro banner. */
export function cuandoDecidaBannerPropio(fn: () => void): () => void {
  if (decidePropio) {
    fn();
    return () => {};
  }
  pendientes.push(fn);
  return () => {
    pendientes = pendientes.filter((p) => p !== fn);
  };
}

function leerRespuesta(w: ConsentWindow) {
  const fallback = window.setTimeout(pasarAlBannerPropio, ESPERA_VALORES_MS);
  w.googlefc?.callbackQueue?.push({
    CONSENT_MODE_DATA_READY: () => {
      window.clearTimeout(fallback);
      const valores = w.googlefc?.getGoogleConsentModeValues?.();
      const estado = valores?.analyticsStoragePurposeConsentStatus;
      if (estado !== GRANTED && estado !== DENIED) {
        // Sin «fines analíticos» activado en AdSense, Google no dice nada de la analítica. Si el
        // lector ha rechazado las cookies, no se le vuelve a preguntar: cuenta como un no. Una
        // decisión anterior sobre la analítica se respeta. Aceptar los anuncios no es aceptarla.
        if (valores?.adStoragePurposeConsentStatus === DENIED && !readAnalyticsConsent()) {
          setAnalyticsConsent("rejected");
        }
        pasarAlBannerPropio();
        return;
      }
      googleLlevaAnalitica = true;
      const decision: AnalyticsConsent = estado === GRANTED ? "accepted" : "rejected";
      // Solo si cambia: repetir el evento duplicaría la página vista en GA4.
      if (readAnalyticsConsent() !== decision) setAnalyticsConsent(decision);
    },
  });
}

/** Se llama una vez, justo antes de cargar adsbygoogle.js (que trae la CMP). */
export function iniciarConsentimientoGoogle(): void {
  if (iniciado) return;
  iniciado = true;

  const w = window as ConsentWindow;
  w.googlefc = w.googlefc ?? {};
  w.googlefc.callbackQueue = w.googlefc.callbackQueue ?? [];

  const limite = window.setTimeout(pasarAlBannerPropio, ESPERA_CMP_MS);
  w.googlefc.callbackQueue.push({
    CONSENT_API_READY: () => {
      if (typeof w.__tcfapi !== "function") {
        window.clearTimeout(limite);
        pasarAlBannerPropio();
        return;
      }
      w.__tcfapi("addEventListener", 2, (data, ok) => {
        window.clearTimeout(limite);
        if (!ok || !data.gdprApplies) {
          pasarAlBannerPropio();
          return;
        }
        europa = true;
        // "cmpuishown": el mensaje está en pantalla; se espera sin límite a que responda.
        if (data.eventStatus === "tcloaded" || data.eventStatus === "useractioncomplete") leerRespuesta(w);
      });
    },
  });
}

/** Bloqueador de anuncios o fallo de red: no habrá CMP. */
export function sinConsentimientoGoogle(): void {
  pasarAlBannerPropio();
}

/**
 * «Preferencias de cookies» del pie. En Europa reabre el mensaje de Google. Devuelve true si
 * ese mensaje ya cubre también la analítica y no hace falta enseñar nuestro banner.
 */
export function reabrirMensajeGoogle(): boolean {
  const w = window as ConsentWindow;
  if (!europa || !w.googlefc?.showRevocationMessage) return false;
  w.googlefc.callbackQueue?.push(w.googlefc.showRevocationMessage);
  return googleLlevaAnalitica;
}
