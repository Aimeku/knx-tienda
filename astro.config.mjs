// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// https://astro.build/config
export default defineConfig({
  // Dominio público: necesario para generar URLs absolutas (canonical, hreflang, Open Graph).
  site: 'https://avci.es',
  output: 'server',
  // maxDuration: el estimador espera a la IA unos segundos (por defecto el límite es menor).
  adapter: vercel({ maxDuration: 60 }),
  // El estimador se llamaba «Presupuesto»: las direcciones antiguas siguen funcionando.
  redirects: {
    '/presupuesto': '/configurador',
    '/en/presupuesto': '/en/configurador',
  },
  i18n: {
    defaultLocale: 'es',
    locales: ['es', 'en'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});