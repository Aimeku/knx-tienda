-- ============================================================
-- Seed: AVCI Wallmount 2.0 (soporte de pared para tablet)
-- Ejecutar en el SQL Editor de Supabase.
--
-- Un producto con 10 variantes (tablet + acabado), todas al mismo precio:
-- 244 € + IVA (en Supabase el precio va sin IVA).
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
  'Wallmount 2.0 – Soporte de pared para tablet',
  'avci-wallmount-2-0-soporte-pared-tablet',
  'Soporte de pared fino para iPad y tablets Samsung, en aluminio mecanizado con pintura en polvo. Fijación magnética con tornillo de seguridad y cable de carga oculto en el soporte (cable USB-C incluido).',
  E'Wallmount 2.0 es un soporte de pared fino y elegante para tablets, fabricado en aluminio mecanizado con precisión y acabado en pintura en polvo blanca, negra o gris antracita. Deja la tablet fija en la pared como panel de control de la vivienda.\n\nLa tablet queda sujeta con un cierre magnético y un tornillo de seguridad, y el cable de carga va oculto dentro del soporte. Se puede montar en vertical o en horizontal, y se fija a la pared con cuatro tornillos sobre una caja de empotrar.\n\nIncluye cable de carga USB-C a USB-C. Accesorios opcionales: unidad de rotación, toma USB empotrada o adaptador PoE para alimentar la tablet.',
  'AVCI',
  244,
  0,
  true,
  3000000,
  '/productos/avci/wallmount-2-0-800.webp',
  '[
    {"titulo": "Material", "valor": "Aluminio mecanizado con acabado en pintura en polvo"},
    {"titulo": "Acabados", "valor": ["Blanco (RAL 9016)", "Negro (RAL 9005)", "Gris antracita (RAL 7016), solo para iPad"]},
    {"titulo": "Montaje", "valor": "En pared, en vertical u horizontal"},
    {"titulo": "Sujeción de la tablet", "valor": "Cierre magnético y tornillo de seguridad"},
    {"titulo": "Cable de carga", "valor": "Oculto en el soporte; cable USB-C a USB-C incluido"},
    {"titulo": "Fijación a la pared", "valor": "4 taladros de Ø5 mm a 100 × 100 mm y hueco central de Ø68 mm para caja de empotrar"},
    {"titulo": "Tablets compatibles", "valor": [
      "iPad 10,9″ (10.ª gen.) e iPad 11″ (11.ª gen.)",
      "iPad Air 4 y Air 5 10,9″, iPad Air 11″ (2024, 2025 y 2026)",
      "iPad Pro 11″ (1.ª, 2.ª, 3.ª y 4.ª gen.)",
      "Samsung Galaxy Tab A9 8,7″ y Galaxy Tab A11 8,7″",
      "Samsung Galaxy Tab A9+ 11″ y Galaxy Tab A11+ 11″",
      "Samsung Galaxy Tab S9 11″, S10 FE 10,9″ y S11 11″",
      "Samsung Galaxy Tab Active5 Pro"
    ]},
    {"titulo": "Medidas (ancho × alto × fondo)", "valor": [
      "iPad 10,9″ / 11″: 276 × 188 × 11,5 mm",
      "Galaxy Tab A9 / A11 8,7″: 238,5 × 133,2 × 14,5 mm",
      "Galaxy Tab A9+ / A11+ 11″: 284,5 × 177,2 × 12 mm",
      "Galaxy Tab S9 / S10 FE / S11: 281,7 × 174,3 × 12 mm",
      "Galaxy Tab Active5 Pro: 268,6 × 179,2 × 15,8 mm"
    ]},
    {"titulo": "Peso", "valor": "De 0,34 a 0,53 kg según el modelo"},
    {"titulo": "Accesorios opcionales", "valor": ["Unidad de rotación 2.0", "Toma USB empotrada 12 W o cargador USB-C 20 W / 30 W", "Adaptador PoE 10 W (USB-C, alimentación y datos)"]},
    {"titulo": "Garantía", "valor": "5 años"},
    {"titulo": "Referencias", "valor": [
      "AVCI-WM2-101 · iPad 10,9″ / 11″ · blanco",
      "AVCI-WM2-102 · iPad 10,9″ / 11″ · negro",
      "AVCI-WM2-103 · iPad 10,9″ / 11″ · gris antracita",
      "AVCI-WM2-201 · Galaxy Tab A9 / A11 8,7″ · blanco",
      "AVCI-WM2-202 · Galaxy Tab A9 / A11 8,7″ · negro",
      "AVCI-WM2-301 · Galaxy Tab A9+ / A11+ 11″ · blanco",
      "AVCI-WM2-302 · Galaxy Tab A9+ / A11+ 11″ · negro",
      "AVCI-WM2-401 · Galaxy Tab S9 / S10 FE / S11 · blanco",
      "AVCI-WM2-402 · Galaxy Tab S9 / S10 FE / S11 · negro",
      "AVCI-WM2-502 · Galaxy Tab Active5 Pro · negro"
    ]}
  ]'::jsonb,
  '[
    {"titulo": "Tipo de producto", "valor": "Soporte de pared para tablet"},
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

-- Variantes: tablet + acabado, con referencia AVCI. Mismo precio en todas (precio_extra = 0).
insert into producto_variantes (producto_id, nombre, sku_variante, precio_extra, stock, atributos)
select p.id, v.nombre, v.sku, 0, 0, jsonb_build_object('tablet', v.tablet, 'acabado', v.acabado)
from productos p
cross join (values
  ('iPad 10,9″ / 11″ · Blanco', 'AVCI-WM2-101', 'iPad 10,9″ / 11″', 'Blanco'),
  ('iPad 10,9″ / 11″ · Negro', 'AVCI-WM2-102', 'iPad 10,9″ / 11″', 'Negro'),
  ('iPad 10,9″ / 11″ · Gris antracita', 'AVCI-WM2-103', 'iPad 10,9″ / 11″', 'Gris antracita'),
  ('Galaxy Tab A9 / A11 8,7″ · Blanco', 'AVCI-WM2-201', 'Samsung Galaxy Tab A9 / A11 8,7″', 'Blanco'),
  ('Galaxy Tab A9 / A11 8,7″ · Negro', 'AVCI-WM2-202', 'Samsung Galaxy Tab A9 / A11 8,7″', 'Negro'),
  ('Galaxy Tab A9+ / A11+ 11″ · Blanco', 'AVCI-WM2-301', 'Samsung Galaxy Tab A9+ / A11+ 11″', 'Blanco'),
  ('Galaxy Tab A9+ / A11+ 11″ · Negro', 'AVCI-WM2-302', 'Samsung Galaxy Tab A9+ / A11+ 11″', 'Negro'),
  ('Galaxy Tab S9 / S10 FE / S11 · Blanco', 'AVCI-WM2-401', 'Samsung Galaxy Tab S9 / S10 FE / S11', 'Blanco'),
  ('Galaxy Tab S9 / S10 FE / S11 · Negro', 'AVCI-WM2-402', 'Samsung Galaxy Tab S9 / S10 FE / S11', 'Negro'),
  ('Galaxy Tab Active5 Pro · Negro', 'AVCI-WM2-502', 'Samsung Galaxy Tab Active5 Pro', 'Negro')
) as v(nombre, sku, tablet, acabado)
where p.sku = 'AVCI-WALLMOUNT-2.0'
on conflict (sku_variante) do update set
  nombre = excluded.nombre,
  atributos = excluded.atributos;

-- Comprobación: 1 fila con el producto, 10 variantes y las 10 con referencia AVCI-WM2-….
select p.sku, p.nombre, p.precio, p.activo, c.slug as categoria, count(v.id) as variantes,
  count(v.id) filter (where v.sku_variante like 'AVCI-WM2-%') as variantes_avci
from productos p
left join categorias c on c.id = p.categoria_id
left join producto_variantes v on v.producto_id = p.id
where p.sku = 'AVCI-WALLMOUNT-2.0'
group by p.sku, p.nombre, p.precio, p.activo, c.slug;
