// Forma de los datos de la base (ver supabase/schema.sql).

export type Producto = {
  id: string;
  negocio_id: string;
  nombre: string;
  precio_centavos: number;
  activo: boolean;
};

export type Canal = "mostrador" | "mesero";
export type EstadoOrden = "pendiente" | "pagada" | "expirada";

export type Orden = {
  id: string;
  negocio_id: string;
  canal: Canal;
  nota: string | null;
  cobrado_por: string | null;
  total_centavos: number;
  estado: EstadoOrden;
  qr_id: string | null;
  qr_string: string | null;
  expira_en: string | null;
  pey_transaction_id: string | null;
  creada_en: string;
  pagada_en: string | null;
  /** Credencial de acceso al ticket público (va en la URL). Fase 3. */
  ticket_token: string;
  /** Referencia corta y legible para el cliente. NO da acceso. Fase 3. */
  folio: string;
};

/** Datos que devuelve la función ticket_publico (solo órdenes pagadas). */
export type TicketPublico = {
  negocio: string;
  folio: string;
  pagada_en: string | null;
  total_centavos: number;
  nota: string | null;
  pey_transaction_id: string | null;
  items: { nombre: string; cantidad: number; precio_unitario_centavos: number }[];
};

export type OrdenItem = {
  id: string;
  orden_id: string;
  producto_id: string | null;
  nombre: string;
  precio_unitario_centavos: number;
  cantidad: number;
};
