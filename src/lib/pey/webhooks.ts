// Verificación de webhooks de pey. SOLO servidor.
// pey firma sus webhooks con el estándar "Standard Webhooks"
// (https://www.standardwebhooks.com/); usamos su librería oficial.
import "server-only";
import { Webhook, WebhookVerificationError } from "standardwebhooks";

/**
 * Evento "codi.qr.payment_received" según
 * https://docs.pey.mx/docs/webhooks/codi/qr/ . Se envía uno por cada pago
 * (un QR puede pagarse varias veces mientras no expire).
 */
export type CodiQrPaymentReceivedEvent = {
  type: "codi.qr.payment_received";
  /** Monto pagado en pesos MXN. */
  amount: number;
  apiKeyId: string;
  /** Solo viene si se mandó bankAccountId al crear el QR. */
  bankAccountId?: string;
  /** El IDC del QR (el "id" que devolvió POST /codi/qr). */
  codiQrId: string;
  concept: string;
  /** Fecha de pago en segundos Unix. */
  datePaid: number;
  metadata: Record<string, unknown>;
  numRef: string;
  /** Identificador único de este pago. */
  transactionId: string;
};

/** Cualquier evento de pey: conocemos bien el de QR; el resto lo dejamos genérico. */
export type PeyWebhookEvent =
  | CodiQrPaymentReceivedEvent
  | ({ type: string } & Record<string, unknown>);

export class InvalidWebhookSignatureError extends Error {}

/**
 * Verifica la firma y devuelve el evento ya leído.
 * `rawBody` debe ser el cuerpo EXACTO tal como llegó (sin re-convertir el JSON),
 * porque la firma se calcula sobre esos bytes.
 */
export function verifyPeyWebhook(rawBody: string, headers: Headers): PeyWebhookEvent {
  const secret = process.env.PEY_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error(
      "Falta la variable de entorno PEY_WEBHOOK_SECRET (en .env.local o en Vercel).",
    );
  }

  const webhook = new Webhook(secret);
  try {
    // La librería revisa los encabezados webhook-id, webhook-timestamp y
    // webhook-signature, y rechaza mensajes demasiado viejos (anti-replay).
    return webhook.verify(rawBody, {
      "webhook-id": headers.get("webhook-id") ?? "",
      "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
      "webhook-signature": headers.get("webhook-signature") ?? "",
    }) as PeyWebhookEvent;
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      throw new InvalidWebhookSignatureError(error.message);
    }
    throw error;
  }
}
