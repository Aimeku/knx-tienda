-- ============================================================
-- Estimador de presupuestos (avci.es/presupuesto)
--
-- Crea dos tablas NUEVAS (no toca ninguna de las que ya existen):
--   estimaciones         cada estimación que pide un cliente, con sus datos
--                        de contacto, lo que describió y el resultado.
--   estimador_consultas  registro de uso para limitar consultas por persona
--                        (solo guarda un resumen de la IP, no la IP).
--
-- Las dos quedan cerradas: Row Level Security activado y SIN políticas, así
-- que desde el navegador no se pueden leer ni escribir. Solo el servidor de
-- la web (con la clave de servicio) las usa. Se pueden ver en el Table Editor
-- de Supabase.
--
-- Se puede ejecutar más de una vez.
-- ============================================================

create table if not exists public.estimaciones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null,
  email text not null,
  telefono text not null,
  localidad text,
  descripcion text,                     -- lo que escribió el cliente (si usó la IA)
  usado_ia boolean not null default false,
  datos jsonb not null,                 -- datos del proyecto usados en el cálculo
  resultado jsonb not null,             -- cantidades, partidas e importes
  importe_min numeric,                  -- estimación sin IVA
  importe_max numeric,
  mostrada boolean not null default true, -- false si faltaban precios y no se le enseñó cifra
  estado text not null default 'nueva'  -- para el seguimiento comercial
);
create index if not exists estimaciones_created_at_idx on public.estimaciones (created_at desc);
alter table public.estimaciones enable row level security;

create table if not exists public.estimador_consultas (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  ip_hash text not null,
  tipo text not null check (tipo in ('ia', 'estimacion'))
);
create index if not exists estimador_consultas_idx on public.estimador_consultas (tipo, created_at);
create index if not exists estimador_consultas_ip_idx on public.estimador_consultas (ip_hash, created_at);
alter table public.estimador_consultas enable row level security;

-- Comprobación: deben salir las dos tablas con RLS activado (true).
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('estimaciones', 'estimador_consultas');
