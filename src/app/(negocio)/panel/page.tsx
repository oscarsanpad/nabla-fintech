// /panel — ventas del negocio con sesión iniciada. Solo cuenta órdenes PAGADAS.
// Todo se lee con la conexión del usuario: RLS limita los datos a su negocio,
// y además se filtra explícitamente por su negocio_id.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireNegocio } from "@/lib/sesion";
import { formatoPesos } from "@/lib/dinero";
import { fechaHoraCortaCdmx, inicioDelDiaCdmx } from "@/lib/fechas";
import { CalculadoraComision } from "./calculadora-comision";

export const metadata: Metadata = { title: "Panel · Nabla Pay" };

type Periodo = "hoy" | "7d";

type FilaOrden = {
  id: string;
  folio: string;
  ticket_token: string;
  total_centavos: number;
  canal: "mostrador" | "mesero";
  cobrado_por: string | null;
  nota: string | null;
  pagada_en: string;
  orden_items: { nombre: string; cantidad: number; precio_unitario_centavos: number }[];
};

// Tope de órdenes que se leen por periodo (suficiente para un negocio pequeño).
const MAXIMO_ORDENES = 2000;

export default function PanelPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  return (
    <main className="flex flex-col gap-5 px-4 py-5 pb-16">
      <h1 className="text-2xl font-bold">Panel de ventas</h1>
      <Suspense fallback={<p className="py-8 text-center text-neutral-500">Cargando ventas…</p>}>
        <Resumen searchParams={searchParams} />
      </Suspense>

      {/* Calculadora: tarjeta separada de las estadísticas */}
      <CalculadoraComision />
    </main>
  );
}

async function Resumen({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const { periodo: p } = await searchParams;
  const periodo: Periodo = p === "7d" ? "7d" : "hoy";
  const { supabase, negocio } = await requireNegocio();

  // Hoy = desde las 00:00 de CDMX. 7 días = hoy + los 6 días anteriores.
  const desde = inicioDelDiaCdmx(periodo === "7d" ? 6 : 0);

  const { data, error } = await supabase
    .from("ordenes")
    .select(
      "id, folio, ticket_token, total_centavos, canal, cobrado_por, nota, pagada_en, orden_items(nombre, cantidad, precio_unitario_centavos)",
    )
    .eq("negocio_id", negocio.id)
    .eq("estado", "pagada")
    .gte("pagada_en", desde)
    .order("pagada_en", { ascending: false })
    .limit(MAXIMO_ORDENES)
    .returns<FilaOrden[]>();

  const selector = <SelectorPeriodo periodo={periodo} />;

  if (error) {
    return (
      <>
        {selector}
        <p className="rounded-xl bg-red-100 p-4 text-sm text-red-800">
          No se pudieron cargar las ventas. Intenta de nuevo en un momento.
        </p>
      </>
    );
  }

  const ordenes = data ?? [];
  if (ordenes.length === 0) {
    return (
      <>
        {selector}
        <section className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center">
          <p className="text-lg font-semibold">
            {periodo === "hoy" ? "Todavía no hay ventas hoy" : "No hay ventas en los últimos 7 días"}
          </p>
          <p className="mt-1 text-sm text-neutral-600">
            Cuando cobres con QR y el cliente pague, aquí verás el resumen.
          </p>
          <Link
            href="/cobrar"
            className="mt-4 inline-block rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white"
          >
            Ir a cobrar
          </Link>
        </section>
      </>
    );
  }

  // ---- Cálculos (todo en centavos enteros) ----
  let total = 0;
  const porCanal = { mostrador: { total: 0, cobros: 0 }, mesero: { total: 0, cobros: 0 } };
  const porCobrador = new Map<string, { total: number; cobros: number }>();
  const porProducto = new Map<string, { cantidad: number; importe: number }>();

  for (const o of ordenes) {
    total += o.total_centavos;
    porCanal[o.canal].total += o.total_centavos;
    porCanal[o.canal].cobros += 1;

    const quien = o.cobrado_por?.trim() || "Sin nombre";
    const c = porCobrador.get(quien) ?? { total: 0, cobros: 0 };
    c.total += o.total_centavos;
    c.cobros += 1;
    porCobrador.set(quien, c);

    for (const it of o.orden_items) {
      const p = porProducto.get(it.nombre) ?? { cantidad: 0, importe: 0 };
      p.cantidad += it.cantidad;
      p.importe += it.cantidad * it.precio_unitario_centavos;
      porProducto.set(it.nombre, p);
    }
  }

  const cobradores = [...porCobrador.entries()].sort((a, b) => b[1].total - a[1].total);
  const topProductos = [...porProducto.entries()]
    .sort((a, b) => b[1].cantidad - a[1].cantidad || b[1].importe - a[1].importe)
    .slice(0, 5);
  const ultimos = ordenes.slice(0, 10);

  return (
    <>
      {selector}

      {/* Total del periodo */}
      <section className="rounded-2xl bg-emerald-600 p-5 text-white">
        <p className="text-sm opacity-90">{periodo === "hoy" ? "Ventas de hoy" : "Ventas de los últimos 7 días"}</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">{formatoPesos(total)}</p>
        <p className="mt-1 text-sm opacity-90">
          {ordenes.length} {ordenes.length === 1 ? "cobro pagado" : "cobros pagados"}
        </p>
        <p className="mt-3 rounded-lg bg-white/15 px-3 py-2 text-sm">
          Cobrado sin terminal bancaria: <strong className="tabular-nums">{formatoPesos(total)}</strong>
        </p>
        {ordenes.length === MAXIMO_ORDENES && (
          <p className="mt-2 text-xs opacity-80">Se muestran las {MAXIMO_ORDENES} ventas más recientes.</p>
        )}
      </section>

      {/* Por canal */}
      <Tarjeta titulo="Por canal">
        <div className="grid grid-cols-2 gap-3">
          {(["mostrador", "mesero"] as const).map((canal) => (
            <div key={canal} className="rounded-xl bg-neutral-50 p-3">
              <p className="text-sm capitalize text-neutral-600">{canal}</p>
              <p className="text-xl font-bold tabular-nums">{formatoPesos(porCanal[canal].total)}</p>
              <p className="text-xs text-neutral-500">
                {porCanal[canal].cobros} {porCanal[canal].cobros === 1 ? "cobro" : "cobros"}
              </p>
            </div>
          ))}
        </div>
      </Tarjeta>

      {/* Por quién cobró */}
      <Tarjeta titulo="Por quién cobró">
        <ul className="divide-y divide-neutral-100">
          {cobradores.map(([nombre, c]) => (
            <li key={nombre} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate">{nombre}</span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="font-semibold">{formatoPesos(c.total)}</span>
                <span className="block text-xs text-neutral-500">
                  {c.cobros} {c.cobros === 1 ? "cobro" : "cobros"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Tarjeta>

      {/* Productos más vendidos */}
      <Tarjeta titulo="Productos más vendidos">
        <ol className="divide-y divide-neutral-100">
          {topProductos.map(([nombre, p], i) => (
            <li key={nombre} className="flex items-center gap-3 py-2">
              <span className="w-5 shrink-0 text-center font-bold text-neutral-400">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{nombre}</span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="font-semibold">{p.cantidad} vendidos</span>
                <span className="block text-xs text-neutral-500">{formatoPesos(p.importe)}</span>
              </span>
            </li>
          ))}
        </ol>
      </Tarjeta>

      {/* Últimos cobros */}
      <Tarjeta titulo="Últimos cobros">
        <ul className="divide-y divide-neutral-100">
          {ultimos.map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold tabular-nums">{formatoPesos(o.total_centavos)}</p>
                <p className="truncate text-xs text-neutral-500">
                  {fechaHoraCortaCdmx(o.pagada_en)} · <span className="capitalize">{o.canal}</span>
                  {o.nota && <> · {o.nota}</>}
                </p>
              </div>
              <a
                href={`/ticket/${o.ticket_token}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium"
              >
                Ticket <span className="font-mono text-xs text-neutral-500">{o.folio}</span>
              </a>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </>
  );
}

function SelectorPeriodo({ periodo }: { periodo: Periodo }) {
  const opciones: { valor: Periodo; texto: string; href: string }[] = [
    { valor: "hoy", texto: "Hoy", href: "/panel" },
    { valor: "7d", texto: "Últimos 7 días", href: "/panel?periodo=7d" },
  ];
  return (
    <nav aria-label="Periodo" className="no-imprimir grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
      {opciones.map((o) => (
        <Link
          key={o.valor}
          href={o.href}
          aria-current={periodo === o.valor ? "page" : undefined}
          className={`rounded-lg py-2.5 text-center font-medium ${
            periodo === o.valor ? "bg-white shadow-sm" : "text-neutral-600"
          }`}
        >
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">{titulo}</h2>
      {children}
    </section>
  );
}
