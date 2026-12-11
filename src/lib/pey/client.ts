// Cliente de la API de pey. SOLO se ejecuta en el servidor.
// La línea de abajo hace que la compilación falle si algún componente del
// navegador intenta importar este archivo: así la API key nunca llega al cliente.
import "server-only";

// Única URL documentada en https://docs.pey.mx/openapi.json ("Production environment").
const PEY_API_BASE_URL = "https://api.pey.mx";

/** Cuerpo de POST /codi/qr, tal como lo define el OpenAPI de pey. */
export type CreateCodiQrInput = {
  /** Monto en pesos MXN (no centavos). 0 = el pagador escribe el monto. */
  amount: number;
  /** Concepto que ve quien paga. Máximo 40 caracteres. */
  concept?: string;
  /** Segundos de vigencia. 0 = sin expiración; si se usa, mínimo 360. */
  expiration?: number;
  /** Referencia numérica de 1 a 7 dígitos. */
  numRef?: string;
  /** Datos propios (máx. 50 llaves). pey los devuelve como texto. */
  metadata?: Record<string, string | number | boolean | null>;
};

/** Respuesta 201 de POST /codi/qr. */
export type CreateCodiQrResult = {
  /** Identificador (IDC) asignado por Banxico. */
  id: string;
  /** Texto que se codifica dentro de la imagen QR. */
  qrString: string;
  /** PNG en base64; solo si se pidió generateImage (aquí no lo pedimos). */
  qrImage?: string | null;
};

/** Error con la información que devuelve pey ({ error: { message, type, requestId } }). */
export class PeyApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly type?: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "PeyApiError";
  }
}

function getApiKey(): string {
  const apiKey = process.env.PEY_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Falta la variable de entorno PEY_API_KEY (en .env.local o en Vercel).",
    );
  }
  return apiKey;
}

/** Hace una petición autenticada a pey y devuelve el JSON de la respuesta. */
async function peyRequest<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${PEY_API_BASE_URL}${path}`, {
    ...init,
    headers: {
      // Autenticación documentada: API key como Bearer token.
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });

  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // La respuesta no era JSON; se trata abajo como error.
  }

  if (!response.ok) {
    const err = (body as { error?: { message?: string; type?: string; requestId?: string } } | null)
      ?.error;
    throw new PeyApiError(
      err?.message ?? `pey respondió ${response.status}`,
      response.status,
      err?.type,
      err?.requestId,
    );
  }

  return body as T;
}

/** Crea un cobro CoDi con QR (POST /codi/qr). */
export function createCodiQr(input: CreateCodiQrInput): Promise<CreateCodiQrResult> {
  return peyRequest<CreateCodiQrResult>("/codi/qr", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
