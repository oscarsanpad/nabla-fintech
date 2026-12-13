// Símbolo nabla (∇) de Nabla Pay. Siempre cuadrado: un solo "tamano" en px
// se usa para el ancho y el alto, así nunca se deforma.
// Es decorativo (alt=""), porque siempre va junto al texto "Nabla Pay".
import Image from "next/image";

export function LogoNabla({ tamano, className = "" }: { tamano: number; className?: string }) {
  return (
    <Image
      src="/logo-nabla.svg"
      alt=""
      aria-hidden="true"
      width={tamano}
      height={tamano}
      className={`shrink-0 ${className}`}
      style={{ width: tamano, height: tamano }}
    />
  );
}
