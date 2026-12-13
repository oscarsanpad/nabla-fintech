// Ayuda para el buscador: compara textos ignorando mayúsculas y acentos.
// Ejemplo: normalizar("Café Americano") === "cafe americano".

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD") // separa la letra de su acento: "é" -> "e" + "´"
    .replace(/[̀-ͯ]/g, "") // borra los acentos sueltos
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

// ¿El nombre contiene lo que se buscó? Una búsqueda vacía coincide con todo.
export function coincide(nombre: string, busqueda: string): boolean {
  const b = normalizar(busqueda);
  return b === "" || normalizar(nombre).includes(b);
}
