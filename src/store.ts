import { type Card, buildCard, valid } from './model'
import { read, write } from './ui'
import { progress } from './view'

export type Save = { card: Card; at: number; version: number; dirty: boolean }
export const saves = () => read<Record<string, Save>>('cards', {})
export const readOwned = () => read<{ id: string; secret?: string; card_id: string }[]>('shares', [])
export const path = location.pathname
const group = path === '/funny' ? 'funny' : path === '/vision-board-bingo' ? 'photo' : 'main'
const key = 'current:' + group
function initial() {
  const id = read(key, ''),
    list = saves(),
    item = list[id] || (group === 'main' ? Object.values(list).sort((a, b) => b.at - a.at)[0] : undefined)
  if (item && valid(item.card)) return item.card
  const fresh = buildCard(group === 'funny' ? 8 : 0)
  if (group === 'funny') {
    fresh.title = 'My Unhinged 2027'
  }
  if (group === 'photo') {
    fresh.title = 'My vision board'
    fresh.style = 1
  }
  return fresh
}
export let card = initial()
export let demo = path === '/' && !saves()[card.id]
let undoCard: Card | undefined
export const hooks = { render: () => {}, sync: () => {}, photos: () => {}, calls: () => {} }
export function save() {
  const list = saves()
  list[card.id] = { card, version: list[card.id]?.version || 0, dirty: true, at: Date.now() }
  write('cards', list)
  write(key, card.id)
  if (demo) discardDemo()
  hooks.sync()
}
export function setCard(next: Card, redraw = true) {
  undoCard = card
  card = next
  save()
  if (redraw) hooks.render()
}
export function switchCard(next: Card) {
  undoCard = undefined
  card = next
  demo = false
  write(key, next.id)
  if (!saves()[card.id]) save()
  hooks.render()
}
export function undo() {
  if (undoCard) setCard(undoCard)
}
export function discardDemo() {
  demo = false
  document.querySelectorAll('.demo').forEach((t) => t.remove())
  const count = document.querySelector('#card .count')
  if (count) count.textContent = progress(card)
}
