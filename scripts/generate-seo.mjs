// Gera dist/sitemap.xml e dist/robots.txt a partir de VITE_SITE_URL. Sem URL, não inventa domínio.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const fromEnvFile = existsSync('.env') ? /^VITE_SITE_URL=(.+)$/m.exec(readFileSync('.env', 'utf8'))?.[1] : ''
const base = (process.env.VITE_SITE_URL || fromEnvFile || '').trim().replace(/\/$/, '')
if (!/^https?:\/\/[^\s/]+\.[^\s/]+/.test(base)) {
  console.warn('[seo] VITE_SITE_URL não definida: sitemap.xml NÃO foi gerado (nenhum domínio é inventado).')
  process.exit(0)
}
const tools = JSON.parse(readFileSync('src/data/tools.json', 'utf8'))
const paths = ['/', ...tools.map((t) => '/' + t.slug), '/planos', '/sobre', '/contato', '/privacidade', '/termos']
const today = new Date().toISOString().slice(0, 10)
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${base}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`
writeFileSync('dist/sitemap.xml', xml)
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`)
console.log(`[seo] sitemap.xml (${paths.length} URLs) e robots.txt gerados para ${base}`)
