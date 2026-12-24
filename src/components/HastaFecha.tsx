"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { hoyMadrid } from "@/data/promos";

const sinSuscripcion = () => () => {};

/**
 * Muestra `children` hasta el día `hasta` (AAAA-MM-DD, incluido) y `despues` a partir del siguiente.
 * La fecha se lee en el navegador, así que el cambio llega aunque la página estática no se reconstruya.
 */
export function HastaFecha({ hasta, children, despues = null }: { hasta: string; children?: ReactNode; despues?: ReactNode }) {
  const vigente = useSyncExternalStore(sinSuscripcion, () => hoyMadrid() <= hasta, () => true);
  return <>{vigente ? children : despues}</>;
}
