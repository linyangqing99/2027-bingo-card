import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createHmac } from 'node:crypto'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import worker from '../worker/index'
import { type Env, digest } from '../worker/common'
import { url, SITE_URL } from '../src/config'
import { buildCard } from '../src/model'

const realFetch = globalThis.fetch
let mf: Miniflare, env: Env, local: string
const background: Promise<unknown>[] = []
const context = { waitUntil: (p: Promise<unknown>) => background.push(p) }
let cookie = '',
  nonce = '',
  challenge = '',
  code = '',
  badNonce = false
const seen: { path: string; data: any }[] = []
const signed = await generateKeyPair('RS256')
const oidc = createServer(async (req, res) => {
  const path = req.url || ''
  const dest = new URL(path, local)
  res.setHeader('content-type', 'application/json')
  if (dest.pathname === '/o/oauth2/v2/auth') {
    const q = dest.searchParams
    nonce = q.get('nonce')!
    challenge = q.get('code_challenge')!
    code = crypto.randomUUID()
    res.writeHead(302, { location: q.get('redirect_uri') + '?code=' + code + '&state=' + q.get('state') })
    return res.end()
  }
  if (path === '/oauth2/v3/certs')
    return res.end(
      JSON.stringify({ keys: [{ ...(await exportJWK(signed.publicKey)), kid: 'key', alg: 'RS256' }] }),
    )
  let text = ''
  for await (const b of req) text += b
  if (path === '/token') {
    const form = new URLSearchParams(text)
    if (
      form.get('code') !== code ||
      (await digest(form.get('code_verifier') || '')) !== challenge ||
      form.get('redirect_uri') !== url('/api/auth/callback')
    ) {
      res.writeHead(400)
      return res.end('{}')
    }
    code = ''
    const token = await new SignJWT({
      email: 'demo@example.invalid',
      email_verified: true,
      nonce: badNonce ? 'wrong' : nonce,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'key' })
      .setIssuedAt()
      .setExpirationTime('5m')
      .setIssuer('https://accounts.google.com')
      .setAudience(form.get('client_id')!)
      .setSubject('user-123')
      .sign(signed.privateKey)
    return res.end(JSON.stringify({ id_token: token }))
  }
  seen.push({
    path,
    data:
      path === '/v1/checkout/sessions' ? Object.fromEntries(new URLSearchParams(text)) : JSON.parse(text),
  })
  res.end(
    JSON.stringify({
      url: 'https://example.invalid/stripe',
      checkout_url: 'https://example.invalid/checkout',
    }),
  )
})
before(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      cf: false,
      modules: true,
      script: 'export default { fetch(){return new Response()} }',
      d1Databases: ['DB'],
      host: '127.0.0.1',
      port: 0,
      inspectorPort: undefined,
    }),
  )
  const db = await mf.getD1Database('DB')
  for (const file of (await readdir('migrations')).sort()) {
    const parts = (await readFile('migrations/' + file, 'utf8')).split(';').filter((s) => s.trim())
    await db.batch(parts.map((sql) => db.prepare(sql)))
  }
  env = {
    DB: db as unknown as Env['DB'],
    ASSETS: {
      async fetch(r) {
        const name = new URL(r.url).pathname
        const html =
          name === '/invite.html'
            ? '<html><head><meta property="og:image" content="/dealt-0.png"><meta name="twitter:image" content="/dealt-0.png"></head><div id="invitation"></div></html>'
            : '<html><head></head>Maker</html>'
        return new Response(html, { headers: { 'Content-Type': 'text/html' } })
      },
    },
  }
  await new Promise<void>((ok) => oidc.listen(4873, '127.0.0.1', ok))
  const address = oidc.address()
  if (!address || typeof address === 'string') throw Error()
  local = 'http://127.0.0.1:' + address.port
  globalThis.fetch = async (input, init) => {
    const target = new URL(String(input))
    assert.ok(
      [
        'accounts.google.com',
        'www.googleapis.com',
        'oauth2.googleapis.com',
        'api.stripe.com',
        'test-api.creem.io',
        'api.pvuv.ai',
        'in.pvuv.ai',
      ].includes(target.hostname),
    )
    return realFetch(local + target.pathname + target.search, init)
  }
})
after(async () => {
  await Promise.all(background)
  globalThis.fetch = realFetch
  oidc.close()
  await mf?.dispose()
})
const run = (path: string, init: RequestInit = {}) =>
  worker.fetch(new Request(url(path), init), env, context)
const request = (
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  sid = cookie,
  ip = '127.0.0.1',
) =>
  run(path, {
    method,
    headers: { cookie: sid, origin: SITE_URL, 'Content-Type': 'application/json', 'cf-connecting-ip': ip },
    body: body ? JSON.stringify(body) : undefined,
  })
const state = async () => (await request('/api/session')).json()
test('未配置时诚实关闭登录和付款', async () => {
  assert.deepEqual(await state(), {
    auth: false,
    payments: false,
    price: '$4.99',
    user: null,
    paid: false,
    receipt: null,
  })
  assert.equal((await request('/api/checkout', {})).status, 503)
  assert.equal((await run('/api/auth/google')).headers.get('location'), url('/account?auth=off'))
  env.GOOGLE_CLIENT_ID = 'client'
  env.GOOGLE_CLIENT_SECRET = 'oidc-local'
  env.STRIPE_SECRET_KEY = 'local'
  env.STRIPE_WEBHOOK_SECRET = 'local-stripe'
  env.CREEM_API_KEY = 'creem_test_local'
  env.CREEM_PRODUCT_ID = 'local_product'
  env.CREEM_WEBHOOK_SECRET = 'local-creem'
})
async function authorize() {
  const login = await run('/api/auth/google')
  const flow = login.headers.get('set-cookie')!.split(';')[0]
  const redirect = login.headers.get('location')!
  assert.equal(new URL(redirect).searchParams.get('code_challenge_method'), 'S256')
  const grant = await fetch(redirect, { redirect: 'manual' })
  return { callback: grant.headers.get('location')!, flow }
}
test('假 OIDC 拒绝错误 state、nonce 和已消费的授权', async () => {
  badNonce = true
  const { callback, flow } = await authorize()
  assert.equal((await run(callback, { headers: { cookie: 'wrong' } })).status, 400)
  const rejected = await run(callback, { headers: { cookie: flow } })
  assert.equal(rejected.headers.get('location'), url('/account?auth=failed'))
  assert.equal((await run(callback, { headers: { cookie: flow } })).status, 400)
  badNonce = false
})
test('本机 OIDC 授权码、PKCE、JWT 和 D1 会话全流程', async () => {
  const { callback, flow } = await authorize()
  const result = await run(callback, { headers: { cookie: flow } })
  assert.equal(result.headers.get('location'), url('/account'))
  const value = result.headers.getSetCookie().find((s) => s.startsWith('__Host-daub-session='))!
  assert.match(value, /HttpOnly; Secure; SameSite=Lax/)
  cookie = value.split(';')[0]
  assert.equal((await state()).user, 'demo@example.invalid')
  assert.equal((await request('/api/prints', {})).status, 403)
  assert.equal((await request('/api/session?checkout=complete')).status, 200)
  assert.equal((await state()).paid, false)
})
test('多卡多设备版本校验、隔离、照片不出设备', async () => {
  const card = buildCard()
  card.cells[1].photo = 'private'
  assert.equal((await request('/api/cards', { card, version: 0 }, 'PUT')).status, 200)
  assert.equal((await request('/api/cards', { card: buildCard(), version: 0 }, 'PUT')).status, 200)
  assert.equal((await request('/api/cards', { card, version: 0 }, 'PUT')).status, 409)
  assert.equal((await request('/api/cards', { card, version: 1 }, 'PUT')).status, 200)
  assert.equal((await request('/api/cards', undefined, 'GET', '')).status, 401)
  const all = await (await request('/api/cards')).json()
  assert.equal(all.length, 2)
  assert.doesNotMatch(JSON.stringify(all), /private/)
})
test('匿名短链接、转义、三格与令牌删除', async () => {
  const card = buildCard()
  card.title = '<script>alert(1)</script>'
  card.cells[0].text = '<img onerror=alert(1)>'
  card.cells[1].photo = 'private'
  const res = await request('/api/shares', { card }, 'POST', '')
  const { id, secret } = await res.json()
  assert.equal(id.length, 10)
  const link = await run('/c/' + id)
  assert.equal(link.headers.get('x-robots-tag'), 'noindex,nofollow')
  const html = await link.text()
  assert.match(html, /&lt;script&gt;/)
  assert.doesNotMatch(html, /<img onerror|private/)
  assert.ok(!html.includes(secret))
  const endpoint = '/api/shares/' + id
  const call = { name: '<Ava>', picks: [0, 2, 3], color: 2 }
  for (const picks of [[0], [0, 0, 0], [0, 1, 12], [1, 2, 25]]) {
    assert.equal((await request(endpoint + '/calls', { ...call, picks })).status, 400)
  }
  assert.equal((await request(endpoint + '/calls', call)).status, 200)
  assert.equal((await request(endpoint + '/calls', call)).status, 409)
  assert.equal((await request(endpoint + '/manage', {})).status, 403)
  const managed = await (await request(endpoint + '/manage', { secret })).json()
  assert.equal(managed.calls[0].name, call.name)
  assert.deepEqual(
    managed.calls[0].picks.map((p: { i: number }) => p.i),
    call.picks,
  )
  assert.equal((await request(endpoint, { secret: 'bad' }, 'DELETE')).status, 403)
  assert.equal((await request(endpoint, { secret }, 'DELETE')).status, 200)
  assert.equal((await request(endpoint)).status, 404)
})
test('8 种分享纸墨分别写入 OG 和 Twitter，保留 noindex 与正文', async () => {
  for (let i = 0; i < 8; i++) {
    const card = { ...buildCard(), style: i, title: 'Private goal' }
    const id = 'preview00' + i
    await env.DB.prepare('INSERT INTO shares(id,secret,owner,card_id,content) VALUES(?,?,?,?,?)')
      .bind(id, 'test', null, card.id, JSON.stringify(card))
      .run()
    const response = await run('/c/' + id)
    assert.equal(response.headers.get('x-robots-tag'), 'noindex,nofollow')
    const [head, body] = (await response.text()).split('</head>')
    assert.equal(head.split('/dealt-' + i + '.png').length, 3)
    assert.ok(!head.includes(card.title))
    assert.ok(body.includes(card.title))
  }
})
test('拒绝超长、跨站请求、未购纸墨和高频创建', async () => {
  const card = buildCard()
  assert.equal((await request('/api/shares', { card: { ...card, style: 5 } })).status, 403)
  assert.equal((await request('/api/shares', { card: { ...card, title: 'a'.repeat(40) } })).status, 400)
  assert.equal((await request('/api/shares', { body: 'x'.repeat(17000) })).status, 413)
  assert.equal(
    (
      await run('/api/shares', {
        method: 'POST',
        headers: { origin: 'https://example.invalid' },
        body: '{}',
      })
    ).status,
    403,
  )
  // 会场选手共用一个出口 IP，上限要容得下整场，同时仍能挡住脚本刷接口。
  for (let i = 0; i <= 600; i++) {
    const res = await request('/api/shares', { card }, 'POST', '', '192.0.2.10')
    assert.equal(res.status, i < 600 ? 201 : 429)
  }
})
test('页面来源策略保留站点来源，统计信标不会变成 null 来源', async () => {
  const res = await run('/')
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
})
const sentTime = () => Math.floor(Date.now() / 1000)
async function notify(provider: string, msg: unknown, secret?: string, ts = sentTime()) {
  const body = JSON.stringify(msg),
    stripe = provider === 'stripe'
  const sig = createHmac('sha256', secret || 'local-' + provider)
    .update(stripe ? ts + '.' + body : body)
    .digest('hex')
  const headers: Record<string, string> = stripe
    ? { 'stripe-signature': 't=' + ts + ',v1=' + sig }
    : { 'creem-signature': sig }
  return run('/api/webhooks/' + provider, {
    method: 'POST',
    headers: new Headers(headers as Record<string, string>),
    body,
  })
}
for (const provider of ['stripe', 'creem']) {
  const stripe = provider === 'stripe'
  let order: string
  const paid = (id: string, payment: string, amount = 499) =>
    stripe
      ? {
          id,
          type: 'checkout.session.completed',
          data: {
            object: {
              metadata: { order },
              payment_intent: payment,
              mode: 'payment',
              payment_status: 'paid',
              amount_total: amount,
              currency: 'usd',
            },
          },
        }
      : {
          id,
          eventType: 'checkout.completed',
          object: {
            request_id: order,
            order: {
              transaction: payment,
              product: 'local_product',
              amount,
              amount_paid: amount,
              currency: 'USD',
              type: 'one_time',
              status: 'paid',
            },
          },
        }
  const refund = (id: string, payment: string) =>
    stripe
      ? { id, type: 'charge.refunded', data: { object: { payment_intent: payment, amount_refunded: 499 } } }
      : {
          id,
          eventType: 'refund.created',
          object: { status: 'succeeded', refund_amount: 499, transaction: { id: payment } },
        }
  test(provider + ' 服务端固定商品及金额，不采信用户参数', async () => {
    env.PAYMENT_PROVIDER = provider
    assert.equal((await request('/api/checkout', { price: 1 })).status, 200)
    const create = seen.at(-1)!.data
    assert.equal(
      stripe ? create['line_items[0][price_data][unit_amount]'] : create.product_id,
      stripe ? '499' : 'local_product',
    )
    order = stripe ? create.client_reference_id : create.request_id
    assert.equal((await notify(provider, paid('wrong', 'p', 1))).status, 400)
    assert.equal((await state()).paid, false)
  })
  test(provider + ' 伪造签名被拒绝', async () => {
    assert.equal((await notify(provider, paid('fake', 'p'), 'wrong')).status, 400)
    if (stripe)
      assert.equal((await notify(provider, paid('late', 'p'), undefined, sentTime() - 400)).status, 400)
    assert.equal((await state()).paid, false)
  })
  test(provider + ' 退款先到，后来的支付不恢复权益', async () => {
    assert.equal((await notify(provider, refund('earlier', 'p0'))).status, 200)
    assert.equal((await notify(provider, paid('later', 'p0'))).status, 200)
    assert.equal((await state()).paid, false)
  })
  test(provider + ' 并发重复和不同事件号同笔交易只发放一次', async () => {
    env.PVUV_SITE_ID = 'local-test'
    const payment = paid('paid', 'p1')
    const responses = await Promise.all([
      notify(provider, payment),
      notify(provider, payment),
      notify(provider, paid('duplicate', 'p1')),
    ])
    const results = await Promise.all(responses.map((r) => r.json()))
    assert.equal(results.filter((r) => r.issued).length, 1)
    assert.equal((await state()).paid, true)
    assert.equal((await request('/api/prints', {})).status, 200)
    await Promise.all(background)
    assert.equal(
      seen.filter((t) => t.path === '/in' && t.data.e === 'purchase' && t.data.p.order === order).length,
      1,
    )
  })
  test(provider + ' 退款收回，旧付款重放不生效', async () => {
    assert.equal((await notify(provider, refund('refund', 'p1'))).status, 200)
    assert.equal((await notify(provider, paid('again', 'p1'))).status, 200)
    assert.equal((await state()).paid, false)
    assert.equal((await request('/api/prints', {})).status, 403)
  })
}
test('PVUV 按配置注入、页面爬虫上报、排除查询串和资产', async () => {
  env.PVUV_INGEST_TOKEN = 'local'
  const headers = { 'user-agent': 'GPTBot', 'cf-connecting-ip': '192.0.2.20' }
  const page = await run('/ideas?q=private', { headers })
  assert.match(await page.text(), /<script defer src="https:\/\/www.pvuv.ai\/f.js".*data-site="local-test"/)
  await run('/a.jpg', { headers })
  await run('/api/session', { headers })
  await run('/sitemap.xml', { headers, method: 'HEAD' })
  await Promise.all(background)
  assert.deepEqual(
    seen
      .filter((t) => t.path.includes('crawler_hits'))
      .map((t) => t.data.hits[0].path)
      .sort(),
    ['/ideas', '/sitemap.xml'],
  )
  delete env.PVUV_SITE_ID
  assert.doesNotMatch(await (await run('/')).text(), /pvuv.ai/)
})
test('退出后旧会话失效', async () => {
  await request('/api/auth/logout', {})
  assert.equal((await state()).user, null)
})
