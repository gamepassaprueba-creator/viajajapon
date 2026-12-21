"use client";

import { openCookiePreferences } from "@/lib/analytics";
import { reabrirMensajeGoogle } from "@/lib/google-consent";

export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => {
        if (!reabrirMensajeGoogle()) openCookiePreferences();
      }}
      className="font-mono text-[9px] text-white/30 hover:text-white"
    >
      Preferencias de cookies
    </button>
  );
}
