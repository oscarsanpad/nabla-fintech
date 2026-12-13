"use client";
// Campo de búsqueda reutilizable (Cobrar y Catálogo). Solo filtra lo que ya
// está cargado en la pantalla: no va al servidor.
import { useRef } from "react";

export function Buscador({
  valor,
  alCambiar,
  etiqueta = "Buscar producto",
}: {
  valor: string;
  alCambiar: (v: string) => void;
  etiqueta?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </span>
      <input
        ref={ref}
        type="search"
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        aria-label={etiqueta}
        placeholder={`${etiqueta}…`}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-12 pl-10 text-base [&::-webkit-search-cancel-button]:hidden"
      />
      {valor && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          onClick={() => {
            alCambiar("");
            ref.current?.focus();
          }}
          className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-lg text-neutral-500 hover:bg-neutral-100"
        >
          ✕
        </button>
      )}
    </div>
  );
}
