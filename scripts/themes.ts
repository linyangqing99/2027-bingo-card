import { esc, themeOrder, tables } from '../src/model'
import { themes, goals } from '../src/goals'
import { shine, icon } from '../src/art'

export function mini(i: number) {
  const { sky } = tables[i]
  const name = themes[i]
  return `<button class="mini" data-deal="${i}" style="--swatch:${sky}" aria-label="Deal ${name} goals">
    <img src="/theme-${i}.webp" alt="${esc(name + ' bingo with ' + goals[i][0] + ' and ' + goals[i][1])}" width="368" height="406" fetchpriority="low" loading="lazy" decoding="async">
    <span>${name} ${icon('arrow')}</span>
  </button>`
}
export const wall = `<section class="theme-wall">
  <h2>${shine}Pick a card, any card${shine}</h2>
  <p>Tap a theme to deal it. Locked goals stay put.</p>
  <div class="scatter">${themeOrder.map(mini).join('')}</div>
</section>`
