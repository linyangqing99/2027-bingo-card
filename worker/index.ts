import { type Env, type Context, Failure, check, json, entitled, input } from './common'
import { sharing, snapshot } from './share'
import { crawler } from './stats'
import { invitation } from '../src/share-view'
import { esc } from '../src/model'
import { account, auth, authEnabled, cloud } from './auth'
import { checkout, enabled, webhook } from './payments'
import { price } from './price'

async function handle(r: Request, env: Env, ctx: Context) {
  const u = new URL(r.url),
    path = u.pathname
  if (path.startsWith('/api/')) {
    if (path.startsWith('/api/webhooks/')) return webhook(r, env, ctx, path.slice(14))
    if (path.startsWith('/api/auth/')) return auth(r, env, path)
    const user = await account(r, env)
    if (path === '/api/session' && r.method === 'GET') {
      const receipt = user
        ? await env.DB.prepare(
            'SELECT payment,provider,created FROM entitlements WHERE owner=? ORDER BY created DESC LIMIT 1',
          )
            .bind(user.id)
            .first()
        : null
      return json({
        auth: authEnabled(env),
        payments: enabled(env),
        price,
        user: user?.email || null,
        paid: !!receipt,
        receipt,
      })
    }
    if (path === '/api/cards') return cloud(r, env, user)
    if (path === '/api/checkout') return checkout(r, env, user)
    if (path === '/api/prints' && r.method === 'POST') {
      await input(r)
      check(await entitled(env, user), 403, 'Unlock Print Shop or choose a free print.')
      return json({ ok: true })
    }
    if (path.startsWith('/api/shares')) return sharing(r, env, user, path)
    return json({ error: 'Not found.' }, 404)
  }
  check(r.method === 'GET' || r.method === 'HEAD', 405)
  const invite = path.match(/^\/c\/([\w-]{10})$/)
  const shared = invite ? await snapshot(invite[1], env) : null
  const asset = async (name: string) => {
    const uri = new URL(r.url)
    uri.pathname = name
    const found = await env.ASSETS.fetch(new Request(uri, { redirect: 'manual' }))
    const next = found.status >= 300 && found.status < 400 && found.headers.get('location')
    // Pages stores index.html at / and ideas.html at /ideas.
    return next ? env.ASSETS.fetch(new Request(new URL(next, uri))) : found
  }
  const file =
    path === '/invite'
      ? '/404.html'
      : path === '/'
        ? '/index.html'
        : shared
          ? '/invite.html'
          : path.includes('.')
            ? path
            : path + '.html'
  let resp = await asset(file)
  const missing = path.endsWith('.html') || file === '/404.html' || !resp.ok
  if (missing) resp = await asset('/404.html')
  if (!resp.headers.get('content-type')?.includes('html')) return resp
  let html = await resp.text()
  const status = missing ? 404 : resp.status
  if (env.PVUV_SITE_ID)
    html = html.replace(
      '</head>',
      `<script defer src="https://www.pvuv.ai/f.js" data-api="https://in.pvuv.ai" data-site="${esc(env.PVUV_SITE_ID)}"></script></head>`,
    )
  if (shared) {
    const card = JSON.parse(shared.content)
    html = html
      .replaceAll('/dealt-0.png"', '/dealt-' + card.style + '.png"')
      .replaceAll('/invite"', path + '"')
      .replace(/<div id="invitation">[\s\S]*?<\/div>/, () => invitation(card))
  }
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': shared ? 'private,no-store' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' blob: data:; script-src 'self' https://www.pvuv.ai; connect-src 'self' https://in.pvuv.ai; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  })
  if (invite || u.hostname.endsWith('.pages.dev')) headers.set('X-Robots-Tag', 'noindex,nofollow')
  return new Response(r.method === 'HEAD' ? null : html, { status, headers })
}
export default {
  async fetch(request: Request, env: Env, ctx: Context) {
    let response
    try {
      response = await handle(request, env, ctx)
    } catch (err) {
      if (err instanceof Failure) response = json({ error: err.message }, err.status)
      else {
        console.error('Request failed', err instanceof Error ? err.name : 'unknown')
        response = json({ error: 'Service unavailable. Please retry.' }, 500)
      }
    }
    crawler(request, response.status, env, ctx)
    return response
  },
}
