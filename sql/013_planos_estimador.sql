-- ============================================================
-- Planos del Configurador AVCI (avci.es/configurador)
--
-- 1. Crea un almacén de archivos NUEVO y PRIVADO en Supabase Storage,
--    «planos-estimador», para los planos que suben los clientes (PDF o
--    imágenes, como mucho 15 MB cada uno). Nadie puede verlos desde
--    internet: solo el servidor de la web, que los adjunta al email que os
--    llega. También se pueden ver en Supabase > Storage.
-- 2. Permite apuntar las subidas de planos en el registro de uso del
--    configurador (estimador_consultas), para limitar cuántos sube cada
--    persona. Solo cambia la lista de tipos permitidos de esa tabla (que se
--    creó para el configurador); no toca datos ni el resto de tablas.
--
-- Se puede ejecutar más de una vez.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'planos-estimador', 'planos-estimador', false, 15728640,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do nothing;

alter table public.estimador_consultas drop constraint if exists estimador_consultas_tipo_check;
alter table public.estimador_consultas
  add constraint estimador_consultas_tipo_check check (tipo in ('ia', 'estimacion', 'plano'));

-- Comprobación: debe salir el almacén con public = false.
select id, public, file_size_limit from storage.buckets where id = 'planos-estimador';
