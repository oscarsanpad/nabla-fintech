"use client";
// Formulario de inicio de sesión (corre en el navegador).
// Usa la clave PUBLISHABLE de Supabase; la contraseña viaja directo a Supabase Auth.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

// Credenciales de la cuenta demo para el jurado. Son públicas a propósito
// (se muestran en pantalla), por eso usan el prefijo NEXT_PUBLIC_.
const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function iniciarSesion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCargando(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Correo o contraseña incorrectos."
          : error.message,
      );
      setCargando(false);
      return;
    }
    router.replace("/cobrar");
    router.refresh();
  }

  function rellenarDemo() {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  const hayDemo = DEMO_EMAIL !== "" && DEMO_PASSWORD !== "";

  return (
    <>
      <form onSubmit={iniciarSesion} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Correo
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-3 text-base"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Contraseña
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-3 text-base"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={cargando}
          className="rounded-xl bg-emerald-600 py-3 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {cargando ? "Entrando..." : "Entrar"}
        </button>
      </form>

      {hayDemo && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <h2 className="font-semibold">Cuenta de demostración</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-neutral-600">Correo</dt>
            <dd className="break-all font-mono">{DEMO_EMAIL}</dd>
            <dt className="text-neutral-600">Contraseña</dt>
            <dd className="break-all font-mono">{DEMO_PASSWORD}</dd>
          </dl>
          <button
            type="button"
            onClick={rellenarDemo}
            className="mt-3 w-full rounded-lg border border-amber-400 bg-white py-2 font-semibold hover:bg-amber-100"
          >
            Entrar como demo
          </button>
        </section>
      )}
    </>
  );
}
