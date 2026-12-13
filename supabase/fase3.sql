-- =====================================================================
-- Nabla Pay · Migración Fase 3: ticket digital y panel de ventas
-- Pegar COMPLETO en Supabase → SQL Editor → New query → Run.
-- Requiere haber corrido antes supabase/schema.sql (Fase 2).
-- Se puede ejecutar varias veces sin romper nada.
-- No borra tablas ni columnas y no modifica la función crear_orden.
-- =====================================================================

-- ---------------------------------------------------------------------
-- A. GENERADORES de los dos identificadores del ticket
-- ---------------------------------------------------------------------

-- ticket_token: CREDENCIAL de acceso al ticket (va en la URL).
-- 64 caracteres hexadecimales tomados de dos UUID aleatorios (~244 bits de azar):
-- imposible de adivinar. Nunca se muestra como "número de ticket".
create or replace function public.generar_ticket_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;

-- folio: referencia CORTA y legible para el cliente (6 caracteres).
-- Alfabeto sin O/0 ni I/1 para que no se confundan al leerlo o dictarlo.
-- NO es una credencial: nunca da acceso a nada.
-- Si por azar sale un folio repetido, vuelve a intentar.
create or replace function public.generar_folio()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alfabeto constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_folio text;
begin
  loop
    v_folio := '';
    for i in 1..6 loop
      v_folio := v_folio || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from public.ordenes o where o.folio = v_folio);
  end loop;
  return v_folio;
end;
$$;

revoke all on function public.generar_ticket_token() from public, anon;
revoke all on function public.generar_folio() from public, anon;
grant execute on function public.generar_ticket_token() to authenticated, service_role;
grant execute on function public.generar_folio() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- B. COLUMNAS NUEVAS en ordenes
--    Se agregan SIN valor por defecto (así Postgres no reescribe la tabla),
--    luego se rellenan las órdenes existentes y al final se pone el valor
--    por defecto y NOT NULL.
-- ---------------------------------------------------------------------
alter table public.ordenes add column if not exists ticket_token text;
alter table public.ordenes add column if not exists folio text;

-- Rellenar órdenes que ya existían (una por una, para que el generador de folios
-- vea los folios recién asignados y no repita).
do $$
declare
  r record;
begin
  for r in select id from public.ordenes where ticket_token is null or folio is null loop
    update public.ordenes
       set ticket_token = coalesce(ticket_token, public.generar_ticket_token()),
           folio        = coalesce(folio, public.generar_folio())
     where id = r.id;
  end loop;
end;
$$;

-- Desde ahora, cada orden nueva recibe ambos valores automáticamente
-- (también las que crea crear_orden, sin modificarla).
alter table public.ordenes alter column ticket_token set default public.generar_ticket_token();
alter table public.ordenes alter column folio        set default public.generar_folio();
alter table public.ordenes alter column ticket_token set not null;
alter table public.ordenes alter column folio        set not null;

-- ---------------------------------------------------------------------
-- C. RESTRICCIONES (unicidad y formato)
--    "ADD CONSTRAINT" no acepta IF NOT EXISTS, así que se revisa antes en un bloque DO.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint
                 where conname = 'ordenes_ticket_token_unico'
                   and conrelid = 'public.ordenes'::regclass) then
    alter table public.ordenes add constraint ordenes_ticket_token_unico unique (ticket_token);
  end if;

  if not exists (select 1 from pg_constraint
                 where conname = 'ordenes_folio_unico'
                   and conrelid = 'public.ordenes'::regclass) then
    alter table public.ordenes add constraint ordenes_folio_unico unique (folio);
  end if;

  if not exists (select 1 from pg_constraint
                 where conname = 'ordenes_ticket_token_formato'
                   and conrelid = 'public.ordenes'::regclass) then
    alter table public.ordenes add constraint ordenes_ticket_token_formato
      check (ticket_token ~ '^[0-9a-f]{64}$');
  end if;

  if not exists (select 1 from pg_constraint
                 where conname = 'ordenes_folio_formato'
                   and conrelid = 'public.ordenes'::regclass) then
    alter table public.ordenes add constraint ordenes_folio_formato
      check (folio ~ '^[2-9A-HJ-NP-Z]{6}$');
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- D. ÍNDICE para el panel de ventas (órdenes pagadas de un negocio por fecha)
-- ---------------------------------------------------------------------
create index if not exists ordenes_panel_idx
  on public.ordenes (negocio_id, estado, pagada_en desc);

-- ---------------------------------------------------------------------
-- E. TICKET PÚBLICO
--    Recibe el token y devuelve SOLO los datos del ticket, y SOLO si la orden
--    está pagada. Si no, devuelve null (la página muestra un 404 sin pistas).
--    Es SECURITY DEFINER: lee las tablas con permisos del dueño, pero los
--    visitantes anónimos NO obtienen acceso a la tabla ordenes; solo pueden
--    ejecutar esta función, que entrega un único ticket por token.
-- ---------------------------------------------------------------------
create or replace function public.ticket_publico(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'negocio',            n.nombre,
    'folio',              o.folio,
    'pagada_en',          o.pagada_en,
    'total_centavos',     o.total_centavos,
    'nota',               o.nota,
    'pey_transaction_id', o.pey_transaction_id,
    'items', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'nombre', i.nombre,
                 'cantidad', i.cantidad,
                 'precio_unitario_centavos', i.precio_unitario_centavos
               ) order by i.nombre)
      from public.orden_items i
      where i.orden_id = o.id
    ), '[]'::jsonb)
  )
  from public.ordenes o
  join public.negocios n on n.id = o.negocio_id
  where p_token ~ '^[0-9a-f]{64}$'
    and o.ticket_token = p_token
    and o.estado = 'pagada';
$$;

revoke all on function public.ticket_publico(text) from public;
grant execute on function public.ticket_publico(text) to anon, authenticated;
