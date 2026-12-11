"use client";
// Página /prueba — genera un cobro CoDi real de $0.01 y muestra su QR.
// Este componente corre en el navegador: NO conoce la API key; solo llama a
// nuestra propia ruta /api/codi/qr, que es la que habla con pey.
import { useState } from "react";
import QRCode from "qrcode";

type Charge = {
  id: string;
  qrString: string;
  amount: number;
  expiresInSeconds: number;
  qrDataUrl: string;
};

export default function PruebaPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [charge, setCharge] = useState<Charge | null>(null);

  async function generarCobro() {
    setLoading(true);
    setError(null);
    setCharge(null);
    try {
      const res = await fetch("/api/codi/qr", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? `Error ${res.status}`);
      }
      // Dibujamos el QR a partir de qrString (lo que recomienda pey).
      const qrDataUrl = await QRCode.toDataURL(data.qrString, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "M",
      });
      setCharge({ ...data, qrDataUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-4 py-10">
      <header className="text-center">
        <h1 className="text-2xl font-bold">Nabla Pay · Prueba CoDi</h1>
        <p className="mt-2 text-sm opacity-70">
          Genera un cobro CoDi real por $0.01 MXN y págalo desde tu app bancaria.
        </p>
      </header>

      <button
        type="button"
        onClick={generarCobro}
        disabled={loading}
        className="w-full rounded-xl bg-emerald-600 px-6 py-4 text-lg font-semibold text-white shadow transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {loading ? "Generando..." : "Generar cobro de $0.01"}
      </button>

      {error && (
        <p role="alert" className="w-full rounded-lg bg-red-100 p-3 text-sm text-red-800">
          No se pudo generar el cobro: {error}
        </p>
      )}

      {charge && (
        <section className="flex w-full flex-col items-center gap-3 rounded-2xl border border-black/10 bg-white p-5 text-black shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element -- es un data: URL generado aquí */}
          <img
            src={charge.qrDataUrl}
            alt="Código QR CoDi para pagar $0.01 MXN"
            width={320}
            height={320}
            className="h-auto w-full max-w-[320px]"
          />
          <p className="text-3xl font-bold">${charge.amount.toFixed(2)} MXN</p>
          <p className="text-center text-sm text-black/70">
            Escanéalo con la app de tu banco (opción CoDi / “Cobrar o pagar con QR”).
            Vence en {Math.round(charge.expiresInSeconds / 60)} minutos.
          </p>
          <p className="break-all text-center font-mono text-xs text-black/50">
            ID del cobro: {charge.id}
          </p>
        </section>
      )}
    </main>
  );
}
