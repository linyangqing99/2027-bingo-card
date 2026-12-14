import { type Card, mark, wins, simulate, isFree, marked, esc, monthsOfYear } from './model'
import { ball, icon, happy, shine } from './art'
import { ink, cells, ticket, confetti } from './view'
import { $, all, pop, dialog, delay, event, fit, reduced, error } from './ui'

function stroke(c: Card, row: number[], board: HTMLElement) {
  const start = row[0],
    end = row.at(-1)!,
    n = c.size
  const x = start % n,
    y = Math.floor(start / n),
    dx = (end % n) - x,
    dy = Math.floor(end / n) - y
  const angle = Math.atan2(dy, dx)
  const style = `--top:${((y + 0.5 - 0.32 * Math.sin(angle)) * 100) / n}%;--left:${((x + 0.5 - 0.32 * Math.cos(angle)) * 100) / n}%;--length:${((Math.hypot(dx, dy / 1.09) + 0.64) * 100) / n}%;--angle:${Math.atan2(dy / 1.09, dx)}rad`
  row.forEach((i) => $('[data-i="' + i + '"]', board).classList.add('winner'))
  board.insertAdjacentHTML('beforeend', `<i class="win-line" style="${style}"></i>`)
}
export function animateInk(i: number, c: Card, root: ParentNode = document) {
  const el = $('[data-i="' + i + '"]', root),
    m = c.cells[i].mark
  el.querySelector('.ink')?.remove()
  if (m) el.insertAdjacentHTML('beforeend', ink(m, 'bloom'))
  el.setAttribute('aria-pressed', String(!!m || isFree(c, i)))
  pop(m ? 350 : 180)
}
let round = 0
export function stop() {
  round++
  $('#celebrate').hidden = true
  if (dialog.classList.contains('cinema')) {
    dialog.close()
    dialog.replaceChildren()
    dialog.className = ''
  }
}

const ambient = () =>
  confetti() +
  '<div class="floaters" aria-hidden="true">' +
  [20, 27, 7, 55, 12, 32].map((n, i) => ball(String(n), i)).join('') +
  '</div>'
function scene(kind: string, body: string) {
  dialog.className = 'cinema ' + kind
  dialog.innerHTML = ambient() + body
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('button:not([disabled])', dialog)?.focus({ preventScroll: true })
}
async function cheer(c: Card, row: number[], id: number, simulation = false) {
  const root = simulation ? $('#movie') : $('#card')
  stroke(c, row, $('.board', root))
  await delay(410)
  if (id !== round) return
  const el = simulation ? $('#movie-rain') : $('#celebrate')
  el.innerHTML =
    '<strong>BINGO!</strong>' +
    Array.from({ length: 34 }, (_, i) => ball(String(1 + Math.floor(Math.random() * 75)), i)).join('')
  all('.ball', el).forEach((b, i) => {
    b.style.cssText += `;--left:${(i * 27.3) % 100}%;--time:${0.86 + Math.random() * 0.59}s;--wait:${Math.random() * 0.55}s;--drift:${Math.random() * 25 - 12}vw`
  })
  el.hidden = false
  for (const hz of [440, 555, 660, 880]) {
    if (id !== round) return
    pop(hz, 0.26)
    await delay(105)
  }
  await delay(1420)
  if (id === round) el.hidden = true
}
function prepare(c: Card) {
  return import('./souvenir')
    .then(async (m) => ({ m, data: await m.prepare(c) }))
    .catch((e: unknown) => ({ failure: e }))
}
async function reveal(
  c: Card,
  row: number[],
  first: number,
  id: number,
  ready: ReturnType<typeof prepare>,
) {
  const result = await ready
  if (id !== round) return
  if ('failure' in result) return error(result.failure)
  const from = $(first ? '#movie .ticket' : '#card').getBoundingClientRect()
  const desc = first
    ? 'My 2027, simulated. First bingo in ' +
      monthsOfYear[first - 1] +
      '. ' +
      marked(c) +
      ' goals stamped. Random simulation, just for fun.'
    : 'BINGO! My winning line. ' + row.map((i) => c.cells[i].text || 'Photo goal').join(' · ')
  scene(
    'finale',
    `<div class="result">
    <h2 class="sr" id="dialog-title">${esc(desc)}</h2>
    <canvas width="1080" height="1350" aria-label="${esc(desc)}" role="img"></canvas>
    <div class="send-row">
      <button class="push yellow" id="send-image" disabled>${icon('share')}${first ? 'Share ticket' : 'Share my bingo'}</button>
      <button class="push" id="save-image" disabled>${icon('download')}Save image</button>
    </div>
    <div class="return-row">${first ? '<button data-act="play">' + icon('play') + 'Play again</button>' : ''}<button data-act="close">${first ? 'Back to my card' : 'Keep stamping'}${icon('arrow')}</button></div>
    <span id="result-status" role="status"></span>
  </div>`,
  )
  const canvas = $<HTMLCanvasElement>('.result canvas')
  const to = canvas.getBoundingClientRect()
  if (!reduced())
    canvas.animate(
      [
        {
          transform: `translate(${from.left + from.width / 2 - innerWidth / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${Math.min(1.1, from.width / to.width)}) rotate(4deg)`,
          opacity: 0.65,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 510, easing: 'cubic-bezier(.2,.83,.24,1.12)' },
    )
  await result.m.finish(canvas, c, row, first, result.data)
}
export async function celebrate(c: Card, row: number[]) {
  event('bingo')
  const id = round
  const ready = prepare(c)
  await cheer(c, row, id)
  if (id === round) await reveal(c, row, 0, id, ready)
}
export async function play(card: Card) {
  event('play_year')
  stop()
  const id = round
  const c = structuredClone(card),
    { months, first } = simulate(c)
  c.cells.forEach((t) => delete t.mark)
  const ready = prepare(c)
  scene(
    'screening',
    `<div id="movie">
    <section class="reel">
      <div class="calendar">
        <div class="binding"><i></i>MY 2027<i></i></div>
        <div class="leaf"><b></b><h2 id="dialog-title"></h2></div>
        <div class="ticks">${months.map(() => '<i></i>').join('')}</div>
      </div>
      <div class="first" hidden>${shine}<span></span>${shine}</div>
    </section>
    <div class="deck" inert>${ticket(c)}</div>
    <div class="movie-actions"><div>${happy}<span>Random simulation · Just for fun<br>Your real stamps stay put.</span></div><button class="pill" data-act="stop">Stop</button></div>
    <div id="movie-rain" class="rain" hidden></div>
  </div>`,
  )
  const el = $('#movie')
  all('#card .with-image').forEach((square) => {
    const target = $('[data-i="' + square.dataset.i + '"]', el)
    target.classList.add('with-image')
    target.prepend($('img', square).cloneNode())
  })
  fit()
  const ticks = all('.ticks i', el)
  let line: number[] | undefined
  const monthMs = 800
  for (const [k, indices] of months.entries()) {
    if (id !== round) return
    $('.leaf b', el).textContent = String(k + 1).padStart(2, '0')
    $('.leaf h2', el).textContent = monthsOfYear[k]
    ticks[k].className = 'filled'
    if (!reduced())
      $('.leaf', el).animate(
        [
          { transform: 'perspective(640px) rotateX(-82deg)', opacity: 0.28 },
          { transform: 'perspective(640px) rotateX(6deg)', opacity: 1, offset: 0.7 },
          { transform: 'none' },
        ],
        { duration: 300, easing: 'ease-out' },
      )
    for (const i of indices) {
      if (id !== round) return
      c.cells[i].mark = mark()
      animateInk(i, c, el)
      $('.count', el).textContent = marked(c) + ' STAMPED'
      if (!line && (line = wins(c)[0])) {
        ticks[k].className = 'won'
        $('.first span', el).textContent = 'First bingo in ' + monthsOfYear[k] + '!'
        $('.first', el).hidden = false
        await cheer(c, line, id, true)
      }
      await delay(monthMs / indices.length)
    }
    if (!indices.length) await delay(monthMs)
  }
  if (id === round && line) await reveal(c, line, first, id, ready)
}
export async function flip(c: Card, next: Card, done: () => void) {
  const stage = $('.stage')
  stage.classList.add('toss')
  const items = all('#card .board .square')
  const temp = document.createElement('div')
  temp.innerHTML = cells(next)
  const updated = all('.square', temp)
  if (!reduced()) {
    await Promise.all(
      items.map(async (s, i) => {
        if (c.cells[i].locked || isFree(c, i)) return
        await delay(i * 21)
        await s.animate(
          [
            { transform: 'perspective(330px) rotateY(0)' },
            { transform: 'perspective(330px) rotateY(90deg)' },
          ],
          { duration: 155, easing: 'ease-in' },
        ).finished
        s.replaceWith(updated[i])
        if (i % 5 === 0) pop(230 + i * 12)
        await updated[i].animate(
          [{ transform: 'perspective(330px) rotateY(-90deg)' }, { transform: 'none' }],
          { duration: 195, easing: 'ease-out' },
        ).finished
      }),
    )
  }
  stage.classList.remove('toss')
  done()
}
