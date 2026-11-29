import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lo mínimo para hablar con WhatsApp (la API oficial de Meta): comprobar
 * que un aviso viene de Meta y mandar texto, una lista de opciones o una
 * imagen.
 *
 * Variables en Vercel:
 *   WHATSAPP_TOKEN       (Secret) el permiso para mandar mensajes
 *   WHATSAPP_APP_SECRET  (Secret) la clave secreta de la app de Meta, para
 *                        comprobar que los avisos vienen de Meta
 *   WHATSAPP_PHONE_ID    el identificador del número que usa el bot
 *   WHATSAPP_NUMERO      ese número, solo dígitos con código de país (para
 *                        mostrarlo en el panel y probar)
 *   BOT_LLAVE            (Secret) la llave del bot, generada en el panel
 */

const VERSION = process.env.WHATSAPP_API_VERSION?.trim() || "v23.0";
const BASE = (process.env.WHATSAPP_API_BASE?.trim() || "https://graph.facebook.com").replace(/\/+$/, "");

export function configWhatsapp() {
  const token = process.env.WHATSAPP_TOKEN?.trim();
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_ID?.trim();
  const numero = process.env.WHATSAPP_NUMERO?.replace(/\D/g, "") || null;
  const llave = process.env.BOT_LLAVE?.trim() || null;
  return {
    token,
    appSecret,
    phoneId,
    numero,
    llave,
    completa: Boolean(token && appSecret && phoneId && llave),
  };
}

/**
 * La palabra que se pega en Meta para que confirme que la dirección del
 * bot es nuestra. Sale de la llave del bot: no hay que inventar ni guardar
 * otra, y si se cambia la llave, cambia también.
 */
export function tokenVerificacion(): string | null {
  const { llave } = configWhatsapp();
  return llave ? createHmac("sha256", llave).update("toqa-whatsapp-webhook").digest("hex").slice(0, 32) : null;
}

/** Meta firma cada aviso con la clave secreta de la app: si no coincide, no es Meta. */
export function firmaValida(cuerpo: string, encabezado: string | null, appSecret: string): boolean {
  if (!encabezado?.startsWith("sha256=")) return false;
  const esperada = createHmac("sha256", appSecret).update(cuerpo, "utf8").digest();
  const recibida = Buffer.from(encabezado.slice(7), "hex");
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
}

type Respuesta = { ok: true; datos: Record<string, unknown> } | { ok: false; error: string };

async function llamar(ruta: string, cuerpo: BodyInit, json: boolean): Promise<Respuesta> {
  const { token, phoneId } = configWhatsapp();
  if (!token || !phoneId) return { ok: false, error: "WhatsApp sin configurar" };
  try {
    const respuesta = await fetch(`${BASE}/${VERSION}/${phoneId}/${ruta}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, ...(json ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo,
      signal: AbortSignal.timeout(15_000),
    });
    const datos = (await respuesta.json().catch(() => ({}))) as Record<string, unknown> & {
      error?: { message?: string; code?: number };
    };
    if (!respuesta.ok) {
      return { ok: false, error: `${respuesta.status} ${datos.error?.code ?? ""} ${datos.error?.message ?? ""}`.trim() };
    }
    return { ok: true, datos };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/**
 * El identificador de WhatsApp de alguien que usa nombre de usuario y oculta
 * su número (BSUID): el país en dos letras, un punto y letras o números,
 * como "AR.13491208655302741918". Un teléfono, en cambio, son solo cifras.
 */
export function esUsuarioSinNumero(id: string): boolean {
  return /^[A-Z]{2}\.[A-Za-z0-9]{1,128}$/.test(id);
}

/**
 * Manda un mensaje. WhatsApp informa los celulares de Argentina con el 9
 * (549…), pero hay casos en que para responder hay que mandarlo sin el 9:
 * si falla con el 9, se reintenta una vez sin él.
 *
 * A quien oculta su número se le escribe por su identificador, que va en
 * `recipient` en lugar de `to`.
 */
async function mandar(para: string, mensaje: Record<string, unknown>): Promise<Respuesta> {
  if (esUsuarioSinNumero(para)) {
    return llamar(
      "messages",
      JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", recipient: para, ...mensaje }),
      true,
    );
  }
  const enviar = (a: string) =>
    llamar("messages", JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: a, ...mensaje }), true);
  const primero = await enviar(para);
  if (primero.ok || !para.startsWith("549") || !primero.error.startsWith("4")) return primero;
  const segundo = await enviar(`54${para.slice(3)}`);
  return segundo.ok ? segundo : primero;
}

export function enviarTexto(para: string, texto: string) {
  return mandar(para, { type: "text", text: { body: texto.slice(0, 4096), preview_url: false } });
}

export type Opcion = { id: string; titulo: string; descripcion?: string };

/** Una lista de opciones: se abre con un botón y el cliente toca una. */
export function enviarLista(para: string, texto: string, boton: string, seccion: string, opciones: Opcion[]) {
  return mandar(para, {
    type: "interactive",
    interactive: {
      type: "list",
      body: { text: texto.slice(0, 1024) },
      action: {
        button: boton.slice(0, 20),
        sections: [
          {
            title: seccion.slice(0, 24),
            rows: opciones.map((o) => ({
              id: o.id,
              title: o.titulo.slice(0, 24),
              ...(o.descripcion ? { description: o.descripcion.slice(0, 72) } : {}),
            })),
          },
        ],
      },
    },
  });
}

/**
 * Un texto con un botón que abre una página (por ejemplo, la tienda). El
 * botón admite hasta 20 letras y el texto hasta 1024.
 */
export function enviarBotonLink(para: string, texto: string, boton: string, url: string) {
  return mandar(para, {
    type: "interactive",
    interactive: {
      type: "cta_url",
      body: { text: texto.slice(0, 1024) },
      action: { name: "cta_url", parameters: { display_text: boton.slice(0, 20), url } },
    },
  });
}

/** Sube la imagen a WhatsApp y la manda con su texto al pie. */
export async function enviarImagen(para: string, png: ArrayBuffer, nombre: string, pie: string): Promise<Respuesta> {
  const formulario = new FormData();
  formulario.append("messaging_product", "whatsapp");
  formulario.append("type", "image/png");
  formulario.append("file", new Blob([png], { type: "image/png" }), nombre);
  const subida = await llamar("media", formulario, false);
  if (!subida.ok) return subida;
  return mandar(para, { type: "image", image: { id: subida.datos.id, caption: pie.slice(0, 1024) } });
}

/* ------------------------------------------- conectar el número de la app */

/**
 * La app de Meta y la configuración del "registro insertado": la ventanita
 * de Meta con la que se conecta un WhatsApp Business que ya se usa en el
 * celular, sin dejar de usarlo. No son secretos: el navegador los necesita.
 */
export const META_APP_ID = process.env.NEXT_PUBLIC_META_APP_ID?.trim() || "1138106575564279";
export const META_CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID?.trim() || "2363042957797849";
export const META_VERSION = VERSION;

async function graph(ruta: string, token: string | null, metodo: "GET" | "POST" = "GET"): Promise<Respuesta> {
  try {
    const respuesta = await fetch(`${BASE}/${VERSION}/${ruta}`, {
      method: metodo,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(15_000),
    });
    const datos = (await respuesta.json().catch(() => ({}))) as Record<string, unknown> & {
      error?: { message?: string; code?: number };
    };
    if (!respuesta.ok) {
      return { ok: false, error: `${respuesta.status} ${datos.error?.code ?? ""} ${datos.error?.message ?? ""}`.trim() };
    }
    return { ok: true, datos };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/**
 * Lo que hay que hacer cuando la ventanita de Meta termina bien: canjear el
 * código por un permiso de un solo uso, anotar la app en la cuenta de
 * WhatsApp para que los mensajes lleguen al bot, y leer el número.
 *
 * No se registra el número: en la conexión con la app del celular ya está
 * registrado, y hacerlo lo sacaría de la app.
 */
export async function conectarCuenta(codigo: string, wabaId: string, phoneId: string) {
  const { appSecret } = configWhatsapp();
  if (!appSecret) return { ok: false as const, error: "Falta WHATSAPP_APP_SECRET en Vercel." };

  const params = new URLSearchParams({ client_id: META_APP_ID, client_secret: appSecret, code: codigo });
  const canje = await graph(`oauth/access_token?${params}`, null);
  if (!canje.ok) return { ok: false as const, error: `Meta no aceptó la conexión: ${canje.error}` };
  const token = String(canje.datos.access_token ?? "");
  if (!token) return { ok: false as const, error: "Meta no devolvió el permiso." };

  const suscripcion = await graph(`${wabaId}/subscribed_apps`, token, "POST");
  if (!suscripcion.ok) {
    return { ok: false as const, error: `No pude anotar el bot en la cuenta de WhatsApp: ${suscripcion.error}` };
  }

  const numero = await graph(`${phoneId}?fields=display_phone_number,verified_name`, token);
  return {
    ok: true as const,
    numero: numero.ok ? String(numero.datos.display_phone_number ?? "").replace(/\D/g, "") : "",
    nombre: numero.ok ? String(numero.datos.verified_name ?? "") : "",
  };
}
