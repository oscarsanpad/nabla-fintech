// POST /api/webhooks/pey — aquí pey avisa cuando alguien paga un QR.
// Por ahora solo verificamos la firma y registramos el evento en los logs
// (en Vercel la memoria no persiste entre llamadas; luego lo guardaremos en Supabase).
import { InvalidWebhookSignatureError, verifyPeyWebhook } from "@/lib/pey/webhooks";

export async function POST(request: Request) {
  // Leemos el cuerpo como TEXTO crudo: la firma se calcula sobre esos bytes exactos.
  const rawBody = await request.text();

  let event;
  try {
    event = verifyPeyWebhook(rawBody, request.headers);
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      console.warn("[webhooks/pey] firma inválida, evento rechazado:", error.message);
      return Response.json({ error: "Firma inválida" }, { status: 401 });
    }
    console.error("[webhooks/pey] no se pudo verificar el webhook", error);
    return Response.json({ error: "Error del servidor" }, { status: 500 });
  }

  // webhook-id: según pey, sirve como clave de idempotencia (si pey reintenta,
  // llega el mismo id; más adelante lo usaremos para no registrar un pago dos veces).
  const webhookId = request.headers.get("webhook-id");

  if (event.type === "codi.qr.payment_received") {
    console.log("[webhooks/pey] PAGO RECIBIDO", {
      webhookId,
      codiQrId: event.codiQrId,
      transactionId: event.transactionId,
      amount: event.amount,
      datePaid: new Date(Number(event.datePaid) * 1000).toISOString(),
    });
  }
  console.log("[webhooks/pey] evento completo", JSON.stringify({ webhookId, event }));

  // Respondemos 2xx rápido para que pey sepa que lo recibimos.
  return Response.json({ received: true });
}
