"use client";
// Muestra el QR grande y consulta el estado cada 3 s hasta que se paga o vence.
import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { formatoPesos } from "@/lib/dinero";
import type { EstadoOrden, Orden, OrdenItem } from "@/lib/tipos";

const INTERVALO_MS = 3000;

export function OrdenQr({ orden, items }: { orden: Orden; items: OrdenItem[] }) {
  const [estado, setEstado] = useState<EstadoOrden>(orden.estado);
  const [pagadaEn, setPagadaEn] = useState<string | null>(orden.pagada_en);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  // URL completa del ticket. Se arma en el navegador con window.location.origin
  // (no hace falta una variable de entorno con el dominio).
  const [ticketUrl, setTicketUrl] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- window solo existe en el navegador
    setTicketUrl(`${window.location.origin}/ticket/${orden.ticket_token}`);
  }, [orden.ticket_token]);

  // Dibuja el QR a partir del texto que devolvió pey (qrString).
  useEffect(() => {
    if (!orden.qr_string) return;
    QRCode.toDataURL(orden.qr_string, { width: 360, margin: 2, errorCorrectionLevel: "M" })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [orden.qr_string]);

  // Consulta el estado mientras siga pendiente.
  useEffect(() => {
    if (estado !== "pendiente") return;
    let cancelado = false;
    const consultar = async () => {
      try {
        const res = await fetch(`/api/ordenes/${orden.id}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { estado: EstadoOrden; pagada_en: string | null };
        if (!cancelado) {
          setEstado(data.estado);
          setPagadaEn(data.pagada_en);
        }
      } catch {
        // Sin conexión momentánea: se reintenta en el siguiente ciclo.
      }
    };
    const t = setInterval(consultar, INTERVALO_MS);
    return () => {
      cancelado = true;
      clearInterval(t);
    };
  }, [estado, orden.id]);

  // Reloj para la cuenta regresiva.
  useEffect(() => {
    if (estado !== "pendiente") return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [estado]);

  const segundosRestantes = orden.expira_en
    ? Math.max(0, Math.floor((new Date(orden.expira_en).getTime() - ahora) / 1000))
    : null;

  return (
    <main className="flex flex-col items-center gap-5 px-4 py-6">
      {estado === "pagada" ? (
        <section className="flex w-full flex-col items-center gap-3 rounded-2xl bg-emerald-600 p-8 text-center text-white">
          <div aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-5xl text-emerald-600">
            ✓
          </div>
          <h1 className="text-3xl font-bold">Pagado</h1>
          <p className="text-2xl font-semibold tabular-nums">{formatoPesos(orden.total_centavos)}</p>
          {pagadaEn && (
            <p className="text-sm opacity-90">
              {new Date(pagadaEn).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          )}
          <p className="text-sm opacity-90">
            Folio <span className="font-mono font-semibold tracking-widest">{orden.folio}</span>
          </p>
          {ticketUrl && (
            <div className="mt-2 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={ticketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-white py-3 text-lg font-semibold text-emerald-700"
              >
                Ver ticket
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Tu ticket de ${formatoPesos(orden.total_centavos)} (folio ${orden.folio}): ${ticketUrl}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border-2 border-white py-3 text-lg font-semibold text-white"
              >
                Compartir por WhatsApp
              </a>
            </div>
          )}
        </section>
      ) : estado === "expirada" ? (
        <section className="flex w-full flex-col items-center gap-2 rounded-2xl bg-neutral-200 p-8 text-center">
          <h1 className="text-2xl font-bold">QR vencido</h1>
          <p className="text-neutral-700">
            Este cobro de {formatoPesos(orden.total_centavos)} ya no se puede pagar. Genera uno nuevo.
          </p>
        </section>
      ) : (
        <section className="flex w-full flex-col items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-5 text-center text-black shadow-sm">
          <p className="text-sm font-medium uppercase tracking-wide text-neutral-500">Escanea para pagar con CoDi</p>
          <p className="text-4xl font-bold tabular-nums">{formatoPesos(orden.total_centavos)}</p>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- data: URL generado aquí
            <img
              src={qrDataUrl}
              alt={`Código QR CoDi para pagar ${formatoPesos(orden.total_centavos)}`}
              width={360}
              height={360}
              className="h-auto w-full max-w-[360px]"
            />
          ) : (
            <div className="flex aspect-square w-full max-w-[360px] items-center justify-center text-neutral-400">
              Generando QR…
            </div>
          )}
          <p className="flex items-center gap-2 text-sm text-neutral-600">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            Esperando pago…
            {segundosRestantes !== null && (
              <span className="tabular-nums">
                vence en {Math.floor(segundosRestantes / 60)}:{String(segundosRestantes % 60).padStart(2, "0")}
              </span>
            )}
          </p>
        </section>
      )}

      <section className="w-full rounded-xl border border-neutral-200 p-4 text-sm">
        <ul className="flex flex-col gap-1">
          {items.map((it) => (
            <li key={it.id} className="flex justify-between gap-3">
              <span>
                {it.cantidad} × {it.nombre}
              </span>
              <span className="tabular-nums">{formatoPesos(it.cantidad * it.precio_unitario_centavos)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t border-neutral-200 pt-2 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatoPesos(orden.total_centavos)}</span>
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          <span className="capitalize">{orden.canal}</span>
          {orden.nota && <> · {orden.nota}</>}
          {orden.cobrado_por && <> · Cobró: {orden.cobrado_por}</>}
        </p>
      </section>

      <Link
        href="/cobrar"
        className={`w-full rounded-xl py-3 text-center text-lg font-semibold ${
          estado === "pendiente" ? "border border-neutral-300" : "bg-emerald-600 text-white"
        }`}
      >
        {estado === "pendiente" ? "Volver (el QR sigue activo)" : "Nuevo cobro"}
      </Link>
    </main>
  );
}
