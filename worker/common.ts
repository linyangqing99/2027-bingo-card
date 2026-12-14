import type { D1Database } from '@cloudflare/workers-types'
import { SITE_URL } from '../src/config'

export interface Env {
  DB: D1Database
  ASSETS: { fetch(request: Request): Promise<Response> }
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  PAYMENT_PROVIDER?: string
  STRIPE_SECRET_KEY?: string
  STRIPE_WEBHOOK_SECRET?: string
  CREEM_API_KEY?: string
  CREEM_PRODUCT_ID?: string
  CREEM_WEBHOOK_SECRET?: string
  PVUV_SITE_ID?: string
  PVUV_INGEST_TOKEN?: string
}
export interface Context {
  waitUntil(p: Promise<unknown>): void
}
export type Account = { id: string; email: string }
export class Failure extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg)
  }
}
export function check(value: unknown, status = 400, msg = 'Check the form and try again.'): asserts value {
  if (!value) throw new Failure(status, msg)
}
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
export const bytes = (s: string) => new TextEncoder().encode(s)
const base64 = (data: Uint8Array) =>
  btoa(String.fromCharCode(...data))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
export const token = (size = 32) => base64(crypto.getRandomValues(new Uint8Array(size)))
export const digest = async (v: string) =>
  base64(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(v))))
export async function raw(r: Request, max = 16000) {
  check(Number(r.headers.get('content-length') || 0) <= max, 413, 'That card is too large.')
  const reader = r.body?.getReader()
  check(reader)
  const data = new Uint8Array(max)
  let offset = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    check(offset + value.byteLength <= max, 413, 'Request too large.')
    data.set(value, offset)
    offset += value.byteLength
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, offset))
}
export function parse(text: string) {
  try {
    const obj = JSON.parse(text)
    check(obj && typeof obj === 'object' && !Array.isArray(obj))
    return obj
  } catch {
    throw new Failure(400, 'Invalid JSON.')
  }
}
export async function input(r: Request) {
  check(
    !r.headers.has('origin') ||
      r.headers.get('origin') === SITE_URL ||
      r.headers.get('origin') === new URL(r.url).origin,
    403,
    'Open this page on the original site.',
  )
  check(r.headers.get('content-type')?.split(';')[0] === 'application/json', 415)
  return parse(await raw(r))
}
export async function limit(r: Request, env: Env, area: string, max: number, period = 3600) {
  const ip = await digest((r.headers.get('cf-connecting-ip') || 'local') + area)
  const expires = Math.floor(Date.now() / 1000 / period) * period + period
  const id = ip + expires
  const result = await env.DB.prepare(
    `INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits`,
  )
    .bind(id, expires, max)
    .first()
  check(result, 429, 'Too many tries. Please come back later.')
  if (Math.random() < 0.08) await env.DB.prepare('DELETE FROM limits WHERE expires<unixepoch()').run()
}
export async function entitled(env: Env, user: Account | null) {
  return (
    !!user &&
    !!(await env.DB.prepare('SELECT 1 FROM entitlements WHERE owner=? LIMIT 1').bind(user.id).first())
  )
}
