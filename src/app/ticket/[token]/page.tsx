// /ticket/[token] — ticket digital PÚBLICO para el cliente.
// Se arma en el servidor llamando a la función ticket_publico(token) de la base,
// con la clave publishable (sin la clave secreta). Si el token no existe o la
// orden no está pagada, responde un 404 normal, sin pistas.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LogoNabla } from "@/components/logo-nabla";
import { createSupabasePublicClient } from "@/lib/supabase/publico";
import { formatoPesos } from "@/lib/dinero";
import type { TicketPublico } from "@/lib/tipos";
import { AccionesTicket } from "./acciones-ticket";

// La página lee el token sin <Suspense>; "instant = false" le indica a Next.js 16
// que está bien que espere los datos. Nota: con Cache Components el código HTTP
// de "no encontrado" sale como 200 (ver docs/limitaciones-conocidas.md); la página
// mostrada es la misma exista o no el token y lleva "noindex".
export const instant = false;

export const metadata: Metadata = {
  title: "Ticket · Nabla Pay",
  // No aparecer en buscadores.
  robots: { index: false, follow: false, nocache: true },
  // No enviar la URL (con el token) a otros sitios al hacer clic en un enlace.
  referrer: "no-referrer",
};

const TOKEN = /^[0-9a-f]{64}$/;

export default async function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!TOKEN.test(token)) notFound();

  // Next.js 16: marca que la consulta depende de cada visita, para que no la
  // intente durante el pre-renderizado (ahí cancela las consultas de red).
  await connection();
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("ticket_publico", { p_token: token });
  if (error) {
    console.error("[ticket] error consultando ticket_publico", {
      code: error.code,
      message: error.message,
    });
    throw new Error("No se pudo cargar el ticket.");
  }
  if (!data) notFound();

  const t = data as TicketPublico;
  const fecha = t.pagada_en
    ? new Date(t.pagada_en).toLocaleString("es-MX", {
        timeZone: "America/Mexico_City",
        dateStyle: "long",
        timeStyle: "short",
      })
    : "";

  return (
    <main className="ticket-pagina mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6">
      <article className="ticket rounded-2xl border border-neutral-200 bg-white p-6 text-black shadow-sm">
        <header className="border-b border-dashed border-neutral-300 pb-4 text-center">
          <h1 className="text-2xl font-bold break-words">{t.negocio}</h1>
          <p className="mt-1 text-sm text-neutral-600">Comprobante de pago</p>
        </header>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 py-4 text-sm">
          <dt className="text-neutral-600">Folio</dt>
          <dd className="text-right font-mono text-base font-semibold tracking-widest">{t.folio}</dd>
          <dt className="text-neutral-600">Fecha</dt>
          <dd className="text-right">{fecha}</dd>
          {t.nota && (
            <>
              <dt className="text-neutral-600">Nota</dt>
              <dd className="text-right break-words">{t.nota}</dd>
            </>
          )}
        </dl>

        <table className="w-full border-t border-dashed border-neutral-300 text-sm">
          <thead>
            <tr className="text-left text-neutral-600">
              <th className="pt-3 pb-1 font-normal">Producto</th>
              <th className="pt-3 pb-1 text-right font-normal">Importe</th>
            </tr>
          </thead>
          <tbody>
            {t.items.map((it, i) => (
              <tr key={i} className="align-top">
                <td className="py-1 pr-2">
                  <span className="break-words">{it.nombre}</span>
                  <span className="block text-xs text-neutral-500">
                    {it.cantidad} × {formatoPesos(it.precio_unitario_centavos)}
                  </span>
                </td>
                <td className="py-1 text-right tabular-nums">
                  {formatoPesos(it.cantidad * it.precio_unitario_centavos)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-neutral-300 pt-3">
          <span className="font-semibold">Total</span>
          <span className="text-2xl font-bold tabular-nums">{formatoPesos(t.total_centavos)}</span>
        </div>

        <footer className="mt-4 border-t border-dashed border-neutral-300 pt-3 text-xs text-neutral-600">
          <p>Pagado con CoDi.</p>
          {t.pey_transaction_id && (
            <p className="mt-1 break-all">
              ID de transacción: <span className="font-mono">{t.pey_transaction_id}</span>
            </p>
          )}
          <p className="mt-2 flex items-center gap-1 text-neutral-400">
            <LogoNabla tamano={12} className="opacity-60" />
            Generado con Nabla Pay
          </p>
        </footer>
      </article>

      <AccionesTicket />
    </main>
  );
}
