import { SITE_URL } from './config'
import { type Card, esc, clean } from './model'
import { card, hooks, readOwned, save, switchCard, path } from './store'
import { icon } from './art'
import { ink } from './view'
import { $, all, on, show, api, error, toast, event, write, fit, dialog } from './ui'

type Link = { id: string; secret?: string; card_id: string }
type Call = { name: string; picks: { i: number; text: string }[]; color: number }
import { colors } from './share-view'
const history = (id = card.id) => readOwned().filter((link) => link.card_id === id)
const linkTo = (link: Link) => SITE_URL + '/c/' + link.id
function systemShare() {
  return !!navigator.share && (navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches)
}
async function sendLink(link: Link) {
  try {
    await navigator.share({
      url: linkTo(link),
      title: 'You’ve been dealt a card!',
      text: 'Call three goals on my 2027 bingo card.',
    })
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return
    const note = $('.share-note')
    if (note) note.textContent = 'Copy the link and paste it into your chat.'
  }
}
function entry(link: Link, i: number) {
  const url = linkTo(link)
  if (i === 0)
    return `<div class="share-row newest">
    <a href="${url}" target="_blank" rel="noopener">${url}</a>
    <div class="link-actions"><button class="push yellow" data-copy="0">${icon('link')}Copy link</button>
    ${systemShare() ? '<button class="push" id="send-link">' + icon('share') + 'Share</button>' : ''}</div>
    <div id="calls-0"></div><button class="plain" data-delete="0">Delete</button>
    </div>`
  return `<div class="share-row"><a href="${url}" target="_blank" rel="noopener">/c/${link.id}</a><button class="plain" data-copy="${i}">Copy</button><button class="plain" data-delete="${i}">Delete</button>
  <div id="calls-${i}"></div></div>`
}
async function review(link: Link) {
  return api<{ calls: Call[] }>('shares/' + link.id + '/manage', { secret: link.secret })
}
function drawCalls(calls: Call[]) {
  for (const call of calls) {
    for (const { i, text } of call.picks) {
      if (!text || card.cells[i]?.text !== text) continue
      const el = $('[data-i="' + i + '"]')
      if (!el) continue
      if (!el.querySelector('.called')) {
        el.insertAdjacentHTML(
          'beforeend',
          `<span class="called" style="background:${colors[call.color]}"></span>`,
        )
        el.title = 'Called by ' + call.name
      } else el.title += ', ' + call.name
    }
  }
}
export function attachCalls() {
  const load = async () => {
    if (!$('#card')) return
    const current = card.id
    const first = history()[0]
    if (first) {
      const data = await review(first).catch(() => null)
      if (data && current === card.id) drawCalls(data.calls)
    }
  }
  hooks.calls = load
  void load()
  window.addEventListener('focus', load)
}
export function share(paid: boolean, unlock: () => void) {
  save()
  const links = history()
  const limited = card.style >= 4 && !paid
  const create = `<button class="${links.length ? 'plain' : 'push yellow'} wide" id="create">${icon('link')}${limited ? 'Unlock this paper' : links.length ? 'Create a new snapshot' : 'Create short link'}</button>`
  show(
    links.length ? 'Your latest link' : 'Share your card',
    `${links.length ? entry(links[0], 0) : '<p>Send a snapshot. Friends can call three goals they bet you won’t finish.</p>'}
    <p role="status" class="share-note"></p>
    <p class="note">${links.length ? 'Changes since this snapshot need a new link. ' : ''}Anyone with the link can read these goals.${card.cells.some((t) => t.photo) ? ' Photos stay on this device. Only captions travel.' : ''}</p>
    ${create}
    ${limited ? '<button class="plain wide" data-act="style">Choose a free paper</button>' : ''}
    ${
      links.length > 1
        ? '<h3>Earlier links & calls</h3>' +
          links
            .slice(1)
            .map((link, i) => entry(link, i + 1))
            .join('')
        : ''
    }`,
    'sharing',
  )
  if ($('#send-link')) on('#send-link', () => void sendLink(links[0]))
  on('#create', async () => {
    if (limited) return unlock()
    const snapshot = clean(card)
    const btn = $<HTMLButtonElement>('#create')
    btn.disabled = true
    btn.textContent = 'Folding your card…'
    try {
      const res = await api<{ id: string; secret: string }>('shares', { card: snapshot })
      if (!write('shares', [{ ...res, card_id: snapshot.id }, ...readOwned()])) {
        await api('shares/' + res.id, { secret: res.secret }, 'DELETE')
        throw new Error('Enable local storage to keep control of your link.')
      }
      event('share_create')
      if (dialog.open && btn.isConnected) {
        share(paid, unlock)
        const link = { ...res, card_id: snapshot.id }
        if (systemShare()) void sendLink(link)
        else $('[data-copy="0"]')?.focus({ preventScroll: true })
      }
    } catch (err) {
      error(err)
    }
  })
  all('[data-copy]').forEach(
    (el, i) =>
      (el.onclick = async () => {
        try {
          await navigator.clipboard.writeText(linkTo(links[i]))
          el.textContent = 'Copied!'
        } catch {
          show(
            'Copy this link',
            `<input aria-label="Share link" value="${linkTo(links[i])}" readonly autofocus>`,
          )
        }
      }),
  )
  all('[data-delete]').forEach(
    (el, i) =>
      (el.onclick = async () => {
        const link = links[i]
        if (el.textContent === 'Delete') {
          el.textContent = 'Confirm?'
          return
        }
        try {
          await api('shares/' + link.id, { secret: link.secret }, 'DELETE')
          write(
            'shares',
            readOwned().filter((x) => link.id !== x.id),
          )
          hooks.render()
          share(paid, unlock)
        } catch (err) {
          error(err)
        }
      }),
  )
  links.forEach(async (link, i) => {
    const el = $('#calls-' + i)
    try {
      const { calls } = await review(link)
      el.innerHTML =
        calls
          .map(
            (c) =>
              `<p><b><i style="background:${colors[c.color]}"></i>${esc(c.name)}</b> · ${c.picks.map((p) => esc(p.text)).join(' / ')}</p>`,
          )
          .join('') || 'No calls yet.'
      drawCalls(calls)
    } catch {
      el.textContent = 'This link is unavailable.'
    }
  })
}
export function receive() {
  const envelope = $('.envelope')
  document.addEventListener('pointerdown', () => envelope.remove(), { once: true })
  setTimeout(() => envelope.remove(), 2150)
  const picked = new Set<number>()
  let color = 0
  const id = path.split('/').at(-1)!
  const squares = all('#snapshot .square')
  const form = $<HTMLFormElement>('#call-form')
  function paint() {
    $('#call').textContent = 'Call it · ' + picked.size + ' / 3'
    squares.forEach((el, i) => {
      el.querySelector('.pick')?.remove()
      if (picked.has(i)) {
        el.insertAdjacentHTML('beforeend', ink({ x: 50, y: 50, seed: i + 32 }, 'pick bloom'))
        el.style.setProperty('--dye', colors[color])
      }
    })
  }
  all('[data-color]').forEach(
    (b, i) =>
      (b.onclick = () => {
        color = i
        all('[data-color]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
        paint()
      }),
  )
  squares.forEach((el, i) => {
    if (form.hidden || el.getAttribute('aria-pressed') === 'true' || !$('.words', el).textContent) {
      el.setAttribute('disabled', '')
      return
    }
    el.onclick = () => {
      if (picked.has(i)) picked.delete(i)
      else if (picked.size < 3) picked.add(i)
      else return toast('Tap a marked goal to change your pick.')
      el.setAttribute('aria-pressed', String(picked.has(i)))
      paint()
    }
  })
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (picked.size !== 3) return toast('Choose three unfinished goals.')
    const name = $<HTMLInputElement>('input', form).value.trim()
    if (!name) return toast('Enter a name first.')
    const btn = $<HTMLButtonElement>('#call')
    btn.disabled = true
    try {
      await api('shares/' + id + '/calls', { name, picks: [...picked], color })
      event('call_made')
      form.innerHTML = '<h2>Called it!</h2><p>Your friend can now see your three picks.</p>'
      squares.forEach((el) => el.setAttribute('disabled', ''))
    } catch (err) {
      btn.disabled = false
      error(err)
    }
  }
  $('#mine').onclick = async () => {
    try {
      const c = await api<Card>('shares/' + id)
      c.id = crypto.randomUUID()
      c.cells = c.cells.map(({ text }) => ({ text, locked: false }))
      switchCard(c)
      location.assign('/')
    } catch (err) {
      error(err)
    }
  }
  document.fonts.ready.then(fit)
}
