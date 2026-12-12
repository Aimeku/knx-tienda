-- ============================================================
-- KNX · Mecanismos Arké y Eikon: parte 02 de 02 (ejecutar después de la parte 01)
-- Los mandos 01580-01583 ya estaban en la tienda, ocultos (activo = false)
-- desde que se quitó «Mandos y termostatos». Aquí se vuelven a mostrar.
-- Si alguno tuviera precio 0, se le pone el PVP de la tarifa de julio de 2026.
-- No borra nada. Se puede volver a ejecutar.
-- ============================================================

update productos set activo = true, updated_at = now()
where sku in ('01580', '01581', '01582', '01583', '01585', '01586', '01587', '01588');

update productos p set precio = v.precio, updated_at = now()
from (values
  ('01580', 97.43), ('01581', 114.14), ('01582', 126.26), ('01583', 128.71),
  ('01585', 130.48), ('01586', 153.04), ('01587', 169.4), ('01588', 172.41)
) as v(sku, precio)
where p.sku = v.sku and (p.precio is null or p.precio = 0);

-- Comprobación: deben salir 8 filas, todas con activo = true y su categoría.
select p.sku, p.nombre, p.precio, p.activo, c.slug as categoria
from productos p left join categorias c on c.id = p.categoria_id
where p.sku in ('01580', '01581', '01582', '01583', '01585', '01586', '01587', '01588')
order by p.sku;
