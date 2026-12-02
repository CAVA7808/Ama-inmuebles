-- AMA Inmuebles y Capital · Pólizas jurídicas (solicitudes y documentos)
-- Ejecutar completo en Supabase > SQL Editor. Se puede volver a correr sin errores.

create table if not exists public.policy_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'recibida'
    check (status in ('recibida', 'en_investigacion', 'aprobada', 'aprobada_condicion', 'rechazada', 'emitida', 'cancelada')),
  paquete text not null check (paquete in ('esencial', 'plus', 'total', 'comercial', 'industrial')),
  municipio text not null,
  direccion text not null,
  tipo_inmueble text not null,
  renta numeric not null check (renta > 0),
  moneda text not null default 'MXN' check (moneda in ('MXN', 'USD')),
  precio_estimado numeric,
  arrendador_nombre text not null,
  arrendador_telefono text not null,
  arrendador_email text,
  inquilino_tipo text not null check (inquilino_tipo in ('fisica', 'moral')),
  inquilino_nombre text not null,
  inquilino_telefono text,
  inquilino_email text,
  obligado_nombre text,
  obligado_telefono text,
  documentos text[] not null default '{}',   -- rutas dentro del bucket privado "polizas"
  comentarios text check (char_length(comentarios) <= 600),
  notas_ama text,                            -- solo las escribe el equipo AMA
  numero_poliza text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists policy_requests_status_idx on public.policy_requests (status, created_at desc);

alter table public.policy_requests enable row level security;

drop policy if exists "poliza: cliente crea la suya" on public.policy_requests;
create policy "poliza: cliente crea la suya" on public.policy_requests for insert to authenticated
  with check (owner_id = auth.uid() and status = 'recibida' and notas_ama is null and numero_poliza is null);
drop policy if exists "poliza: cliente ve las suyas, admin todas" on public.policy_requests;
create policy "poliza: cliente ve las suyas, admin todas" on public.policy_requests for select
  using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "poliza: solo admin modifica" on public.policy_requests;
create policy "poliza: solo admin modifica" on public.policy_requests for update using (public.is_admin());
drop policy if exists "poliza: solo admin borra" on public.policy_requests;
create policy "poliza: solo admin borra" on public.policy_requests for delete using (public.is_admin());

-- Documentos de identidad e ingresos: bucket PRIVADO (nunca públicos).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('polizas', 'polizas', false, 20971520, array['application/pdf','image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

drop policy if exists "polizas: subir a su carpeta" on storage.objects;
create policy "polizas: subir a su carpeta" on storage.objects for insert to authenticated
  with check (bucket_id = 'polizas' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "polizas: ver los suyos o admin" on storage.objects;
create policy "polizas: ver los suyos o admin" on storage.objects for select
  using (bucket_id = 'polizas' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "polizas: admin borra" on storage.objects;
create policy "polizas: admin borra" on storage.objects for delete using (bucket_id = 'polizas' and public.is_admin());
