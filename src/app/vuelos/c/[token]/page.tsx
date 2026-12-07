import type { Metadata } from "next";
import { ChatVuelos } from "@/components/vuelos/ChatVuelos";

// Enlace privado de la conversación: no se indexa, no se cachea y no pasa el token a otras webs.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tu conversación con ViajaJapón",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConversacionVuelos({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ChatVuelos token={token} modo="pagina" />;
}
