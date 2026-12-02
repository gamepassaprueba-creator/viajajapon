import { afterEach, describe, expect, it, vi } from "vitest";
import { crearTelegram } from "@/lib/vuelos/telegram";

const TOKEN = "123:SECRETO";

function fetchFalso(respuesta: unknown = { ok: true, result: { message_id: 42 } }, status = 200) {
  const f = vi.fn(async () => new Response(JSON.stringify(respuesta), { status }));
  vi.stubGlobal("fetch", f);
  return f;
}
function cuerpo(f: ReturnType<typeof fetchFalso>) {
  return JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
}

afterEach(() => vi.unstubAllGlobals());

describe("crearTelegram", () => {
  it("enviar devuelve el message_id, sin vista previa y con botones inline", async () => {
    const f = fetchFalso();
    const id = await crearTelegram(TOKEN).enviar("g", "hola", [[{ texto: "Sí", dato: "oferta:1" }]]);
    expect(id).toBe(42);
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(cuerpo(f)).toMatchObject({
      chat_id: "g",
      text: "hola",
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: "Sí", callback_data: "oferta:1" }]] },
    });
  });

  it("devuelve null si Telegram dice no, si falla la red y no filtra el token", async () => {
    fetchFalso({ ok: false, description: "x" }, 400);
    expect(await crearTelegram(TOKEN).enviar("g", "hola")).toBeNull();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error(`fallo ${TOKEN}`);
      }),
    );
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await crearTelegram(TOKEN).enviar("g", "hola")).toBeNull();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("SECRETO");
    spy.mockRestore();
  });

  it("responderA, con y sin forzar respuesta", async () => {
    let f = fetchFalso();
    await crearTelegram(TOKEN).responderA("g", 7, "¿precio?", true);
    expect(cuerpo(f)).toMatchObject({ reply_parameters: { message_id: 7 }, reply_markup: { force_reply: true, selective: true } });
    f = fetchFalso();
    await crearTelegram(TOKEN).responderA("g", 7, "ok");
    expect(cuerpo(f).reply_markup).toBeUndefined();
  });

  it("editarBotones quita o cambia los botones y devuelve boolean", async () => {
    let f = fetchFalso({ ok: true, result: true });
    expect(await crearTelegram(TOKEN).editarBotones("g", 7, null)).toBe(true);
    expect(cuerpo(f)).toMatchObject({ message_id: 7, reply_markup: { inline_keyboard: [] } });
    f = fetchFalso({ ok: false }, 400);
    expect(await crearTelegram(TOKEN).editarBotones("g", 7, [[{ texto: "a", dato: "b" }]])).toBe(false);
  });

  it("foto con file_id va en JSON; con Blob va como multipart", async () => {
    let f = fetchFalso();
    expect(await crearTelegram(TOKEN).foto("g", "FILEID", "pie", [[{ texto: "a", dato: "b" }]])).toBe(42);
    expect((f.mock.calls[0] as unknown as [string])[0]).toContain("/sendPhoto");
    expect(cuerpo(f)).toMatchObject({ chat_id: "g", photo: "FILEID", caption: "pie" });
    f = fetchFalso();
    await crearTelegram(TOKEN).foto("g", new Blob(["x"], { type: "image/png" }), "pie", [[{ texto: "a", dato: "b" }]]);
    const init = (f.mock.calls[0] as unknown as [string, { body: FormData }])[1];
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get("photo")).toBeInstanceOf(Blob);
    expect(init.body.get("caption")).toBe("pie");
    expect(JSON.parse(String(init.body.get("reply_markup")))).toEqual({ inline_keyboard: [[{ text: "a", callback_data: "b" }]] });
  });

  it("contestarBoton", async () => {
    const f = fetchFalso({ ok: true, result: true });
    expect(await crearTelegram(TOKEN).contestarBoton("cb1", "Hecho")).toBe(true);
    expect(cuerpo(f)).toMatchObject({ callback_query_id: "cb1", text: "Hecho" });
  });
});
