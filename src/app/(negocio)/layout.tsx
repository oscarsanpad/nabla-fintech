// Marco común de las pantallas del negocio (/cobrar, /catalogo, /panel).
// La paréntesis en "(negocio)" agrupa carpetas sin cambiar la URL.
import Link from "next/link";
import { LogoNabla } from "@/components/logo-nabla";
import { cerrarSesion } from "./acciones-sesion";

const ENLACES = [
  { href: "/cobrar", texto: "Cobrar" },
  { href: "/catalogo", texto: "Catálogo" },
  { href: "/panel", texto: "Panel" },
];

export default function NegocioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <nav className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-0.5 px-2 py-1.5 text-[15px]">
          <span className="mr-auto flex items-center gap-1.5 pl-1 font-bold whitespace-nowrap">
            <LogoNabla tamano={22} />
            <span>
              Nabla<span className="hidden min-[400px]:inline"> Pay</span>
            </span>
          </span>
          {ENLACES.map((e) => (
            <Link
              key={e.href}
              href={e.href}
              className="rounded-lg px-2.5 py-2.5 font-medium whitespace-nowrap hover:bg-neutral-100"
            >
              {e.texto}
            </Link>
          ))}
          <form action={cerrarSesion}>
            <button
              type="submit"
              className="rounded-lg px-2.5 py-2.5 whitespace-nowrap text-neutral-500 hover:bg-neutral-100"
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
