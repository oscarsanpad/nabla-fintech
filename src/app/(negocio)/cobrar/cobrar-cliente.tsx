"use client";
// Pantalla "Cobrar" (tipo app de comida). El carrito vive SOLO en esta pantalla
// hasta que se presiona "Cobrar". El total que se ve aquí es informativo:
// el total real lo calcula el servidor con los precios de la base de datos.
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { coincide } from "@/lib/busqueda";
import { formatoPesos } from "@/lib/dinero";
import type { Canal, Producto } from "@/lib/tipos";
import { Buscador } from "../buscador";
import { cobrar } from "./acciones";

export function CobrarCliente({ productos }: { productos: Producto[] }) {
  const router = useRouter();
  const [carrito, setCarrito] = useState<Record<string, number>>({});
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [canal, setCanal] = useState<Canal>("mostrador");
  const [nota, setNota] = useState("");
  const [cobradoPor, setCobradoPor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const [busqueda, setBusqueda] = useState("");

  // Solo cambia QUÉ productos se ven. El carrito (y el total de abajo)
  // siempre usa la lista completa, así que filtrar no borra cantidades.
  const visibles = useMemo(
    () => productos.filter((p) => coincide(p.nombre, busqueda)),
    [productos, busqueda],
  );

  const { articulos, totalCentavos } = useMemo(() => {
    let articulos = 0;
    let totalCentavos = 0;
    for (const p of productos) {
      const n = carrito[p.id] ?? 0;
      articulos += n;
      totalCentavos += n * p.precio_centavos;
    }
    return { articulos, totalCentavos };
  }, [carrito, productos]);

  function cambiar(id: string, delta: number) {
    setCarrito((c) => {
      const n = Math.min(999, Math.max(0, (c[id] ?? 0) + delta));
      const copia = { ...c };
      if (n === 0) delete copia[id];
      else copia[id] = n;
      return copia;
    });
  }

  function confirmarCobro() {
    setError(null);
    startTransition(async () => {
      const r = await cobrar({
        items: Object.entries(carrito).map(([producto_id, cantidad]) => ({ producto_id, cantidad })),
        canal,
        nota,
        cobrado_por: cobradoPor,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.push(`/cobrar/${r.ordenId}`);
    });
  }

  if (productos.length === 0) {
    return (
      <main className="flex flex-col items-center gap-4 px-4 py-12 text-center">
        <p className="text-neutral-600">No hay productos activos para cobrar.</p>
        <Link href="/catalogo" className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">
          Agregar productos
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-col pb-36">
      <h1 className="px-4 pt-5 pb-2 text-2xl font-bold">Cobrar</h1>

      <div className="px-4 pb-2">
        <Buscador valor={busqueda} alCambiar={setBusqueda} />
      </div>

      {visibles.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-neutral-500">
          No hay productos que coincidan con “{busqueda.trim()}”.
        </p>
      )}

      <ul className="divide-y divide-neutral-200">
        {visibles.map((p) => {
          const n = carrito[p.id] ?? 0;
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.nombre}</p>
                <p className="text-sm text-neutral-600">{formatoPesos(p.precio_centavos)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Quitar un ${p.nombre}`}
                  onClick={() => cambiar(p.id, -1)}
                  disabled={n === 0}
                  className="h-11 w-11 rounded-full border border-neutral-300 text-xl font-bold disabled:opacity-30"
                >
                  −
                </button>
                <span className="w-7 text-center text-lg font-semibold tabular-nums">{n}</span>
                <button
                  type="button"
                  aria-label={`Agregar un ${p.nombre}`}
                  onClick={() => cambiar(p.id, 1)}
                  className="h-11 w-11 rounded-full bg-emerald-600 text-xl font-bold text-white"
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Barra fija inferior con el total en vivo */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="flex-1">
            <p className="text-sm text-neutral-600">
              {articulos} {articulos === 1 ? "artículo" : "artículos"}
            </p>
            <p className="text-xl font-bold tabular-nums">{formatoPesos(totalCentavos)}</p>
          </div>
          <button
            type="button"
            disabled={articulos === 0}
            onClick={() => {
              setError(null);
              setPanelAbierto(true);
            }}
            className="rounded-xl bg-emerald-600 px-8 py-3 text-lg font-semibold text-white disabled:opacity-40"
          >
            Cobrar
          </button>
        </div>
      </div>

      {/* Panel para confirmar: canal, nota y quién cobra */}
      {panelAbierto && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40"
          onClick={() => !pendiente && setPanelAbierto(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar cobro"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(2rem,env(safe-area-inset-bottom))]"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold">Confirmar cobro</h2>
              <p className="text-xl font-bold tabular-nums">{formatoPesos(totalCentavos)}</p>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Canal</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["mostrador", "mesero"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCanal(c)}
                    aria-pressed={canal === c}
                    className={`rounded-lg border py-3 font-medium capitalize ${
                      canal === c
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-neutral-300"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="flex flex-col gap-1 text-sm font-medium">
              Nota (opcional)
              <input
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                maxLength={100}
                placeholder="Mesa 4"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-base font-normal"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm font-medium">
              Cobrado por (opcional)
              <input
                value={cobradoPor}
                onChange={(e) => setCobradoPor(e.target.value)}
                maxLength={60}
                placeholder="Ana"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-base font-normal"
              />
            </label>

            {error && (
              <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-800">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={pendiente}
                onClick={() => setPanelAbierto(false)}
                className="rounded-xl border border-neutral-300 px-5 py-3"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={pendiente}
                onClick={confirmarCobro}
                className="flex-1 rounded-xl bg-emerald-600 py-3 text-lg font-semibold text-white disabled:opacity-60"
              >
                {pendiente ? "Generando QR…" : "Generar QR"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
