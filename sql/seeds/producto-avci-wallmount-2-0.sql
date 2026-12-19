-- ============================================================
-- Seed: AVCI Wallmount 2.0 (soporte de pared para iPad)
-- Ejecutar en el SQL Editor de Supabase.
--
-- Un producto para iPad 10,9″ / 11″ con 3 variantes (blanco, negro y gris
-- antracita), todas al mismo precio: 244 € + IVA (en Supabase va sin IVA).
-- Solo iPad: las otras variantes se ocultaron con
-- producto-avci-wallmount-2-0-solo-ipad.sql.
-- Sale en Tienda > Smart Home > Accesorios > Soportes de pared para tablet.
-- No borra nada. Se puede volver a ejecutar: no toca precio, stock ni
-- activo del producto si ya existe.
-- ============================================================

insert into categorias (nombre, slug, orden)
values ('Soportes de pared para tablet', 'soportes-tablet', 130)
on conflict (slug) do nothing;

insert into productos (
  categoria_id, sku, nombre, slug, descripcion_corta, descripcion_larga,
  marca, precio, stock, activo, orden, imagen_principal,
  especificaciones, info_adicional, documentos
)
values (
  (select id from categorias where slug = 'soportes-tablet'),
  'AVCI-WALLMOUNT-2.0',
  'Wallmount 2.0 – Soporte de pared para iPad',
  'avci-wallmount-2-0-soporte-pared-tablet',
  'Soporte de pared fino para iPad 10,9″ y 11″, en aluminio mecanizado con pintura en polvo. Fijación magnética con tornillo de seguridad y cable de carga oculto en el soporte (cable USB-C incluido).',
  E'Wallmount 2.0 es un soporte de pared fino y elegante para iPad, fabricado en aluminio mecanizado con precisión y acabado en pintura en polvo blanca, negra o gris antracita. Deja el iPad fijo en la pared como panel de control de la vivienda.\n\nEl iPad queda sujeto con un cierre magnético y un tornillo de seguridad, y el cable de carga va oculto dentro del soporte. Se puede montar en vertical o en horizontal, y se fija a la pared con cuatro tornillos sobre una caja de empotrar.\n\nIncluye cable de carga USB-C a USB-C. Accesorios opcionales: unidad de rotación, toma USB empotrada o adaptador PoE para alimentar el iPad.',
  'AVCI',
  244,
  0,
  true,
  3000000,
  '/productos/avci/wallmount-2-0-800.webp',
  '[
    {"titulo": "Material", "valor": "Aluminio mecanizado con acabado en pintura en polvo"},
    {"titulo": "Acabados", "valor": ["Blanco (RAL 9016)", "Negro (RAL 9005)", "Gris antracita (RAL 7016)"]},
    {"titulo": "Montaje", "valor": "En pared, en vertical u horizontal"},
    {"titulo": "Sujeción del iPad", "valor": "Cierre magnético y tornillo de seguridad"},
    {"titulo": "Cable de carga", "valor": "Oculto en el soporte; cable USB-C a USB-C incluido"},
    {"titulo": "Fijación a la pared", "valor": "4 taladros de Ø5 mm a 100 × 100 mm y hueco central de Ø68 mm para caja de empotrar"},
    {"titulo": "iPad compatibles", "valor": [
      "iPad 10,9″ (10.ª gen.) e iPad 11″ (11.ª gen.)",
      "iPad Air 4 y Air 5 10,9″, iPad Air 11″ (2024, 2025 y 2026)",
      "iPad Pro 11″ (1.ª, 2.ª, 3.ª y 4.ª gen.)"
    ]},
    {"titulo": "Medidas (ancho × alto × fondo)", "valor": "276 × 188 × 11,5 mm"},
    {"titulo": "Peso", "valor": "0,36 kg"},
    {"titulo": "Accesorios opcionales", "valor": ["Unidad de rotación 2.0", "Toma USB empotrada 12 W o cargador USB-C 20 W / 30 W", "Adaptador PoE 10 W (USB-C, alimentación y datos)"]},
    {"titulo": "Garantía", "valor": "5 años"},
    {"titulo": "Referencias", "valor": [
      "AVCI-WM2-101 · blanco",
      "AVCI-WM2-102 · negro",
      "AVCI-WM2-103 · gris antracita"
    ]}
  ]'::jsonb,
  '[
    {"titulo": "Tipo de producto", "valor": "Soporte de pared para iPad"},
    {"titulo": "Material", "valor": "Aluminio"},
    {"titulo": "Montaje", "valor": "Pared (vertical u horizontal)"},
    {"titulo": "Garantía", "valor": "5 años"}
  ]'::jsonb,
  '[{"titulo": "Ficha técnica Wallmount 2.0 (PDF)", "url": "/fichas/avci-wallmount-2-0-ficha-tecnica.pdf"}]'::jsonb
)
on conflict (sku) do update set
  categoria_id = excluded.categoria_id,
  nombre = excluded.nombre,
  descripcion_corta = excluded.descripcion_corta,
  descripcion_larga = excluded.descripcion_larga,
  marca = excluded.marca,
  orden = excluded.orden,
  imagen_principal = excluded.imagen_principal,
  especificaciones = excluded.especificaciones,
  info_adicional = excluded.info_adicional,
  documentos = excluded.documentos,
  updated_at = now();

-- Variantes: acabado, con referencia AVCI. Mismo precio en todas (precio_extra = 0).
insert into producto_variantes (producto_id, nombre, sku_variante, precio_extra, stock, atributos)
select p.id, v.acabado, v.sku, 0, 0, jsonb_build_object('acabado', v.acabado)
from productos p
cross join (values
  ('AVCI-WM2-101', 'Blanco'),
  ('AVCI-WM2-102', 'Negro'),
  ('AVCI-WM2-103', 'Gris antracita')
) as v(sku, acabado)
where p.sku = 'AVCI-WALLMOUNT-2.0'
on conflict (sku_variante) do update set
  nombre = excluded.nombre,
  atributos = excluded.atributos;

-- Comprobación: 1 fila con el producto y sus 3 variantes de iPad.
select p.sku, p.nombre, p.precio, p.activo, c.slug as categoria, count(v.id) as variantes
from productos p
left join categorias c on c.id = p.categoria_id
left join producto_variantes v on v.producto_id = p.id
where p.sku = 'AVCI-WALLMOUNT-2.0'
group by p.sku, p.nombre, p.precio, p.activo, c.slug;
