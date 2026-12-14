import { GlobalFonts, loadImage, createCanvas } from '@napi-rs/canvas'
import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'
import { type Media, drawCard, render, formats, party, yearBalls, sparkle, circle } from '../src/drawing'
import { buildCard, styles, tables, paperTables } from '../src/model'
import { themes } from '../src/goals'
import { happy } from '../src/art'
import { SITE_NAME } from '../src/config'

const headlines = [
  ['BINGO', 'CARD'],
  ['320', 'IDEAS'],
  ['FUNNY', 'BINGO'],
  ['PRINT', 'A CARD'],
  ['VISION', 'BINGO'],
  ['PRINT', 'SHOP'],
]
export async function illustrations() {
  GlobalFonts.registerFromPath('dist/titan.ttf', 'Titan')
  GlobalFonts.registerFromPath('dist/sans.ttf', 'Sans')
  const smile = await loadImage(Buffer.from(happy))
  const media = { smile, grain: await loadImage('dist/grain.jpg') } as unknown as Media
  const c = buildCard()
  for (const i of [1, 9, 16]) {
    const seed = 933 + i
    c.cells[i].mark = { x: 50, y: 50, seed }
    const dot = createCanvas(200, 200),
      g = dot.getContext('2d')
    g.drawImage(await loadImage('dist/dot' + (seed % 5) + '.png'), 0, 0)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = styles[0][3]
    g.fillRect(0, 0, 200, 200)
    media['dot' + (seed % 5)] = dot as unknown as CanvasImageSource
  }
  for (const [i, { paper }] of tables.entries()) {
    const mini = { ...buildCard(i, false, 3), title: themes[i] }
    const ink: Media = { smile: media.smile }
    for (const j of [i % 3, 5 + ((i + 1) % 4)]) {
      const seed = 30 + i + j
      mini.cells[j].mark = { x: 50, y: 50, seed }
      const dot = createCanvas(200, 200),
        brush = dot.getContext('2d')
      brush.drawImage(await loadImage('dist/dot' + (seed % 5) + '.png'), 0, 0)
      brush.globalCompositeOperation = 'source-in'
      brush.fillStyle = styles[paper][3]
      brush.fillRect(0, 0, 200, 200)
      ink['dot' + (seed % 5)] = dot as unknown as CanvasImageSource
    }
    const tile = createCanvas(420, 463)
    drawCard(tile.getContext('2d') as unknown as CanvasRenderingContext2D, mini, ink, 0, 0, 420, true)
    await sharp(tile.toBuffer('image/png'))
      .resize(368)
      .webp({ quality: 81, smartSubsample: true })
      .toFile('dist/theme-' + i + '.webp')
  }
  const sample = createCanvas(540, 675),
    g = sample.getContext('2d')
  g.scale(0.5, 0.5)
  render(g as unknown as CanvasRenderingContext2D, c, media, formats[0], true)
  await writeFile('dist/sample.webp', sample.toBuffer('image/webp', 91))
  for (const [index, title] of headlines.entries()) {
    const sheet = createCanvas(1200, 630),
      ctx = sheet.getContext('2d') as unknown as CanvasRenderingContext2D
    party(ctx, 1200, 630, index === 2 ? tables[8].sky : undefined)
    ctx.save()
    ctx.translate(322, 305)
    ctx.rotate(-0.069)
    yearBalls(ctx, 0, -143, 62)
    ctx.strokeStyle = '#15233d'
    ctx.lineJoin = 'round'
    ctx.textAlign = 'center'
    title.forEach((s, i) => {
      ctx.font = (i ? 113 : 166) + 'px Titan'
      ctx.lineWidth = i ? 14 : 21
      const y = i ? 199 : 84
      ctx.strokeText(s, 0, y + 10, 526)
      ctx.strokeText(s, 0, y, 526)
      ctx.fillStyle = i ? '#ffdf32' : '#fffbe6'
      ctx.fillText(s, 0, y, 526)
    })
    ctx.restore()
    ctx.save()
    ctx.translate(902, 315)
    ctx.rotate(0.048)
    ctx.fillStyle = '#ffda32'
    ctx.strokeStyle = '#15233d'
    ctx.lineWidth = 6
    ctx.save()
    ctx.rotate(-0.103)
    ctx.fillRect(-249, -275, 498, 550)
    ctx.strokeRect(-249, -275, 498, 550)
    ctx.restore()
    const card =
      index === 2
        ? { ...buildCard(8), style: 3, title: 'My Unhinged 2027' }
        : index === 3
          ? buildCard(0, true)
          : index === 5
            ? { ...buildCard(), style: 6 }
            : c
    drawCard(ctx, card, media, -250, -276, 500, true)
    ctx.restore()
    ctx.font = '800 29px Sans'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#15233d'
    ctx.fillText(SITE_NAME, 332, 585)
    await writeFile(
      'dist/og' + index + '.png',
      await sharp(sheet.toBuffer('image/png')).png({ palette: true, colours: 256 }).toBuffer(),
    )
  }
  for (const [i, [, paper, , dye]] of styles.entries()) {
    const frame = createCanvas(1200, 630),
      ctx = frame.getContext('2d') as unknown as CanvasRenderingContext2D
    const navy = '#15233d',
      cream = '#fff9e8',
      gold = '#ffdc28'
    party(ctx, 1200, 630, paperTables[i])
    ctx.save()
    ctx.translate(316, 310)
    ctx.rotate(-0.07)
    yearBalls(ctx, 0, -192, 52)
    ctx.strokeStyle = navy
    ctx.lineJoin = 'round'
    ctx.textAlign = 'center'
    for (const [j, line] of ["You've been", 'dealt', 'a card!'].entries()) {
      const y = [-39, 98, 222][j]
      ctx.font = [86, 167, 143][j] + 'px Titan'
      ctx.lineWidth = j === 0 ? 11 : 17
      ctx.strokeText(line, 0, y + 8, 528)
      ctx.strokeText(line, 0, y, 528)
      ctx.fillStyle = j === 2 ? gold : cream
      ctx.fillText(line, 0, y, 528)
    }
    ctx.restore()
    ctx.save()
    ctx.translate(891, 328)
    ctx.rotate(0.074)
    const envelope = (points: number[][], color: string) => {
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x, y)
      ctx.closePath()
      ctx.lineWidth = 8
      ctx.lineJoin = 'round'
      ctx.strokeStyle = navy
      ctx.fillStyle = color
      ctx.fill()
      ctx.stroke()
    }
    envelope(
      [
        [-247, 232],
        [-247, -69],
        [0, -237],
        [247, -69],
        [247, 232],
      ],
      gold,
    )
    ctx.save()
    ctx.rotate(-0.14)
    const card = { ...buildCard(0, true, 3), free: false, style: i, title: 'For you!' }
    card.cells.forEach((t) => {
      t.text = '?'
    })
    drawCard(ctx, card, media, -210, -265, 420, true)
    ctx.restore()
    envelope(
      [
        [-247, -69],
        [0, 91],
        [247, -69],
        [247, 232],
        [-247, 232],
      ],
      cream,
    )
    envelope(
      [
        [-247, 232],
        [0, 35],
        [247, 232],
      ],
      '#ffe694',
    )
    circle(ctx, 0, 72, 80, paper, 6)
    circle(ctx, 0, 72, 67, dye, 4)
    ctx.drawImage(media.smile, -64, 7, 128, 128)
    ctx.fillStyle = navy
    ctx.textAlign = 'center'
    ctx.font = '800 35px Sans'
    ctx.fillText(SITE_NAME, 0, 205)
    for (const x of [-245, 232]) {
      sparkle(ctx, x, -189, 37, navy)
      sparkle(ctx, x, -189, 25, gold)
    }
    ctx.restore()
    await writeFile(
      'dist/dealt-' + i + '.png',
      await sharp(frame.toBuffer('image/png')).png({ palette: true, colours: 256 }).toBuffer(),
    )
  }
  for (const n of [16, 32, 180, 192, 512]) {
    await sharp(Buffer.from(happy), { density: 500 })
      .resize(n, n)
      .png()
      .toFile('dist/icon-' + n + '.png')
  }
  const data = await readFile('dist/icon-32.png')
  const head = Buffer.alloc(22)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(1, 4)
  head[6] = 32
  head[7] = 32
  head.writeUInt16LE(1, 10)
  head.writeUInt16LE(32, 12)
  head.writeUInt32LE(data.length, 14)
  head.writeUInt32LE(22, 18)
  await writeFile('dist/favicon.ico', Buffer.concat([head, data]))
}
