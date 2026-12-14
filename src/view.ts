import { type Card, type Mark, styles, esc, marked, label, isFree, darkPaper, backdrop } from './model'
import { year, icon, happy, logo, rays, shine } from './art'
import { SITE_NAME } from './config'
export const nav =
  () => `<header><nav>${logo()}<div class="links"><a href="/ideas">Ideas</a><a href="/funny">Funny cards</a><a href="/template">Templates</a><a href="/vision-board-bingo">Vision board</a></div>
<div class="user"><a class="shop" href="/pricing">${icon('shop')} Print Shop</a><button class="pill" data-act="account">${icon('user')} <span>Sign in</span></button><button class="mobile-menu" data-act="menu" aria-label="Open navigation">${icon('menu')}</button></div></nav></header>`
export const brandHeading = (heading: string) =>
  `<h1 class="hero-title"><span class="sr">${heading}</span><span class="poster" aria-hidden="true">${year()}<span class="big" data-text="BINGO"></span><span class="tag" data-text="CARD"></span><span class="rays">${rays}</span><span class="spark">${shine}</span><span class="spark s2">${shine}</span></span></h1>`
export function ink(m: Mark, extra = '') {
  const x = 45 + (m.seed % 11),
    y = 46 + (m.seed % 9)
  return `<span class="ink ${extra}" style="--x:${x}%;--y:${y}%;--px:${(m.x - x) * 1.069}%;--py:${(m.y - y) * 0.98}%;--spin:${m.seed % 360}deg;--mask:url('/dot${m.seed % 5}.png');--scale:${0.96 + (m.seed % 10) / 100}"></span>`
}
export function styleVars(i: number) {
  const [, paper, base, dye, text] = styles[i]
  return `--paper:${paper};--base:${base};--dye:${dye};--type:${text};--on:${darkPaper(i) ? text : base}`
}
export function tableVars(c: Card) {
  const { sky, light, back } = backdrop(c)
  return `--sky:${sky};--glow:${light};--back:${back};--cursor:url('/pen${c.style || ''}.png')`
}
export const flowers = `<svg viewBox="0 0 42 14" aria-hidden="true" fill="currentColor"><path d="M7 0q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7m14 0q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7m14 0q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7"/></svg>`
export const progress = (c: Card) =>
  marked(c) + ' / ' + (c.cells.length - Number(c.free && c.size % 2 === 1)) + ' DONE'
export const demos = [1, 9, 16]
export function cells(c: Card, demo = false) {
  return c.cells
    .map((t, i) => {
      const free = isFree(c, i),
        smile = free && t.text === 'FREE'
      const stamp = t.mark
        ? ink(t.mark)
        : demo && demos.includes(i)
          ? ink({ x: 50, y: 50, seed: 933 + i }, 'demo demo' + i)
          : ''
      const len = Math.max(t.text.length, Math.max(...t.text.split(' ').map((w) => w.length)) * 2)
      return `<button class="square${free ? ' free' : ''}${smile ? ' smile' : ''}" data-i="${i}" aria-label="${esc(t.text || 'Empty square')} · Row ${1 + Math.floor(i / c.size)}, column ${1 + (i % c.size)}${t.locked ? ', locked' : ''}" aria-pressed="${!!t.mark || free}" style="--i:${i};--fit:${Math.max(0.55, Math.min(1, 1.12 - (len - 16) * 0.014))}">
      ${smile ? happy : ''}<span class="words">${esc(t.text)}</span>${t.locked ? icon('lock') : ''}${stamp}</button>`
    })
    .join('')
}
export const ticket = (
  c: Card,
  demo = false,
) => `<div class="ticket" style="${styleVars(c.style)};--n:${c.size}" data-size="${c.size}">
<div class="paper"><div class="ticket-title">${flowers}<button data-act="title" aria-label="${esc(c.title)} · Change card title"><span>${esc(c.title)}</span>${icon('edit')}</button>${flowers}</div>
<div class="letters" aria-hidden="true">${[...'BINGO'].map((n) => `<b>${n}</b>`).join('')}</div>
<div class="board">${cells(c, demo)}</div><div class="serial"><span class="bars"></span><span>${SITE_NAME} &nbsp; • &nbsp; NO. 0027</span><span class="count">${demo ? 'SAMPLE INK' : progress(c)}</span></div></div></div>`
export const confetti = () =>
  `<div class="confetti" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--pos:${[4, 10, 19, 32, 43, 52, 74, 89, 96, 6, 43, 90, 3, 37, 54, 67, 82, 96, 14, 35, 47, 92][i]}%;--top:${[20, 36, 8, 4, 10, 7, 6, 16, 28, 63, 45, 71, 82, 80, 91, 95, 88, 57, 93, 95, 74, 92][i]}%;--tilt:${i * 117}deg"></i>`).join('')}</div>`
export function maker(
  c: Card,
  heading = '2027 bingo card',
  desc = 'Turn your goals into a 2027 bingo card.<br>Tap a square to stamp it.',
  home = true,
) {
  return `<section class="stage">${confetti()}<div class="layout">
<div class="intro">${home ? brandHeading(heading) : `<div class="sub-head">${year()}<h1>${heading}</h1></div>`}<p>${desc}</p></div>
<div class="controls">
<div class="row picks"><button class="box theme" data-act="theme">${happy}<span>${label(c)}</span>${icon('down')}</button><button class="box" data-act="size"><span>${c.size} × ${c.size}</span>${icon('down')}</button></div>
<div class="row actions"><button class="push yellow" data-act="roll">${icon('dice')}Roll new goals</button>
<button class="push" data-act="play">${icon('play')} Play my 2027</button></div>
<div class="minor"><button data-act="style">${icon('paint')} Paper & ink</button><button data-act="cards">${icon('cards')} My cards</button><button data-act="sound" aria-label="Turn sound on">${icon('mute')}</button></div>
</div>
<div class="table"><div class="deck"><div id="card">${ticket(c, home)}</div>
<button class="pen" data-act="roll" aria-label="Pull the dauber to roll new goals" title="Pull for new goals"><img width="110" height="360" alt="" src="/dauber${c.style || ''}.svg" draggable="false"></button>
<span class="hint" aria-hidden="true">Stamp me!<svg viewBox="0 0 74 53"><path d="M68 3Q72 46 6 44m16-14L6 44l20 6"/></svg></span>
</div></div>
<div class="toolbar"><div class="switch"><button data-act="stamp" aria-pressed="true">${icon('stamp')}Stamp</button><button data-act="edit" aria-pressed="false">${icon('edit')}Edit</button></div>
<button class="push small" data-act="share">${icon('share')} Share</button>
<button class="push small navy" data-act="export">${icon('download')} Export</button></div>
</div></section>`
}
export const shell = `<dialog aria-labelledby="dialog-title"></dialog><div id="toast" role="status" hidden></div><div id="celebrate" class="rain" hidden></div>`
