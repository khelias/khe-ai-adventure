// Plays the game as the browser shows it, against a room server with the written judge. Which
// predicament, judge and verdict come is chance, so no picture is compared; each screen is
// measured instead: nothing is wider than it, and its button can be reached.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 1024, height: 768 }
const TV = { width: 1280, height: 720 }

// The browser writes every 4xx in its console, and the game answers with them in words.
const REFUSED = /status of 4(04|09)/
const errors: string[] = []
const contexts: BrowserContext[] = []

async function open(browser: Browser, viewport: { width: number; height: number }, path = '/?lang=et'): Promise<Page> {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  contexts.push(context)
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error' && !REFUSED.test(message.text())) errors.push(message.text()) })
  await page.goto(path)
  return page
}

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()

// The words, the fields and the buttons are on the screen, and nothing makes the page wider.
async function fits(...pages: Page[]) {
  for (const page of pages) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    const outside = await page.evaluate(() => [...document.querySelectorAll('.words, .actions, .btn, .field, textarea, .felt span')]
      .filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && (b.left < -1 || b.right > window.innerWidth + 1 || b.bottom > window.innerHeight + 1) })
      .map((el) => el.className || el.tagName))
    expect(outside).toEqual([])
  }
}

async function sitDown(page: Page, code: string, name: string) {
  await press(page, 'Mul on kood')
  await page.getByRole('textbox', { name: 'Mängu kood' }).fill(code.toLowerCase())
  await press(page, 'Liitu')
  await page.getByRole('textbox', { name: 'Sinu nimi' }).fill(name)
  await press(page, 'Liitu')
  await expect(page.getByRole('heading', { name: 'Kes mängivad?' })).toBeVisible()
}

async function write(page: Page, text: string, button: string) {
  await page.getByRole('textbox').fill(text)
  await press(page, button)
}

// One address may hold only so many games at a time.
let tables = 0
const ownAddress = (page: Page) => page.setExtraHTTPHeaders({ 'cf-connecting-ip': `198.51.100.${++tables}` })

// Three phones and a TV as far as the first round's trouble.
async function threeAndTv(browser: Browser) {
  const [tv, ...phones] = await Promise.all([open(browser, TV), open(browser, PHONE), open(browser, PHONE), open(browser, { width: 375, height: 667 })])
  await ownAddress(tv)
  await press(tv, 'See ekraan on telekas')
  const code = (await tv.locator('.code').textContent()) ?? ''
  expect(code).toMatch(/^[B-Z]{4}$/)
  for (const [i, name] of ['Mart', 'Liis', 'Jaan'].entries()) await sitDown(phones[i]!, code, name)
  await expect(tv.getByText('Jaan')).toBeVisible()
  await fits(tv, ...phones)
  await press(phones[0], 'Alusta mängu')
  for (const page of [tv, ...phones]) await expect(page.locator('.trouble')).toBeVisible()
  const rescues = await Promise.all(phones.map((p) => p.getByRole('heading', { name: 'Sina päästad' }).count()))
  const hero = phones[rescues.indexOf(1)]!
  const [first, second] = phones.filter((p) => p !== hero) as [Page, Page]
  return { tv, phones, hero, first, second }
}

test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()))
  expect(errors.splice(0)).toEqual([])
})

test('a browser that forbids storage still opens a room and joins it', async ({ browser }) => {
  const [first, second] = await Promise.all([open(browser, PHONE), open(browser, PHONE)])
  for (const page of [first, second]) {
    // An address of its own: the other tests already hold as many games as one address may.
    await page.setExtraHTTPHeaders({ 'cf-connecting-ip': '192.0.2.1' })
    await page.addInitScript(() => {
      for (const name of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, name, { get: () => { throw new DOMException('denied', 'SecurityError') } })
      }
    })
    await page.reload()
  }
  await press(first, 'See ekraan on telekas')
  const code = (await first.locator('.code').textContent()) ?? ''
  await sitDown(second, code, 'Mart')
  await expect(first.getByText('Mart')).toBeVisible()
})

test('three phones and a TV play a round', async ({ browser }) => {
  const { tv, phones, hero, first, second } = await threeAndTv(browser)
  await fits(tv, ...phones)
  await expect(tv.getByRole('button')).toHaveCount(1)
  await press(hero, 'Hakkan mõtlema')
  await expect(tv.getByRole('timer')).toBeVisible()
  await write(first, 'Hüljes on dieedil.', 'Saada salaja')
  await expect(first.getByRole('heading', { name: 'Ootame teisi' })).toBeVisible()

  // A mind changed, and a phone that reloads comes back to where it was.
  await press(first, 'Muudan oma vastust')
  await expect(first.getByRole('textbox')).toHaveValue('Hüljes on dieedil.')
  // A text the screening refuses: its writer is told, and may try other words.
  await first.route('**/act', (route) => route.fulfill({ status: 409, json: { error: 'blocked' } }), { times: 1 })
  await write(first, 'Paha sõna.', 'Saada salaja')
  await expect(first.getByRole('alert')).toHaveText('Seda ei saa teistele näidata. Kirjuta teisiti.')
  await fits(first)
  await write(first, 'Hüljes magab.', 'Saada salaja')
  await first.reload()
  await expect(first.getByRole('heading', { name: 'Ootame teisi' })).toBeVisible()

  await write(second, 'Kissell on otsas.', 'Saada salaja')
  await fits(tv, ...phones)
  await expect(tv.getByText(/Hüljes|Kissell on otsas/)).toHaveCount(0)
  await write(hero, 'Valame kisselli auku ja hüljes lükkab meid kaldale.', 'Plaan on valmis')

  await expect(tv.locator('.twist')).toHaveText(/^(Hüljes magab|Kissell on otsas)\.$/)
  await fits(tv, ...phones)
  for (const [page, side] of [[first, 'Pääseb'], [second, 'Ei pääse']] as const) {
    await expect(page.getByRole('button', { name: 'Valmis' })).toBeDisabled()
    await press(page, side)
    await press(page, 'Valmis')
  }
  await write(hero, 'Näljane hüljes lükkab kõvemini.', 'Saada')
  await expect(tv.getByRole('heading', { name: /Näljane hüljes/ })).toBeVisible()
  await expect(tv.locator('.standing')).toHaveCount(2)
  await fits(tv, ...phones)
  await press(hero, 'Kuula otsust')
  await expect(tv.getByRole('heading', { name: /^(Pääsesite|Seekord ei pääsenud)!$/ })).toBeVisible()
  await fits(tv, ...phones)
  await press(second, 'Järgmine häda')
  await expect(tv.locator('.trouble')).toBeVisible()
})

test('three phones and a TV play to the end and start again', async ({ browser }) => {
  const { tv, phones } = await threeAndTv(browser)
  // Came late, with a phone: looks on until the next game.
  const guest = await open(browser, PHONE, `/?lang=et&kood=${(await phones[0].evaluate(() => JSON.parse(sessionStorage.getItem('adventure-room')!) as { code: string })).code}`)
  await press(guest, 'Liitu')
  await press(guest, 'Vaatan pealt')
  await expect(guest.locator('.trouble')).toBeVisible()
  await expect(guest.getByRole('button')).toHaveCount(1)
  await fits(guest)
  // Three players go round twice.
  for (let round = 1; round <= 6; round++) {
    await expect(tv.locator('.trouble')).toBeVisible()
    const think = phones.map((p) => p.getByRole('button', { name: 'Hakkan mõtlema' }))
    await expect.poll(async () => (await Promise.all(think.map((b) => b.count()))).join('')).toMatch(/^(100|010|001)$/)
    const hero = phones[(await Promise.all(think.map((b) => b.count()))).indexOf(1)]!
    const others = phones.filter((p) => p !== hero)
    await press(hero, 'Hakkan mõtlema')
    for (const p of others) await write(p, 'Aga siis hakkas sadama.', 'Saada salaja')
    await write(hero, 'Räägime ausalt ära.', 'Plaan on valmis')
    for (const p of others) {
      await press(p, 'Pääseb')
      await press(p, 'Valmis')
    }
    await write(hero, 'Vihmavari on kaasas.', 'Saada')
    await press(hero, 'Kuula otsust')
    await expect(tv.locator('.screen--verdict')).toBeVisible()
    await press(others[0]!, round < 6 ? 'Järgmine häda' : 'Kes võitis?')
  }
  for (const page of [tv, guest, ...phones]) {
    await expect(page.getByRole('heading', { name: /võit(is|sid)!$/ })).toBeVisible()
    await expect(page.locator('.standing__label')).toHaveCount(3)
  }
  await fits(tv, guest, ...phones)
  await expect(tv.getByRole('button')).toHaveCount(1)
  await press(phones[1], 'Uus mäng')
  await expect(tv.locator('.code')).toBeVisible()
  await guest.getByRole('textbox', { name: 'Sinu nimi' }).fill('Tiina')
  await press(guest, 'Liitu')
  await expect(tv.getByText('Tiina')).toBeVisible()
})

test('what is typed when the time runs out is sent', async ({ browser }) => {
  const { hero, first, second } = await threeAndTv(browser)
  await hero.clock.install()
  await press(hero, 'Hakkan mõtlema')
  await hero.getByRole('textbox').fill('Poolik plaan')
  await hero.clock.runFor(91_000)
  await expect(hero.getByRole('heading', { name: 'Ootame teisi' })).toBeVisible()
  await write(first, 'a', 'Saada salaja')
  await write(second, 'b', 'Saada salaja')
  await expect(first.getByText('Poolik plaan')).toBeVisible()
})

test('the screen stays on while a player writes or bets, and may go dark again after', async ({ browser }) => {
  const { hero, first, second } = await threeAndTv(browser)
  for (const page of [hero, first]) {
    await page.evaluate(() => {
      const held = new Set<object>()
      Object.assign(window, { held })
      Object.defineProperty(navigator, 'wakeLock', { value: {
        request: () => {
          const lock = { release: () => { held.delete(lock); return Promise.resolve() } }
          held.add(lock)
          return Promise.resolve(lock)
        },
      } })
    })
  }
  // A phone low on battery refuses it, and the game goes on.
  await second.evaluate(() => void Object.defineProperty(navigator, 'wakeLock', { value: { request: () => Promise.reject(new DOMException('low battery', 'NotAllowedError')) } }))
  const held = (page: Page) => expect.poll(() => page.evaluate(() => (window as unknown as { held: Set<object> }).held.size))
  await held(hero).toBe(0)
  await press(hero, 'Hakkan mõtlema')
  await held(hero).toBe(1)
  await held(first).toBe(1)
  await hero.evaluate(() => {
    const show = (state: string) => {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    ;(window as unknown as { held: Set<object> }).held.clear()
    show('hidden')
    show('visible')
  })
  await held(hero).toBe(1)
  await write(first, 'a', 'Saada salaja')
  await held(first).toBe(0)
  await write(second, 'b', 'Saada salaja')
  await write(hero, 'plaan', 'Plaan on valmis')
  await held(first).toBe(1)
  await held(hero).toBe(1)
  await press(first, 'Pääseb')
  await press(first, 'Valmis')
  await held(first).toBe(0)
  await write(hero, 'Tere.', 'Saada')
  await held(hero).toBe(0)
})

test('a rescuer who leaves in the middle of a round does not hold the others until the clock', async ({ browser }) => {
  const { hero, first, second } = await threeAndTv(browser)
  await press(hero, 'Hakkan mõtlema')
  await write(first, 'a', 'Saada salaja')
  await write(second, 'b', 'Saada salaja')
  await press(hero, 'Lahku mängust')
  await hero.getByRole('dialog').getByRole('button', { name: 'Lahku mängust' }).click()
  await expect(hero.getByRole('heading', { name: 'Päästeplaan' })).toBeVisible()
  await expect(first.getByRole('heading', { name: /pääseb/ })).toBeVisible()
})

test('a pawn moved to a side counts when the time runs out before Ready', async ({ browser }) => {
  const { tv, hero, first, second } = await threeAndTv(browser)
  await press(hero, 'Hakkan mõtlema')
  await first.clock.install()
  await write(first, 'a', 'Saada salaja')
  await write(second, 'b', 'Saada salaja')
  await write(hero, 'plaan', 'Plaan on valmis')
  await press(first, 'Pääseb')
  await first.clock.runFor(61_000)
  await expect(first.getByRole('heading', { name: 'Ootame teisi' })).toBeVisible()
  await press(second, 'Ei pääse')
  await press(second, 'Valmis')
  await write(hero, 'Tere.', 'Saada')
  await expect(tv.locator('.standing')).toHaveCount(2)
})

test('a language from a link is shown and not stored, and a press is remembered', async ({ browser }) => {
  const page = await open(browser, PHONE, '/?lang=en')
  const html = page.locator('html')
  const stored = () => page.evaluate(() => localStorage.getItem('app_locale'))
  await expect(html).toHaveAttribute('lang', 'en')
  expect(await stored()).toBeNull()
  await page.goto('/')
  await expect(html).toHaveAttribute('lang', 'et')

  await page.locator('[data-lang-option="en"]').click()
  await expect(html).toHaveAttribute('lang', 'en')
  await expect(page).toHaveURL(/\?lang=en$/)
  expect(await stored()).toBe('en')
  await page.goto('/')
  await expect(html).toHaveAttribute('lang', 'en')
})

test('one phone goes round the table to the end', async ({ browser }) => {
  const page = await open(browser, PHONE, '/?lang=en')
  await press(page, 'One phone, passed round')
  await expect(page.getByRole('button', { name: 'Start the game' })).toBeDisabled()
  // The children's switch asks an adult, and works before anybody has sat down.
  await page.getByRole('switch').click()
  await press(page, "Yes, we're all adults")
  await expect(page.getByRole('switch')).not.toBeChecked()
  for (const name of ['Mart', 'Liis', 'Jaan', 'Tiina', 'Kati']) {
    await write(page, name, 'Add a player')
    await expect(page.getByRole('button', { name: `Remove ${name}` })).toBeVisible()
  }
  await write(page, 'mart', 'Add a player')
  await expect(page.getByRole('alert')).toHaveText('There is already a player with that name.')
  await write(page, 'Mart', 'Add a player')
  await expect(page.getByRole('alert')).toHaveText('There is already a player with that name.')
  await press(page, 'Remove Kati')
  await press(page, 'Start the game')
  for (let round = 1; round <= 4; round++) {
    await fits(page)
    await press(page, /starts thinking$/)
    await write(page, 'We say we came to the wedding.', "That's my plan")
    await expect(page.getByText('Whose idea was it?')).toBeVisible()
    await page.getByRole('textbox').fill('The bride is on a diet.')
    // Enter asks for the pawn like the button does.
    await page.getByRole('textbox').press('Enter')
    expect(await page.getByRole('radio').first().evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true)
    await page.getByRole('radio').first().check()
    await fits(page)
    await press(page, 'Go on')
    await expect(page.getByRole('heading', { name: 'What now?' })).toBeVisible()
    await write(page, 'Then we eat the cake.', 'Send')
    await expect(page.locator('.movers button')).toHaveCount(3)
    for (const mover of await page.locator('.movers button').all()) await mover.click()
    await expect(page.locator('.standing')).toHaveCount(3)
    await fits(page)
    await press(page, 'Hear the verdict')
    await press(page, round < 4 ? 'Next trouble' : 'Who won?')
  }
  await expect(page.getByRole('heading', { name: / won!$/ })).toBeVisible()
  await expect(page.locator('.standing')).toHaveCount(4)
  await fits(page)
  await press(page, 'New game')
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()
})

// The server answers a name only when it is let go, so what is typed meanwhile is the next one.
async function slowNames(page: Page) {
  const sent: string[] = []
  const answer: Record<string, () => void> = {}
  const held = (name: string) => new Promise<void>((done) => { answer[name] = done })
  let slow = true
  await page.route('**/act', async (route) => {
    const action = route.request().postDataJSON() as { type: string; name: string }
    if (action.type === 'join') {
      sent.push(action.name)
      if (slow) await held(action.name)
    }
    await route.continue()
  })
  const letGo = () => {
    slow = false
    for (const done of Object.values(answer)) done()
  }
  return { sent, answer, letGo }
}

const PLAYERS = ['Mari', 'Kristjan', 'Liisbet']
const seated = (page: Page) => page.locator('.players li > span')

for (const how of ['Enter', 'the button']) {
  test(`names typed one after another with ${how} stay whole when the server is slow`, async ({ browser }) => {
    const page = await open(browser, PHONE)
    await ownAddress(page)
    await press(page, 'Üks telefon käib ringi')
    const { sent, letGo } = await slowNames(page)
    const field = page.getByRole('textbox', { name: 'Mängija nimi' })
    for (const name of PLAYERS) {
      await field.pressSequentially(name)
      if (how === 'Enter') await field.press('Enter')
      else await press(page, 'Lisa mängija')
      await expect(field).toHaveValue('')
    }
    await field.pressSequentially('Ka')
    await expect.poll(() => sent).toEqual(['Mari'])
    letGo()
    await expect(seated(page)).toHaveText(PLAYERS)
    await field.pressSequentially('ti')
    await expect(field).toHaveValue('Kati')
    expect(sent).toEqual(PLAYERS)
  })
}

test('names typed on an own phone while the first is on its way are kept', async ({ browser }) => {
  const page = await open(browser, PHONE)
  await ownAddress(page)
  await press(page, 'Igaühel oma telefon')
  const { sent, answer, letGo } = await slowNames(page)
  await page.getByRole('textbox', { name: 'Sinu nimi' }).focus()
  await page.keyboard.type('Mari')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Kristjan')
  await page.keyboard.press('Enter')
  await expect.poll(() => sent).toEqual(['Mari'])
  answer.Mari!()
  await expect(seated(page)).toHaveText(['Mari'])
  // The screen has changed under the one who types.
  await page.keyboard.type('Liis')
  letGo()
  await expect(seated(page)).toHaveText(['Mari', 'Kristjan'])
  await page.keyboard.type('bet')
  await expect(page.getByRole('textbox', { name: 'Mängija nimi' })).toHaveValue('Liisbet')
  await page.keyboard.press('Enter')
  await expect(seated(page)).toHaveText(PLAYERS)
  expect(sent).toEqual(PLAYERS)
  // Nothing left to add, so the field is put away.
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('whoever leaves takes along the names that were not sent yet', async ({ browser }) => {
  const page = await open(browser, PHONE)
  await ownAddress(page)
  await press(page, 'Üks telefon käib ringi')
  const { sent, letGo } = await slowNames(page)
  const field = page.getByRole('textbox', { name: 'Mängija nimi' })
  for (const name of PLAYERS) {
    await field.pressSequentially(name)
    await field.press('Enter')
  }
  await press(page, 'Lahku mängust')
  await page.getByRole('dialog').getByRole('button', { name: 'Lahku mängust' }).click()
  await expect(page.getByRole('heading', { name: 'Päästeplaan' })).toBeVisible()
  const answered = page.waitForResponse('**/act')
  letGo()
  await answered
  await page.evaluate(() => new Promise((done) => setTimeout(done, 300)))
  expect(sent).toEqual(['Mari'])
})

test('a refused name comes back to an empty field, and is told by name when another is being typed', async ({ browser }) => {
  const page = await open(browser, PHONE)
  await ownAddress(page)
  await press(page, 'Üks telefon käib ringi')
  const field = page.getByRole('textbox', { name: 'Mängija nimi' })
  await write(page, 'Mari', 'Lisa mängija')
  await expect(seated(page)).toHaveText(['Mari'])

  await field.fill('mari')
  await field.press('Enter')
  await expect(page.getByRole('alert')).toHaveText('Sellise nimega mängija juba on.')
  await expect(field).toHaveValue('mari')

  // The next name takes the place of the one that came back.
  await page.keyboard.type('Liisbet')
  await expect(field).toHaveValue('Liisbet')
  await expect(page.getByRole('alert')).toHaveText('mari: Sellise nimega mängija juba on.')
  await field.fill('mari')

  const { letGo } = await slowNames(page)
  await field.press('Enter')
  await field.pressSequentially('Kris')
  await expect(page.getByRole('button', { name: 'Alusta mängu' })).toBeDisabled()
  letGo()
  await expect(page.getByRole('alert')).toHaveText('mari: Sellise nimega mängija juba on.')
  await fits(page)
  await field.pressSequentially('tjan')
  await field.press('Enter')
  await expect(seated(page)).toHaveText(['Mari', 'Kristjan'])
  await expect(page.getByRole('alert')).toHaveText('mari: Sellise nimega mängija juba on.')
  await field.pressSequentially('L')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('two players share a phone, and nobody sees the other write', async ({ browser }) => {
  const [a, b] = await Promise.all([open(browser, TABLET), open(browser, PHONE)])
  await press(a, 'Igaühel oma telefon')
  await write(a, 'Mart', 'Liitu')
  await press(a, 'Lisa siia telefoni veel üks mängija')
  await write(a, 'Liis', 'Lisa mängija')
  await sitDown(b, (await a.locator('.code').textContent()) ?? '', 'Jaan')
  await press(a, 'Alusta mängu')
  const asks = (page: Page) => page.getByRole('button', { name: 'Hakkan mõtlema' })
  for (const page of [a, b]) await expect(page.locator('.trouble')).toBeVisible()
  await (await asks(a).count() ? asks(a) : asks(b)).click()
  await press(a, 'Mina olen Mart')
  await a.getByRole('textbox').fill('salajane')
  await fits(a)
  await a.locator('.say .btn').click()
  await expect(a.getByRole('heading', { name: 'Anna telefon edasi: Liis' })).toBeVisible()
  await expect(a.getByText('salajane')).toHaveCount(0)
  await press(a, 'Mina olen Liis')
  await a.getByRole('textbox').fill('teine')
  await a.locator('.say .btn').click()
  await b.getByRole('textbox').fill('kolmas')
  await b.locator('.say .btn').click()

  // One of the three finds the way out, the others bet; each on the phone they share.
  const turn = async (page: Page) => {
    const side = page.getByRole('button', { name: 'Pääseb', exact: true })
    await expect(side.or(page.getByRole('textbox'))).toBeVisible()
    await fits(page)
    if (await side.count()) {
      await side.click()
      await press(page, 'Valmis')
    } else await write(page, 'Nii ongi.', 'Saada')
  }
  for (const name of ['Mart', 'Liis']) {
    await press(a, `Mina olen ${name}`)
    await turn(a)
  }
  await turn(b)
  for (const page of [a, b]) await expect(page.locator('.standing')).toHaveCount(2)
  await fits(a, b)
})

test('the back gesture leads from the code to the start, and from there out', async ({ browser }) => {
  const page = await open(browser, PHONE)
  const start = page.getByRole('button', { name: 'Igaühel oma telefon' })
  const before = await page.evaluate(() => window.history.length)
  for (const way of ['gesture', 'button', 'gesture']) {
    await press(page, 'Mul on kood')
    await expect(page.getByRole('textbox', { name: 'Mängu kood' })).toBeVisible()
    if (way === 'gesture') await page.goBack()
    else await press(page, 'Tagasi')
    await expect(start).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.history.state === 'guard')).toBe(false)
  }
  expect(await page.evaluate(() => window.history.length)).toBe(before + 1)
  // A reload begins at the start, and the way out from there is one step again.
  await press(page, 'Mul on kood')
  await page.reload()
  await expect(start).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.history.state === 'guard')).toBe(false)
})

test('back closes the rooms menu first, and the code screen after it', async ({ browser }) => {
  const page = await open(browser, PHONE)
  // The frame shows to those who come from khe.ee.
  await page.evaluate(() => document.documentElement.removeAttribute('data-khe-view'))
  const menu = page.locator('#khe-rooms')
  const code = page.getByRole('textbox', { name: 'Mängu kood' })
  // The browser tells of an open or a closed menu a moment after it shows.
  const toggled = async (act: () => Promise<void>) => {
    const told = page.evaluate(() => new Promise<void>((done) => { document.addEventListener('toggle', () => done(), { capture: true, once: true }) }))
    await act()
    await told
  }
  const openMenu = async () => {
    await toggled(() => page.locator('.site-header__rooms').click())
    await expect(menu).toBeVisible()
  }
  await press(page, 'Mul on kood')
  await openMenu()
  await page.goBack()
  await expect(menu).toBeHidden()
  await expect(code).toBeVisible()
  await openMenu()
  await toggled(() => page.keyboard.press('Escape'))
  await expect(menu).toBeHidden()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Igaühel oma telefon' })).toBeVisible()
  // A menu closed on the code screen leaves no empty step there either.
  await press(page, 'Mul on kood')
  await openMenu()
  await toggled(() => page.keyboard.press('Escape'))
  await press(page, 'Tagasi')
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.history.state)?.includes('guard') ?? false)).toBe(false)
  // The header is a new one after a room.
  await press(page, 'Igaühel oma telefon')
  await write(page, 'Mart', 'Liitu')
  await page.goBack()
  await page.getByRole('dialog').getByRole('button', { name: 'Lahku' }).click()
  await openMenu()
  await page.goBack()
  await expect(menu).toBeHidden()
})

test('who goes back from a code that was sent is not taken into the room after it', async ({ browser }) => {
  const host = await open(browser, PHONE)
  await press(host, 'Igaühel oma telefon')
  await write(host, 'Mart', 'Liitu')
  const code = (await host.locator('.code').textContent()) ?? ''
  const page = await open(browser, PHONE)
  let answer = () => {}
  const asked = new Promise<void>((done) => { answer = done })
  await page.route('**/join', async (route) => { await asked; await route.continue() })
  await press(page, 'Mul on kood')
  await page.getByRole('textbox', { name: 'Mängu kood' }).fill(code)
  await press(page, 'Liitu')
  await page.goBack()
  const start = page.getByRole('button', { name: 'Igaühel oma telefon' })
  await expect(start).toBeEnabled()
  const answered = page.waitForResponse('**/join')
  answer()
  await answered
  await page.waitForTimeout(300)
  await expect(start).toBeVisible()
})

test('leaving asks first, from the button and from the back gesture, and the way back is kept', async ({ browser }) => {
  const page = await open(browser, PHONE)
  await press(page, 'Igaühel oma telefon')
  await write(page, 'Mart', 'Liitu')
  const dialog = page.getByRole('dialog')
  await page.goBack()
  await expect(dialog).toBeVisible()
  await page.goBack()
  await expect(dialog).toBeHidden()
  const code = (await page.locator('.code').textContent()) ?? ''

  // The same browser opened again offers the game that was left open.
  const again = await page.context().newPage()
  await again.goto('/?lang=et')
  await press(again, `Tagasi mängu ${code}`)
  await expect(again.getByRole('button', { name: 'Eemalda Mart' })).toBeVisible()

  await again.close()
  const other = await open(browser, PHONE)
  await sitDown(other, code, 'Liis')
  await press(page, 'Lahku mängust')
  await dialog.getByRole('button', { name: 'Lahku mängust' }).click()
  await expect(page.getByRole('heading', { name: 'Päästeplaan' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Tagasi mängu/ })).toHaveCount(0)
  await expect(other.getByText('Mart')).toHaveCount(0)
})

test('a lost connection is told, and the phone comes back by itself', async ({ browser }) => {
  const page = await open(browser, PHONE)
  await page.clock.install()
  await press(page, 'Igaühel oma telefon')
  await write(page, 'Mart', 'Liitu')
  await expect(page.locator('.code')).toBeVisible()
  await page.route('**/stream', (route) => route.abort())
  await page.clock.runFor(42_000)
  await expect(page.getByText('Ühendus katkes. Ühendan uuesti.')).toBeVisible()
  await fits(page)
  await page.unroute('**/stream')
  await page.clock.runFor(10_000)
  await expect(page.getByText('Ühendus katkes. Ühendan uuesti.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Eemalda Mart' })).toBeVisible()
  errors.splice(0, errors.length, ...errors.filter((e) => !e.includes('ERR_FAILED')))
})

test('the same code leads back to the same place', async ({ browser }) => {
  const { hero } = await threeAndTv(browser)
  const { code } = await hero.evaluate(() => JSON.parse(sessionStorage.getItem('adventure-room')!) as { code: string })
  const again = await hero.context().newPage()
  await again.goto(`/?lang=et&kood=${code}`)
  await press(again, 'Liitu')
  await expect(again.getByRole('heading', { name: 'Sina päästad' })).toBeVisible()
})

test('a wrong code and a lost room are told in words', async ({ browser }) => {
  const page = await open(browser, PHONE, '/?lang=et&kood=zzzz')
  await press(page, 'Liitu')
  await expect(page.getByRole('alert')).toHaveText('Sellise koodiga mängu ei ole.')
  await page.evaluate(() => sessionStorage.setItem('adventure-room', JSON.stringify({ code: 'ZZZZ', key: 'a.b', tv: false })))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'See mäng on läbi' })).toBeVisible()
  await press(page, 'Algusesse')
  await expect(page.getByRole('button', { name: 'Igaühel oma telefon' })).toBeVisible()
})

test('the name of the game stays whole on a phone held sideways', async ({ browser }) => {
  for (const viewport of [{ width: 667, height: 375 }, { width: 844, height: 390 }]) {
    const page = await open(browser, viewport)
    const lines = await page.getByRole('heading', { name: 'Päästeplaan' }).evaluate((title) => {
      const text = document.createRange()
      text.selectNodeContents(title)
      return text.getClientRects().length
    })
    expect(lines).toBe(1)
  }
})
