import { type Card, clean, esc } from './model'
import { card, hooks, saves, readOwned, switchCard, path, type Save } from './store'
import { $, all, api, show, close, error, toast, event, busy, write, read, delay } from './ui'

type Session = {
  auth: boolean
  payments: boolean
  price: string
  user: string | null
  paid: boolean
  receipt: { provider: string; payment: string; created: number } | null
}
export let session: Session | undefined
let syncing = false,
  queued = false,
  tid = 0
function status(value: string) {
  for (const el of all('[data-sync]')) el.textContent = value
}
function persist(list: Record<string, Save>) {
  write('cards', list)
}
async function sync() {
  if (!session?.user) return
  if (syncing) {
    queued = true
    return
  }
  syncing = true
  status('Syncing…')
  try {
    const remote = await api<{ card: Card; version: number }[]>('cards')
    const list = saves()
    let refreshed: Card | undefined
    for (const row of remote) {
      const existing = list[row.card.id]
      if (existing && row.version <= existing.version) continue
      if (existing?.dirty && JSON.stringify(clean(existing.card)) !== JSON.stringify(clean(row.card))) {
        const copy = structuredClone(existing.card)
        copy.id = crypto.randomUUID()
        copy.title = copy.title.slice(0, 26) + ' (copy)'
        list[copy.id] = { card: copy, dirty: true, at: Date.now(), version: 0 }
        toast('Another device edited this card. Your version is in My cards.')
      }
      row.card.cells.forEach((t, i) => {
        const old = existing?.card.cells[i]
        if (old?.photo && old.text === t.text) t.photo = old.photo
      })
      list[row.card.id] = { ...row, at: existing?.at ?? Date.now(), dirty: false }
      if (card.id === row.card.id || (!saves()[card.id] && path === '/' && !refreshed)) refreshed = row.card
    }
    persist(list)
    if (refreshed) switchCard(refreshed)
    for (const row of Object.values(list).filter((x) => x.dirty)) {
      const out = await api<{ version: number }>(
        'cards',
        { card: clean(row.card), version: row.version },
        'PUT',
      )
      const current = saves(),
        latest = current[row.card.id]
      if (latest) {
        latest.version = out.version
        latest.dirty = JSON.stringify(latest.card) !== JSON.stringify(row.card)
        persist(current)
        if (latest.dirty) queued = true
      }
    }
    const links = await api<{ id: string; card_id: string }[]>('shares')
    const local = readOwned()
    write('shares', [
      ...local.filter((x) => x.secret && !links.some((l) => l.id === x.id)),
      ...links.map((x) => local.find((l) => l.id === x.id) || x),
    ])
    hooks.calls()
    status('Synced across devices')
  } catch (e) {
    status('Saved locally. Sync pending.')
    if (e instanceof Error && e.message.includes('another device')) queued = true
  } finally {
    syncing = false
    if (queued) {
      queued = false
      schedule()
    }
  }
}
function schedule() {
  clearTimeout(tid)
  tid = window.setTimeout(sync, 500)
}
const off =
  'Sign-in isn’t enabled on this site yet. You can still make, save and print cards on this device.'
const google = '<a class="push yellow wide" href="/api/auth/google">Continue with Google</a>'
export async function accountPanel() {
  try {
    session = await api<Session>('session')
    if (session.user) {
      location.assign('/account')
      return
    }
    show(
      'Sign in',
      session.auth
        ? '<p>Sync your cards across devices and keep your Print Shop receipt.</p>' + google
        : '<p>' + off + '</p><button class="push yellow wide" data-act="close">Keep playing</button>',
    )
  } catch (e) {
    error(e)
  }
}
export async function checkout() {
  try {
    const s = (session = await api<Session>('session'))
    if (s.paid) {
      show(
        'Print Shop unlocked',
        '<p>Your account has access to every print.</p><button class="push yellow wide" data-act="export">Choose a print</button>',
      )
      return
    }
    if (!s.payments) {
      show(
        'Print Shop',
        '<p>Payments aren’t enabled on this site yet. You can preview every print and download the free formats.</p><button class="push yellow wide" data-act="export">Preview prints</button>',
      )
      return
    }
    if (!s.user) {
      show(
        'Sign in first',
        s.auth ? '<p>Keep your one-time purchase with your account.</p>' + google : '<p>' + off + '</p>',
      )
      return
    }
    busy('Opening checkout…')
    const res = await api<{ redirect: string }>('checkout', {})
    event('checkout_start')
    location.assign(res.redirect)
  } catch (e) {
    error(e)
  }
}
function accountSection(s: Session) {
  const el = $('#account-info')
  if (!el) return
  const failed = location.search.includes('auth=failed')
  if (!s.user) {
    el.innerHTML =
      (failed ? '<p>Sign-in could not be verified. Start again.</p>' : '') +
      (s.auth ? google : '<p>' + off + '</p>')
    return
  }
  el.innerHTML = `<p>Signed in as <strong>${esc(s.user)}</strong></p><p data-sync>Saved locally</p>
  ${s.receipt ? `<h2>Print Shop unlocked</h2><p>${esc(s.receipt.provider)} · ${esc(s.receipt.payment)} · ${new Date(s.receipt.created * 1000).toLocaleDateString('en-US')}</p><button class="push yellow wide" data-act="export">Save a print</button>` : '<a class="push wide" href="/pricing">Visit Print Shop</a>'}
  <a class="push yellow wide" href="/">Open my cards</a><button class="plain wide" id="logout">Sign out on this device</button>`
  $('#logout').onclick = async () => {
    try {
      await sync()
      await api('auth/logout', {})
      isolate(null)
      location.assign('/')
    } catch (e) {
      error(e)
    }
  }
}
function isolate(user: string | null) {
  const prev = read<string | null>('owner', null)
  if (prev === user) return
  if (prev) {
    write('local:' + prev, { cards: saves(), shares: readOwned() })
    write('cards', {})
    write('shares', [])
    for (const name of ['main', 'funny', 'photo']) write('current:' + name, null)
  }
  if (user) {
    const backup = read<{ cards: Record<string, Save>; shares: ReturnType<typeof readOwned> }>(
      'local:' + user,
      { cards: {}, shares: [] },
    )
    persist({ ...backup.cards, ...saves() })
    write('shares', [...readOwned(), ...backup.shares])
    write('local:' + user, null)
  }
  write('owner', user)
  if (prev && $('#card')) location.reload()
}
export async function connect() {
  try {
    const s = (session = await api<Session>('session'))
    isolate(s.user)
    if (s.user) {
      $('[data-act=account] span').textContent = 'Account'
      hooks.sync = schedule
      void sync()
      window.addEventListener('online', schedule)
      window.addEventListener('focus', schedule)
    }
    accountSection(s)
    const q = new URLSearchParams(location.search)
    if (s.user && path === '/account' && q.get('checkout') === 'complete') {
      history.replaceState(null, '', '/account')
      busy('Confirming payment…')
      for (let i = 0; i < 12 && !session.paid; i++) {
        await delay(1800)
        session = await api<Session>('session')
      }
      accountSection(session)
      schedule()
      if (dialogIsBusy()) {
        if (session.paid) {
          close()
          toast('Payment confirmed. Print Shop is unlocked.')
        } else
          show('Still waiting', '<p>No confirmed payment yet. Check your account again in a minute.</p>')
      }
    }
  } catch {
    if ($('#account-info'))
      $('#account-info').textContent = 'Could not reach the account service. Refresh to retry.'
  }
}
function dialogIsBusy() {
  return !!$('dialog[open] .loader')
}
