import { writeFile, readFile, readdir, unlink } from 'node:fs/promises'
import { build, transform } from 'esbuild'
import { assets } from './assets'
import { illustrations } from './illustrations'
import { body, routes, indexable } from './pages'
import { faqs } from './content'
import { url, SITE_NAME, SITE_URL } from '../src/config'
import { PRICE_CENTS, price } from '../worker/price'
import { tableVars } from '../src/view'
import { esc, buildCard, backdrop } from '../src/model'

const write = (file: string, s: string) => writeFile('dist/' + file, s)
await assets()
await illustrations()
const css = await Promise.all(
  ['site', 'panels', 'motion', 'mobile', 'share', 'print', 'pages', 'themes'].map((s) =>
    readFile('src/' + s + '.css', 'utf8'),
  ),
)
await write('site.css', (await transform(css.join('\n'), { loader: 'css', minify: true })).code)
const bundle = await build({
  entryPoints: ['src/client.ts'],
  bundle: true,
  format: 'esm',
  outdir: 'dist',
  splitting: true,
  minify: true,
  metafile: true,
  define: { __SITE_URL__: JSON.stringify(SITE_URL) },
})
for (const file of await readdir('dist')) {
  if (file.endsWith('.js') && !bundle.metafile.outputs['dist/' + file]) await unlink('dist/' + file)
}

function schema(path: string, keyword: string, desc: string) {
  const items = [{ '@type': 'ListItem', position: 1, name: SITE_NAME, item: url('/') }]
  if (path !== '/') items.push({ '@type': 'ListItem', position: 2, name: keyword, item: url(path) })
  const parts: object[] = [{ '@type': 'BreadcrumbList', itemListElement: items }]
  if (faqs[path]) {
    parts.push({
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: url('/'),
      operatingSystem: 'All',
      applicationCategory: 'LifestyleApplication',
      description: desc,
      offers: [
        { '@type': 'Offer', price: '0', priceCurrency: 'USD', name: 'Free card maker' },
        {
          '@type': 'Offer',
          price: (PRICE_CENTS / 100).toFixed(2),
          priceCurrency: 'USD',
          name: 'Print Shop',
          url: url('/pricing'),
        },
      ],
    })
    parts.push({
      '@type': 'FAQPage',
      mainEntity: faqs[path].map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    })
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': parts }).replaceAll('<', '\\u003c')
}
for (const [index, [path, keyword, title, desc]] of routes.entries()) {
  const link = url(path),
    image = url(path === '/invite' ? '/dealt-0.png' : '/og' + (index < 6 ? index : 0) + '.png')
  const initial =
    path === '/funny' ? buildCard(8) : { ...buildCard(), style: path === '/vision-board-bingo' ? 1 : 0 }
  const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${indexable(path) ? '' : '<meta name="robots" content="noindex,nofollow">'}
<link rel="canonical" href="${link}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:url" content="${link}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${path === '/invite' ? 'You’ve been dealt a card! A bingo sheet inside an envelope' : esc(keyword) + ' on a printed bingo sheet'}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}">
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">
<meta name="theme-color" content="${backdrop(initial).sky}"><link rel="manifest" href="/site.webmanifest">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/smile.svg" type="image/svg+xml">
<link rel="icon" href="/icon-16.png" sizes="16x16"><link rel="icon" href="/icon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/icon-180.png">
<link rel="preload" as="font" type="font/woff2" href="/titan.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/sans.woff2" crossorigin>
<link rel="stylesheet" href="/site.css"><script type="module" src="/client.js"></script>
<script type="application/ld+json">${schema(path, keyword, desc)}</script>
</head><body data-price="${price}" style="${tableVars(initial)}">${body(path)}</body></html>`
  await write((path === '/' ? 'index' : path.slice(1)) + '.html', html)
}
const published = routes.filter(([p]) => indexable(p))
await write(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    published.map(([p]) => '<url><loc>' + url(p) + '</loc></url>').join('\n') +
    '\n</urlset>',
)
await write(
  'robots.txt',
  'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ' + url('/sitemap.xml') + '\n',
)
await write(
  'llms.txt',
  '# ' +
    SITE_NAME +
    '\n\n> Free 2027 bingo card maker for New Year goals. Core tools need no sign-in.\n\n## Pages\n\n' +
    published.map(([p, , title, d]) => '- [' + title + '](' + url(p) + ') — ' + d).join('\n') +
    '\n',
)
await write(
  'site.webmanifest',
  JSON.stringify({
    name: SITE_NAME,
    short_name: SITE_NAME,
    start_url: '/',
    display: 'standalone',
    theme_color: '#80d9f8',
    background_color: '#80d9f8',
    icons: [192, 512].map((n) => ({ src: '/icon-' + n + '.png', sizes: n + 'x' + n, type: 'image/png' })),
  }),
)
console.log(`${routes.length} HTML pages, ${published.length} sitemap entries · ${SITE_URL}`)
