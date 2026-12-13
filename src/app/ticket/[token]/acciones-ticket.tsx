"use client";
// Botones del ticket: Imprimir y Copiar link. No se imprimen (clase "no-imprimir").
import { useState } from "react";

export function AccionesTicket() {
  const [copiado, setCopiado] = useState(false);

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Algunos navegadores bloquean el portapapeles: se muestra el link para copiar a mano.
      window.prompt("Copia este link:", window.location.href);
    }
  }

  return (
    <div className="no-imprimir grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => window.print()}
        className="rounded-xl bg-emerald-600 py-4 text-lg font-semibold text-white hover:bg-emerald-700"
      >
        Imprimir
      </button>
      <button
        type="button"
        onClick={copiarLink}
        aria-live="polite"
        className="rounded-xl border border-neutral-300 bg-white py-4 text-lg font-semibold hover:bg-neutral-50"
      >
        {copiado ? "¡Copiado!" : "Copiar link"}
      </button>
    </div>
  );
}
