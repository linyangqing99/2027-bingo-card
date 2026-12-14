import { goals, themes } from './goals'

export const styles = [
  ['Cherry Pop', '#ed3647', '#fff9e7', '#ff1749', '#172339'],
  ['Pool Party', '#007bb5', '#effaff', '#ff8711', '#12304b'],
  ['Lime Soda', '#167355', '#fffee1', '#44d766', '#102f31'],
  ['Bubblegum', '#fc8cbe', '#fff5f3', '#9764fb', '#3f214c'],
  ['Midnight', '#283183', '#ecf3ff', '#32dace', '#161e53'],
  ['Mango', '#ffb711', '#fffae8', '#ff4871', '#472238'],
  ['Grape Jam', '#7c419f', '#fff4fc', '#f98222', '#411c52'],
  ['Match Point', '#c6e44b', '#fffff5', '#4899ff', '#123d35'],
]
// Theme ids are also used by saved cards and invitations.
export const themeOrder = [0, 9, 1, 2, 3, 4, 5, 6, 7, 8]
export const tables = [
  { paper: 0, sky: '#80d9f8', light: '#aae9fa', back: '#ffda3d' },
  { paper: 3, sky: '#ffb47c', light: '#ffe094', back: '#85edda' },
  { paper: 2, sky: '#a2e5a2', light: '#e8ffab', back: '#ffc34b' },
  { paper: 1, sky: '#74e2de', light: '#fff0ac', back: '#ff8958' },
  { paper: 0, sky: '#ffacc3', light: '#ffded3', back: '#bba2ff' },
  { paper: 2, sky: '#ffcb58', light: '#fff3a4', back: '#ff8689' },
  { paper: 1, sky: '#b7afff', light: '#ded4ff', back: '#ffb341' },
  { paper: 0, sky: '#9dd9ca', light: '#fbf9c0', back: '#81b7fc' },
  { paper: 3, sky: '#d1ef56', light: '#fffaab', back: '#be96fc' },
  { paper: 1, sky: '#8cf1b9', light: '#c2f7f5', back: '#ff9357' },
]
export const paperTables = [
  '#80d9f8',
  '#8cf1b9',
  '#ffcb58',
  '#d1ef56',
  '#aab8ff',
  '#ffad90',
  '#e0baff',
  '#79e1cc',
]
export function backdrop(c: Card) {
  const table = tables[c.themes[0]]
  return c.style === table.paper
    ? table
    : { sky: paperTables[c.style], light: styles[c.style][2], back: styles[c.style][3] }
}
export const darkPaper = (i: number) => [3, 5, 7].includes(i)
export type Mark = { seed: number; x: number; y: number }
export type Square = { text: string; locked: boolean; mark?: Mark; photo?: string }
export type Card = {
  id: string
  title: string
  size: number
  cells: Square[]
  themes: number[]
  style: number
  free: boolean
}
export const center = (c: Card) => (c.size % 2 ? (c.size * c.size - 1) / 2 : -1)
export const isFree = (c: Card, i: number) => c.free && center(c) === i
export const marked = (c: Card) => c.cells.filter((t) => t.mark).length
export const square = (text: string): Square => ({ text, locked: false })
export const mark = (x = 50, y = 50): Mark => ({ seed: Math.floor(Math.random() * 100000), x, y })

export function shuffle<T>(items: T[]) {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function buildCard(theme = 0, blank = false, size = 5): Card {
  const mid = (size * size - 1) / 2
  return {
    id: crypto.randomUUID(),
    title: 'My 2027',
    style: tables[theme].paper,
    size,
    free: true,
    themes: [theme],
    cells: Array.from({ length: size * size }, (_, i) =>
      square(i === mid ? 'FREE' : blank ? '' : goals[theme][i > mid && size % 2 ? i - 1 : i]),
    ),
  }
}
export function draw(c: Card, indices: number[], pool = c.themes) {
  const a = structuredClone(c)
  const movable = indices.filter((i) => !isFree(c, i) && !c.cells[i].locked)
  const taken = new Set(c.cells.map((x) => x.text))
  const options = shuffle([...new Set(pool.flatMap((t) => goals[t]))])
  const fresh = options.filter((x) => !taken.has(x))
  if (pool.length > 1) {
    const first = shuffle(pool).flatMap((k) => fresh.filter((s) => goals[k].includes(s)).slice(0, 1))
    fresh.splice(0, fresh.length, ...first, ...fresh.filter((s) => !first.includes(s)))
  }
  const left = options.filter(
    (x) => taken.has(x) && !c.cells.some((t, i) => t.text === x && !movable.includes(i)),
  )
  const deck = [...fresh, ...left]
  for (const i of movable) {
    const pick = deck.findIndex((x) => x !== c.cells[i].text)
    if (pick < 0) {
      const j = movable.find((j) => j !== i && a.cells[j].text !== c.cells[i].text)
      if (j !== undefined && deck.length) {
        a.cells[i] = a.cells[j]
        a.cells[j] = square(deck.pop()!)
      }
    } else a.cells[i] = square(deck.splice(pick, 1)[0])
  }
  return a
}
export function reroll(c: Card, pool = c.themes) {
  return draw(
    { ...c, themes: pool },
    c.cells.map((_, i) => i),
  )
}
export function dealTheme(c: Card, theme: number) {
  const next = reroll(c, [theme])
  next.style = tables[theme].paper
  const pinned = new Set(c.cells.filter((sq, i) => sq.locked || isFree(c, i)).map((t) => t.text))
  const deck = Array.from(
    new Set([...goals[theme].slice(0, 8), ...next.cells.map((t) => t.text), ...goals[theme]]),
  ).filter((text) => !pinned.has(text))
  next.cells = next.cells.map((sq, i) => (sq.locked || isFree(c, i) ? sq : square(deck.shift()!)))
  return next
}
export function resize(c: Card, size: number) {
  const old = c.cells.filter((_, i) => i !== center(c))
  const ordered = [...old.filter((t) => t.locked || t.mark), ...old.filter((t) => !t.locked && !t.mark)]
  const next = { ...c, size }
  const extra = shuffle(c.themes.flatMap((k) => goals[k])).filter((s) => !c.cells.some((t) => t.text === s))
  next.cells = Array.from({ length: size * size }, (_, i) =>
    i === center(next)
      ? c.cells[center(c)] || square('FREE')
      : ordered.shift() || square(extra.pop() || ''),
  )
  return next
}
export function lines(c: Card) {
  const n = c.size,
    seq = Array.from({ length: n }, (_, i) => i)
  return [
    ...seq.map((i) => seq.map((j) => i * n + j)),
    ...seq.map((i) => seq.map((j) => i + j * n)),
    seq.map((i) => i * (n + 1)),
    seq.map((i) => (i + 1) * (n - 1)),
  ]
}
export const wins = (c: Card) => lines(c).filter((row) => row.every((i) => c.cells[i].mark || isFree(c, i)))
export const monthsOfYear =
  'January February March April May June July August September October November December'.split(' ')
export function simulate(card: Card) {
  const order = shuffle(card.cells.map((_, i) => i).filter((i) => !isFree(card, i)))
  // A free square has index -1. Leave room for more stamps after the first line.
  const winAt = Math.min(...lines(card).map((row) => Math.max(...row.map((i) => order.indexOf(i)))))
  const target = Math.max(
    Math.ceil(order.length * (0.58 + Math.random() * 0.34)),
    winAt + 1 + Math.ceil(order.length / 10),
  )
  const monthOf = (turn: number) => Math.round((turn * 11) / (target - 1))
  const months: number[][] = Array.from({ length: 12 }, () => [])
  order.slice(0, target).forEach((i, k) => months[monthOf(k)].push(i))
  return { months, first: monthOf(winAt) + 1 }
}
export function pack(c: Card, n: number) {
  const seen = new Set<string>(),
    list: Card[] = []
  const pool = c.cells.filter((_, i) => !isFree(c, i))
  for (let i = 0; i < 300 && list.length < Math.min(30, n); i++) {
    const cells = shuffle(pool)
    if (c.free && center(c) >= 0) cells.splice(center(c), 0, c.cells[center(c)])
    const key = JSON.stringify(cells.map((t) => [t.text, t.photo]))
    if (!seen.has(key)) {
      seen.add(key)
      list.push({ ...c, cells: cells.map((t) => ({ ...t, mark: undefined })) })
    }
  }
  return list
}
export const clean = (c: Card): Card => ({
  ...c,
  cells: c.cells.map(({ text, locked, mark }) => ({ text, locked, mark })),
})
export const label = (c: Card) =>
  c.themes.length === 1 ? themes[c.themes[0]] : `Mix of ${c.themes.length} themes`
export function valid(c: Card): boolean {
  const short = (s: string, n: number) => typeof s === 'string' && s.length <= n && !/[\x00-\x1f]/.test(s)
  const range = (i: number, n: number) => Number.isInteger(i) && i >= 0 && i < n
  return (
    !!c &&
    typeof c.id === 'string' &&
    /^[a-z\d-]{36}$/.test(c.id) &&
    short(c.title, 36) &&
    !!c.title.trim() &&
    [3, 4, 5].includes(c.size) &&
    range(c.style, styles.length) &&
    typeof c.free === 'boolean' &&
    Array.isArray(c.themes) &&
    c.themes.length > 0 &&
    c.themes.length <= themes.length &&
    c.themes.every((t) => range(t, themes.length)) &&
    Array.isArray(c.cells) &&
    c.cells.length === c.size ** 2 &&
    c.cells.every(
      (t) =>
        t &&
        short(t.text, 60) &&
        typeof t.locked === 'boolean' &&
        (t.mark === undefined ||
          (!!t.mark && range(t.mark.seed, 100000) && range(t.mark.x, 101) && range(t.mark.y, 101))),
    )
  )
}
export const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (a) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[a]!,
  )
