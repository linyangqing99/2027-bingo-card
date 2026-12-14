import { SITE_NAME } from './config'

const paths: Record<string, string> = {
  zoom: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  play: '<path d="M6 4a1 1 0 0 1 1.5-.9l13 8a1.1 1.1 0 0 1 0 1.8l-13 8A1 1 0 0 1 6 20z" fill="currentColor"/>',
  dice: '<g transform="rotate(-13 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3.3" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/></g>',
  download: '<path d="M12 3v12m5-5-5 5-5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  share:
    '<path d="M12 15V3m-5 5 5-5 5 5M7 12H5a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2h-2"/>',
  edit: '<path d="M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zm10-10 5 5M4 15l5 5"/>',
  stamp: '<path d="m6 12 7-9a2 2 0 0 1 3-.3l4 3a2 2 0 0 1 .3 3l-7 9zm1 1-3 4 5 4 3-4m-4-7 7 5M3 22h12"/>',
  paint:
    '<path d="M12 2a10 10 0 1 0 0 20h1c3 0 3-3 2-4-1-2 .5-3 2-3h1c3 0 4-1 4-4 0-5-5-9-10-9Z"/><path stroke-width="3.1" d="M7 10h.01M12 7h.01M17 10h.01M7 15h.01"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  cards: '<rect x="8" y="7" width="13" height="15" rx="2"/><path d="m7 18-3 .5L2 4l13-2 1 5"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM17 10l5 5m0-5-5 5"/>',
  menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  print: '<path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11.5h.1"/>',
  shop: '<path d="M4 9v12h16V9M4 3h16l2 6q-2.5 5-5 0-2.5 5-5 0-2.5 5-5 0-2.5 5-5 0zm5 18v-6h6v6"/>',
  photo:
    '<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m5 20 9-9 8 8"/>',
  undo: '<path d="m8 4-5 5 5 5M3 9h12a6 6 0 0 1 0 12h-4"/>',
  link: '<path d="m10 8 4-4a4.3 4.3 0 0 1 6 6l-4 4m-2 2-4 4a4.3 4.3 0 0 1-6-6l4-4m0 8 8-8"/>',
}
export const icon = (id: string) =>
  `<svg class="icon" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg>`
export function burst(n = 13, inner = 38, r = 48) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2,
      d = i % 2 ? inner : r
    return (50 + Math.cos(a) * d).toFixed(2) + ',' + (50 + Math.sin(a) * d).toFixed(2)
  }).join(' ')
}
export const happy = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" aria-hidden="true" fill="#19243b">
<polygon points="${burst(14, 39)}" fill="#ffcf27" stroke="#19243b" stroke-linejoin="round" stroke-width="2.7"/>
<ellipse cx="39" cy="38" rx="4.8" ry="10"/><ellipse cx="60" cy="38" rx="4.8" ry="10"/>
<path d="M26 53Q46 93 74 53M23 55l6-4m42 0 6 4" stroke="#19243b" stroke-width="4" stroke-linecap="round" fill="none"/></svg>`
export const logo = () =>
  `<a class="logo" href="/" aria-label="${SITE_NAME} home">${happy}<span>${SITE_NAME.split(' ')[0]}</span> <b>${SITE_NAME.split(' ').slice(1).join(' ')}</b></a>`
export const ball = (n: string, i: number) =>
  `<span class="ball b${i % 4}" style="--i:${i}" aria-hidden="true"><i data-n="${n}"></i></span>`
export const year = () => `<span class="year" aria-hidden="true">${[...'2027'].map(ball).join('')}</span>`
export const shine = `<svg viewBox="0 0 50 64" fill="#ffdf35" stroke="#16213a" stroke-width="3.5" stroke-linejoin="round" aria-hidden="true"><path d="M25 2Q23 30 2 32q21 2 23 30 3-28 23-30Q27 30 25 2Z"/></svg>`
export const rays = `<svg viewBox="0 0 54 54" fill="#fff9ea" aria-hidden="true"><path d="M52 39 4 14Q-4 20 4 26Zm-3-9L29 1q-8-1-7 7ZM39 46 5 42q-5 6 1 10Z"/></svg>`
export const dauber = `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="360" viewBox="0 0 110 360">
<defs>
<linearGradient id="red"><stop stop-color="#a31132"/><stop offset=".13" stop-color="#ff3048"/><stop offset=".25" stop-color="#ff7580"/><stop offset=".39" stop-color="#ff4251"/><stop offset=".75" stop-color="#ee122f"/><stop offset="1" stop-color="#991337"/></linearGradient>
<linearGradient id="cream"><stop stop-color="#d5b6a2"/><stop offset=".3" stop-color="#fffcea"/><stop offset=".8" stop-color="#ffedbe"/><stop offset="1" stop-color="#cfa397"/></linearGradient>
<pattern id="pores" width="4" height="5" patternUnits="userSpaceOnUse"><circle r=".95" cx="1" cy="1" fill="#820128"/><circle r=".8" cx="3" cy="4" fill="#ff768b"/></pattern>
</defs>
<g stroke="#17233b" stroke-width="3" stroke-linejoin="round">
<path d="M29 39V20Q29 4 55 4T81 20V39Z" fill="#e32a49"/><path d="M29 39V20Q29 4 55 4T81 20V39Z" fill="url(#pores)"/>
<rect x="22" y="30" width="66" height="43" rx="6" fill="url(#cream)"/>
<path d="M6 315V123C6 89 23 93 25 66H85C88 93 104 89 104 123V315Q104 337 55 337T6 315Z" fill="url(#red)"/>
<path d="M6 129Q55 142 104 129V286Q55 303 6 286Z" fill="url(#cream)"/>
<path d="M6 141Q55 154 104 141V273Q55 290 6 273Z" fill="url(#red)" stroke="none"/>
<path d="M22 42H88M22 51H88M21 61H89M6 305Q55 321 104 305" fill="none"/>
</g>
<g transform="translate(84 149) rotate(90) scale(.61)">${happy.slice(happy.indexOf('<polygon'), -6)}</g>
<path d="m26 251-8-18 12 5 7-17 11 12 10-11 10 12 15-9-3 17 12 5-15 9 1 12-15-4-9 10-6-11-20 5Z" fill="#ffe649"/>
<path d="M26 95q-9 9-9 26m0 39v91" fill="none" stroke="#fff" opacity=".45" stroke-width="5" stroke-linecap="round"/>
</svg>`

export function penArt(color: string) {
  const num = Number.parseInt(color.slice(1), 16)
  const tone = (ratio: number) =>
    '#' +
    [16, 8, 0]
      .map((shift) => {
        const value = (num >> shift) & 255
        return Math.round(value * (1 - Math.abs(ratio)) + 255 * Math.max(0, ratio))
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  const tones = [-0.45, 0.05, 0.45, 0.1, -0.08, -0.49, -0.53, 0.42, 0]
  return dauber.replace(/#(?:a31132|ff3048|ff7580|ff4251|ee122f|991337|820128|ff768b|e32a49)/g, () =>
    tone(tones.shift()!),
  )
}
