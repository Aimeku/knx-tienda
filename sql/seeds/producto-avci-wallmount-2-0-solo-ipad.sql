-- ============================================================
-- Wallmount 2.0: solo iPad (ocultar las variantes Samsung)
-- Ejecutar en el SQL Editor de Supabase, ANTES de volver a ejecutar
-- producto-avci-wallmount-2-0.sql (que deja el producto solo para iPad).
--
-- No borra nada: las 7 variantes Samsung pasan a un producto aparte,
-- oculto (activo = false). Para volver a mostrarlas, devolverlas al
-- producto AVCI-WALLMOUNT-2.0 y volver a poner su atributo «tablet».
-- Se puede volver a ejecutar.
-- ============================================================

insert into productos (
  categoria_id, sku, nombre, slug, descripcion_corta, marca, precio, stock, activo, orden
)
values (
  (select id from categorias where slug = 'soportes-tablet'),
  'AVCI-WALLMOUNT-2.0-SAMSUNG',
  'Wallmount 2.0 – Soporte de pared para tablet Samsung (oculto)',
  'avci-wallmount-2-0-samsung',
  'Variantes Samsung del Wallmount 2.0, ocultas. No se venden por ahora.',
  'AVCI',
  244,
  0,
  false,
  3000001
)
on conflict (sku) do nothing;

update producto_variantes
set producto_id = (select id from productos where sku = 'AVCI-WALLMOUNT-2.0-SAMSUNG')
where sku_variante in (
  'AVCI-WM2-201', 'AVCI-WM2-202', 'AVCI-WM2-301', 'AVCI-WM2-302',
  'AVCI-WM2-401', 'AVCI-WM2-402', 'AVCI-WM2-502'
);

-- Comprobación: el producto oculto con sus 7 variantes Samsung (activo = false).
select p.sku, p.activo, count(v.id) as variantes
from productos p
left join producto_variantes v on v.producto_id = p.id
where p.sku = 'AVCI-WALLMOUNT-2.0-SAMSUNG'
group by p.sku, p.activo;
