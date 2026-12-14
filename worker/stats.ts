import { type Env, type Context } from './common'
import { url } from '../src/config'
const agents =
  /chatgpt-user|oai-searchbot|gptbot|perplexity-user|perplexitybot|claude-user|claude-searchbot|claudebot|bingbot|googlebot|applebot|duckduckbot|duckassistbot|yandexbot|meta-externalagent|bytespider/i
export function crawler(request: Request, status: number, env: Env, ctx: Context) {
  const ua = request.headers.get('user-agent') || '',
    path = new URL(request.url).pathname
  if (
    !env.PVUV_SITE_ID ||
    !env.PVUV_INGEST_TOKEN ||
    !['GET', 'HEAD'].includes(request.method) ||
    !agents.test(ua) ||
    path.startsWith('/api/') ||
    path.startsWith('/_') ||
    /\.(?!(?:html?|txt|xml|md)$)[a-z0-9]{1,8}$/i.test(path)
  )
    return
  const cf = (request as Request & { cf?: { asn: number; asOrganization: string } }).cf
  ctx.waitUntil(
    fetch('https://api.pvuv.ai/v1/sites/' + encodeURIComponent(env.PVUV_SITE_ID) + '/crawler_hits', {
      method: 'POST',
      signal: AbortSignal.timeout(3000),
      headers: { authorization: 'Bearer ' + env.PVUV_INGEST_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({
        hits: [
          {
            ua,
            path,
            ip: request.headers.get('cf-connecting-ip'),
            status,
            asn: cf?.asn,
            as_org: cf?.asOrganization,
            ts: Date.now(),
          },
        ],
      }),
    }).catch(() => {}),
  )
}
export function purchase(env: Env, ctx: Context, order: string) {
  if (!env.PVUV_SITE_ID) return
  ctx.waitUntil(
    fetch('https://in.pvuv.ai/in', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify({
        s: env.PVUV_SITE_ID,
        e: 'purchase',
        u: url('/account'),
        ts: Date.now(),
        p: { order },
      }),
    }).catch(() => {}),
  )
}
