"use client";
// Pantalla del catálogo (corre en el navegador). Las acciones de guardar
// corren en el servidor (ver acciones.ts).
import { useState, useTransition } from "react";
import { coincide } from "@/lib/busqueda";
import { centavosATexto, formatoPesos, pesosTextoACentavos } from "@/lib/dinero";
import type { Producto } from "@/lib/tipos";
import { Buscador } from "../buscador";
import { cambiarActivo, crearProducto, editarProducto } from "./acciones";

function ordenar(lista: Producto[]) {
  return [...lista].sort(
    (a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, "es"),
  );
}

export function CatalogoCliente({
  negocioNombre,
  productosIniciales,
}: {
  negocioNombre: string;
  productosIniciales: Producto[];
}) {
  const [productos, setProductos] = useState(() => ordenar(productosIniciales));
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  // El producto que se está editando nunca se esconde, para no perder lo escrito.
  const visibles = productos.filter((p) => p.id === editandoId || coincide(p.nombre, busqueda));
  const filtrando = busqueda.trim() !== "";

  function reemplazar(p: Producto) {
    setProductos((lista) => ordenar([...lista.filter((x) => x.id !== p.id), p]));
  }

  return (
    <main className="flex flex-col gap-5 px-4 py-5 pb-16">
      <header>
        <h1 className="text-2xl font-bold">Catálogo</h1>
        <p className="text-sm text-neutral-600">{negocioNombre}</p>
      </header>

      <FormularioProducto
        titulo="Nuevo producto"
        textoBoton="Agregar"
        alGuardar={async (nombre, precio) => {
          const r = await crearProducto(nombre, precio);
          if (r.ok) reemplazar(r.producto);
          return r;
        }}
        limpiarAlGuardar
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Productos ({filtrando ? `${visibles.length} de ${productos.length}` : productos.length})
        </h2>
        {productos.length > 0 && <Buscador valor={busqueda} alCambiar={setBusqueda} />}
        {productos.length === 0 && (
          <p className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
            Aún no hay productos. Agrega el primero arriba.
          </p>
        )}
        {productos.length > 0 && visibles.length === 0 && (
          <p className="py-6 text-center text-sm text-neutral-500">
            No hay productos que coincidan con “{busqueda.trim()}”.
          </p>
        )}
        {visibles.map((p) =>
          editandoId === p.id ? (
            <FormularioProducto
              key={p.id}
              titulo={`Editar “${p.nombre}”`}
              textoBoton="Guardar"
              nombreInicial={p.nombre}
              precioInicial={centavosATexto(p.precio_centavos)}
              alGuardar={async (nombre, precio) => {
                const r = await editarProducto(p.id, nombre, precio);
                if (r.ok) {
                  reemplazar(r.producto);
                  setEditandoId(null);
                }
                return r;
              }}
              alCancelar={() => setEditandoId(null)}
            />
          ) : (
            <FilaProducto
              key={p.id}
              producto={p}
              alEditar={() => setEditandoId(p.id)}
              alCambiar={reemplazar}
            />
          ),
        )}
      </section>
    </main>
  );
}

function FilaProducto({
  producto,
  alEditar,
  alCambiar,
}: {
  producto: Producto;
  alEditar: () => void;
  alCambiar: (p: Producto) => void;
}) {
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border p-3 ${
        producto.activo ? "border-neutral-200 bg-white" : "border-neutral-200 bg-neutral-100 text-neutral-500"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{producto.nombre}</p>
          <p className="text-sm">
            {formatoPesos(producto.precio_centavos)}
            {!producto.activo && <span className="ml-2 text-xs uppercase">· desactivado</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={alEditar}
          className="rounded-lg border border-neutral-300 px-3 py-2.5 text-sm font-medium hover:bg-neutral-50"
        >
          Editar
        </button>
        <button
          type="button"
          disabled={pendiente}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const r = await cambiarActivo(producto.id, !producto.activo);
              if (r.ok) alCambiar(r.producto);
              else setError(r.error);
            })
          }
          className={`rounded-lg px-3 py-2.5 text-sm font-medium disabled:opacity-60 ${
            producto.activo
              ? "border border-red-200 text-red-700 hover:bg-red-50"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
        >
          {producto.activo ? "Desactivar" : "Activar"}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function FormularioProducto({
  titulo,
  textoBoton,
  nombreInicial = "",
  precioInicial = "",
  alGuardar,
  alCancelar,
  limpiarAlGuardar = false,
}: {
  titulo: string;
  textoBoton: string;
  nombreInicial?: string;
  precioInicial?: string;
  alGuardar: (nombre: string, precio: string) => Promise<{ ok: boolean; error?: string }>;
  alCancelar?: () => void;
  limpiarAlGuardar?: boolean;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [precio, setPrecio] = useState(precioInicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const centavos = pesosTextoACentavos(precio);

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!nombre.trim()) return setError("Escribe el nombre.");
    if (centavos === null || centavos < 1) {
      return setError("Precio inválido. Ejemplos: 45, 45.50, 0.05 (mínimo $0.01).");
    }
    startTransition(async () => {
      const r = await alGuardar(nombre, precio);
      if (!r.ok) return setError(r.error ?? "No se pudo guardar.");
      if (limpiarAlGuardar) {
        setNombre("");
        setPrecio("");
      }
    });
  }

  return (
    <form
      onSubmit={enviar}
      className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3"
    >
      <h2 className="font-semibold">{titulo}</h2>
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          Nombre
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            placeholder="Café americano"
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base"
          />
        </label>
        <label className="flex w-32 flex-col gap-1 text-sm">
          Precio ($)
          <input
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
            inputMode="decimal"
            placeholder="45.00"
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base"
          />
        </label>
      </div>
      {precio && centavos !== null && centavos >= 1 && (
        <p className="text-xs text-neutral-600">Se guardará como {formatoPesos(centavos)}</p>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pendiente}
          className="flex-1 rounded-lg bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pendiente ? "Guardando…" : textoBoton}
        </button>
        {alCancelar && (
          <button
            type="button"
            onClick={alCancelar}
            className="rounded-lg border border-neutral-300 bg-white px-4 py-3"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
