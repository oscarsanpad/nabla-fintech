import Link from "next/link";
import { LogoNabla } from "@/components/logo-nabla";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <div className="flex flex-col items-center">
        <LogoNabla tamano={88} className="mb-3" />
        <h1 className="text-4xl font-bold">Nabla Pay</h1>
      </div>
      <p className="opacity-80">
        Cobros con QR CoDi para cafeterías, restaurantes y negocios con menú.
      </p>
      <Link
        href="/login"
        className="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
      >
        Entrar
      </Link>
      <p className="text-xs opacity-50">
        Proyecto independiente para el Hackatón México 2026. No es un producto oficial de
        pey ni de Banxico.
      </p>
    </main>
  );
}
