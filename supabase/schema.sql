-- =====================================================================
-- Nabla Pay · Esquema de base de datos (Fase 2)
-- Pegar COMPLETO en Supabase → SQL Editor → New query → Run.
-- Se puede volver a ejecutar sin romper nada (usa "if not exists" / "or replace").
-- Todos los importes se guardan en CENTAVOS ENTEROS (ej. $45.00 = 4500).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------

-- Un negocio por cada usuario de Supabase Auth.
create table if not exists public.negocios (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null unique references auth.users (id) on delete cascade,
  nombre     text not null default 'Mi negocio'
             check (char_length(btrim(nombre)) between 1 and 80),
  creado_en  timestamptz not null default now()
);

create table if not exists public.productos (
  id               uuid primary key default gen_random_uuid(),
  negocio_id       uuid not null references public.negocios (id) on delete cascade,
  nombre           text not null check (char_length(btrim(nombre)) between 1 and 80),
  -- Mínimo 1 centavo ($0.01), máximo $1,000,000.00
  precio_centavos  integer not null check (precio_centavos between 1 and 100000000),
  activo           boolean not null default true,
  creado_en        timestamptz not null default now()
);
create index if not exists productos_negocio_idx on public.productos (negocio_id);

create table if not exists public.ordenes (
  id                  uuid primary key default gen_random_uuid(),
  negocio_id          uuid not null references public.negocios (id) on delete cascade,
  canal               text not null check (canal in ('mostrador', 'mesero')),
  nota                text check (nota is null or char_length(nota) <= 100),
  cobrado_por         text check (cobrado_por is null or char_length(cobrado_por) <= 60),
  total_centavos      integer not null check (total_centavos > 0),
  estado              text not null default 'pendiente'
                      check (estado in ('pendiente', 'pagada', 'expirada')),
  qr_id               text unique,          -- "id" (IDC) que devuelve pey en POST /codi/qr
  qr_string           text,                 -- contenido del QR, para volver a dibujarlo
  expira_en           timestamptz,          -- cuándo vence el QR
  pey_transaction_id  text,                 -- "transactionId" del webhook de pago
  creada_en           timestamptz not null default now(),
  pagada_en           timestamptz
);
create index if not exists ordenes_negocio_idx on public.ordenes (negocio_id, creada_en desc);
create index if not exists ordenes_pendientes_idx on public.ordenes (estado) where estado = 'pendiente';

create table if not exists public.orden_items (
  id                         uuid primary key default gen_random_uuid(),
  orden_id                   uuid not null references public.ordenes (id) on delete cascade,
  producto_id                uuid references public.productos (id) on delete set null,
  -- Copias al momento de la venta (si luego cambia el precio, la orden no cambia)
  nombre                     text not null,
  precio_unitario_centavos   integer not null check (precio_unitario_centavos > 0),
  cantidad                   integer not null check (cantidad between 1 and 999)
);
create index if not exists orden_items_orden_idx on public.orden_items (orden_id);

-- ---------------------------------------------------------------------
-- 2. SEGURIDAD (RLS): cada negocio solo ve y modifica lo suyo
-- ---------------------------------------------------------------------
alter table public.negocios    enable row level security;
alter table public.productos   enable row level security;
alter table public.ordenes     enable row level security;
alter table public.orden_items enable row level security;

-- Los visitantes sin sesión (rol "anon") no tocan ninguna tabla.
revoke all on public.negocios, public.productos, public.ordenes, public.orden_items from anon;

-- Usuarios con sesión (rol "authenticated"): solo lo mínimo necesario.
--   negocios:    ver y renombrar el suyo (se crea solo, ver trigger abajo)
--   productos:   ver, crear y editar (desactivar = editar "activo"; no se borran)
--   ordenes:     SOLO ver. Se crean con la función crear_orden() y solo el
--                servidor (clave secret) puede marcarlas pagadas/expiradas.
--   orden_items: SOLO ver.
revoke all on public.negocios, public.productos, public.ordenes, public.orden_items from authenticated;
grant select, update (nombre)                         on public.negocios    to authenticated;
grant select, insert (negocio_id, nombre, precio_centavos, activo),
      update (nombre, precio_centavos, activo)        on public.productos   to authenticated;
grant select                                          on public.ordenes     to authenticated;
grant select                                          on public.orden_items to authenticated;

-- El servidor (clave secret = rol service_role) ignora RLS y necesita acceso completo
-- para el webhook de pago y para guardar el QR en la orden.
grant all on public.negocios, public.productos, public.ordenes, public.orden_items to service_role;

drop policy if exists "negocio: ver el propio" on public.negocios;
create policy "negocio: ver el propio" on public.negocios
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "negocio: editar el propio" on public.negocios;
create policy "negocio: editar el propio" on public.negocios
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "productos: ver los propios" on public.productos;
create policy "productos: ver los propios" on public.productos
  for select to authenticated
  using (negocio_id in (select id from public.negocios where owner_id = (select auth.uid())));

drop policy if exists "productos: crear en el propio negocio" on public.productos;
create policy "productos: crear en el propio negocio" on public.productos
  for insert to authenticated
  with check (negocio_id in (select id from public.negocios where owner_id = (select auth.uid())));

drop policy if exists "productos: editar los propios" on public.productos;
create policy "productos: editar los propios" on public.productos
  for update to authenticated
  using (negocio_id in (select id from public.negocios where owner_id = (select auth.uid())))
  with check (negocio_id in (select id from public.negocios where owner_id = (select auth.uid())));

drop policy if exists "ordenes: ver las propias" on public.ordenes;
create policy "ordenes: ver las propias" on public.ordenes
  for select to authenticated
  using (negocio_id in (select id from public.negocios where owner_id = (select auth.uid())));

drop policy if exists "orden_items: ver los propios" on public.orden_items;
create policy "orden_items: ver los propios" on public.orden_items
  for select to authenticated
  using (orden_id in (
    select o.id from public.ordenes o
    join public.negocios n on n.id = o.negocio_id
    where n.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------
-- 3. CREAR EL NEGOCIO AUTOMÁTICAMENTE AL CREAR UN USUARIO
-- ---------------------------------------------------------------------
create or replace function public.crear_negocio_para_usuario_nuevo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.negocios (owner_id, nombre)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nombre_negocio'), ''), 'Mi negocio')
  )
  on conflict (owner_id) do nothing;
  return new;
end;
$$;

drop trigger if exists al_crear_usuario_crear_negocio on auth.users;
create trigger al_crear_usuario_crear_negocio
  after insert on auth.users
  for each row execute function public.crear_negocio_para_usuario_nuevo();

-- Usuarios que ya existían antes de este script también reciben su negocio.
insert into public.negocios (owner_id)
select id from auth.users
on conflict (owner_id) do nothing;

-- ---------------------------------------------------------------------
-- 4. CREAR UNA ORDEN (la llama el servidor con la sesión del usuario)
--    Recibe solo productos y cantidades; los PRECIOS se leen de la tabla.
--    Todo ocurre en una transacción: o se guarda la orden completa o nada.
--    p_items: [{"producto_id": "uuid", "cantidad": 2}, ...]
-- ---------------------------------------------------------------------
create or replace function public.crear_orden(
  p_canal        text,
  p_nota         text,
  p_cobrado_por  text,
  p_items        jsonb
)
returns table (orden_id uuid, total_centavos integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_negocio_id  uuid;
  v_orden_id    uuid;
  v_total       bigint;
  v_pedidos     integer;
  v_encontrados integer;
  v_malas       integer;
begin
  select n.id into v_negocio_id from public.negocios n where n.owner_id = auth.uid();
  if v_negocio_id is null then
    raise exception 'No hay un negocio para este usuario';
  end if;

  if p_canal is null or p_canal not in ('mostrador', 'mesero') then
    raise exception 'Canal inválido';
  end if;

  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 100 then
    raise exception 'La orden debe tener entre 1 y 100 renglones';
  end if;

  -- Cantidades válidas: enteros de 1 a 999 en cada renglón
  select count(*) into v_malas
  from jsonb_array_elements(p_items) e
  where jsonb_typeof(e -> 'cantidad') <> 'number'
     or (e ->> 'cantidad')::numeric <> trunc((e ->> 'cantidad')::numeric)
     or (e ->> 'cantidad')::numeric not between 1 and 999;
  if v_malas > 0 then
    raise exception 'Cantidad inválida';
  end if;

  -- Pedido agrupado por producto (si un producto viene repetido, se suman cantidades)
  -- y unido con los precios REALES de la tabla productos.
  with pedido as (
    select (e ->> 'producto_id')::uuid as producto_id,
           sum((e ->> 'cantidad')::integer) as cantidad
    from jsonb_array_elements(p_items) e
    group by 1
  )
  select (select count(*) from pedido),
         count(p.id),
         sum(p.precio_centavos::bigint * x.cantidad)
    into v_pedidos, v_encontrados, v_total
  from pedido x
  left join public.productos p
    on p.id = x.producto_id and p.negocio_id = v_negocio_id and p.activo;

  if v_encontrados <> v_pedidos then
    raise exception 'Algún producto no existe o está desactivado';
  end if;

  if v_total > 100000000 then
    raise exception 'El total excede el máximo permitido';
  end if;

  insert into public.ordenes (negocio_id, canal, nota, cobrado_por, total_centavos)
  values (
    v_negocio_id,
    p_canal,
    nullif(btrim(p_nota), ''),
    nullif(btrim(p_cobrado_por), ''),
    v_total::integer
  )
  returning id into v_orden_id;

  insert into public.orden_items (orden_id, producto_id, nombre, precio_unitario_centavos, cantidad)
  select v_orden_id, p.id, p.nombre, p.precio_centavos, x.cantidad
  from (
    select (e ->> 'producto_id')::uuid as producto_id,
           sum((e ->> 'cantidad')::integer) as cantidad
    from jsonb_array_elements(p_items) e
    group by 1
  ) x
  join public.productos p on p.id = x.producto_id and p.negocio_id = v_negocio_id;

  return query select v_orden_id, v_total::integer;
end;
$$;

revoke all on function public.crear_orden(text, text, text, jsonb) from public, anon;
grant execute on function public.crear_orden(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 5. MARCAR COMO EXPIRADAS las órdenes pendientes cuyo QR ya venció.
--    Solo la puede llamar el servidor (clave secret = rol service_role).
-- ---------------------------------------------------------------------
create or replace function public.expirar_ordenes_vencidas()
returns integer
language sql
security definer
set search_path = ''
as $$
  with actualizadas as (
    update public.ordenes
       set estado = 'expirada'
     where estado = 'pendiente'
       and coalesce(expira_en, creada_en + interval '10 minutes') < now()
    returning 1
  )
  select count(*)::integer from actualizadas;
$$;

revoke all on function public.expirar_ordenes_vencidas() from public, anon, authenticated;
grant execute on function public.expirar_ordenes_vencidas() to service_role;
