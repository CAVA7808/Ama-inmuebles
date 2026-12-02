-- AMA Inmuebles y Capital · esquema de base de datos (Supabase / PostgreSQL)
-- Ejecutar completo en Supabase > SQL Editor. Se puede volver a correr sin errores.

-- ---------- Perfiles y roles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  phone text,
  role text not null default 'cliente' check (role in ('cliente', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Propiedades ----------
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'en_revision' check (status in ('en_revision', 'publicada', 'rechazada')),
  operacion text not null check (operacion in ('venta', 'renta')),
  giro text not null check (giro in ('industrial', 'comercial', 'residencial')),
  tipo text not null,
  municipio text not null,
  direccion text not null,
  precio numeric,
  moneda text not null default 'MXN' check (moneda in ('MXN', 'USD')),
  terreno_m2 numeric,
  construccion_m2 numeric,
  altura_m numeric,
  kva numeric,
  andenes int,
  carga_ton_m2 numeric,
  recamaras int,
  banos numeric,
  estacionamientos int,
  descripcion text,
  fotos text[] not null default '{}',   -- rutas dentro del bucket "media"
  video text,                            -- ruta dentro del bucket "media"
  sesion text check (sesion in ('fotos', 'fotos_video', 'fotos_video_dron')),
  created_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists properties_status_idx on public.properties (status, published_at desc);

-- Datos de contacto del propietario: tabla aparte para que nunca sean públicos.
create table if not exists public.property_contacts (
  property_id uuid primary key references public.properties on delete cascade,
  nombre text not null,
  telefono text not null,
  email text
);

-- Interesados ("Me interesa")
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 120),
  telefono text not null check (char_length(telefono) between 7 and 30),
  mensaje text check (char_length(mensaje) <= 400),
  created_at timestamptz not null default now()
);

-- ---------- Reglas de acceso (RLS) ----------
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.property_contacts enable row level security;
alter table public.leads enable row level security;

drop policy if exists "perfil propio o admin" on public.profiles;
create policy "perfil propio o admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "editar perfil propio" on public.profiles;
create policy "editar perfil propio" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "ver publicadas, propias o admin" on public.properties;
create policy "ver publicadas, propias o admin" on public.properties for select
  using (status = 'publicada' or owner_id = auth.uid() or public.is_admin());
drop policy if exists "propietario envía a revisión" on public.properties;
create policy "propietario envía a revisión" on public.properties for insert to authenticated
  with check (owner_id = auth.uid() and status = 'en_revision' and published_at is null);
drop policy if exists "solo admin modifica" on public.properties;
create policy "solo admin modifica" on public.properties for update using (public.is_admin());
drop policy if exists "solo admin borra" on public.properties;
create policy "solo admin borra" on public.properties for delete using (public.is_admin());

drop policy if exists "contacto: propietario crea" on public.property_contacts;
create policy "contacto: propietario crea" on public.property_contacts for insert to authenticated
  with check (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()));
drop policy if exists "contacto: propietario o admin lee" on public.property_contacts;
create policy "contacto: propietario o admin lee" on public.property_contacts for select
  using (public.is_admin() or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()));

drop policy if exists "cualquiera deja sus datos en una publicada" on public.leads;
create policy "cualquiera deja sus datos en una publicada" on public.leads for insert to anon, authenticated
  with check (exists (select 1 from public.properties p where p.id = property_id and p.status = 'publicada'));
drop policy if exists "solo admin ve interesados" on public.leads;
create policy "solo admin ve interesados" on public.leads for select using (public.is_admin());

-- ---------- Archivos (fotos y videos) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/quicktime'])
on conflict (id) do nothing;

drop policy if exists "subir a su carpeta" on storage.objects;
create policy "subir a su carpeta" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "admin borra archivos" on storage.objects;
create policy "admin borra archivos" on storage.objects for delete using (bucket_id = 'media' and public.is_admin());

-- ---------- Primer administrador ----------
-- Después de crear tu cuenta en la app, ejecuta (con tu correo):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'TU_CORREO');

-- ==================== Pólizas jurídicas (igual que migrations/002_polizas.sql) ====================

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
