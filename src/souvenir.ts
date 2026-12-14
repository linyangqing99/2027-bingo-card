import { backdrop, isFree, marked, styles, monthsOfYear, type Card } from './model'
import { circle, drawCard, layoutText, party, printLetter, sparkle, yearBalls, type Media } from './drawing'
import { SITE_NAME } from './config'
import { blob, download, media } from './exports'
import { $, api, event } from './ui'
import { session, checkout } from './account'

type Pen = CanvasRenderingContext2D
const navy = '#15233d',
  cream = '#fffbe9',
  red = '#e72846',
  yellow = '#ffdb27'

export function quip(first: number, count: number, total: number) {
  if (count === total) return 'Somebody get this card a second side.'
  if (first <= 4) return 'A whole year? I only needed the opening act.'
  if (first <= 6) return 'Bingo before halftime. Snacks are on me.'
  if (first <= 8) return 'Took the scenic route. Still got the confetti.'
  if (first <= 10) return 'Fashionably late to my own winning streak.'
  return 'A photo finish. The ink is still wet.'
}
function headline(g: Pen, text: string, x: number, y: number, size: number, width: number, fill: string) {
  g.save()
  g.translate(x, y)
  g.rotate(-0.045)
  g.lineJoin = 'round'
  g.lineWidth = size * 0.11
  g.strokeStyle = navy
  g.textAlign = 'center'
  g.font = size + 'px Titan'
  g.strokeText(text, 0, size * 0.07, width)
  g.strokeText(text, 0, 0, width)
  g.fillStyle = fill
  g.fillText(text, 0, 0, width)
  g.restore()
}
function panel(g: Pen, x: number, y: number, w: number, h: number, bg: string) {
  g.beginPath()
  g.roundRect(x, y, w, h, 24)
  g.strokeStyle = navy
  g.lineWidth = 7
  g.fillStyle = bg
  g.shadowColor = navy
  g.shadowOffsetY = 10
  g.fill()
  g.shadowOffsetY = 0
  g.stroke()
}
function litCard(g: Pen, c: Card, img: Media, row: number[], x: number, y: number, w: number) {
  g.save()
  g.translate(x + w / 2, y + w * 0.55)
  g.rotate(-0.066)
  g.fillStyle = backdrop(c).back
  g.fillRect(-w * 0.5, -w * 0.55, w, w * 1.1)
  g.lineWidth = 6
  g.strokeStyle = navy
  g.strokeRect(-w * 0.5, -w * 0.55, w, w * 1.1)
  g.restore()
  const letters = drawCard(g, c, img, x, y, w, true, true)
  const dx = (0.914 * w) / c.size,
    dy = (0.837 * w) / c.size
  const mid = (i: number) => [
    x + w * 0.043 + ((i % c.size) + 0.5) * dx,
    y + w * 0.209 + (Math.floor(i / c.size) + 0.5) * dy,
  ]
  const [ax, ay] = mid(row[0]),
    [bx, by] = mid(row.at(-1)!)
  const a = Math.atan2(by - ay, bx - ax)
  g.save()
  g.lineCap = 'round'
  g.translate(ax, ay)
  g.rotate(a)
  g.beginPath()
  g.moveTo(-dx * 0.3, 0)
  g.lineTo(Math.hypot(bx - ax, by - ay) + dx * 0.3, 0)
  g.shadowColor = '#fff852'
  g.shadowBlur = w * 0.018
  g.globalAlpha = 0.85
  for (const [weight, color] of [
    [0.038, cream],
    [0.03, styles[c.style][3]],
    [0.015, yellow],
  ] as const) {
    g.strokeStyle = color
    g.lineWidth = w * weight
    g.stroke()
    g.shadowBlur = 0
  }
  g.restore()
  letters.forEach((l) => {
    if (
      l.y > y + w * 0.209 &&
      l.y < y + w * 1.045 &&
      row.some((i) => Math.abs(mid(i)[0] - l.x) < 1 && Math.abs(mid(i)[1] - l.y) < dy / 2)
    ) {
      g.textAlign = 'center'
      g.font = (l.font === 'Sans' ? '800 ' : '') + l.size + 'px ' + l.font
      g.lineJoin = 'round'
      g.strokeStyle = cream
      g.lineWidth = l.size * 0.135
      g.strokeText(l.text, l.x, l.y, l.maxWidth)
    }
    printLetter(g, l)
  })
}
function winning(g: Pen, c: Card, img: Media, row: number[]) {
  headline(g, 'BINGO!', 540, 151, 153, 810, yellow)
  for (const x of [96, 984]) {
    sparkle(g, x, 108, 48, navy)
    sparkle(g, x, 108, 36, cream)
    sparkle(g, x, 880, 33, navy)
    sparkle(g, x, 880, 24, yellow)
  }
  litCard(g, c, img, row, 148, 202, 784)
  panel(g, 34, 1100, 1012, 210, cream)
  panel(g, 328, 1079, 424, 56, navy)
  g.fillStyle = cream
  g.textAlign = 'center'
  g.font = '800 32px Sans'
  g.fillText('MY WINNING LINE', 540, 1120)
  const width = 986 / row.length
  row.forEach((i, k) => {
    const x = 47 + width * (k + 0.5)
    if (k) {
      g.strokeStyle = '#15233d55'
      g.setLineDash([8, 7])
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(x - width / 2, 1160)
      g.lineTo(x - width / 2, 1286)
      g.stroke()
    }
    const sq = c.cells[i]
    const text = sq.text || (isFree(c, i) ? 'Free space' : 'Photo goal')
    layoutText(g, text, x, 1219, width - 22, 137, 31, navy).forEach((l) => printLetter(g, l))
  })
}
function stub(g: Pen, c: Card, img: Media, row: number[], first: number) {
  const count = marked(c),
    total = c.size ** 2 - Number(c.free && c.size % 2 === 1)
  const sky = backdrop(c).sky
  panel(g, 69, 108, 942, 1174, cream)
  g.save()
  g.beginPath()
  g.roundRect(69, 108, 942, 1174, 24)
  g.clip()
  g.fillStyle = red
  g.fillRect(70, 112, 940, 170)
  g.fillStyle = g.createPattern(img.grain, 'repeat')!
  g.globalAlpha = 0.06
  g.fillRect(69, 108, 942, 1174)
  g.restore()
  yearBalls(g, 540, 90, 63)
  headline(g, 'My 2027, simulated', 540, 245, 83, 862, cream)
  g.fillStyle = navy
  g.textAlign = 'center'
  g.font = '800 36px Sans'
  g.fillText('FIRST BINGO', 540, 356)
  for (const x of [312, 768]) {
    sparkle(g, x, 340, 35, navy)
    sparkle(g, x, 340, 26, yellow)
  }
  headline(g, monthsOfYear[first - 1], 540, 509, 173, 818, yellow)
  litCard(g, c, img, row, 156, 591, 379)
  g.font = '800 34px Sans'
  g.fillStyle = navy
  g.fillText('GOALS STAMPED', 760, 658)
  g.font = '172px Titan'
  g.fillStyle = red
  g.fillText(String(count), 754, 835)
  g.fillStyle = navy
  g.font = '55px Titan'
  g.fillText('out of ' + total, 758, 898)
  for (let i = 0; i < total; i++) {
    const space = 314 / total
    circle(g, 600 + space * (i + 0.5), 960, Math.min(14, space * 0.42), i < count ? red : '#c5c2b9')
  }
  g.setLineDash([18, 12])
  g.strokeStyle = navy
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(96, 1048)
  g.lineTo(984, 1048)
  g.stroke()
  g.setLineDash([])
  for (const x of [69, 1011]) {
    circle(g, x, 1048, 34, sky, 6)
    g.fillStyle = sky
    g.fillRect(x < 100 ? x - 48 : x + 4, 1001, 44, 96)
  }
  layoutText(g, quip(first, count, total), 540, 1126, 836, 111, 46, navy).forEach((l) => printLetter(g, l))
  g.fillStyle = navy
  g.font = '800 28px Sans'
  g.fillText('Random simulation · Just for fun', 540, 1217)
  g.font = '800 23px Sans'
  g.fillText(SITE_NAME, 540, 1254)
  for (let i = 0; i < 22; i++) for (const x of [120, 821]) g.fillRect(x + i * 6, 1192, 2 + (i % 4), 49)
}
export async function prepare(c: Card) {
  const img = await media(c)
  const paid =
    c.style < 4 ||
    !!(session?.paid && (await api('prints', { format: 'post', style: c.style }).catch(() => false)))
  return { img, paid }
}
export async function finish(
  canvas: HTMLCanvasElement,
  c: Card,
  row: number[],
  first: number,
  data: Awaited<ReturnType<typeof prepare>>,
) {
  const g = canvas.getContext('2d')!
  party(g, 1080, 1350, backdrop(c).sky)
  if (first) stub(g, c, data.img, row, first)
  else winning(g, c, data.img, row)
  if (!canvas.isConnected) return
  const save = $<HTMLButtonElement>('#save-image'),
    send = $<HTMLButtonElement>('#send-image')
  const status = $('#result-status')
  if (!data.paid) {
    status.textContent = 'Print Shop paper preview. Unlock to save or share.'
    send.onclick = save.onclick = () => void checkout()
  } else {
    const out = await blob(canvas)
    if (!canvas.isConnected) return
    const file = new File([out], first ? 'my-2027-simulated.png' : 'my-2027-bingo.png', { type: out.type })
    save.onclick = () => {
      download(file)
      status.textContent = 'Download started.'
    }
    send.onclick = async () => {
      const payload = { title: first ? 'My 2027, simulated' : 'My 2027 bingo!', files: [file] }
      try {
        if (navigator.canShare?.(payload)) {
          await navigator.share(payload)
          event('export')
          return
        }
        await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })])
        status.textContent = 'Image copied. Paste it into your chat.'
        event('export')
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return
        download(file)
        status.textContent = 'Image downloaded. Attach it to your message.'
      }
    }
  }
  send.disabled = save.disabled = false
}
