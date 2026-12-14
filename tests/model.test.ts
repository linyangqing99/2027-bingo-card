import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCard,
  dealTheme,
  tables,
  themeOrder,
  backdrop,
  clean,
  mark,
  pack,
  reroll,
  resize,
  wins,
  simulate,
  lines,
  valid,
  center,
  isFree,
} from '../src/model'
import { goals, themes } from '../src/goals'
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { layoutText } from '../src/drawing'
import woffLib from 'wawoff2'
import { readFile } from 'node:fs/promises'

test('十个主题各 32 条不重复、可打印的手写目标', () => {
  assert.equal(themes.length, 10)
  assert.equal(goals.length, 10)
  assert.equal(new Set(goals.flat()).size, 320)
  for (const group of goals) {
    assert.equal(group.length, 32)
    assert.ok(group.every((text) => text.trim() && text.length <= 60))
  }
})
test('10 个主题按展示顺序发牌，锁格与中心不变，默认纸墨都免费', () => {
  assert.equal(themes[themeOrder[1]], 'Indie Hacker')
  assert.equal(new Set(themeOrder).size, 10)
  assert.equal(new Set(tables.map((t) => t.sky)).size, 10)
  for (const i of themeOrder)
    for (const size of [3, 4, 5]) {
      const original = buildCard(0, false, size)
      original.cells[2] = { locked: true, text: goals[i][4], mark: mark() }
      const dealt = dealTheme(original, i)
      assert.deepEqual(dealt.cells[2], original.cells[2])
      if (size % 2) assert.deepEqual(dealt.cells[center(dealt)], original.cells[center(original)])
      assert.equal(dealt.style, tables[i].paper)
      assert.ok(dealt.style < 4)
      assert.equal(backdrop(dealt).sky, tables[i].sky)
      assert.equal(new Set(dealt.cells.map((t) => t.text)).size, size ** 2)
      assert.ok(goals[i].slice(0, 8).every((goal) => dealt.cells.some((t) => t.text === goal)))
      assert.ok(valid(dealt))
    }
})
test('各尺寸行、列、双向对角线及免费中心', () => {
  for (const n of [3, 4, 5]) {
    const c = buildCard(0, false, n)
    assert.equal(lines(c).length, 2 * n + 2)
    for (const row of lines(c)) {
      const b = structuredClone(c)
      for (const i of row) if (!isFree(b, i)) b.cells[i].mark = mark()
      assert.deepEqual(wins(b), [row])
      delete b.cells[row[0]].mark
      assert.equal(wins(b).length, 0)
    }
  }
})
test('混合主题与单主题重摇不重复、每个未锁定目标都变，锁格保留进度', () => {
  for (let i = 0; i < 300; i++) {
    const c = buildCard(i % 10)
    c.cells[17].locked = true
    c.cells[17].mark = mark()
    const pool = i % 2 ? [i % 10] : [1, 2, 9]
    const b = reroll(c, pool)
    assert.equal(new Set(b.cells.map((t) => t.text)).size, 25)
    for (let j = 0; j < c.cells.length; j++) {
      if ([12, 17].includes(j)) assert.deepEqual(b.cells[j], c.cells[j])
      else {
        assert.notEqual(b.cells[j].text, c.cells[j].text)
        assert.ok(pool.some((k) => goals[k].includes(b.cells[j].text)))
      }
    }
  }
})
test('手写中心切换与缩放后结构合法', () => {
  const c = buildCard()
  c.cells[12].text = 'Family day'
  c.cells[12].locked = true
  const small = resize(c, 3)
  assert.equal(small.cells[center(small)].text, 'Family day')
  assert.ok(valid(small))
  assert.ok(valid(resize(small, 4)))
  assert.ok(!valid({ ...small, cells: c.cells }))
  assert.equal(isFree({ ...small, free: false }, 4), false)
})
test('全年模拟 2400 局不改原卡，首胜月份与重放相符，庆祝后继续到十二月', () => {
  for (const n of [3, 4, 5])
    for (let i = 0; i < 800; i++) {
      const c = buildCard(0, false, n)
      c.free = i % 2 === 0
      c.cells[0].mark = mark()
      const start = JSON.stringify(c)
      const { first, months } = simulate(c)
      assert.equal(months.length, 12)
      assert.ok(first >= 1 && first < 12)
      assert.equal(JSON.stringify(c), start)
      assert.equal(months.flat().length, new Set(months.flat()).size)
      assert.ok(months[11].length)
      assert.ok(!months.flat().some((i) => isFree(c, i)))
      const replay = buildCard(0, false, n)
      replay.free = c.free
      for (let m = 0; m < 12; m++) {
        months[m].forEach((j) => (replay.cells[j].mark = mark()))
        assert.equal(wins(replay).length > 0, m + 1 >= first)
      }
    }
})
test('Party Pack 30 张不同排布，保留词池和中心，清空印章', () => {
  const c = buildCard(9)
  c.cells[1].mark = mark()
  const list = pack(c, 50)
  assert.equal(list.length, 30)
  assert.equal(new Set(list.map((t) => JSON.stringify(t.cells))).size, 30)
  for (const b of list) {
    assert.deepEqual(b.cells.map((t) => t.text).sort(), c.cells.map((t) => t.text).sort())
    assert.equal(b.cells[12].text, 'FREE')
    assert.ok(!b.cells.some((t) => t.mark))
  }
  assert.equal(pack(buildCard(0, true), 30).length, 1)
})
test('分享和同步数据不含本地照片键', () => {
  const c = buildCard()
  c.cells[0].photo = 'private'
  assert.ok(!JSON.stringify(clean(c)).includes('private'))
})
test('320 条目标及极端输入三种网格下导出无溢出', async () => {
  const woff = await readFile('node_modules/@fontsource/dm-sans/files/dm-sans-latin-800-normal.woff2')
  GlobalFonts.register(Buffer.from(await woffLib.decompress(woff)), 'Sans')
  const g = createCanvas(1080, 1350).getContext('2d') as unknown as CanvasRenderingContext2D
  for (const n of [3, 4, 5])
    for (const text of [...goals.flat(), 'W'.repeat(60), 'A long unbroken ' + 'M'.repeat(40)]) {
      const w = ((932 * 0.914) / n) * 0.88,
        h = ((932 * 0.837) / n) * 0.86
      const lines = layoutText(g, text, 540, 540, w, h, h * 0.2, '#000000')
      assert.ok(lines.every((line) => g.measureText(line.text).width <= w + 0.01))
      assert.ok(lines.length * lines[0].size * 1.1 <= h)
    }
})
