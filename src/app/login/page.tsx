import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión · Nabla Pay" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-bold">Nabla Pay</h1>
        <p className="mt-1 text-sm text-neutral-600">Inicia sesión con la cuenta de tu negocio</p>
      </header>
      <LoginForm />
    </main>
  );
}
