import { icon, logo, ball } from './art'
import { esc } from './model'
export const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!
export const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector))
export const dialog = $<HTMLDialogElement>('dialog')
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
export function event(name: string) {
  const w = window as Window & { pvuv?: (type: string, name: string) => void }
  try {
    w.pvuv && w.pvuv('event', name)
  } catch {}
}
let timer = 0
export function toast(text: string, action?: [string, () => void], ms = 3600) {
  const el = $('#toast')
  el.classList.remove('deal-notice')
  el.textContent = text
  if (action) {
    const btn = document.createElement('button')
    btn.textContent = action[0]
    btn.onclick = () => {
      el.hidden = true
      action[1]()
    }
    el.append(btn)
  }
  el.hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => (el.hidden = true), ms)
}
export function show(title: string, body: string, kind = '') {
  $('#toast').hidden = true
  dialog.className = kind
  dialog.innerHTML = `<div class="slip"><div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button data-act="close" aria-label="Close">${icon('close')}</button></div>${body}</div>`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  const field = $<HTMLInputElement>('[autofocus]', dialog)
  field?.focus()
  field?.select()
  if (field) field.scrollIntoView({ block: 'nearest' })
}
if (visualViewport) {
  const viewport = visualViewport
  const adjustDialog = () => {
    if (!dialog.open || dialog.classList.contains('cinema')) return
    dialog.style.maxHeight = Math.floor(viewport.height * 0.9) + 'px'
    dialog.style.top = viewport.offsetTop + 'px'
    dialog.style.bottom = Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px'
    if (dialog.contains(document.activeElement))
      document.activeElement?.scrollIntoView({ block: 'nearest' })
  }
  viewport.addEventListener('resize', adjustDialog)
  viewport.addEventListener('scroll', adjustDialog)
  dialog.addEventListener('close', () => dialog.removeAttribute('style'))
}
export const close = () => dialog.close()
export const on = (selector: string, fn: (ev: MouseEvent) => void, root: ParentNode = dialog) => {
  $(selector, root).onclick = fn
}
export function busy(text: string) {
  show(text, `<div class="loader">${[...'...'].map(ball).join('')}</div>`)
}
export function error(err: unknown) {
  show(
    'One more roll?',
    `<p>${esc(err instanceof Error ? err.message : 'Check your connection and try again.')}</p><button class="push yellow wide" data-act="close">Back</button>`,
  )
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('daub:' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem('daub:' + key, JSON.stringify(value))
    return true
  } catch {
    toast('Storage is full or blocked. Export a copy before leaving.')
    return false
  }
}
export let sound = read('sound', false)
let audio: AudioContext | undefined
export function pop(hz = 220, duration = 0.14) {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime
  osc.frequency.value = hz
  osc.frequency.exponentialRampToValueAtTime(hz * 0.28, t + duration)
  gain.gain.value = 0.19
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start(t)
  osc.stop(t + duration)
}
export function updateSound(toggle = false) {
  if (toggle) {
    sound = !sound
    write('sound', sound)
    pop(500)
  }
  const b = $('[data-act=sound]')
  if (!b) return
  b.innerHTML = icon(sound ? 'sound' : 'mute')
  b.setAttribute('aria-label', sound ? 'Turn sound off' : 'Turn sound on')
}
export function fit() {
  for (const el of all('.words,.ticket-title button span')) {
    el.style.fontSize = ''
    const parent = el.parentElement!
    let font = parseFloat(getComputedStyle(el).fontSize)
    const width = parent.classList.contains('square') ? parent.clientWidth * 0.92 : el.clientWidth
    const height = parent.clientHeight * (parent.classList.contains('smile') ? 0.32 : 0.91)
    const longest = el.textContent?.split(/\s/).reduce((a, b) => (a.length > b.length ? a : b), '') ?? ''
    const ctx = measure.getContext('2d')!
    ctx.font = getComputedStyle(el).font
    const used = ctx.measureText(longest).width
    if (used > width && longest.length <= 12) font = Math.max(font * 0.81, (font * width) / used)
    if (font < parseFloat(getComputedStyle(el).fontSize)) el.style.fontSize = font + 'px'
    while ((el.scrollHeight > height || el.scrollWidth > width + 1) && font > 5) {
      el.style.fontSize = (font -= 0.5) + 'px'
    }
  }
}
const measure = document.createElement('canvas')
export function menu() {
  show(
    'Explore',
    `<div class="menu-list">${$('.links').innerHTML}<a href="/pricing">Print Shop</a><a href="/account">My account</a>${logo()}</div>`,
  )
}
export async function api<T>(path: string, data?: object, method = data ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Please try again later.')
  return result
}
