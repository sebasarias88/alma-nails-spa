import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'

/**
 * SEO files that need the site's absolute URL (VITE_SITE_URL in .env): writes sitemap.xml and
 * adds the "Sitemap:" line to robots.txt in the build. Only the public page is listed;
 * /app, /cita and /pagar are private and robots.txt keeps them out.
 */
function seoFiles(siteUrl: string): Plugin {
  return {
    name: 'alma-seo-files',
    apply: 'build',
    applyToEnvironment: env => env.name === 'client',
    writeBundle(options) {
      if (!siteUrl || !options.dir) return
      const today = new Date().toISOString().slice(0, 10)
      writeFileSync(
        join(options.dir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n</urlset>\n`,
      )
      const robots = join(options.dir, 'robots.txt')
      if (existsSync(robots)) writeFileSync(robots, `${readFileSync(robots, 'utf8').trimEnd()}\n\nSitemap: ${siteUrl}/sitemap.xml\n`)
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // Runs the API Worker (with a local D1 in .wrangler/) inside `pnpm dev`.
    // Local development never touches Alma's Cloudflare account.
    cloudflare({ remoteBindings: false }),
    seoFiles(loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL ?? ''),
  ],
  resolve: { alias: { '@': '/src', '@shared': '/shared' } },
}))
