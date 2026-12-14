import { load } from 'cheerio'
import sharp from 'sharp'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { routes, indexable } from './pages'
import { url } from '../src/config'
import { styles, themeOrder } from '../src/model'

const problems: string[] = []
const expect = (value: unknown, what: string) => {
  if (!value) problems.push(what)
}
const html = (file: string) => readFile('dist/' + file, 'utf8')
const site = await html('sitemap.xml'),
  robots = await html('robots.txt'),
  llms = await html('llms.txt')
const seen = new Set<string>()
const rows = []
const dist = new Set(await readdir('dist'))
expect(dist.size > 0, 'Run pnpm build before checking.')
const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+(?:[’'-][a-z0-9]+)*/g) ?? []
function frequency(tokens: string[], size: number) {
  const map = new Map<string, number>()
  for (let i = 0; i <= tokens.length - size; i++) {
    const key = tokens.slice(i, i + size).join(' ')
    map.set(key, 1 + (map.get(key) || 0))
  }
  return [...map].sort((a, b) => b[1] - a[1])
}
for (const [path, keyword] of routes) {
  const file = path === '/' ? 'index.html' : path.slice(1) + '.html'
  const $ = load(await html(file)),
    key = keyword.toLowerCase()
  const check = (ok: unknown, what: string) => expect(ok, path + ' ' + what)
  const title = $('title').text(),
    d = $('meta[name=description]').attr('content') || ''
  const h1 = $('h1').text().trim().toLowerCase()
  check(title.length >= 50 && title.length <= 60 && title.toLowerCase().startsWith(key), 'title')
  check(d.length >= 140 && d.length <= 160 && d.toLowerCase().includes(key), 'description')
  check(!seen.has(title) && !seen.has(d), 'duplicate title/description')
  seen.add(title)
  seen.add(d)
  check($('h1').length === 1 && h1.includes(key), 'one H1 with continuous keyword')
  check(
    $('link[rel=canonical]').length === 1 && $('link[rel=canonical]').attr('href') === url(path),
    'canonical',
  )
  check($('meta[property="og:url"]').attr('content') === url(path), 'OG URL')
  check(
    $('meta[property="og:title"]').attr('content') === title &&
      $('meta[name="twitter:title"]').attr('content') === title,
    'social titles',
  )
  const image = $('meta[property="og:image"]').attr('content')!
  check(
    image === $('meta[name="twitter:image"]').attr('content') && image.startsWith(url('/')),
    'OG and Twitter image',
  )
  const meta = await sharp('dist' + new URL(image).pathname).metadata()
  check(meta.width === 1200 && meta.height === 630, '1200x630')
  check(
    $('link[rel=manifest]').length &&
      $('link[rel=icon]').length >= 3 &&
      $('link[rel=apple-touch-icon]').length,
    'icons/manifest',
  )
  check(
    $('img')
      .toArray()
      .every((el) => $(el).attr('alt') !== undefined),
    'alt',
  )
  for (const node of $('a[href],img[src],link[href],script[src]').toArray()) {
    const ref = $(node).attr('href') || $(node).attr('src') || ''
    if (ref.startsWith('/') && !ref.startsWith('/api/'))
      check(dist.has(ref.slice(1)) || routes.some(([p]) => p === ref), 'broken ' + ref)
  }
  check(indexable(path) === site.includes('<loc>' + url(path) + '</loc>'), 'sitemap')
  check(indexable(path) === !$('meta[name=robots]').attr('content')?.includes('noindex'), 'robots')
  if (indexable(path)) check(llms.includes('(' + url(path) + ')'), 'llms')
  const graph = JSON.parse($('script[type="application/ld+json"]').text())['@graph'] as Record<
    string,
    any
  >[]
  const schema = (t: string) => graph.find((o) => o['@type'] === t)
  check(
    schema('BreadcrumbList') && !JSON.stringify(graph).includes('aggregateRating'),
    'breadcrumbs and honest schema',
  )
  const faq = $('.faq dt')
    .toArray()
    .map((el) => [$(el).text(), $(el).next().text()])
  if (faq.length) {
    check(
      schema('WebApplication')?.offers?.some((t: { price: string }) => Number(t.price) === 0),
      'WebApplication/Offer',
    )
    const questions = schema('FAQPage')?.mainEntity.map((item: any) => [
      item.name,
      item.acceptedAnswer.text,
    ])
    check(JSON.stringify(questions) === JSON.stringify(faq), 'FAQ text differs')
  }
  $('script,style,noscript,[hidden],[aria-hidden=true],dialog').remove()
  const text = $('body *')
    .contents()
    .toArray()
    .filter((node) => node.type === 'text')
    .map((node) => $(node).text())
    .join(' ')
  const tokens = words(text),
    freq = frequency(tokens, words(keyword).length)
  const count = freq.find(([phrase]) => phrase === key)?.[1] || 0
  if (path === '/') {
    check(
      $('.scatter [data-deal]').length === 10 && $('.scatter [data-deal]').eq(1).attr('data-deal') === '9',
      'theme wall and Indie Hacker placement',
    )
    check($('.stories [data-deal]').length === 4, 'four illustrated stories')
    check(
      themeOrder.every((i) => dist.has('theme-' + i + '.webp')),
      'all ten card previews',
    )
    check(tokens.length >= 1200 && tokens.length <= 1600, '1200–1600 words')
    check(count >= 16 && count <= 26, '16–26 matches')
    check(freq[0][0] === key && freq[0][1] > freq[1][1], 'most common trigram')
    check(
      $('p').first().text().toLowerCase().includes(key) &&
        $('img')
          .toArray()
          .some((img) => $(img).attr('alt')?.toLowerCase().includes(key)),
      'intro and image alt',
    )
    const headings = $('h2')
      .toArray()
      .map((h) => $(h).text().toLowerCase())
    check(
      ['what is', 'how to', 'what goes', ' or ', 'faq'].every((v) => headings.some((t) => t.includes(v))),
      'H2 coverage',
    )
    check(faq.length >= 6 && faq.length <= 8, '6–8 FAQs')
    console.log('Top trigrams:', freq.slice(0, 3))
  }
  rows.push({
    path: path === '/invite' ? '/c/:id' : path,
    title: title.length,
    desc: d.length,
    H1: $('h1').length,
    H2: $('h2').length,
    words: tokens.length,
    matches: count,
    faq: faq.length,
    og: meta.width + '×' + meta.height,
    index: indexable(path),
  })
}
console.table(rows)
expect(robots.includes('User-agent: *\nAllow: /') && robots.includes(url('/sitemap.xml')), 'crawler access')
expect(!robots.match(/^Disallow: \/$/m), 'accidental site-wide block')
expect(JSON.parse(await html('site.webmanifest')).icons.length >= 2, 'manifest')
expect([...dist].filter((n) => n.endsWith('.html')).length === routes.length, 'unverified HTML page')
expect([...dist].filter((n) => n.endsWith('.woff2')).length >= 2, 'self-hosted fonts')
const artworks = new Set<string>()
for (const i of styles.keys()) {
  const file = 'dist/dealt-' + i + '.png'
  const meta = await sharp(file).metadata()
  expect(meta.width === 1200 && meta.height === 630, 'share OG ' + i + ' size')
  artworks.add(
    createHash('sha256')
      .update(await readFile(file))
      .digest('hex'),
  )
}
expect(artworks.size === 8, 'eight distinct invitation previews')
console.log(artworks.size + ' distinct 1200×630 invitation images.')
const hash = createHash('sha256')
for (const f of [...dist].sort()) hash.update(await readFile('dist/' + f))
const cache = '.cache/lh-' + hash.digest('hex').slice(0, 12) + '.json'
const force = process.argv.includes('--lighthouse')
const local = 'http://127.0.0.1:4871'
const service = 'http://127.0.0.1:4990'
type Score = { performance: number; accessibility: number; 'best-practices': number; seo: number }
type Report = { scores: Score; metrics: Record<string, string>; failed: string[] }
const reports: Record<string, Report> = force
  ? {}
  : JSON.parse(await readFile(cache, 'utf8').catch(() => '{}'))
if (!process.argv.includes('--static')) {
  const ready = await Promise.all(
    [service, local].map((s) =>
      fetch(s, { signal: AbortSignal.timeout(2000) })
        .then((r) => r.ok)
        .catch(() => false),
    ),
  )
  for (const [p] of routes.filter(([p]) => indexable(p))) {
    if (!reports[p] && ready.every(Boolean)) {
      console.log('Mobile Lighthouse', p)
      const res = await fetch(service + '/lighthouse', {
        method: 'POST',
        body: JSON.stringify({ url: local + p, preset: 'mobile' }),
        signal: AbortSignal.timeout(140000),
      })
      const report = (await res.json()) as Report
      if (report.scores) {
        reports[p] = report
        await mkdir('.cache', { recursive: true })
        await writeFile(cache, JSON.stringify(reports, null, 2))
      } else console.log(report)
    }
    const row = reports[p]
    if (!row) {
      console.log(p, 'Lighthouse unavailable. Start the local screenshot service and pnpm dev.')
      if (force) problems.push('Lighthouse unavailable ' + p)
      continue
    }
    const s = row.scores
    if (
      s.performance < (p === '/' ? 95 : 90) ||
      s.accessibility < 95 ||
      s['best-practices'] < 95 ||
      s.seo < 95
    ) {
      console.log(p, row.failed)
      problems.push('Lighthouse ' + p)
    }
  }
  console.table(
    Object.entries(reports).map(([path, r]) => ({
      path,
      ...r.scores,
      LCP: r.metrics['largest-contentful-paint'],
      CLS: r.metrics['cumulative-layout-shift'],
    })),
  )
}
if (problems.length) {
  console.error(problems)
  process.exitCode = 1
} else
  console.log(
    'SEO checks passed. Word count, exact phrase frequency and 6–8 answers are home page targets.',
  )
