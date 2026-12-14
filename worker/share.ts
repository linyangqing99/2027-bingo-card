import { type Card, valid, isFree } from '../src/model'
import { type Account, type Env, check, json, digest, token, limit, entitled, input } from './common'
export function sanitize(c: Card): Card {
  check(valid(c), 400, 'Check the title, grid and goal lengths.')
  return {
    id: c.id,
    title: c.title,
    size: c.size,
    style: c.style,
    themes: c.themes,
    free: c.free,
    cells: c.cells.map((t) => ({
      text: t.text,
      locked: t.locked,
      mark: t.mark ? { seed: t.mark.seed, x: t.mark.x, y: t.mark.y } : undefined,
    })),
  }
}
type ShareRow = { id: string; secret: string; content: string; owner: string | null }
export async function snapshot(id: string, env: Env) {
  return env.DB.prepare('SELECT * FROM shares WHERE id=?').bind(id).first<ShareRow>()
}
export async function sharing(r: Request, env: Env, user: Account | null, path: string) {
  const match = path.match(/^\/api\/shares(?:\/([\w-]{10})(?:\/(calls|manage))?)?$/)
  check(match, 404)
  const [, id, act] = match
  if (!id && r.method === 'GET') {
    check(user, 401)
    return json(
      (
        await env.DB.prepare('SELECT id,card_id FROM shares WHERE owner=? ORDER BY created DESC LIMIT 100')
          .bind(user.id)
          .all()
      ).results,
    )
  }
  if (id && !act && r.method === 'GET') {
    const row = await snapshot(id, env)
    check(row, 404)
    return json(JSON.parse(row.content))
  }
  const body = await input(r)
  if (!id && r.method === 'POST') {
    await limit(r, env, 'create', 600)
    const card = sanitize(body.card)
    check(card.style < 4 || (await entitled(env, user)), 403, 'Unlock this paper or use a free style.')
    const key = token(7),
      secret = token()
    await env.DB.prepare('INSERT INTO shares(id,secret,owner,card_id,content) VALUES(?,?,?,?,?)')
      .bind(key, await digest(secret), user?.id ?? null, card.id, JSON.stringify(card))
      .run()
    return json({ id: key, secret }, 201)
  }
  check(id, 405)
  const share = await snapshot(id, env)
  check(share, 404, 'That invitation has been removed.')
  const card: Card = JSON.parse(share.content)
  if (act === 'calls' && r.method === 'POST') {
    await limit(r, env, 'call', 1200)
    const { name, picks, color } = body
    check(
      typeof name === 'string' && name.trim().length > 0 && name.length <= 28 && !/[\x00-\x1f]/.test(name),
    )
    check(
      Array.isArray(picks) &&
        picks.length === 3 &&
        new Set(picks).size === 3 &&
        picks.every(
          (i) =>
            Number.isInteger(i) &&
            card.cells[i] &&
            !isFree(card, i) &&
            !card.cells[i].mark &&
            card.cells[i].text.trim(),
        ) &&
        Number.isInteger(color) &&
        color >= 0 &&
        color < 5,
      400,
      'Pick three different unfinished goals.',
    )
    const result = await env.DB.prepare(
      `INSERT OR IGNORE INTO calls(share,name,picks,color)
      SELECT ?,?,?,? WHERE (SELECT count(*) FROM calls WHERE share=?)<100`,
    )
      .bind(id, name.trim(), JSON.stringify(picks), color, id)
      .run()
    check(result.meta.changes, 409, 'That name is taken or this card has reached 100 calls.')
    return json({ ok: true })
  }
  check(
    (user && user.id === share.owner) ||
      (typeof body.secret === 'string' && (await digest(body.secret)) === share.secret),
    403,
    'Only the card owner can do that.',
  )
  if (r.method === 'DELETE' && !act) {
    await env.DB.prepare('DELETE FROM shares WHERE id=?').bind(id).run()
    return json({ ok: true })
  }
  check(act === 'manage' && r.method === 'POST', 405)
  const calls = (
    await env.DB.prepare('SELECT name,picks,color FROM calls WHERE share=? ORDER BY created DESC')
      .bind(id)
      .all<{ name: string; picks: string; color: number }>()
  ).results
  return json({
    title: card.title,
    calls: calls.map((c) => ({
      ...c,
      picks: JSON.parse(c.picks).map((i: number) => ({ i, text: card.cells[i].text })),
    })),
  })
}
