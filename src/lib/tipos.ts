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
};

export type OrdenItem = {
  id: string;
  orden_id: string;
  producto_id: string | null;
  nombre: string;
  precio_unitario_centavos: number;
  cantidad: number;
};
