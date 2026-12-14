import woff from 'wawoff2'
import sharp from 'sharp'
import { mkdir, copyFile, writeFile, readFile } from 'node:fs/promises'
import { dauber, happy, penArt } from '../src/art'
import { styles } from '../src/model'
function random(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export async function assets() {
  await mkdir('dist', { recursive: true })
  for (const [font, weight, name] of [
    ['titan-one', '400', 'titan'],
    ['shrikhand', '400', 'logo'],
    ['dm-sans', 'wght', 'sans'],
    ['kalam', '700', 'pen'],
  ]) {
    const base = 'node_modules/@fontsource' + (weight === 'wght' ? '-variable' : '') + '/' + font
    await copyFile(
      base + '/files/' + font + '-latin-' + weight + '-normal.woff2',
      'dist/' + name + '.woff2',
    )
    await copyFile(base + '/LICENSE', 'dist/' + name + '-license.txt')
  }
  for (const [name, file] of [
    ['titan', 'dist/titan.woff2'],
    ['sans', 'node_modules/@fontsource/dm-sans/files/dm-sans-latin-800-normal.woff2'],
  ]) {
    await writeFile('dist/' + name + '.ttf', await woff.decompress(await readFile(file)))
  }
  const rand = random(17)
  const texture = Buffer.alloc(240 * 240)
  for (let i = 0; i < texture.length; i++) texture[i] = Math.floor(rand() * 240)
  await sharp(texture, { raw: { width: 240, height: 240, channels: 1 } })
    .jpeg({ quality: 75 })
    .toFile('dist/grain.jpg')
  for (let j = 0; j < 5; j++) {
    const size = 200,
      data = Buffer.alloc(size ** 2 * 4)
    const radius = Array.from(
      { length: 360 },
      (_, a) =>
        87 +
        Math.sin(a * 0.12 + j) * 1.6 +
        Math.sin(a * 0.051 - j * 5) * 2 +
        Math.cos(a * 0.019 + j) * 2 +
        rand() * 5,
    )
    for (let i = 0; i < size ** 2; i++) {
      const x = (i % size) - 100,
        y = Math.floor(i / size) - 100,
        angle = Math.floor(180 + (Math.atan2(y, x) * 180) / Math.PI) % 360
      const r = Math.hypot(x, y),
        edge = radius[angle] - r
      const v = rand()
      const pigment =
        0.59 +
        0.27 * v +
        0.09 * Math.sin(x * 0.21) * Math.cos(y * 0.09) +
        0.08 * Math.sin(x * 0.064 + r * 0.1 + j) +
        0.1 * (edge < 11 ? 1 : 0)
      data[i * 4 + 3] = Math.max(
        0,
        Math.min(
          255,
          Math.round(
            255 *
              (edge > rand() * 5 - 2
                ? rand() < 0.018
                  ? pigment * 0.36
                  : pigment
                : rand() < 0.035 && edge > -6
                  ? 0.5
                  : 0),
          ),
        ),
      )
    }
    await sharp(data, { raw: { width: size, height: size, channels: 4 } })
      .png({ palette: true, colours: 32 })
      .toFile('dist/dot' + j + '.png')
  }
  await writeFile('dist/smile.svg', happy)
  for (const [i, style] of styles.entries()) {
    const suffix = i || ''
    const svg = i ? penArt(style[3]) : dauber
    await writeFile('dist/dauber' + suffix + '.svg', svg)
    const cursor = `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="68"><g transform="translate(2,62) rotate(213) scale(.185) translate(-55 0)">${svg.slice(svg.indexOf('<defs>'), -6)}</g></svg>`
    await sharp(Buffer.from(cursor))
      .png()
      .toFile('dist/pen' + suffix + '.png')
  }
}
