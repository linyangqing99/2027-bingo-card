import {
  type Card,
  mark,
  isFree,
  esc,
  marked,
  styles,
  wins,
  buildCard,
  reroll,
  resize,
  label,
  center,
  shuffle,
  tables,
  themeOrder,
  dealTheme,
  backdrop,
} from './model'
import { goals, themes } from './goals'
import { icon } from './art'
import { ticket, styleVars, progress, tableVars } from './view'
import { $, all, dialog, menu, on, show, close, toast, fit, event, updateSound, error, reduced } from './ui'
import { card, demo, hooks, save, setCard, saves, switchCard, undo, discardDemo, path } from './store'
import { stop, animateInk, celebrate, play, flip } from './game'

let edit = false,
  rolling = false
import { session, connect, checkout, accountPanel } from './account'
import { share, receive, attachCalls } from './share'
const active = !!$('#card')
if ($('#snapshot')) receive()
function setTable(c: Card) {
  document.body.style.cssText = tableVars(c)
  $<HTMLMetaElement>('meta[name=theme-color]').content = backdrop(c).sky
  $<HTMLImageElement>('.pen img').src = '/dauber' + (c.style || '') + '.svg'
  all('[data-deal]').forEach((b) =>
    b.setAttribute('aria-pressed', String(c.themes.length === 1 && c.themes[0] === Number(b.dataset.deal))),
  )
}
function render() {
  if (!active) return
  setTable(card)
  $('#card').innerHTML = ticket(card, demo)
  $('[data-act=theme] span').textContent = label(card)
  $('[data-act=size] span').textContent = card.size + ' × ' + card.size
  if (card.cells.some((t) => t.photo) && !photosActive) void enablePhotos()
  hooks.photos()
  hooks.calls()
  fit()
}
hooks.render = render
function setMode(change: boolean) {
  edit = change
  document.body.classList.toggle('editing', edit)
  $('[data-act=stamp]').setAttribute('aria-pressed', String(!edit))
  $('[data-act=edit]').setAttribute('aria-pressed', String(edit))
  if (edit)
    toast(
      path === '/vision-board-bingo'
        ? 'Pick a square to add a photo or change the text.'
        : 'Pick a square to edit, swap or lock it.',
      undefined,
      1900,
    )
}
function changed(msg: string) {
  toast(msg, ['Undo', undo], 3300)
}
function dealNotice(previous?: Card) {
  const msg = previous ? 'Previous card saved.' : 'New goals dealt.'
  const undoDeal = previous ? () => switchCard(previous) : undo
  const logo = $('nav .logo').getBoundingClientRect()
  const edge = $('nav .links').getBoundingClientRect().left || $('nav .user').getBoundingClientRect().left
  const room = edge - logo.right
  if (room < 50 || logo.top < 0) return toast(msg, ['Undo', undoDeal], 3300)
  toast('', ['Undo', undoDeal], 4600)
  const notice = $('#toast')
  notice.classList.add('deal-notice')
  notice.style.setProperty('--anchor', (edge + logo.right) / 2 + 'px')
  notice.style.setProperty('--height', $('nav').offsetHeight / 2 + 'px')
  const button = $('button', notice)
  button.innerHTML = icon('undo') + (room > 96 ? 'Undo' : '')
  button.setAttribute('aria-label', msg + ' Undo deal')
}
function openTitle() {
  show(
    'Name your card',
    `<form><label>Card title<input name="title" maxlength="36" required autofocus value="${esc(card.title)}"></label><button class="push yellow wide">Save title</button></form>`,
  )
  $('form', dialog).onsubmit = (e) => {
    e.preventDefault()
    const title = $<HTMLInputElement>('input', dialog).value.trim()
    if (title) {
      setCard({ ...card, title })
      close()
      event('square_edit')
    }
  }
}
function openSquare(i: number) {
  const next = structuredClone(card)
  const t = next.cells[i]
  const isMid = center(card) === i
  show(
    'Edit square',
    `<form><label>Goal<textarea name="text" autofocus maxlength="60">${esc(t.text)}</textarea></label>
  <div class="row"><button class="box" type="button" id="swap">${icon('dice')}Swap goal</button>
  <label class="check"><input type="checkbox" id="lock" ${t.locked ? 'checked' : ''}> Lock on roll</label></div>
  ${isMid ? `<label class="check"><input type="checkbox" id="free" ${card.free ? 'checked' : ''}> Count as free space</label>` : ''}
  <div id="photo-controls"></div>
  <button class="push yellow wide">Save square</button></form>`,
  )
  const area = $<HTMLTextAreaElement>('textarea', dialog)
  const used = new Set(card.cells.map((t) => t.text))
  let pool: string[] = []
  on('#swap', () => {
    if (!pool.length) pool = shuffle(card.themes.flatMap((k) => goals[k]).filter((s) => !used.has(s)))
    area.value = pool.pop()!
    if (isMid) $<HTMLInputElement>('#free').checked = false
  })
  hooksEdit(t)
  $('form', dialog).onsubmit = (e) => {
    e.preventDefault()
    if (area.value.trim() !== t.text) delete t.mark
    t.text = area.value.trim().replace(/[\r\n\t]+/g, ' ')
    t.locked = $<HTMLInputElement>('#lock').checked
    if (isMid) {
      next.free = $<HTMLInputElement>('#free').checked
      if (next.free) delete t.mark
    }
    setCard(next)
    close()
    event('square_edit')
    changed('Square saved.')
  }
}
let hooksEdit = (_t: Card['cells'][number]) => {}
function daub(i: number, e: MouseEvent) {
  if (edit || isFree(card, i) || (!card.cells[i].text && !card.cells[i].photo)) return openSquare(i)
  const before = wins(card)
  const next = structuredClone(card),
    t = next.cells[i]
  const btn = $('[data-i="' + i + '"]')
  const rect = btn.getBoundingClientRect()
  const pct = (v: number) => (e.detail ? Math.min(100, Math.max(0, Math.round(v * 100))) : 50)
  discardDemo()
  if (t.mark) delete t.mark
  else t.mark = mark(pct((e.clientX - rect.left) / rect.width), pct((e.clientY - rect.top) / rect.height))
  setCard(next, false)
  animateInk(i, next)
  $('.count').textContent = progress(card)
  navigator.vibrate?.(21)
  if (t.mark) event('square_daub')
  const line = wins(next).find((row) => !before.some((old) => String(old) === String(row)))
  if (line) void celebrate(next, line).catch(error)
}
function roll(themes?: number[]) {
  close()
  const next = themes?.length === 1 ? dealTheme(card, themes[0]) : reroll(card, themes)
  if (themes) {
    next.style = tables[themes[0]].paper
    setTable(next)
    $('#card .ticket').style.cssText = styleVars(next.style) + ';--n:' + next.size
  }
  rolling = true
  discardDemo()
  $('#toast').hidden = true
  event('card_roll')
  flip(card, next, () => {
    rolling = false
    setCard(next)
    dealNotice()
  }).catch((err) => {
    rolling = false
    render()
    error(err)
  })
}
async function fly(b: HTMLElement) {
  if (rolling) return
  cancel()
  rolling = true
  $('#toast').hidden = true
  const next = dealTheme(card, Number(b.dataset.deal))
  event('card_roll')
  const start = $('img', b).getBoundingClientRect()
  const dest = $('#card').getBoundingClientRect()
  const top = Math.max(0, scrollY + dest.top + dest.height / 2 - innerHeight / 2)
  const distance = scrollY - top
  const x = dest.left + dest.width / 2 - start.left - start.width / 2
  const y = dest.top + distance + dest.height / 2 - start.top - start.height / 2
  const ghost = $('img', b).cloneNode() as HTMLImageElement
  try {
    if (!reduced()) {
      ghost.className = 'flying'
      ghost.loading = 'eager'
      ghost.alt = ''
      ghost.style.cssText = `width:${start.width}px;left:${start.left}px;top:${start.top}px`
      document.body.append(ghost)
      const startY = scrollY,
        startTime = performance.now()
      const flight = ghost.animate(
        [
          { transform: 'rotate(-6deg)' },
          {
            transform: `translate(${x * 0.5}px,${Math.min(y * 0.52, -60)}px) rotate(13deg) scale(1.3)`,
            offset: 0.42,
          },
          { transform: `translate(${x}px,${y}px) rotate(2deg) scale(${dest.width / start.width})` },
        ],
        { duration: 690, easing: 'cubic-bezier(.28,.67,.28,1)', fill: 'forwards' },
      )
      await new Promise<void>((resolve) => {
        function move(time: number) {
          const t = Math.max(0, Math.min(1, (time - startTime) / 620))
          scrollTo(0, startY - distance * (1 - (1 - t) ** 3))
          if (t < 1) requestAnimationFrame(move)
          else resolve()
        }
        requestAnimationFrame(move)
      })
      await flight.finished
    } else scrollTo(0, top)
    const current = card
    const preserve = current.cells.some(
      (t) =>
        t.mark ||
        t.photo ||
        (!t.locked && t.text && t.text !== 'FREE' && !goals.some((group) => group.includes(t.text))),
    )
    if (preserve) switchCard({ ...next, id: crypto.randomUUID() })
    else setCard(next)
    setMode(false)
    if (!reduced())
      $('#card').animate([{ scale: '1.03' }, { scale: '.98' }, { scale: '1' }], { duration: 240 })
    $('[data-act=theme]').focus({ preventScroll: true })
    dealNotice(preserve ? current : undefined)
  } finally {
    ghost.remove()
    rolling = false
  }
}
function theme() {
  let mixed = card.themes.length > 1
  const selected = new Set(card.themes)
  show(
    'Pick a theme',
    `<div class="mix-row"><label class="check"><input id="mix" type="checkbox" ${mixed ? 'checked' : ''}>Mix themes</label><span>Locked goals stay put.</span></div>
    <div class="samplers">${themeOrder
      .map((i) => {
        const { paper, sky } = tables[i]
        return `<button aria-pressed="${selected.has(i)}" data-theme="${i}" style="${styleVars(paper)};--swatch:${sky}">
      <strong>${themes[i]}</strong>${[goals[i][0], goals[i][i === 9 ? 5 : 1]].map((s) => '<span>' + esc(s) + '</span>').join('')}<i>${icon('check')}</i></button>`
      })
      .join('')}</div>
    <button class="push yellow wide" id="deal">Roll selected themes</button>`,
    'theme-picker',
  )
  const button = $<HTMLButtonElement>('#deal')
  button.hidden = !mixed
  on('#mix', () => {
    mixed = !mixed
    button.hidden = !mixed
    button.disabled = !selected.size
    if (!mixed) {
      selected.clear()
      all('[data-theme]').forEach((b) => b.setAttribute('aria-pressed', 'false'))
    }
  })
  all('[data-theme]').forEach(
    (b) =>
      (b.onclick = () => {
        const i = Number(b.dataset.theme)
        if (!mixed) return roll([i])
        if (selected.has(i)) selected.delete(i)
        else selected.add(i)
        b.setAttribute('aria-pressed', String(selected.has(i)))
        button.disabled = !selected.size
      }),
  )
  button.onclick = () => {
    if (selected.size) roll([...selected])
  }
}
function size() {
  show(
    'Grid size',
    `<div class="list">${[3, 4, 5].map((n) => `<button data-size-option="${n}">${n} × ${n} · ${n % 2 ? n * n - 1 + ' goals + free space' : '16 goals'} ${n === card.size ? icon('check') : ''}</button>`).join('')}</div><p>Changing size saves the result as a new card. Your original stays in My cards.</p>`,
  )
  all('[data-size-option]').forEach(
    (b) =>
      (b.onclick = () => {
        close()
        if (Number(b.dataset.sizeOption) !== card.size) {
          save()
          switchCard({ ...resize(card, Number(b.dataset.sizeOption)), id: crypto.randomUUID() })
          toast('New size saved in My cards.')
        }
      }),
  )
}
function style() {
  let selected = card.style
  show(
    'Paper & ink',
    `<div class="preview"></div><div class="choices">${styles.map(([s], i) => `<button data-paper="${i}" style="${styleVars(i)}"><i></i>${s}${i >= 4 ? icon('lock') : ''}</button>`).join('')}</div><button class="push yellow wide" id="apply"></button><button class="plain wide" data-act="export">Preview prints</button>`,
    'picker',
  )
  function paint() {
    $('.preview').innerHTML = ticket({ ...card, style: selected }, demo)
    $('.preview').setAttribute('inert', '')
    all('[data-paper]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)))
    $('#apply').textContent = selected < 4 || session?.paid ? 'Use this paper' : 'Preview on my card'
    fit()
  }
  all('[data-paper]').forEach(
    (b, i) =>
      (b.onclick = () => {
        selected = i
        paint()
      }),
  )
  on('[data-act=export]', (e) => {
    e.stopPropagation()
    setCard({ ...card, style: selected })
    void prints()
  })
  on('#apply', () => {
    setCard({ ...card, style: selected })
    close()
    if (selected >= 4 && !session?.paid)
      toast('Print Shop preview. Unlock to export or share.', ['View prints', () => actions.export()], 6200)
  })
  paint()
}
function cards() {
  if (!saves()[card.id]) save()
  const list = Object.values(saves()).sort((a, b) => b.at - a.at)
  show(
    'My cards',
    `<button id="new" class="push yellow wide">${icon('plus')}New card</button><p class="note" data-sync>${session?.user ? 'Saved on this device. Sync enabled.' : 'Saved on this device. Sign in to sync across devices.'}</p><div class="list">${list.map(({ card: t }, i) => `<button data-card="${i}">${t.id === card.id ? icon('check') : ''}${esc(t.title)} · ${label(t)} · ${t.size}×${t.size} · ${marked(t)} done</button>`).join('')}</div><a href="/account">Manage account</a>`,
  )
  all('[data-card]').forEach(
    (b, i) =>
      (b.onclick = () => {
        switchCard(list[i].card)
        close()
      }),
  )
  on('#new', () => {
    switchCard(reroll(buildCard(card.themes[0]), card.themes))
    openTitle()
  })
}
void connect()
const prints = (initial = 0) =>
  import('./exports')
    .then((m) => m.printPanel(card, !!session?.paid, () => void checkout(), initial))
    .catch(error)
let photosActive = false
async function enablePhotos() {
  photosActive = true
  const m = await import('./photos')
  hooksEdit = m.photoPanel
  m.loadPhotos()
}
if (path === '/vision-board-bingo') void enablePhotos()
const actions: Record<string, () => void> = {
  account: () => void accountPanel(),
  checkout: () => void checkout(),
  export: () => void prints(),
  share: () => share(!!session?.paid, () => void checkout()),
  close,
  menu,
  title: openTitle,
  theme,
  roll: () => roll(),
  size,
  style,
  cards,
  sound: () => updateSound(true),
  stamp: () => setMode(false),
  edit: () => setMode(true),
  play: () => {
    close()
    void play(card).catch(error)
  },
  stop: close,
}
function cancel() {
  stop()
  all('.win-line').forEach((e) => e.remove())
  all('.winner').forEach((el) => el.classList.remove('winner'))
}
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement
  const b = target.closest<HTMLElement>('[data-act],[data-i]')
  if (target === dialog) {
    cancel()
    close()
    return
  }
  if (!b || rolling || (!active && b.dataset.i !== undefined)) return
  if (!dialog.contains(b)) $('#toast').hidden = true
  cancel()
  if (b.dataset.act) actions[b.dataset.act]?.()
  else if (b.dataset.i !== undefined) daub(Number(b.dataset.i), e)
})
dialog.addEventListener('cancel', cancel)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cancel()
})
if (active) {
  const stage = $('.stage')
  all('[data-deal]').forEach((b) => (b.onclick = () => void fly(b).catch(error)))
  const pen = $('.pen')
  pen.onpointerdown = (e) => {
    pen.setPointerCapture(e.pointerId)
    const start = e.clientY
    pen.onpointermove = (move) => {
      pen.style.translate = '0 ' + Math.min(58, Math.max(0, (move.clientY - start) * 0.75)) + 'px'
    }
    pen.onlostpointercapture = () => {
      pen.onpointermove = null
      pen.style.translate = ''
    }
  }
  if (demo && !reduced()) {
    stage.classList.add('opening')
    const finish = () => stage.classList.remove('opening')
    window.addEventListener('pointerdown', finish, { once: true })
    window.addEventListener('keydown', finish, { once: true })
    setTimeout(finish, 2600)
  }
  if (!demo) render()
  else all('[data-deal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.deal === '0')))
  attachCalls()
  updateSound()
  document.fonts.ready.then(fit)
  let width = innerWidth
  window.addEventListener('resize', () => {
    if (width !== innerWidth) {
      if ($('#toast').classList.contains('deal-notice')) $('#toast').hidden = true
      width = innerWidth
      fit()
    }
  })
  let hold = 0
  stage.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-i]')
    if (!b || rolling || edit) return
    hold = window.setTimeout(() => {
      cancel()
      openSquare(Number(b.dataset.i))
    }, 540)
  })
  for (const name of ['pointerup', 'pointercancel', 'pointerleave', 'contextmenu'])
    stage.addEventListener(name, () => clearTimeout(hold))
  stage.addEventListener('contextmenu', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-i]')
    if (b) {
      e.preventDefault()
      openSquare(Number(b.dataset.i))
    }
  })
}

if (['/template', '/pricing', '/ideas'].includes(path)) void import('./extras')
