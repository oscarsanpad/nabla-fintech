"use client";
// Calculadora de comisión de terminal: SOLO usa los números que escribe el usuario.
// Sin valores precargados ni comparaciones. Se calcula en el navegador; no se guarda nada.
import { useState } from "react";
import { formatoPesos, pesosTextoACentavos } from "@/lib/dinero";

/** "3.5" → 350 centésimas de punto porcentual (de 0.01 % a 100 %). */
function porcentajeACentesimas(texto: string): number | null {
  const m = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(texto.trim().replace("%", "").trim());
  if (!m) return null;
  const valor = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return valor >= 1 && valor <= 10000 ? valor : null;
}

export function CalculadoraComision() {
  const [ventas, setVentas] = useState("");
  const [porcentaje, setPorcentaje] = useState("");

  const ventasCentavos = ventas.trim() ? pesosTextoACentavos(ventas) : null;
  const centesimas = porcentaje.trim() ? porcentajeACentesimas(porcentaje) : null;
  const listo = ventasCentavos !== null && ventasCentavos > 0 && centesimas !== null;

  // comisión = ventas × (porcentaje / 100). Con centésimas: ventas × centésimas / 10 000.
  const mensual = listo ? Math.round((ventasCentavos * centesimas) / 10000) : 0;

  return (
    <section className="no-imprimir mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
      <h2 className="text-lg font-semibold">Calculadora de comisión de terminal</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Ventas mensuales aproximadas ($)
          <input
            value={ventas}
            onChange={(e) => setVentas(e.target.value)}
            inputMode="decimal"
            className="rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Comisión de tu terminal (%)
          <input
            value={porcentaje}
            onChange={(e) => setPorcentaje(e.target.value)}
            inputMode="decimal"
            className="rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base font-normal"
          />
        </label>
      </div>

      {(ventas.trim() && ventasCentavos === null) || (porcentaje.trim() && centesimas === null) ? (
        <p className="mt-3 text-sm text-red-700">
          Revisa los números: usa cifras con hasta 2 decimales (por ejemplo 50000 y 3.5).
        </p>
      ) : listo ? (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white p-3">
            <dt className="text-xs text-neutral-600">Comisión mensual estimada</dt>
            <dd className="text-xl font-bold tabular-nums">{formatoPesos(mensual)}</dd>
          </div>
          <div className="rounded-xl bg-white p-3">
            <dt className="text-xs text-neutral-600">Equivalente anual estimado</dt>
            <dd className="text-xl font-bold tabular-nums">{formatoPesos(mensual * 12)}</dd>
          </div>
        </dl>
      ) : null}

      <p className="mt-3 text-xs text-neutral-500">
        Es solo una estimación con los datos que escribes. Las comisiones reales dependen de cada
        banco y de cada contrato.
      </p>
    </section>
  );
}
