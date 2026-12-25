import { defineMiddleware } from 'astro:middleware';
import { createServerSupabase } from './lib/supabase-server';
import { TIENDA_ACTIVA, COMPRAS_ACTIVAS, RUTA_PROXIMAMENTE, esRutaTienda, esRutaCompra } from './lib/tienda';

const respuestaSinCompras = (mensaje: string) =>
  new Response(JSON.stringify({ error: mensaje }), {
    status: 503,
    headers: { 'Content-Type': 'application/json', 'Retry-After': '86400' },
  });

// Se ejecuta en cada petición: averigua si hay un usuario con sesión
// iniciada (leyendo las cookies) y lo deja disponible en Astro.locals.user
// para cualquier página, sin que cada una tenga que repetir esta lógica.
export const onRequest = defineMiddleware(async (context, next) => {
  // Tienda en modo "Próximamente": cortamos antes de crear el cliente de
  // Supabase, así estas rutas no generan ninguna consulta. Redirección 302
  // (temporal) para que los buscadores no den las URLs por eliminadas.
  if (!TIENDA_ACTIVA) {
    const { pathname } = context.url;
    if (esRutaTienda(pathname)) {
      return context.redirect(RUTA_PROXIMAMENTE, 302);
    }
    if (pathname.startsWith('/api/pedido')) {
      return respuestaSinCompras('La tienda estará disponible próximamente.');
    }
  } else if (!COMPRAS_ACTIVAS) {
    // Modo solo catálogo: se puede ver el catálogo, pero no comprar.
    const { pathname } = context.url;
    if (esRutaCompra(pathname)) {
      return context.redirect('/productos', 302);
    }
    if (pathname.startsWith('/api/pedido')) {
      return respuestaSinCompras('La compra online no está disponible todavía. Solicita presupuesto.');
    }
  }

  // Las páginas estáticas (home, proyectos, contacto, próximamente...) se
  // generan en el build y no usan locals.user: no hace falta Supabase.
  if (context.isPrerendered) return next();
  // Los documentos de Vimar servidos desde avci.es tampoco usan la sesión. Además,
  // si aquí se renovaran las cookies de sesión, Vercel no podría guardarlos en caché.
  if (context.url.pathname.startsWith('/documentos/')) return next();
  // El catálogo y las fichas de producto son iguales para todos (los precios se
  // piden aparte a /api/precios) y van en la caché de Vercel: sin sesión ni cookies.
  const { pathname } = context.url;
  if (pathname === '/productos' || pathname.startsWith('/productos/')) return next();

  const supabase = createServerSupabase(context.request, context.cookies);
  const { data } = await supabase.auth.getUser();
  context.locals.user = data.user;
  return next();
});
