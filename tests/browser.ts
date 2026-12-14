import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { createHmac } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { generateKeyPair, SignJWT, exportJWK } from 'jose'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import worker from '../worker/index'
import { digest, token, type Env } from '../worker/common'
import { url, SITE_URL, SITE_NAME } from '../src/config'

assert.equal(SITE_URL, 'http://127.0.0.1:4871', 'Browser tests run on loopback only.')
let fixture = ''
const realFetch = globalThis.fetch
const pair = await generateKeyPair('RS256')
const mf = new Miniflare(
  convertV4MiniflareOptions({
    cf: false,
    modules: true,
    script: 'export default {fetch(){return new Response()}}',
    d1Databases: ['DB'],
    port: 0,
    host: '127.0.0.1',
  }),
)
const db = await mf.getD1Database('DB')
for (const f of (await readdir('migrations')).sort()) {
  await db.batch(
    (await readFile('migrations/' + f, 'utf8'))
      .split(';')
      .filter((s) => s.trim())
      .map((s) => db.prepare(s)),
  )
}
const types: Record<string, string> = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
}
const env: Env = {
  DB: db as unknown as Env['DB'],
  ASSETS: {
    async fetch(r) {
      const p = new URL(r.url).pathname
      if (!/^\/[\w.-]+$/.test(p)) return new Response('', { status: 404 })
      const data = await readFile('dist' + p).catch(() => null)
      return new Response(data ? new Uint8Array(data) : null, {
        status: data ? 200 : 404,
        headers: { 'Content-Type': types[p.split('.').at(-1)!] || 'application/octet-stream' },
      })
    },
  },
  GOOGLE_CLIENT_ID: 'browser',
  GOOGLE_CLIENT_SECRET: token(),
  STRIPE_SECRET_KEY: token(),
  STRIPE_WEBHOOK_SECRET: token(),
}
const ctx = { waitUntil: (p: Promise<unknown>) => void p }
const grants = new Map<string, { challenge: string; nonce: string }>()
const orders = new Set<string>()
const testPayment = async (order: string) => {
  const ts = Math.floor(Date.now() / 1000)
  const body = JSON.stringify({
    type: 'checkout.session.completed',
    id: 'evt_' + order,
    data: {
      object: {
        payment_status: 'paid',
        payment_intent: 'pi_' + order,
        amount_total: 499,
        currency: 'usd',
        mode: 'payment',
        metadata: { order },
      },
    },
  })
  const sig = createHmac('sha256', env.STRIPE_WEBHOOK_SECRET!)
    .update(ts + '.' + body)
    .digest('hex')
  const result = await worker.fetch(
    new Request(url('/api/webhooks/stripe'), {
      method: 'POST',
      body,
      headers: { 'stripe-signature': 't=' + ts + ',v1=' + sig },
    }),
    env,
    ctx,
  )
  assert.equal(result.status, 200)
}
globalThis.fetch = async (target, init) => {
  const u = new URL(String(target))
  assert.ok(['www.googleapis.com', 'oauth2.googleapis.com', 'api.stripe.com'].includes(u.hostname))
  return realFetch(fixture + '/test' + u.pathname, init)
}
let pending = 0,
  confirmed = 0
async function handle(r: Request) {
  const u = new URL(r.url),
    q = u.searchParams
  if (u.pathname === '/test/authorize') {
    const code = token()
    grants.set(code, { nonce: q.get('nonce')!, challenge: q.get('code_challenge')! })
    return Response.redirect(url('/api/auth/callback?code=' + code + '&state=' + q.get('state')), 303)
  }
  if (u.pathname === '/test/token') {
    const form = new URLSearchParams(await r.text()),
      code = form.get('code')!,
      grant = grants.get(code)!
    grants.delete(code)
    assert.equal(await digest(form.get('code_verifier')!), grant.challenge)
    const id_token = await new SignJWT({
      nonce: grant.nonce,
      email: 'reader@example.invalid',
      email_verified: true,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'test' })
      .setAudience('browser')
      .setIssuer('https://accounts.google.com')
      .setIssuedAt()
      .setExpirationTime('5m')
      .setSubject('test-reader')
      .sign(pair.privateKey)
    return Response.json({ id_token })
  }
  if (u.pathname === '/test/oauth2/v3/certs')
    return Response.json({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'RS256' }] })
  if (u.pathname === '/test/v1/checkout/sessions') {
    const form = new URLSearchParams(await r.text()),
      order = form.get('client_reference_id')!
    assert.equal(form.get('line_items[0][price_data][unit_amount]'), '499')
    orders.add(order)
    return Response.json({ url: 'https://example.invalid/' + order })
  }
  if (u.pathname === '/test/return') {
    const order = q.get('order')!
    assert.ok(orders.delete(order))
    setTimeout(() => void testPayment(order), 850)
    return Response.redirect(url('/account?checkout=complete'), 303)
  }
  const res = await worker.fetch(r, env, ctx)
  if (u.pathname === '/api/auth/google') {
    const provider = new URL(res.headers.get('location')!)
    assert.equal(provider.hostname, 'accounts.google.com')
    res.headers.set('location', url('/test/authorize' + provider.search))
  }
  if (u.pathname === '/api/checkout' && res.ok) {
    const hosted = new URL((await res.json()).redirect)
    return Response.json({ redirect: fixture + '/test/return?order=' + hosted.pathname.slice(1) })
  }
  if (u.pathname === '/api/session') {
    const data = await res.clone().json()
    if (data.user && !data.paid) pending++
    if (data.paid) confirmed++
  }
  return res
}
const server = createServer(async (req, res) => {
  try {
    const chunks: Uint8Array[] = []
    for await (const chunk of req) chunks.push(chunk)
    const response = await handle(
      new Request(url(req.url!), {
        method: req.method,
        headers: {
          ...req.headers,
          ...(req.headers.origin === fixture ? { origin: SITE_URL } : {}),
        } as Record<string, string>,
        body: chunks.length ? new Uint8Array(Buffer.concat(chunks)) : undefined,
      }),
    )
    response.headers.forEach((v, k) => {
      if (k !== 'set-cookie') res.setHeader(k, k === 'location' ? v.replace(SITE_URL, fixture) : v)
    })
    if (response.headers.has('set-cookie')) res.setHeader('set-cookie', response.headers.getSetCookie())
    res.writeHead(response.status)
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (e) {
    console.error(e)
    res.writeHead(500)
    res.end()
  }
})
const format = (n: number) => ({ click: '[data-format="' + n + '"]' })
const click = (s: string) => ({ click: s })
const shot = (s: string) => ({ shot: 'flow-' + s + '.png' })
async function browser(device: string, steps: object[]) {
  const result = await realFetch('http://127.0.0.1:4990/run', {
    method: 'POST',
    body: JSON.stringify({ project: 'bingo-2027', device, url: fixture + '/', steps }),
  })
  const data = await result.json()
  console.log(data.ok, data.error, data.evals, data.logs)
  assert.ok(data.ok)
  assert.equal(data.logs.length, 0)
  return data as { files: string[]; evals: string[] }
}
try {
  await new Promise<void>((ok, fail) => server.on('error', fail).listen(4873, '127.0.0.1', ok))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  fixture = 'http://127.0.0.1:' + address.port
  const victory = await browser('desktop', [
    { wait: 2650 },
    {
      eval: '[document.querySelector("#card .count").innerText,document.querySelectorAll("#card .demo").length]',
    },
    ...[0, 1, 2, 3, 4].map((n) => click('#card [data-i="' + n + '"]')),
    { waitFor: '#save-image:not(:disabled)' },
    { wait: 530 },
    shot('bingo'),
    { eval: 'document.querySelector(".result canvas").getAttribute("aria-label")' },
    click('#save-image'),
    { wait: 300 },
    click('dialog [data-act=close]'),
    { eval: 'document.querySelector("#card .count").innerText' },
    click('[data-act=style]'),
    click('[data-paper="1"]'),
    click('#apply'),
    click('[data-act=roll]'),
    { wait: 1300 },
    { eval: 'document.querySelector("#card .count").innerText' },
  ])
  assert.deepEqual(JSON.parse(victory.evals[0]), ['SAMPLE INK', 3])
  assert.match(victory.evals[1], /Watch a sunrise.*Read 12 books/)
  assert.deepEqual(
    victory.evals.slice(2).map((x) => JSON.parse(x)),
    ['5 / 24 DONE', '0 / 24 DONE'],
  )
  const movie = await browser('mobile', [
    click('[data-i="0"]'),
    {
      eval: `window.original=localStorage.getItem("daub:cards");window.captured=[];Object.defineProperty(navigator,"share",{value:async p=>{captured.push(p.files?.[0]?.name||p.url)}});Object.defineProperty(navigator,"canShare",{value:()=>true});null`,
    },
    click('.actions [data-act=play]'),
    { waitFor: '#movie .first:not([hidden])' },
    { eval: 'document.querySelector("#movie .first span").textContent' },
    { wait: 720 },
    shot('first-line'),
    { waitFor: '#save-image:not(:disabled)' },
    { wait: 580 },
    shot('ticket'),
    { eval: 'document.querySelector(".result canvas").getAttribute("aria-label")' },
    click('#save-image'),
    { wait: 250 },
    click('#send-image'),
    click('dialog [data-act=play]'),
    { wait: 400 },
    click('[data-act=stop]'),
    { eval: 'localStorage.getItem("daub:cards")===original' },
    click('[data-act=share]'),
    click('#create'),
    { waitFor: '.newest [data-copy]' },
    { wait: 400 },
    shot('newest'),
    {
      eval: '[captured[0],captured[1]===document.querySelector(".newest a").href,document.querySelector(".newest [data-copy]").classList.contains("yellow")]',
    },
    click('[data-delete="0"]'),
    click('[data-delete="0"]'),
    { wait: 300 },
    { eval: 'document.querySelector(".newest")===null' },
  ])
  assert.ok(JSON.parse(movie.evals[2]).includes(JSON.parse(movie.evals[1]).slice(0, -1)))
  assert.equal(movie.evals[3], 'true')
  assert.deepEqual(JSON.parse(movie.evals[4]), ['my-2027-simulated.png', true, true])
  assert.equal(movie.evals[5], 'true')
  for (const [result, name] of [
    [victory, 'bingo'],
    [movie, 'simulated'],
  ] as const) {
    const file = result.files.find((p) => p.endsWith('my-2027-' + name + '.png'))
    assert.ok(file)
    const img = await sharp(file).metadata()
    assert.equal(img.width, 1080)
    assert.equal(img.height, 1350)
  }
  const free = await browser('desktop', [
    click('[data-i="0"]'),
    click('[data-act=export]'),
    { waitFor: '#download:not(:disabled)' },
    { wait: 250 },
    ...[0, 1, 2, 3].flatMap((i) => [
      format(i),
      click('#download'),
      { wait: 200 },
      { waitFor: '#download:not(:disabled)' },
    ]),
    { wait: 400 },
  ])
  for (const ext of ['post.png', 'story.png', 'a4.pdf', 'letter.pdf'])
    assert.ok(
      free.files.some((f) => f.endsWith(ext)),
      ext,
    )
  for (const [type, height] of [
    ['post', 1350],
    ['story', 1920],
  ] as const) {
    const img = await sharp('.shots/downloads/bingo-2027-' + type + '.png').metadata()
    assert.equal(img.width, 1080)
    assert.equal(img.height, height)
  }
  const first = await browser('desktop', [
    click('[data-act=edit]'),
    click('[data-i="0"]'),
    { fill: ['textarea', 'A tiny victory'] },
    click('form .push'),
    click('[data-act=account]'),
    click('[href="/api/auth/google"]'),
    { waitFor: '#logout' },
    { wait: 650 },
    shot('account'),
    click('#account-info [href="/pricing"]'),
    click('[data-act=checkout]'),
    { wait: 440 },
    shot('waiting'),
    { wait: 2300 },
    shot('confirmed'),
    click('#account-info [data-act=export]'),
    { waitFor: '#download:not(:disabled)' },
    format(4),
    click('#download'),
    { wait: 1300 },
    shot('poster'),
    format(5),
    click('#download'),
    { wait: 700 },
    shot('phone'),
    format(6),
    { fill: ['#copies input', '30'] },
    click('#next'),
    shot('pack'),
    click('#download'),
    { wait: 2600 },
    { eval: "document.querySelector('#download')?.textContent" },
  ])
  assert.ok(pending && confirmed)
  for (const key of ['poster.pdf', 'phone.png', 'party.pdf'])
    assert.ok(
      first.files.some((f) => f.endsWith(key)),
      key,
    )
  const second = await browser('mobile', [
    click('[data-act=account]'),
    click('[href="/api/auth/google"]'),
    { waitFor: '#logout' },
    { wait: 400 },
    shot('mobile-confirmed'),
    click('#account-info [href="/"]'),
    { wait: 500 },
    shot('mobile-synced'),
    { eval: "document.querySelector('[data-i]').innerText" },
    click('[data-act=export]'),
    { waitFor: '#download:not(:disabled)' },
    { wait: 300 },
    format(4),
    shot('mobile-poster'),
    format(5),
    shot('mobile-phone'),
    format(6),
    shot('mobile-pack'),
  ])
  assert.ok(second.evals[0].includes('A tiny victory'))
  const phone = await sharp('.shots/downloads/bingo-2027-phone.png').metadata()
  assert.equal(phone.width, 1290)
  assert.equal(phone.height, 2796)
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  for (const [name, w, h] of [
    ['a4', 595.2756, 841.8898],
    ['letter', 612, 792],
  ] as const) {
    const pdf = await getDocument({
      data: new Uint8Array(await readFile('.shots/downloads/bingo-2027-' + name + '.pdf')),
    }).promise
    assert.equal(pdf.numPages, 1)
    const page = await pdf.getPage(1),
      size = page.getViewport({ scale: 1 })
    assert.equal(size.width, w)
    assert.equal(size.height, h)
    assert.ok((await page.getTextContent()).items.length > 30)
  }
  for (const name of ['poster', 'party']) {
    const pdf = await getDocument({
      data: new Uint8Array(await readFile('.shots/downloads/bingo-2027-' + name + '.pdf')),
    }).promise
    assert.equal(pdf.numPages, name === 'poster' ? 1 : 30)
    const unique = new Set<string>()
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i),
        size = page.getViewport({ scale: 1 })
      if (name === 'poster') {
        assert.equal(size.width, 1296)
        assert.equal(size.height, 1728)
      }
      const items = (await page.getTextContent()).items
        .map((item) => ('str' in item ? item.str : ''))
        .filter((s) => s.trim())
      assert.ok(items.length > 30)
      const text = items.join(' ')
      assert.ok(!text.includes(SITE_NAME))
      unique.add(text.split('NO.')[0])
    }
    assert.equal(unique.size, pdf.numPages)
    console.log(name, pdf.numPages, 'distinct pages with vector text')
  }
  console.log('Two browsers, one synced card. Server confirmed access after the signed webhook.')
} finally {
  globalThis.fetch = realFetch
  server.closeAllConnections()
  server.close()
  await mf.dispose()
}
