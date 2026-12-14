import { type Card, isFree } from './model'
import { icon } from './art'
import { ticket } from './view'
export const colors = ['#ed115d', '#26b870', '#8734f9', '#ff9204', '#00aaff']
export function invitation(c: Card) {
  const disabled = c.cells.filter((t, i) => !isFree(c, i) && !t.mark && t.text).length < 3
  return `<section class="stage invite">${envelope()}<div class="layout"><div class="intro"><h1>Call it!</h1>
  <p>${disabled ? 'This card has fewer than three goals left. Make a copy to start your own.' : 'Pick three goals you bet your friend won’t finish. No money. Just bragging rights.'}</p></div>
  <div class="table"><div class="deck"><div id="snapshot">${ticket(c).replace('data-act="title"', 'disabled')}</div></div></div>
  <div class="controls"><form id="call-form" ${disabled ? 'hidden' : ''}><label>Your name<input name="name" maxlength="28" required autocomplete="given-name"></label>
  <div class="inks" aria-label="Your ink">${colors.map((color, i) => `<button type="button" aria-label="${['Cherry', 'Lime', 'Grape', 'Mango', 'Blue'][i]} ink" data-color="${i}" style="--color:${color}" aria-pressed="${i === 0}"></button>`).join('')}</div>
  <button class="push yellow wide" id="call">Call it · 0 / 3</button></form>
  <button class="push wide" id="mine">Make mine ${icon('arrow')}</button></div></div></section>`
}
function envelope() {
  return `<div class="envelope" aria-hidden="true"><div class="mail"><i></i><em>For you!</em><b></b><img width="87" height="87" src="/smile.svg" alt=""></div></div>`
}
