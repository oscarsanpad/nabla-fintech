// Marco común de las pantallas del negocio (/cobrar, /catalogo).
// La paréntesis en "(negocio)" agrupa carpetas sin cambiar la URL.
import Link from "next/link";
import { cerrarSesion } from "./acciones-sesion";

export default function NegocioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <nav className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-1 px-3 py-2 text-sm">
          <span className="mr-auto font-bold">Nabla Pay</span>
          <Link href="/cobrar" className="rounded-lg px-3 py-2 font-medium hover:bg-neutral-100">
            Cobrar
          </Link>
          <Link href="/catalogo" className="rounded-lg px-3 py-2 font-medium hover:bg-neutral-100">
            Catálogo
          </Link>
          <form action={cerrarSesion}>
            <button
              type="submit"
              className="rounded-lg px-3 py-2 text-neutral-500 hover:bg-neutral-100"
            >
              Salir
            </button>
          </form>
        </div>
      </nav>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">{children}</div>
    </div>
  );
}
