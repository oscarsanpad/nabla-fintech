// Lógica de órdenes y cobros. SOLO servidor.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createCodiQr, PeyApiError } from "@/lib/pey/client";
import type { CodiQrPaymentReceivedEvent } from "@/lib/pey/webhooks";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { centavosAPesosNumero, pesosNumeroACentavos } from "@/lib/dinero";
import type { Canal } from "@/lib/tipos";

/**
 * Vigencia del QR: 10 minutos. Se envía a pey en el campo "expiration"
 * (en segundos) de POST /codi/qr. pey exige 0 (sin vencimiento) o ≥ 360.
 */
export const QR_EXPIRACION_SEGUNDOS = 600;

export type PedidoItem = { producto_id: string; cantidad: number };

export type NuevaOrden = {
  items: PedidoItem[];
  canal: Canal;
  nota?: string;
  cobrado_por?: string;
};

export type ResultadoCobro =
  | { ok: true; ordenId: string }
  | { ok: false; error: string };

/**
 * 1) Crea la orden + renglones en la base (la función SQL crear_orden lee los
 *    precios reales y calcula el total; el celular solo manda ids y cantidades).
 * 2) Genera el cobro CoDi en pey por ese total.
 * 3) Guarda el QR en la orden.
 * Si pey falla, borra la orden para no dejar una "pendiente" sin QR.
 */
export async function crearOrdenConCobro(
  supabaseUsuario: SupabaseClient,
  negocioNombre: string,
  pedido: NuevaOrden,
): Promise<ResultadoCobro> {
  const { data, error } = await supabaseUsuario
    .rpc("crear_orden", {
      p_canal: pedido.canal,
      p_nota: pedido.nota ?? null,
      p_cobrado_por: pedido.cobrado_por ?? null,
      p_items: pedido.items,
    })
    .single<{ orden_id: string; total_centavos: number }>();

  if (error || !data) {
    console.error("[ordenes] crear_orden falló", error);
    return { ok: false, error: error?.message ?? "No se pudo crear la orden." };
  }

  const { orden_id: ordenId, total_centavos: totalCentavos } = data;
  const admin = createSupabaseAdminClient();

  let qr;
  try {
    qr = await createCodiQr({
      amount: centavosAPesosNumero(totalCentavos),
      concept: negocioNombre.slice(0, 40), // pey: máximo 40 caracteres
      expiration: QR_EXPIRACION_SEGUNDOS,
      metadata: { orden_id: ordenId },
    });
  } catch (e) {
    await admin.from("ordenes").delete().eq("id", ordenId);
    if (e instanceof PeyApiError) {
      console.error("[ordenes] pey rechazó el cobro", {
        status: e.status,
        type: e.type,
        requestId: e.requestId,
        message: e.message,
      });
      return { ok: false, error: `pey: ${e.message}` };
    }
    console.error("[ordenes] error al llamar a pey", e);
    return { ok: false, error: "No se pudo generar el cobro CoDi. Intenta de nuevo." };
  }

  const expiraEn = new Date(Date.now() + QR_EXPIRACION_SEGUNDOS * 1000).toISOString();
  const { error: errUpdate } = await admin
    .from("ordenes")
    .update({ qr_id: qr.id, qr_string: qr.qrString, expira_en: expiraEn })
    .eq("id", ordenId);

  if (errUpdate) {
    // El QR ya existe en pey pero no lo pudimos guardar: se registra para revisarlo.
    console.error("[ordenes] no se pudo guardar el QR en la orden", {
      ordenId,
      qrId: qr.id,
      error: errUpdate,
    });
    return { ok: false, error: "Se generó el QR pero no se pudo guardar. Intenta de nuevo." };
  }

  console.log("[ordenes] cobro creado", { ordenId, qrId: qr.id, totalCentavos });
  return { ok: true, ordenId };
}

/** Marca como "expirada" toda orden pendiente cuyo QR ya venció. */
export async function expirarOrdenesVencidas(): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc("expirar_ordenes_vencidas");
  if (error) console.error("[ordenes] no se pudieron expirar órdenes", error);
}

/**
 * Procesa el aviso de pago de pey. Es IDEMPOTENTE: si el mismo aviso llega dos
 * veces, la segunda no cambia nada. Devuelve qué pasó (para los logs).
 * Lanza error solo si falla la base de datos (así respondemos 500 y pey reintenta).
 */
export async function registrarPagoCodi(
  evento: CodiQrPaymentReceivedEvent,
): Promise<
  "pagada" | "ya_estaba_pagada" | "qr_desconocido" | "monto_no_coincide"
> {
  const admin = createSupabaseAdminClient();

  const { data: orden, error } = await admin
    .from("ordenes")
    .select("id, total_centavos, estado, pey_transaction_id")
    .eq("qr_id", evento.codiQrId)
    .maybeSingle<{
      id: string;
      total_centavos: number;
      estado: string;
      pey_transaction_id: string | null;
    }>();

  if (error) throw new Error(`Error leyendo la orden: ${error.message}`);
  if (!orden) return "qr_desconocido";

  const montoCentavos = pesosNumeroACentavos(Number(evento.amount));
  if (montoCentavos !== orden.total_centavos) {
    console.warn("[ordenes] monto no coincide", {
      ordenId: orden.id,
      esperado: orden.total_centavos,
      recibido: montoCentavos,
      transactionId: evento.transactionId,
    });
    return "monto_no_coincide";
  }

  if (orden.estado === "pagada") return "ya_estaba_pagada";

  // ".neq('estado','pagada')" hace la actualización segura aunque lleguen
  // dos avisos al mismo tiempo: solo uno de los dos cambia la fila.
  // Se acepta aunque la orden figure "expirada": si el dinero llegó, está pagada.
  const pagadaEn = evento.datePaid
    ? new Date(Number(evento.datePaid) * 1000).toISOString()
    : new Date().toISOString();

  const { data: actualizadas, error: errUpd } = await admin
    .from("ordenes")
    .update({
      estado: "pagada",
      pagada_en: pagadaEn,
      pey_transaction_id: evento.transactionId,
    })
    .eq("id", orden.id)
    .neq("estado", "pagada")
    .select("id");

  if (errUpd) throw new Error(`Error marcando la orden pagada: ${errUpd.message}`);
  return actualizadas && actualizadas.length > 0 ? "pagada" : "ya_estaba_pagada";
}
