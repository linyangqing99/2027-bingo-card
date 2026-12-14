import { SITE_NAME, url } from '../src/config'
import { PRICE_CENTS } from './price'
import {
  type Env,
  type Context,
  type Account,
  bytes,
  raw,
  parse,
  input,
  check,
  entitled,
  limit,
  json,
} from './common'
import { purchase } from './stats'

type Provider = 'stripe' | 'creem'
type Receipt = { event: string; payment: string; order?: string; refund: boolean }
interface Adapter {
  enabled: (env: Env) => boolean
  create: (order: string, env: Env) => Promise<string>
  receive: (request: Request, text: string, env: Env) => Promise<Receipt | null>
}
const success = url('/account?checkout=complete')
async function signed(secret: string | undefined, message: string, values: string[]) {
  check(secret, 503, 'Payments are off.')
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  for (const hex of values) {
    if (!/^[a-f0-9]{64}$/i.test(hex)) continue
    const sig = new Uint8Array(hex.match(/../g)!.map((pair) => parseInt(pair, 16)))
    if (await crypto.subtle.verify('HMAC', key, sig, bytes(message))) return
  }
  check(false, 400, 'Invalid webhook signature.')
}
async function checkoutPost(endpoint: string, headers: HeadersInit, body: BodyInit) {
  const res = await fetch(endpoint, { method: 'POST', headers, body, signal: AbortSignal.timeout(11000) })
  check(res.ok, 502, 'Checkout is unavailable. No payment was taken here.')
  const data = (await res.json()) as { url?: string; checkout_url?: string }
  const link = data.url || data.checkout_url
  check(link && new URL(link).protocol === 'https:', 502)
  return link
}
const stripe: Adapter = {
  enabled: (env) => !!(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET),
  create: (order, env) =>
    checkoutPost(
      'https://api.stripe.com/v1/checkout/sessions',
      {
        authorization: 'Bearer ' + env.STRIPE_SECRET_KEY,
        'Idempotency-Key': order,
      },
      new URLSearchParams({
        mode: 'payment',
        success_url: success,
        cancel_url: url('/pricing'),
        client_reference_id: order,
        'metadata[order]': order,
        'payment_intent_data[metadata][order]': order,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][product_data][name]': SITE_NAME + ' Print Shop',
        'line_items[0][price_data][unit_amount]': String(PRICE_CENTS),
        'adaptive_pricing[enabled]': 'false',
      }),
    ),
  async receive(r, text, env) {
    const parts = (r.headers.get('stripe-signature') || '').split(',').map((s) => s.trim())
    const ts = parts.find((s) => s.startsWith('t='))?.slice(2)
    check(
      ts && /^\d+$/.test(ts) && Math.abs(Date.now() / 1000 - Number(ts)) <= 300,
      400,
      'Expired signature.',
    )
    await signed(
      env.STRIPE_WEBHOOK_SECRET,
      ts + '.' + text,
      parts.filter((s) => s.startsWith('v1=')).map((s) => s.slice(3)),
    )
    const { type, id, data } = parse(text),
      obj = data?.object
    if (
      (type === 'charge.refunded' && obj?.amount_refunded > 0) ||
      (['refund.created', 'refund.updated'].includes(type) && obj?.status === 'succeeded' && obj.amount > 0)
    ) {
      return { event: id, payment: obj.payment_intent, refund: true }
    }
    if (
      !['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(type) ||
      obj?.payment_status !== 'paid'
    )
      return null
    check(
      obj.mode === 'payment' && obj.amount_total === PRICE_CENTS && obj.currency === 'usd',
      400,
      'Unexpected checkout total.',
    )
    return { event: id, order: obj.metadata?.order, payment: obj.payment_intent, refund: false }
  },
}
const creem: Adapter = {
  enabled: (env) => !!(env.CREEM_API_KEY && env.CREEM_PRODUCT_ID && env.CREEM_WEBHOOK_SECRET),
  create: (order, env) =>
    checkoutPost(
      (env.CREEM_API_KEY?.startsWith('creem_test_')
        ? 'https://test-api.creem.io'
        : 'https://api.creem.io') + '/v1/checkouts',
      { 'x-api-key': env.CREEM_API_KEY!, 'content-type': 'application/json' },
      JSON.stringify({
        product_id: env.CREEM_PRODUCT_ID,
        request_id: order,
        units: 1,
        success_url: success,
        metadata: { order },
      }),
    ),
  async receive(r, text, env) {
    await signed(env.CREEM_WEBHOOK_SECRET, text, [r.headers.get('creem-signature') || ''])
    const { id, eventType, object: o } = parse(text)
    if (eventType === 'refund.created' && o?.status === 'succeeded' && o.refund_amount > 0) {
      const transaction = o.transaction
      return {
        event: id,
        payment: typeof transaction === 'object' ? transaction.id : transaction,
        refund: true,
      }
    }
    if (eventType !== 'checkout.completed' || o?.order?.status !== 'paid') return null
    const order = o.order
    check(
      env.CREEM_PRODUCT_ID &&
        order.product === env.CREEM_PRODUCT_ID &&
        order.amount === PRICE_CENTS &&
        order.amount_paid >= PRICE_CENTS &&
        order.currency?.toUpperCase() === 'USD' &&
        order.type !== 'recurring',
      400,
      'Unexpected product or price.',
    )
    return {
      event: id,
      order: o.request_id || o.metadata?.order,
      payment: typeof order.transaction === 'object' ? order.transaction.id : order.transaction,
      refund: false,
    }
  },
}
const providers = { stripe, creem }
export const selected = (env: Env): Provider => (env.PAYMENT_PROVIDER === 'creem' ? 'creem' : 'stripe')
export function enabled(env: Env) {
  return (
    (!env.PAYMENT_PROVIDER || ['stripe', 'creem'].includes(env.PAYMENT_PROVIDER)) &&
    providers[selected(env)].enabled(env)
  )
}
export async function checkout(r: Request, env: Env, user: Account | null) {
  check(r.method === 'POST', 405)
  await input(r)
  check(enabled(env), 503, 'Payments are not enabled on this site yet.')
  check(user, 401, 'Sign in before checkout.')
  check(!(await entitled(env, user)), 409, 'You already own Print Shop.')
  await limit(r, env, 'checkout', 200)
  const order = crypto.randomUUID(),
    provider = selected(env)
  await env.DB.prepare('INSERT INTO checkouts(id,owner,provider) VALUES (?,?,?)')
    .bind(order, user.id, provider)
    .run()
  const redirect = await providers[provider].create(order, env)
  return json({ redirect })
}
export async function webhook(r: Request, env: Env, ctx: Context, provider: string) {
  check(r.method === 'POST' && (provider === 'stripe' || provider === 'creem'), 404)
  const msg = await providers[provider].receive(r, await raw(r, 262144), env)
  if (!msg) return json({ ignored: true })
  const { event, payment, order, refund } = msg
  check(typeof payment === 'string' && payment && typeof event === 'string' && event)
  if (!refund) {
    check(
      typeof order === 'string' &&
        order &&
        (await env.DB.prepare('SELECT 1 FROM checkouts WHERE id=? AND provider=?')
          .bind(order, provider)
          .first()),
      400,
      'Unknown checkout.',
    )
  }
  // A refund creates a permanent tombstone even if delivery precedes payment.
  const record = env.DB.prepare(
    'INSERT OR IGNORE INTO events(provider,event_id,payment,kind) VALUES(?,?,?,?)',
  ).bind(provider, event, payment, refund ? 'refund' : 'payment')
  const apply = refund
    ? env.DB.prepare(
        `INSERT INTO receipts(provider,payment,revoked) SELECT ?,?,1 WHERE changes()=1
      ON CONFLICT(provider,payment) DO UPDATE SET revoked=1`,
      ).bind(provider, payment)
    : env.DB.prepare(
        'INSERT OR IGNORE INTO receipts(provider,payment,checkout) SELECT ?,?,? WHERE changes()=1',
      ).bind(provider, payment, order!)
  const [saved, result] = await env.DB.batch([record, apply])
  if (!refund && result.meta.changes) purchase(env, ctx, order!)
  return json({ ok: true, duplicate: !saved.meta.changes, issued: !!result.meta.changes && !refund })
}
