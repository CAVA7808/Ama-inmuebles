-- AMA Inmuebles y Capital · Canal EasyBroker (portales: Inmuebles24, Lamudi, Vivanuncios, etc.)
-- Ejecutar completo en Supabase > SQL Editor. Se puede volver a correr sin errores.

-- Código postal (opcional) para que EasyBroker reconozca la colonia. Lo llena el propietario.
alter table public.properties add column if not exists codigo_postal text
  check (codigo_postal is null or codigo_postal ~ '^\d{5}$');

-- Estado de la sincronización. Solo la función "easybroker" (llave de servicio) escribe aquí.
alter table public.properties add column if not exists eb_id text;            -- ID público en EasyBroker (EB-XXXX)
alter table public.properties add column if not exists eb_estado text;        -- published / not_published / error
alter table public.properties add column if not exists eb_error text;         -- último error legible
alter table public.properties add column if not exists eb_sync_at timestamptz;

-- El propietario no puede escribir los campos eb_* al enviar su propiedad.
drop policy if exists "propietario envía a revisión" on public.properties;
create policy "propietario envía a revisión" on public.properties for insert to authenticated
  with check (owner_id = auth.uid() and status = 'en_revision' and published_at is null
              and eb_id is null and eb_estado is null and eb_error is null and eb_sync_at is null);
