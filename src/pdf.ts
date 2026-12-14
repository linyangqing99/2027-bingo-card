import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { type Letter } from './drawing'
import { SITE_NAME } from './config'

export async function documentWriter(w: number, h: number) {
  const doc = await PDFDocument.create()
  doc.setTitle(SITE_NAME + ' · Bingo')
  doc.registerFontkit(fontkit)
  const embed = async (name: string) =>
    doc.embedFont(await (await fetch('/' + name + '.ttf')).arrayBuffer(), { subset: true })
  const [Sans, Titan] = await Promise.all([embed('sans'), embed('titan')])
  const fonts = { Sans, Titan }
  const ranges = { Sans: new Set(Sans.getCharacterSet()), Titan: new Set(Titan.getCharacterSet()) }
  const scale = w / 1080
  let previous: Awaited<ReturnType<typeof doc.embedJpg>> | undefined
  return {
    supported(t: Letter) {
      return Array.from(t.text).every((c) => ranges[t.font].has(c.codePointAt(0)!))
    },
    async page(letters: Letter[], data?: ArrayBuffer) {
      const p = doc.addPage([w, h])
      if (data) previous = await doc.embedJpg(data)
      p.drawImage(previous!, { x: 0, y: 0, width: w, height: h })
      for (const t of letters) {
        if (!t.text) continue
        const font = fonts[t.font]
        const size = Math.min(t.size, t.maxWidth / font.widthOfTextAtSize(t.text, 1)) * scale
        const color = parseInt(t.color.slice(1), 16)
        p.drawText(t.text, {
          size,
          font,
          x: t.x * scale - font.widthOfTextAtSize(t.text, size) / 2,
          y: h - t.y * scale,
          color: rgb(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255),
        })
      }
    },
    save: () => doc.save(),
  }
}
