import { type Card, styles, darkPaper, isFree, marked, backdrop } from './model'
import { SITE_NAME } from './config'

export const formats = [
  { id: 'post', name: 'Portrait PNG', desc: '1080 × 1350', w: 1080, h: 1350 },
  { id: 'story', name: 'Story PNG', desc: '1080 × 1920', w: 1080, h: 1920 },
  { id: 'a4', name: 'A4 PDF', desc: '210 × 297 mm', w: 595.2756, h: 841.8898 },
  { id: 'letter', name: 'Letter PDF', desc: '8.5 × 11 in', w: 612, h: 792 },
  { id: 'poster', name: 'Poster PDF', desc: '18 × 24 in', w: 1296, h: 1728 },
  { id: 'phone', name: 'Wallpaper', desc: '1290 × 2796', w: 1290, h: 2796 },
  { id: 'party', name: 'Party Pack', desc: 'Letter PDF · up to 30', w: 612, h: 792 },
]
export type Format = (typeof formats)[number]
type Ctx = CanvasRenderingContext2D
export type Media = Record<string, CanvasImageSource>
export type Letter = {
  text: string
  x: number
  y: number
  size: number
  font: 'Titan' | 'Sans'
  color: string
  maxWidth: number
}
export const isPdf = (f: Format) => !['post', 'story', 'phone'].includes(f.id)
const navy = '#15233d',
  cream = '#fff9e7',
  yellow = '#ffda2f'
const balls = ['#ff3450', '#ffc008', '#299ffa', '#25d999']
export function circle(g: Ctx, x: number, y: number, r: number, color: string | CanvasGradient, width = 0) {
  g.beginPath()
  g.arc(x, y, r, 0, 2 * Math.PI)
  g.fillStyle = color
  g.fill()
  if (width) {
    g.lineWidth = width
    g.strokeStyle = navy
    g.stroke()
  }
}
export function yearBalls(g: Ctx, x: number, y: number, r: number) {
  for (let i = 0; i < 4; i++) {
    const cx = x + (i - 1.5) * r * 2.02,
      cy = y + (i === 0 || i === 3 ? 0.15 : -0.13) * r
    g.save()
    g.translate(cx, cy)
    g.rotate([-0.2, 0.1, -0.06, 0.23][i])
    const grad = g.createRadialGradient(-0.36 * r, -0.52 * r, 0.025 * r, 0, 0, r)
    grad.addColorStop(0, cream)
    grad.addColorStop(0.32, balls[i])
    grad.addColorStop(0.7, balls[i])
    grad.addColorStop(1, ['#a10f31', '#e97107', '#1758c3', '#078571'][i])
    circle(g, 0, r * 0.095, r * 1.03, navy)
    circle(g, 0, 0, r, grad, 0.062 * r)
    circle(g, 0, 0, 0.663 * r, cream, r * 0.04)
    g.font = r * 1.1 + 'px Titan'
    g.fillStyle = navy
    g.textAlign = 'center'
    g.fillText('2027'[i], 0, r * 0.38)
    g.restore()
  }
}
export function sparkle(g: Ctx, x: number, y: number, r: number, color: string) {
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4,
      d = i % 2 ? 0.32 : 1
    g.lineTo(x + d * r * Math.cos(angle), y + d * r * 1.27 * Math.sin(angle))
  }
  g.closePath()
  g.fillStyle = color
  g.fill()
}
export function party(g: Ctx, w: number, h: number, sky = '#86dcfb') {
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  for (let i = 1; i < 39; i++) {
    const x = (((i * 733.33) % 999) / 999) * w,
      y = (((i * 269.5) % 876) / 876) * h
    g.save()
    g.translate(x, y)
    g.rotate(i * 3.7)
    g.fillStyle = [cream, '#1766b2', yellow, '#fa385d'][i % 4]
    if (i % 4 === 0) sparkle(g, 0, 0, w * 0.02, cream)
    else if (i % 3) g.fillRect(0, 0, w * 0.012, w * 0.026)
    else circle(g, 0, 0, w * 0.012, g.fillStyle)
    g.restore()
  }
}
function wrap(g: Ctx, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const trial = (line ? line + ' ' : '') + word
    if (g.measureText(trial).width <= width) {
      line = trial
      continue
    }
    if (word.includes('-') && g.measureText(word).width > width) {
      const split = word.lastIndexOf('-') + 1,
        prefix = word.slice(0, split),
        suffix = word.slice(split)
      if (g.measureText(prefix).width <= width && g.measureText(suffix).width <= width) {
        if (line && g.measureText(line + ' ' + prefix).width <= width) lines.push(line + ' ' + prefix)
        else {
          if (line) lines.push(line)
          lines.push(prefix)
        }
        line = suffix
        continue
      }
    }
    if (line) lines.push(line)
    line = ''
    for (const char of word) {
      if (line && g.measureText(line + char).width > width) {
        lines.push(line)
        line = ''
      }
      line += char
    }
  }
  if (line) lines.push(line)
  return lines
}
export function layoutText(
  g: Ctx,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  size: number,
  color: string,
  font: Letter['font'] = 'Sans',
  single = false,
) {
  let lines: string[]
  do {
    g.font = (font === 'Sans' ? '800 ' : '') + size + 'px ' + font
    lines = single ? [text] : wrap(g, text, w)
    const longWord =
      !single && size > 7 && text.split(/[\s-]+/).some((s) => s.length < 14 && g.measureText(s).width > w)
    if (
      !longWord &&
      lines.length * size * 1.1 <= h &&
      lines.every((l) => g.measureText(l).width <= w + 0.01)
    )
      break
    size *= 0.96
  } while (size > 3)
  return lines.map((line, i) => ({
    text: line,
    x,
    y: y + (i - (lines.length - 1) / 2) * size * 1.1 + size * 0.34,
    size,
    font,
    color,
    maxWidth: w,
  }))
}
export function printLetter(g: Ctx, t: Letter) {
  g.font = (t.font === 'Sans' ? '800 ' : '') + t.size + 'px ' + t.font
  g.fillStyle = t.color
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.fillText(t.text, t.x, t.y, t.maxWidth)
}
export function drawCard(
  g: Ctx,
  c: Card,
  img: Media,
  x: number,
  y: number,
  w: number,
  footer: boolean,
  vector = false,
  serial = 27,
) {
  const [, paper, base, , txt] = styles[c.style],
    on = darkPaper(c.style) ? txt : base
  const height = w * 1.103,
    cell = (w * 0.914) / c.size,
    row = (w * 0.837) / c.size,
    l = x + w * 0.043,
    t = y + w * 0.209
  const letters: Letter[] = []
  function text(...args: Parameters<typeof layoutText> extends [Ctx, ...infer T] ? T : never) {
    letters.push(...layoutText(g, ...args))
  }
  function box(x: number, y: number, width: number, h: number, color: string) {
    g.fillStyle = color
    g.fillRect(x, y, width, h)
  }
  g.save()
  box(x - w * 0.004, y - w * 0.004, w * 1.008, height + w * 0.014, navy)
  box(x, y, w, height, base)
  box(x + 0.01 * w, y + 0.01 * w, 0.98 * w, height - 0.02 * w, paper)
  box(l, y + 0.088 * w, w * 0.914, 0.117 * w, base)
  box(l, t, w * 0.914, row * c.size, base)
  text(c.title, x + w / 2, y + 0.047 * w, w * 0.68, 0.065 * w, w * 0.036, on, 'Sans', true)
  for (let i = 0; i < 3; i++) {
    sparkle(g, x + (0.075 + i * 0.03) * w, y + w * 0.047, w * 0.011, on)
    sparkle(g, x + (0.925 - i * 0.03) * w, y + w * 0.047, w * 0.011, on)
  }
  for (let i = 0; i < 5; i++)
    text(
      'BINGO'[i],
      l + (w * 0.914 * (i + 0.5)) / 5,
      y + w * 0.147,
      0.173 * w,
      0.125 * w,
      w * 0.109,
      paper,
      'Titan',
    )
  for (let i = 1; i < c.size; i++) {
    box(l + cell * i - w * 0.0017, t, w * 0.0034, row * c.size, paper)
    box(l, t + row * i - w * 0.0017, w * 0.914, w * 0.0034, paper)
  }
  c.cells.forEach((sq, i) => {
    const cx = l + cell * ((i % c.size) + 0.5),
      cy = t + row * (Math.floor(i / c.size) + 0.5)
    const photo = sq.photo && img[sq.photo]
    if (photo) {
      const side = row * 0.94
      g.drawImage(photo, cx - side / 2, cy - side / 2, side, side)
      if (sq.text) {
        g.globalAlpha = 0.89
        box(cx - side / 2, cy + 0.04 * row, side, 0.43 * row, base)
        g.globalAlpha = 1
      }
    }
    if (!photo && isFree(c, i) && sq.text === 'FREE') {
      g.drawImage(img.smile, cx - row * 0.34, cy - row * 0.45, row * 0.68, row * 0.68)
      text('FREE', cx, cy + row * 0.335, cell * 0.91, row * 0.23, row * 0.19, txt, 'Titan')
    } else {
      text(
        sq.text,
        cx,
        cy + (photo ? 0.255 : 0) * row,
        cell * 0.88,
        row * (photo ? 0.4 : 0.86),
        row * (photo ? 0.13 : 0.173),
        txt,
      )
    }
    if (sq.mark) {
      const { seed } = sq.mark,
        sz = row * 1.02 * (0.96 + (seed % 10) / 100)
      g.save()
      g.translate(cx + cell * (((seed % 11) - 5) / 100), cy + row * (((seed % 9) - 4) / 100))
      g.rotate((Math.PI * (seed % 360)) / 180)
      g.globalCompositeOperation = 'multiply'
      g.drawImage(img['dot' + (seed % 5)], -sz / 2, -sz / 2, sz, sz)
      g.restore()
    }
  })
  for (let i = 0; i < 22; i++)
    box(l + i * w * 0.006, y + w * 1.057, ((i % 3) + 1) * w * 0.0014, w * 0.022, on)
  text(
    (footer ? SITE_NAME + '    •    ' : '') + 'NO. ' + String(serial).padStart(4, '0'),
    x + w * 0.39,
    y + w * 1.069,
    w * 0.38,
    w * 0.035,
    w * 0.019,
    on,
  )
  text(
    marked(c) + ' / ' + (c.size ** 2 - Number(c.free && c.size % 2 === 1)) + ' DONE',
    x + w * 0.856,
    y + w * 1.069,
    w * 0.19,
    w * 0.035,
    w * 0.019,
    on,
  )
  if (img.grain) {
    g.globalAlpha = 0.09
    g.globalCompositeOperation = 'multiply'
    const noise = g.createPattern(img.grain, 'repeat')
    if (noise) {
      g.fillStyle = noise
      g.fillRect(x, y, w, height)
    }
  }
  g.restore()
  if (!vector) letters.forEach((t) => printLetter(g, t))
  return letters
}
export function render(
  g: Ctx,
  c: Card,
  img: Media,
  f: Format,
  footer: boolean,
  vector = false,
  serial = 27,
) {
  const w = 1080,
    h = (w * f.h) / f.w,
    print = isPdf(f) && f.id !== 'poster',
    tall = h > 1650
  const width = print ? 916 : 932,
    cardHeight = width * 1.103
  const top = (h - cardHeight + (tall ? 284 : print ? 136 : 148)) / 2
  if (print) {
    g.fillStyle = 'white'
    g.fillRect(0, 0, w, h)
  } else party(g, w, h, backdrop(c).sky)
  const r = tall ? 106 : Math.min(83, (top - 42) / 2.35)
  const cy = top - r * 1.35 - (tall ? 120 : 18)
  yearBalls(g, 540, cy, r)
  sparkle(g, 540 - r * 4.65, cy + 9, r * 0.35, print ? navy : yellow)
  sparkle(g, 540 + r * 4.65, cy + 9, r * 0.35, print ? navy : yellow)
  if (tall) {
    g.textAlign = 'center'
    g.font = '104px Titan'
    g.fillStyle = cream
    g.strokeStyle = navy
    g.lineWidth = 16
    g.lineJoin = 'round'
    g.strokeText('BINGO', 540, top - 36)
    g.fillText('BINGO', 540, top - 40)
  }
  if (!print) {
    g.save()
    g.translate(w / 2, top + cardHeight / 2)
    g.rotate(-0.042)
    g.fillStyle = yellow
    g.strokeStyle = navy
    g.lineWidth = 6
    g.fillRect(-width / 2, -cardHeight / 2, width, cardHeight)
    g.strokeRect(-width / 2, -cardHeight / 2, width, cardHeight)
    g.restore()
  }
  return drawCard(g, c, img, (w - width) / 2, top, width, footer, vector, serial)
}
