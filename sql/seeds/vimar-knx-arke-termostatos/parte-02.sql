-- ============================================================
-- KNX · Termostatos Arké: parte 02 de 02 (ejecutar después de la parte 01)
-- El termostato rotatorio KNX 02972 (gris, .B blanco, .M Metal) ya estaba en
-- la tienda, oculto (activo = false) desde que se quitó «Mandos y termostatos».
-- Aquí se vuelve a mostrar, ahora en KNX · Arké · Mecanismos. El 02972.N
-- (Next) sigue oculto.
-- Si alguno tuviera precio 0, se le pone el PVP de la tarifa de julio de 2026.
-- No borra nada. Se puede volver a ejecutar.
-- ============================================================

update productos set activo = true, updated_at = now()
where sku in ('02972', '02972.B', '02972.M');

update productos p set precio = v.precio, updated_at = now()
from (values
  ('02972', 193.95), ('02972.B', 193.95), ('02972.M', 197.82)
) as v(sku, precio)
where p.sku = v.sku and (p.precio is null or p.precio = 0);

-- Comprobación: deben salir 3 filas, todas con activo = true y categoría vimar-knx-arke-termostatos.
select p.sku, p.nombre, p.precio, p.activo, c.slug as categoria
from productos p left join categorias c on c.id = p.categoria_id
where p.sku in ('02972', '02972.B', '02972.M')
order by p.sku;
