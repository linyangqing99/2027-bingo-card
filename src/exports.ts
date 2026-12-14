import { type Card, pack, styles } from './model'
import { type Format, formats, isPdf, render, printLetter, type Media } from './drawing'
import { session } from './account'
import { photo } from './photos'
import { $, all, show, on, dialog, event, api, error } from './ui'
import { icon } from './art'
function canvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  return canvas
}
function load(src: string) {
  const el = new Image()
  el.src = src
  return el.decode().then(() => el)
}
export async function media(c: Card) {
  await Promise.all([document.fonts.load('800 24px Sans'), document.fonts.load('32px Titan')])
  const result: Media = { smile: await load('/smile.svg'), grain: await load('/grain.jpg') }
  await Promise.all(
    c.cells.map(async (t) => {
      if (!t.photo) return
      const url = await photo(t.photo)
      if (url) result[t.photo] = await load(url)
    }),
  )
  await Promise.all(
    Array.from({ length: 5 }, async (_, i) => {
      const mask = await load('/dot' + i + '.png'),
        layer = canvas(200, 200)
      const g = layer.getContext('2d')!
      g.drawImage(mask, 0, 0)
      g.globalCompositeOperation = 'source-in'
      g.fillStyle = styles[c.style][3]
      g.fillRect(0, 0, 200, 200)
      result['dot' + i] = layer
    }),
  )
  return result
}
export function blob(canvas: HTMLCanvasElement, type = 'image/png') {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('This device ran out of memory.'))),
      type,
      0.925,
    ),
  )
}
async function create(
  cards: Card[],
  f: Format,
  footer: boolean,
  img: Media,
  progress: (i: number) => void,
) {
  const pdf = isPdf(f)
  const writer = pdf ? await (await import('./pdf')).documentWriter(f.w, f.h) : null
  const width = pdf ? (f.id === 'poster' ? 2700 : 1440) : f.w
  const page = canvas(width, (width * f.h) / f.w)
  const g = page.getContext('2d')!
  g.scale(width / 1080, width / 1080)
  let reuse = false
  for (const [index, c] of cards.entries()) {
    progress(index + 1)
    const letters = render(g, c, img, f, footer, pdf, cards.length > 1 ? index + 1 : 27)
    if (!writer) return blob(page)
    const latin = letters.filter((t) => writer.supported(t))
    letters.filter((t) => !writer.supported(t)).forEach((t) => printLetter(g, t))
    const reusable = latin.length === letters.length && !c.cells.some((t) => t.photo)
    const data = reuse && reusable ? undefined : await (await blob(page, 'image/jpeg')).arrayBuffer()
    await writer.page(latin, data)
    reuse = reusable
  }
  return new Blob([new Uint8Array(await writer!.save())], { type: 'application/pdf' })
}
export async function deliver(file: File) {
  const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
  if (mobile && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      event('export')
      return
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return
    }
  }
  download(file)
}
export function download(file: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  event('export')
}
export async function printPanel(card: Card, paid: boolean, checkout: () => void, initial = 0) {
  const c = structuredClone(card)
  const price = session?.price || document.body.dataset.price
  const names = ['Portrait', 'Story', 'A4', 'Letter', '18×24 Poster', 'Wallpaper', 'Party Pack']
  function options(start: number, end: number) {
    return formats
      .slice(start, end)
      .map((f, n) => {
        const index = n + start
        return `<button data-format="${index}" aria-pressed="${index === initial}" aria-label="${names[index]}, ${index >= 4 ? price : 'Free'}, ${f.desc}" disabled>
        <span class="thumb"><canvas aria-hidden="true"></canvas></span>
        <strong>${names[index]}</strong><small>${index >= 4 ? price : 'Free'}</small>
        ${icon('check')}</button>`
      })
      .join('')
  }
  show(
    'Print Shop',
    `<div class="proof"><div class="proof-img">
      <button id="enlarge" aria-expanded="false" aria-label="Enlarge preview" disabled><canvas aria-label="Export preview"></canvas><i>${icon('zoom')}</i></button>
      <div id="page-control" hidden><button id="prev" aria-label="Previous page">‹</button><span></span><button id="next" aria-label="Next page">›</button></div>
      <button id="shrink" class="push">Back to formats</button>
      </div>
      <div class="proof-opts">
      <div class="formats">${options(0, 4)}</div>
      <div class="pass">${paid ? 'Print Shop unlocked' : `All three for ${price} · Pay once`}</div>
      <div class="formats pro">${options(4, 7)}</div>
      <div class="print-controls">
        <label class="check"><input type="checkbox" id="no-footer" ${paid ? 'checked' : ''}>Remove credit</label>
        <label id="copies" hidden>Cards<input type="number" min="1" max="30" value="12" step="1"></label>
      </div>
      <p role="status" id="format-note"></p>
      <button class="push yellow wide" id="download" disabled>Preparing preview…</button>
      <button class="plain wide" id="free" hidden>Use free paper & format</button></div></div>`,
    'print-shop',
  )
  const preview = $<HTMLCanvasElement>('#enlarge canvas', dialog),
    expand = $<HTMLButtonElement>('#enlarge'),
    choices = all<HTMLButtonElement>('[data-format]', dialog),
    count = $<HTMLInputElement>('#copies input'),
    hide = $<HTMLInputElement>('#no-footer')
  const btn = $<HTMLButtonElement>('#download'),
    note = $('#format-note')
  let index = initial,
    f = formats[index],
    img = await media(c),
    sheets = [c],
    page = 0,
    locked = false,
    file: File | undefined,
    rev = 0
  if (!preview.isConnected || !dialog.open) return
  function paint() {
    if (!preview.isConnected) return
    const width = dialog.classList.contains('zoomed') ? 1080 : 760
    const scale = width / 1080
    preview.width = width
    preview.height = Math.round((width * f.h) / f.w)
    const g = preview.getContext('2d')!
    g.scale(scale, scale)
    render(g, sheets[page], img, f, !hide.checked, false, sheets.length > 1 ? page + 1 : 27)
    $('#page-control span').textContent = page + 1 + ' / ' + sheets.length
  }
  function update() {
    if (!preview.isConnected) return
    rev++
    file = undefined
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)))
    f = formats[index]
    page = 0
    const party = f.id === 'party'
    $('#copies').hidden = !party
    const n = Math.min(30, Math.max(1, Math.round(Number(count.value) || 1)))
    sheets = party ? pack(c, n) : [c]
    $('#page-control').hidden = !party
    locked = c.style >= 4 || index >= 4 || hide.checked
    const upsell = locked && !paid
    note.textContent =
      (party ? 'Shuffled, no stamps. ' : '') +
      (sheets.length < n && party ? 'Only ' + sheets.length + ' unique layouts possible. ' : '') +
      f.desc +
      ' · ' +
      styles[c.style][0] +
      (upsell ? ' · Preview only' : '')
    $('#free').hidden = !upsell
    btn.disabled = false
    btn.innerHTML = upsell
      ? icon('shop') + 'Unlock Print Shop ' + price
      : icon('download') + 'Save ' + (isPdf(f) ? 'PDF' : 'PNG')
    paint()
  }
  const thumbnails = () => {
    const sample = pack(c, 1)[0]
    choices.forEach((b, i) => {
      const cv = $<HTMLCanvasElement>('canvas', b),
        f = formats[i]
      cv.width = 144
      cv.height = Math.round((144 * f.h) / f.w)
      const g = cv.getContext('2d')!
      g.scale(144 / 1080, 144 / 1080)
      render(g, i === 6 ? sample : c, img, f, !hide.checked)
      b.disabled = false
      b.onclick = () => {
        index = i
        update()
      }
    })
  }
  thumbnails()
  expand.disabled = false
  function zoom(enlarge: boolean) {
    dialog.classList.toggle('zoomed', enlarge)
    expand.setAttribute('aria-expanded', String(enlarge))
    expand.setAttribute('aria-label', enlarge ? 'Shrink preview' : 'Enlarge preview')
    dialog.scrollTop = 0
    paint()
    expand.focus({ preventScroll: true })
  }
  expand.onclick = () => zoom(!dialog.classList.contains('zoomed'))
  on('#shrink', () => zoom(false))
  hide.onchange = () => {
    thumbnails()
    update()
  }
  count.oninput = update
  count.onchange = () => {
    count.value = String(sheets.length)
  }
  on('#prev', () => {
    page = (page + sheets.length - 1) % sheets.length
    paint()
  })
  on('#next', () => {
    page = (page + 1) % sheets.length
    paint()
  })
  on('#free', async () => {
    if (c.style >= 4) {
      c.style = 0
      img = await media(c)
    }
    hide.checked = false
    if (index >= 4) index = 0
    thumbnails()
    update()
  })
  btn.onclick = async () => {
    if (locked && !paid) return checkout()
    const current = rev
    try {
      if (file) return await deliver(file)
      btn.disabled = true
      if (locked)
        await api('prints', { format: f.id, style: c.style, footer: !hide.checked, count: sheets.length })
      if (rev !== current) return
      const out = await create(sheets, f, !hide.checked, img, (k) => {
        if (rev === current) btn.textContent = 'Printing ' + k + ' / ' + sheets.length + '…'
      })
      if (rev !== current || !btn.isConnected) return
      file = new File([out], 'bingo-2027-' + f.id + (isPdf(f) ? '.pdf' : '.png'), { type: out.type })
      btn.disabled = false
      if (
        navigator.canShare?.({ files: [file] }) &&
        (navigator.maxTouchPoints || matchMedia('(pointer:coarse)').matches)
      ) {
        btn.textContent = 'Share or save file'
        if (navigator.userActivation?.isActive) await deliver(file)
      } else {
        btn.textContent = 'Download again'
        await deliver(file)
      }
    } catch (e) {
      error(e)
    }
  }
  update()
}

export async function direct(c: Card, index: number) {
  const f = formats[index]
  if (![2, 3].includes(index) || c.style >= 4) throw new Error('Choose a free template.')
  const out = await create([c], f, true, await media(c), () => {})
  const file = new File(
    [out],
    'bingo-2027-' + (c.cells[0].text ? 'filled' : 'blank') + '-' + c.size + '-' + f.id + '.pdf',
    { type: out.type },
  )
  if (navigator.canShare?.({ files: [file] }) && !navigator.userActivation?.isActive) {
    show('Ready to print', '<button class="push yellow wide" id="send">Share or save PDF</button>')
    on('#send', () => void deliver(file))
  } else await deliver(file)
}
