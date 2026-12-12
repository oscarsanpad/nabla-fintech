// POST /api/webhooks/pey — aquí pey avisa cuando alguien paga un QR.
// 1) Verifica la firma (Standard Webhooks). 2) Marca la orden como pagada.
import { InvalidWebhookSignatureError, verifyPeyWebhook } from "@/lib/pey/webhooks";
import type { CodiQrPaymentReceivedEvent } from "@/lib/pey/webhooks";
import { registrarPagoCodi } from "@/lib/ordenes";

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

  // webhook-id: clave de idempotencia según pey (se repite si pey reintenta).
  const webhookId = request.headers.get("webhook-id");
  console.log("[webhooks/pey] evento recibido", JSON.stringify({ webhookId, event }));

  if (event.type !== "codi.qr.payment_received") {
    console.log("[webhooks/pey] tipo de evento ignorado:", event.type);
    return Response.json({ received: true });
  }

  const pago = event as CodiQrPaymentReceivedEvent;
  try {
    const resultado = await registrarPagoCodi(pago);
    const detalle = {
      webhookId,
      codiQrId: pago.codiQrId,
      transactionId: pago.transactionId,
      amount: pago.amount,
    };
    if (resultado === "pagada") {
      console.log("[webhooks/pey] ORDEN PAGADA", detalle);
    } else if (resultado === "ya_estaba_pagada") {
      // Mismo aviso repetido, o un segundo pago al mismo QR (transactionId distinto).
      console.log("[webhooks/pey] la orden ya estaba pagada; sin cambios", detalle);
    } else if (resultado === "qr_desconocido") {
      console.warn("[webhooks/pey] aviso de un QR desconocido; ignorado", detalle);
    } else {
      console.warn("[webhooks/pey] el monto no coincide con la orden; NO se marcó pagada", detalle);
    }
  } catch (error) {
    // Error de base de datos: respondemos 500 para que pey reintente más tarde.
    console.error("[webhooks/pey] error guardando el pago", error);
    return Response.json({ error: "Error del servidor" }, { status: 500 });
  }

  // Respondemos 2xx para que pey sepa que lo recibimos (y no reintente).
  return Response.json({ received: true });
}
