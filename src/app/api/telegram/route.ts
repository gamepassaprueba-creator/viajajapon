import { entornoVuelos } from "@/lib/vuelos/entorno";
import { atenderWebhook } from "@/lib/vuelos/webhook";

// Webhook del bot de Telegram (grupo del colaborador y chats privados de clientes).
// La comprobación de la cabecera secreta y todo lo demás está en atenderWebhook.
export async function POST(req: Request) {
  const env = await entornoVuelos().catch(() => null);
  return atenderWebhook(req, env);
}
