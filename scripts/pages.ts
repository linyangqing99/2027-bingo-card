import { icon, logo, happy, ball } from '../src/art'
import { buildCard, esc, styles, themeOrder, tables } from '../src/model'
import { goals, themes } from '../src/goals'
import { nav, shell, maker, ticket, confetti, styleVars } from '../src/view'
import { price } from '../worker/price'
import { homeText, funnyText, visionText, legal, faqBlock } from './content'
export const routes = [
  [
    '/',
    '2027 bingo card',
    '2027 Bingo Card Maker – Free Goals, Prints & Sharing',
    'Build a 2027 bingo card with 24 personal goals, roll fresh ideas, stamp your progress and share with friends. Save a free printable PDF or a Story image.',
  ],
  [
    '/ideas',
    '2027 bingo card ideas',
    '2027 Bingo Card Ideas – 320 Goals You Can Add in a Tap',
    'Browse 320 handpicked 2027 bingo card ideas in ten themes, from travel and family to money and funny dares. Add favorites directly to your own grid.',
  ],
  [
    '/funny',
    'funny 2027 bingo cards',
    'Funny 2027 Bingo Cards – Roll Ridiculous Goals to Keep',
    'Make funny 2027 bingo cards with a ready-to-play grid of oddball goals. Lock the best jokes, change the rest and challenge friends with a shared link.',
  ],
  [
    '/template',
    '2027 bingo card template',
    '2027 Bingo Card Template – Blank or Filled, Free PDF',
    'Pick a blank or prefilled 2027 bingo card template in three sizes. Print a free A4 or US Letter PDF for your New Year party, classroom or family table.',
  ],
  [
    '/vision-board-bingo',
    'vision board bingo',
    'Vision Board Bingo – Make a Photo Goal Card for 2027',
    'Build a vision board bingo card with your own photos and short goals. Pictures stay on your device. Save an image or print a PDF to mark your progress.',
  ],
  [
    '/pricing',
    'Print Shop',
    'Print Shop – One-Time Access to Posters and Party PDFs',
    'Preview Print Shop papers, a phone wallpaper, an 18 × 24 inch poster and up to 30 shuffled bingo sheets in a single PDF. Pay once with no subscription.',
  ],
  [
    '/account',
    'Your account',
    'Your Account – Saved Bingo Cards and Print Shop Orders',
    'Use your account to sync bingo cards, check saved goals and confirm a Print Shop purchase. Sign in with Google to continue on another phone or computer.',
  ],
  [
    '/privacy',
    'Privacy',
    'Privacy – Local Photos, Shared Cards and Account Data',
    'Read the privacy guide to see what stays on your device, what friends can see through an invitation link and how account and checkout data are used.',
  ],
  [
    '/terms',
    'Terms of use',
    'Terms of Use – Bingo Cards, Sharing and Digital Prints',
    'Read the terms of use for creating goal cards, sharing invitations and ordering digital prints. Learn how Print Shop access, accounts and refunds work.',
  ],
  [
    '/404',
    'Missing card',
    'Missing Card – Find Your Way Back to the Bingo Table',
    'This missing card may be a deleted invitation or an old link. Return to the bingo table, make a fresh card or explore a list of printable goal ideas.',
  ],
  [
    '/invite',
    'Call it',
    'Call It – Pick Three Goals on a Friend’s Bingo Card',
    'Call it with a name and your own color of ink. Choose three squares you think your friend will miss this year, then make a personal bingo card of your own.',
  ],
]
export const indexable = (path: string) => !['/invite', '/404', '/account'].includes(path)
const footer = `<footer><div>${logo()}<a href="/">Make a card</a><a href="/ideas">Ideas</a><a href="/funny">Funny cards</a><a href="/template">Templates</a><a href="/vision-board-bingo">Vision board</a><a href="/pricing">Print Shop</a><a href="/account">Account</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></footer>`
function banner(title: string, copy: string) {
  return `<div class="banner stage">${confetti()}<h1>${title}</h1><p>${copy}</p></div>`
}
function ideas() {
  return (
    banner('2027 bingo card ideas', '320 goals. Tap one to add it to your card and lock it in place.') +
    `
  <div class="catalog"><div class="filters"><button aria-pressed="true" data-filter="-1">All 320</button>${themeOrder.map((i) => `<button aria-pressed="false" data-filter="${i}">${themes[i]}</button>`).join('')}</div>
  <div class="idea-status"><span id="idea-count" role="status">Choose any goal below.</span><a class="push yellow" href="/">See my card ${icon('arrow')}</a></div>
  ${themeOrder.map((i) => `<section data-group="${i}" style="${styleVars(tables[i].paper)}"><h2>${themes[i]}</h2><div class="idea-list">${goals[i].map((t, j) => `<button data-add="${i},${j}">${esc(t)} ${icon('plus')}</button>`).join('')}</div></section>`).join('')}</div>
  <article class="guide">${faqBlock('/ideas', 'How to choose your goals')}</article>`
  )
}
function templates() {
  const blank = buildCard(0, true),
    filled = buildCard()
  filled.style = 1
  return (
    banner(
      '2027 bingo card template',
      'Print a blank sheet for the table or start with a full set of goals.',
    ) +
    `
  <section class="templates"><div class="filters">${[3, 4, 5].map((i) => `<button data-template-size="${i}" aria-pressed="${i === 5}">${i} × ${i}</button>`).join('')}</div>
  <div class="duo">${[blank, filled]
    .map(
      (
        c,
        i,
      ) => `<div><h2>${i ? 'Ready to stamp' : 'Blank'}</h2><div inert class="sheet-preview">${ticket(c)}</div>
  <div class="row"><button class="push yellow" data-print="${i},2">${icon('print')}A4 PDF</button><button class="push" data-print="${i},3">${icon('print')}Letter PDF</button></div>
  <button class="plain" data-open="${i}">Open in maker ${icon('arrow')}</button></div>`,
    )
    .join('')}</div></section>
  <article class="guide"><section><h2>Pick the right grid</h2><p>Use three rows for a single weekend. Four rows give each person in a group of four a column of equal length. Five rows leave space for two goals per month with a free center. Blank cards work well at a table where guests can borrow one another’s ideas.</p>
  <h3>Before you print</h3><p>Check the page size in the preview. Print one sheet first and test your marker on a corner. Leave the central smile in place for a head start. Clip spare sheets together and keep a pen nearby so visitors can join later.</p></section>${faqBlock('/template', 'Template FAQ')}</article>`
  )
}
function pricing() {
  return `<section class="stage pricing">${confetti()}<div class="price-wrap"><div class="pitch"><h1>Print Shop</h1><p>One payment. Every paper, every print.</p>
  <p class="price">${price} <span>once</span></p>
  <ul>${['Four extra paper and ink pairs', '18 × 24 inch poster with vector lettering', 'Phone wallpaper and credit-free prints', 'Party Pack with up to 30 different layouts'].map((s) => `<li>${icon('check')}${s}</li>`).join('')}</ul>
  <button class="push yellow wide" data-act="checkout">Unlock Print Shop · ${price}</button><button class="plain wide" data-act="export">Preview my prints ${icon('arrow')}</button></div>
  <div class="swatchbook"><div inert class="sample-print">${ticket({ ...buildCard(), style: 6 })}</div><div class="swatches">${styles
    .slice(4)
    .map(
      ([name], i) =>
        `<button data-swatch="${i + 4}" aria-label="Preview ${name}" aria-pressed="${i === 2}" style="${styleVars(i + 4)}"><i></i></button>`,
    )
    .join('')}</div><span id="paper-name">Grape Jam</span></div>
  </div></section><article class="guide"><section><h2>What you can print</h2><p>Preview your current card before buying. Check how the text fits and flip through shuffled party pages. Wallpaper leaves extra space around the card for the time and lock screen controls. The poster is a digital file to take to a print shop.</p><div class="filters"><button data-proof="4">Poster preview</button><button data-proof="5">Wallpaper preview</button><button data-proof="6">Party Pack preview</button></div></section>
  ${faqBlock('/pricing', 'Print Shop FAQ')}</article>`
}
export function body(path: string) {
  const funny = buildCard(8),
    photo = buildCard()
  funny.title = 'My Unhinged 2027'
  photo.title = 'My vision board'
  photo.style = 1
  const content: Record<string, () => string> = {
    '/': () => maker(buildCard()) + homeText,
    '/ideas': ideas,
    '/template': templates,
    '/funny': () =>
      maker(
        funny,
        'Funny 2027 bingo cards',
        'A year of beautifully absurd dares. Roll your own or keep the pigeon.',
        false,
      ) + funnyText,
    '/vision-board-bingo': () =>
      maker(
        photo,
        'Vision board bingo',
        'Choose Edit, pick a square and add a photo. Your pictures stay on this device.',
        false,
      ) + visionText,
    '/pricing': pricing,
    '/account': () =>
      banner('Your account', 'One place for your cards and Print Shop receipt.') +
      `<section class="account slip">${happy}<div id="account-info"><p>Sign in with Google to sync your goals. You can always use the maker without signing in.</p><a class="push yellow wide" href="/api/auth/google">Continue with Google</a></div><h2>Local cards</h2><p>Open My cards in the maker to switch between boards. On a shared device, sign out when you finish. A photo stays in the browser where you added it.</p><a class="plain" href="/">Return to the maker ${icon('arrow')}</a></section>`,
    '/privacy': () =>
      banner('Privacy', 'Your goals, your photos and the links you share.') +
      `<article class="guide legal">${legal['/privacy']}</article>`,
    '/terms': () =>
      banner('Terms of use', 'House rules for cards, calls and prints.') +
      `<article class="guide legal">${legal['/terms']}</article>`,
    '/invite': () =>
      '<div id="invitation"><h1>Call it!</h1><p>Follow your invitation link to pick three goals.</p></div>',
    '/404': () =>
      `<section class="stage missing">${confetti()}<div class="year">${[...'404'].map(ball).join('')}</div><h1>Missing card!</h1><p>This link may have been removed or copied incorrectly.</p><a class="push yellow" href="/">Deal a new card ${icon('dice')}</a></section>`,
  }
  return nav() + '<main>' + content[path]() + '</main>' + footer + shell
}
