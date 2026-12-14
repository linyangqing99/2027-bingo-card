import { icon } from '../src/art'
import { price } from '../worker/price'
import { SITE_NAME } from '../src/config'
import { mini, wall } from './themes'
export type FAQ = [string, string][]
export const faqs: Record<string, FAQ> = {
  '/': [
    [
      'Can I make a 2027 bingo card for free?',
      'Yes. Choose any goal theme, edit every square and use four free paper and ink combinations. Portrait and Story images, A4 and US Letter PDFs, and invitation links are free. You can do all of that without an account.',
    ],
    [
      'How many goals go on a 2027 bingo card?',
      'A five-by-five grid holds 24 goals and one free center, or 25 goals with the free space switched off. A three-by-three grid holds eight goals plus the center. A four-by-four grid has 16 goals and no center.',
    ],
    [
      'Can I start with a blank card?',
      'Yes. Open Templates, pick Blank and select the grid size. Print it to write by hand or open it in the maker. Tap any empty square to type a goal. Leave room for something you discover in April.',
    ],
    [
      'Will my stamps still be here in December?',
      'They will if you return in the same browser and keep its site data. Private windows and cleared storage can lose local cards. Sign in for a cloud copy when available, or save an image after each monthly check-in.',
    ],
    [
      'How do friends play Call it?',
      'Share a link to your 2027 bingo card. A friend enters a name, chooses an ink color and marks three unfinished goals they doubt you will manage. Open Share to read their picks. No bets cost money and no one can edit your original.',
    ],
    [
      'What counts as a bingo?',
      'Complete every square in one horizontal, vertical or corner-to-corner diagonal line. The free space counts from the start. On a five-by-five grid that gives you twelve possible lines. Keep going for a second line or a full card.',
    ],
    [
      'Can I print different cards for a group?',
      'Yes. Party Pack takes one set of goals and shuffles their positions for up to 30 distinct sheets in a single Letter PDF. Each starts without stamps. Use a different set of goals for each person if you want individual challenges.',
    ],
    [
      'Does Play my 2027 predict my year?',
      'No. It runs a random simulation for fun, flips through twelve months and reports when the first line appeared. The simulation uses a separate copy. Stop it at any time and your own goals and marks will be right where you left them.',
    ],
  ],
  '/ideas': [
    [
      'What makes a good square?',
      'Use one action with a finish line. “Take my dad to a morning movie” beats “spend more time together” because you both know when to stamp it.',
    ],
    [
      'Where does an idea go?',
      'It takes the first unlocked, unfinished space on your main card and locks there. Use Undo immediately if you changed your mind.',
    ],
    [
      'Can I combine themes?',
      'Yes. Add individual ideas from any list here, or open the theme picker in the maker and turn on Mix themes for a random deal.',
    ],
  ],
  '/funny': [
    [
      'Can we play at a New Year’s party?',
      'Pick a short grid, add dares that everyone agrees to and let each person pull a different order in Party Pack. Set a time limit and allow passes.',
    ],
    [
      'Can I keep a favorite joke?',
      'Choose Edit, tap the joke and check Lock on roll. Roll the others until the card sounds like your group chat.',
    ],
    [
      'Can my friends suggest a harder goal?',
      'They can call three goals through the invitation link. To add a suggestion, edit the square yourself. A guest cannot overwrite your punch line.',
    ],
  ],
  '/template': [
    [
      'Which size should I print?',
      'Choose A4 for 210 × 297 mm sheets or Letter for 8.5 × 11 inch paper. Match the paper setting in the print dialog to the PDF size.',
    ],
    [
      'Can I leave the center empty?',
      'Open a blank template in the maker. Edit the middle square, uncheck Count as free space and clear the word FREE.',
    ],
    [
      'Can I type into a printable template?',
      'Open the template in the maker and edit its squares before exporting. The PDF is a finished print, so keep the browser copy for later changes.',
    ],
  ],
  '/vision-board-bingo': [
    [
      'Where are my pictures stored?',
      'The browser crops a local copy and stores it in IndexedDB on this device. Neither the picture nor its local identifier is sent in a cloud card or a share link.',
    ],
    [
      'Why add a caption?',
      'A short caption makes a picture actionable and keeps the goal readable on the text-only version a friend receives. “Book the cabin” is easier to judge than a mountain photo alone.',
    ],
    [
      'Can I send the photos to friends?',
      'Export an image or PDF and send the file yourself. A shared file includes visible photos, while a Call it link carries only the written squares and progress.',
    ],
  ],
  '/pricing': [
    [
      'Is there a subscription?',
      'No. Print Shop is a single purchase tied to your signed-in account. There is no monthly renewal or charge per sheet.',
    ],
    [
      'Which prints are free?',
      'Portrait and Story PNGs and individual A4 and Letter PDFs with a small credit are free on the four standard papers.',
    ],
    [
      'Where is my receipt?',
      'After payment is confirmed, open Account with the same Google sign-in to check your provider and transaction reference. A confirmed refund removes access for that purchase.',
    ],
  ],
}
export const faqBlock = (path: string, title: string) =>
  `<section class="faq"><h2>${title}</h2><dl>${faqs[path].map(([question, answer]) => `<div><dt>${question}</dt><dd>${answer}</dd></div>`).join('')}</dl></section>`
export const homeText = `${wall}<article class="guide">
<section class="opener"><div><h2>What is a 2027 bingo card?</h2>
<p>A 2027 bingo card is a game you play with your New Year’s goals. Write one thing you want to do in each square. As you finish it, stamp the paper. Five in a row wins, even if the other twenty squares are still waiting.</p>
<p>Think about a Saturday in February. You have a free afternoon, a bag of flour and a friend who loves bread. A square that says “Bake bread from scratch” gives you a plan for today. A list that says “Learn to cook” can sit there until next winter.</p></div>
<figure><img src="/sample.webp" width="540" height="675" loading="lazy" alt="2027 bingo card with three cherry ink stamps and a smiling free space"><figcaption>Three down. Plenty of year left.</figcaption></figure></section>
<section><h2>How to make a 2027 bingo card</h2>
<ol class="steps">
<li><h3>Deal yourself a theme</h3><p>Start with Everyday Joy, a mix of small adventures and things you can do close to home. Tap the theme name to try Money, Travel or one of eight other lists. Mix two lists for a 2027 bingo card that fits more than one part of your life.</p></li>
<li><h3>Save a few keepers</h3><p>Choose Edit and tap a square. Type a goal, swap it for another idea or lock it before you roll. A lock protects the wording when you deal again. The center is yours too. Keep the free stamp, rename it after a private joke or turn it into a challenge.</p></li>
<li><h3>Make it look like yours</h3><p>Tap the title on the paper and give your 2027 bingo card a name. Try “Sam’s small victories” or “Our first year in Lisbon.” Pick a paper and ink pairing. Preview the result at print size before deciding which version belongs on your fridge.</p></li>
<li><h3>Stamp what actually happened</h3><p>Switch to Stamp. The first tap clears the sample dots and marks your own square. Tap it again to lift the ink. When a line fills up, watch for the number balls. Open My cards to start a second challenge without losing this one.</p></li>
</ol></section>
<section><h2>What goes on your 2027 bingo card?</h2>
<p>Try a mix of eight easy wins, eight plans that need a date and eight things that make you a little nervous. Spread them across the paper. If the whole top row costs a plane ticket, you may be waiting a long time for your first line.</p>
<div class="stories">
<div>${mini(0)}<div><h3>One quiet year</h3><p>Make a 2027 bingo card for the things you usually postpone until a holiday. Take a thermos to watch sunrise, finish a library book on the bus or send a real postcard from your own town. Put a stamp in reach even on a busy week.</p></div></div>
<div>${mini(5)}<div><h3>One shared table</h3><p>For a family 2027 bingo card, give each person four squares and choose the last few together. Let the youngest pick a breakfast menu. Ask an older relative to teach everyone a recipe. Agree on what counts before cousins start arguing over whether toast is cooking.</p></div></div>
<div>${mini(9)}<div><h3>One tiny business</h3><p>Switch to Indie Hacker if you make things online. Put the first dollar from a stranger beside a goal you control, like showing a prototype to five people. A 2027 bingo card can hold a whole launch story, including the Friday you finally fixed the mobile menu.</p></div></div>
<div>${mini(8)}<div><h3>One ridiculous group chat</h3><p>Try <a href="/funny">funny 2027 bingo cards</a> when everyone needs a break from self-improvement. Name a pigeon or give your fridge a pep talk. Pick one witness for each dare and collect the year’s most questionable photos in a shared album.</p></div></div>
</div><a class="push yellow" href="/ideas">Browse all 320 ideas ${icon('arrow')}</a></section>
<section><h2>A 2027 bingo card or a vision board?</h2>
<p>Use the format that reminds you what to do next. If you keep pinning beach photos but never book a day off, turn the photo into a square with a deadline. If you love crossing things off on your desk, try a <a href="/template">printable template</a>.</p>
<table><thead><tr><th>Format</th><th>Best for</th><th>One example</th></tr></thead><tbody>
<tr><th>2027 bingo card</th><td>Separate things you can finish in any order</td><td>Swim in a lake once</td></tr>
<tr><th><a href="/vision-board-bingo">Vision board bingo</a></th><td>Pictures that remind you of a specific plan</td><td>A lake photo with the words “Book a cabin”</td></tr>
<tr><th>Habit tracker</th><td>Repeating a small action on a schedule</td><td>Swim on Monday mornings</td></tr>
</tbody></table>
</section>
<section><h2>Keep the game going until December</h2>
<p>Put your 2027 bingo card somewhere you already look. Save a portrait for the family chat, pin a paper copy near your keys or set a monthly calendar reminder. During each check-in, find one square that takes less than an hour and set a date for another.</p>
<p>Need to change direction in June? Replace a goal that no longer fits your budget or schedule. A day trip can stand in for a flight. A library event can replace an expensive show. Export your original 2027 bingo card first if you want to compare the two versions at the end of the year.</p>
<p>For a friendly rivalry, send your 2027 bingo card to someone who knows your habits. Ask them to call three unlikely goals. A skeptic who remembers last year’s abandoned sourdough might be just the person to invite over when the next loaf comes out.</p>
</section>
${faqBlock('/', '2027 bingo card FAQ')}
</article>`

export const funnyText = `<article class="guide"><section><h2>A short list of beautifully pointless plans</h2>
<p>The best funny 2027 bingo cards sound like something your friends would dare you to do while waiting for a train. Give every square a witness, a photo or a story. Keep the joke on yourself.</p>
<div class="stories"><h3>For the friend who documents everything</h3><p>Photograph a suspicious lemon. Frame a gas receipt. Rate the local benches and give the winner a tiny award. Three photos make a surprisingly good end-of-year slide show.</p>
<h3>For the overprepared one</h3><p>Make a presentation for a date. Prepare a speech for the retirement of your oldest charger. Put a calendar invite on the fridge for its annual pep talk.</p>
<h3>For the apartment naturalist</h3><p>Name a pigeon, hire a friend to babysit a plant and write a field guide to the noises your pipes make. A single illustrated page counts.</p></div></section>
<section><h2>How to run a silly challenge</h2><p>Let everyone veto one dare before you print. Decide if a witness is enough, choose a day to compare cards and agree on a prize. The winner could name the group chat for a week. For a shorter game, change to a three-by-three grid.</p></section>
${faqBlock('/funny', 'Funny bingo questions')}</article>`
export const visionText = `<article class="guide"><section><h2>Build a vision board bingo grid from your camera roll</h2><p>Pick places, objects and people that mean something to you. In Edit mode, tap a square, add a photo and write one short action. A soup photo might mean “Learn Mum’s broth.” A pair of muddy shoes might mean “Finish the ridge trail.”</p>
<h3>Pick a crop that reads at arm’s length</h3><p>Each photo is cropped to a square from the center. Use a close subject and leave the lower edge clear for the caption. A three-by-three grid gives each picture more room. Try it for a season or one trip.</p>
<h3>Keep a copy you can see</h3><p>Download a portrait when you finish the layout. Save another one each time a row fills up. Compare the images in December for a visual record of the year. Keep the original photos elsewhere in case browser storage is cleared.</p></section>${faqBlock('/vision-board-bingo', 'Photo and privacy questions')}</article>`
export const legal = {
  '/privacy': `<p>${SITE_NAME} works without a login. Your browser stores your cards, ink, settings and anonymous link controls in local storage. Photo squares use IndexedDB on this device. Clearing site data removes local copies, including the only management key for a link you made without signing in.</p>
  <h2>What leaves this device</h2><p>Creating a link stores a text snapshot and its progress in Cloudflare D1. The link is unlisted. Anyone who has it can read the snapshot and submit a name and three picks. Use a nickname. The owner can see those calls and can delete the link and its calls in Share.</p>
  <p>Google sign-in shares an account identifier and verified email. We use a secure session cookie for up to 30 days. Signed-in cards sync their text and progress. Photos stay local, even when you sign in. Downloaded images and PDFs include the photos you can see.</p>
  <h2>Checkout and measurement</h2><p>Stripe or Creem handles payment details on its own checkout. We retain a purchase reference, confirmation and refund status to verify access. We do not receive your full card number.</p>
  <p>When enabled, PVUV measures visits and actions such as exports. Crawler reports include the requested path, user agent and network information for verification. We use a temporary hashed network identifier to limit misuse of forms.</p>
  <h2>Your choices</h2><p>Delete shared snapshots before clearing storage. Signing out ends the current session. Cloud copies and purchase records are retained separately. Avoid shared browsers for private goals and keep a download of any card you care about.</p>`,
  '/terms': `<p>Use ${SITE_NAME} for personal goals, classroom activities and group games. Keep your own backup. Browser storage can be lost and a shared link can be forwarded.</p><h2>Your cards and photos</h2><p>You keep your original content. Only add material you have permission to use. Do not put private information, harassment or unlawful content on a public link. An owner can remove a link. Removing it cannot recall files that other people already saved.</p>
  <h2>Friendly calls</h2><p>Call it is a guessing game with no stakes, odds or financial rewards. The year animation is random entertainment. Neither feature predicts what you will achieve.</p><h2>Print Shop</h2><p>${price} buys the digital print features shown on the <a href="/pricing">Print Shop page</a> for your account in one payment. No physical item ships. Check your preview and the total shown by the payment provider before paying. Keep your receipt for payment questions. A confirmed refund revokes access for that purchase.</p>
  <h2>Account access</h2><p>Use the same Google account to return to a purchase. Do not share access credentials or claim someone else’s purchase. You can stop using the service at any time.</p>`,
}
