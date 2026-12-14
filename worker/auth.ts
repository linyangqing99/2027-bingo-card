import { createRemoteJWKSet, jwtVerify } from 'jose'
import { url } from '../src/config'
import { type Env, type Account, check, token, digest, json, input, limit } from './common'
import { sanitize } from './share'

const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const callback = url('/api/auth/callback')
const stateName = '__Host-daub-state',
  sessionName = '__Host-daub-session'
const cookie = (r: Request, key: string) =>
  r.headers
    .get('cookie')
    ?.split(/;\s*/)
    .find((c) => c.startsWith(key + '='))
    ?.slice(key.length + 1)
const set = (key: string, value: string, ttl: number) =>
  key + '=' + value + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=' + ttl
function redirect(location: string, cookies: string[]) {
  const headers = new Headers({ location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
  for (const value of cookies) headers.append('set-cookie', value)
  return new Response(null, { status: 303, headers })
}
export const authEnabled = (env: Env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
export async function auth(r: Request, env: Env, path: string) {
  if (path === '/api/auth/logout' && r.method === 'POST') {
    await input(r)
    const id = cookie(r, sessionName)
    if (id)
      await env.DB.prepare('DELETE FROM sessions WHERE id=?')
        .bind(await digest(id))
        .run()
    const res = json({ ok: true })
    res.headers.append('Set-Cookie', set(sessionName, '', 0))
    return res
  }
  check(r.method === 'GET', 405)
  if (!authEnabled(env)) return redirect(url('/account?auth=off'), [])
  const client_id = env.GOOGLE_CLIENT_ID!,
    client_secret = env.GOOGLE_CLIENT_SECRET!
  if (path === '/api/auth/google') {
    await limit(r, env, 'login', 600)
    const state = token(),
      nonce = token(),
      verifier = token(48)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM authorizations WHERE expires<unixepoch()'),
      env.DB.prepare('DELETE FROM sessions WHERE expires<unixepoch()'),
      env.DB.prepare('INSERT INTO authorizations VALUES(?,?,?,unixepoch()+600)').bind(
        await digest(state),
        verifier,
        nonce,
      ),
    ])
    const q = new URLSearchParams({
      client_id,
      redirect_uri: callback,
      response_type: 'code',
      scope: 'openid email',
      state,
      nonce,
      code_challenge: await digest(verifier),
      code_challenge_method: 'S256',
    })
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q, [set(stateName, state, 600)])
  }
  check(path === '/api/auth/callback', 404)
  const q = new URL(r.url).searchParams,
    code = q.get('code'),
    state = q.get('state')
  check(code && state && state === cookie(r, stateName), 400, 'This sign-in link expired. Start again.')
  const flow = await env.DB.prepare(
    'DELETE FROM authorizations WHERE state=? AND expires>unixepoch() RETURNING nonce,verifier',
  )
    .bind(await digest(state))
    .first<{ nonce: string; verifier: string }>()
  check(flow, 400, 'This sign-in link expired. Start again.')
  const clear = set(stateName, '', 0)
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id,
        client_secret,
        redirect_uri: callback,
        code,
        code_verifier: flow.verifier,
      }),
      signal: AbortSignal.timeout(9000),
    })
    check(res.ok, 401)
    const { id_token } = (await res.json()) as { id_token: string }
    const { payload } = await jwtVerify(id_token, jwks, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: client_id,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'sub'],
      maxTokenAge: 600,
    })
    check(
      payload.nonce === flow.nonce &&
        payload.sub &&
        typeof payload.email === 'string' &&
        payload.email_verified === true &&
        (!payload.azp || payload.azp === client_id),
      401,
    )
    const sid = token(),
      ttl = 2592000
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO accounts(id,email) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email',
      ).bind(payload.sub, payload.email),
      env.DB.prepare('INSERT INTO sessions VALUES(?,?,unixepoch()+?)').bind(
        await digest(sid),
        payload.sub,
        ttl,
      ),
    ])
    return redirect(url('/account'), [clear, set(sessionName, sid, ttl)])
  } catch {
    return redirect(url('/account?auth=failed'), [clear])
  }
}
export async function account(r: Request, env: Env) {
  const sid = cookie(r, sessionName)
  if (!sid) return null
  return env.DB.prepare(
    'SELECT a.id,a.email FROM accounts a JOIN sessions s ON s.account=a.id WHERE s.id=? AND s.expires>unixepoch()',
  )
    .bind(await digest(sid))
    .first<Account>()
}
export async function cloud(r: Request, env: Env, user: Account | null) {
  check(user, 401, 'Sign in to save to the cloud.')
  if (r.method === 'GET') {
    const result = await env.DB.prepare(
      'SELECT content,version FROM cards WHERE owner=? ORDER BY updated DESC',
    )
      .bind(user.id)
      .all<{ content: string; version: number }>()
    return json(result.results.map((row) => ({ card: JSON.parse(row.content), version: row.version })))
  }
  check(r.method === 'PUT', 405)
  const data = await input(r),
    card = sanitize(data.card)
  check(Number.isSafeInteger(data.version) && data.version >= 0)
  const stmt =
    data.version === 0
      ? env.DB.prepare(
          'INSERT OR IGNORE INTO cards(owner,id,content,version) VALUES(?,?,?,1) RETURNING version',
        ).bind(user.id, card.id, JSON.stringify(card))
      : env.DB.prepare(
          'UPDATE cards SET content=?,version=version+1,updated=unixepoch() WHERE owner=? AND id=? AND version=? RETURNING version',
        ).bind(JSON.stringify(card), user.id, card.id, data.version)
  const row = await stmt.first()
  check(row, 409, 'This card changed on another device.')
  return json(row)
}
