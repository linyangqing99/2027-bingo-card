import { type Card, buildCard, styles, isFree, square } from './model'
import { card, setCard, switchCard, path, undo } from './store'
import { goals } from './goals'
import { ticket } from './view'
import { icon } from './art'
import { session, checkout } from './account'
import { $, all, fit, toast, error } from './ui'

export function chooseGoal(c: Card, text: string) {
  const same = c.cells.findIndex((t) => t.text === text)
  const i =
    same >= 0 ? same : c.cells.findIndex((t, j) => !t.locked && !t.mark && !t.photo && !isFree(c, j))
  if (i === -1) return
  const next = structuredClone(c)
  next.cells[i] = same >= 0 ? { ...next.cells[i], locked: true } : { ...square(text), locked: true }
  return next
}
function ideas() {
  const buttons = all('[data-add]')
  const text = (b: HTMLElement) => {
    const [theme, index] = b.dataset.add!.split(',').map(Number)
    return goals[theme][index]
  }
  function update() {
    const locks = card.cells.filter((t) => t.locked)
    $('#idea-count').textContent = locks.length + ' locked on ' + card.title
    for (const b of buttons) {
      const touched = locks.some((t) => t.text === text(b))
      b.setAttribute('aria-pressed', String(touched))
      b.querySelector('svg')!.outerHTML = icon(touched ? 'check' : 'plus')
    }
  }
  all('[data-filter]').forEach(
    (b) =>
      (b.onclick = () => {
        all('[data-filter]').forEach((other) => other.setAttribute('aria-pressed', String(b === other)))
        all('[data-group]').forEach(
          (group) => (group.hidden = b.dataset.filter !== '-1' && group.dataset.group !== b.dataset.filter),
        )
      }),
  )
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        const goal = text(b)
        if (b.getAttribute('aria-pressed') === 'true') return toast('Already locked on your card.')
        const next = chooseGoal(card, goal)
        if (!next) return toast('All squares are reserved. Unlock one in the maker.')
        setCard(next)
        update()
        toast('Goal added and locked.', [
          'Undo',
          () => {
            undo()
            update()
          },
        ])
      }),
  )
  update()
}
function templates() {
  let n = 5
  const pick = (i: number) => ({ ...buildCard(0, !i, n), style: i })
  all('[data-template-size]').forEach(
    (b) =>
      (b.onclick = () => {
        n = Number(b.dataset.templateSize)
        all('[data-template-size]').forEach((other) =>
          other.setAttribute('aria-pressed', String(b === other)),
        )
        all('.sheet-preview').forEach((el, i) => (el.innerHTML = ticket(pick(i))))
        fit()
      }),
  )
  all('[data-open]').forEach(
    (b, i) =>
      (b.onclick = () => {
        switchCard(pick(i))
        location.assign('/')
      }),
  )
  all<HTMLButtonElement>('[data-print]').forEach(
    (b) =>
      (b.onclick = async () => {
        const [i, format] = b.dataset.print!.split(',').map(Number)
        const html = b.innerHTML
        b.disabled = true
        b.textContent = 'Printing…'
        try {
          await (await import('./exports')).direct(pick(i), format)
        } catch (e) {
          error(e)
        } finally {
          b.disabled = false
          b.innerHTML = html
        }
      }),
  )
}
function pricing() {
  let selected = 6
  const choose = (i: number) => {
    selected = i
    all('[data-swatch]').forEach((el) =>
      el.setAttribute('aria-pressed', String(Number(el.dataset.swatch) === i)),
    )
    $('.sample-print').innerHTML = ticket({ ...card, style: i })
    $('#paper-name').textContent = styles[i][0]
    fit()
  }
  all('[data-swatch]').forEach((b) => (b.onclick = () => choose(Number(b.dataset.swatch))))
  choose(selected)
  for (const b of all('[data-proof],.pitch [data-act=export]')) {
    b.onclick = (e) => {
      e.stopPropagation()
      void import('./exports')
        .then((m) =>
          m.printPanel(
            { ...card, style: selected },
            !!session?.paid,
            checkout,
            Number(b.dataset.proof || 4),
          ),
        )
        .catch(error)
    }
  }
}
if (path === '/ideas') ideas()
if (path === '/template') templates()
if (path === '/pricing') pricing()
document.fonts.ready.then(fit)
