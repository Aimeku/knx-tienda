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
  i18n: {
    defaultLocale: 'es',
    locales: ['es', 'en'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});