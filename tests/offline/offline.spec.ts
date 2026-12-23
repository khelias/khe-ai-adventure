import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { BUILD_DIR, SERVED_DIR } from './paths'

const TITLE = 'Päästeplaan'
const OFFLINE_NOTICE = /Internetti ei ole/
const OTHER_APP_CACHE = 'study-shell-keep'

async function openControlled(page: Page): Promise<void> {
  await page.goto('/adventure/?lang=et')
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
}

const shellCaches = (page: Page) =>
  page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('adventure-shell-')))

const addOtherAppCache = (page: Page) =>
  page.evaluate(async (name) => { await caches.open(name) }, OTHER_APP_CACHE)

const markPage = (page: Page) =>
  page.evaluate(() => { (window as unknown as { keptAlive: boolean }).keptAlive = true })

const pageWasKept = (page: Page) =>
  page.evaluate(() => (window as unknown as { keptAlive?: boolean }).keptAlive === true)

const checkForUpdate = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await registration.update().catch(() => undefined)
  })

/** Deploys the same build as a new version, with `edit` applied to its worker. */
async function deployNewWorker(page: Page, edit: (source: string) => string = (source) => source): Promise<string> {
  const [current] = await shellCaches(page)
  const version = (current ?? '').replace('adventure-shell-', '')
  const next = 'a'.repeat(version.length)
  const file = join(SERVED_DIR, 'sw.js')
  writeFileSync(file, edit(readFileSync(file, 'utf8').replaceAll(version, next)))
  return `adventure-shell-${next}`
}

test.beforeEach(async ({ context }) => {
  rmSync(SERVED_DIR, { recursive: true, force: true })
  cpSync(BUILD_DIR, SERVED_DIR, { recursive: true })
  await context.route('**/assets/analytics-consent.js', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: '' }),
  )
})

test('the manifest, the icons and the product view are in place', async ({ page, request }) => {
  await page.goto('/adventure/?lang=et')
  await expect(page.locator('html')).toHaveAttribute('data-khe-view', 'product')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/adventure/manifest.webmanifest')
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/adventure/icon-180.png')

  const response = await request.get('/adventure/manifest.webmanifest')
  expect(response.headers()['content-type']).toContain('application/manifest+json')
  const manifest = (await response.json()) as {
    id: string
    scope: string
    start_url: string
    name: string
    display: string
    icons: { src: string; sizes: string; purpose: string }[]
  }
  expect(manifest).toMatchObject({
    id: '/adventure/',
    scope: '/adventure/',
    start_url: '/adventure/',
    name: 'AI Seiklus',
    display: 'standalone',
  })
  expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual([
    '192x192 any',
    '512x512 any',
    '512x512 maskable',
  ])
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src)
    expect(image.headers()['content-type']).toBe('image/png')
  }
})

test('starts offline with a notice, which goes when the network is back', async ({ page, context }) => {
  await openControlled(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: OFFLINE_NOTICE })).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByText(OFFLINE_NOTICE)).toHaveCount(0)
})

// The pages share the context's storage, as an installed app on Android shares the browser's.
test('with no language chosen the game opens in Estonian; a link shows its language without choosing it', async ({ page, context }) => {
  await page.goto('/adventure/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'et')
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()

  const tab = await context.newPage()
  await tab.goto('/adventure/?lang=en')
  await expect(tab.locator('html')).toHaveAttribute('lang', 'en')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'et')

  await page.getByRole('button', { name: 'EN' }).click()
  await page.goto('/adventure/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('going back over a language change keeps the chosen language in the address', async ({ page }) => {
  await page.goto('/adventure/?lang=et')
  await page.evaluate(() => window.history.pushState(null, '', window.location.href))
  await page.getByRole('button', { name: 'EN' }).click()
  await page.goBack()
  await expect(page).toHaveURL(/lang=en/)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('a consent script that never answers does not hold the app back', async ({ page }) => {
  await openControlled(page)
  await page.route('**/assets/analytics-consent.js', () => undefined)
  await page.reload({ waitUntil: 'commit' })
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
})

test('the server stays out of the cache', async ({ page }) => {
  await openControlled(page)
  const cached = await page.evaluate(async () => {
    const urls: string[] = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      urls.push(...(await cache.keys()).map((request) => new URL(request.url).pathname))
    }
    return urls
  })
  expect(cached).toContain('/adventure/')
  expect(cached).toContain('/adventure/manifest.webmanifest')
  expect(cached.filter((path) => path.includes('/api/'))).toEqual([])
})

test('a new build waits for the game to close, then replaces only its own cache', async ({ page, context }) => {
  await openControlled(page)
  await addOtherAppCache(page)
  await markPage(page)
  const [oldCache] = await shellCaches(page)
  const newCache = await deployNewWorker(page)

  await checkForUpdate(page)
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).waiting))
  expect(await pageWasKept(page)).toBe(true)
  expect(await shellCaches(page)).toEqual(expect.arrayContaining([oldCache, newCache]))

  await page.close()
  // Watched from outside the worker's scope: a window inside it would keep the old worker in use.
  const outside = await context.newPage()
  await outside.goto('/outside-the-scope')
  await expect.poll(() => shellCaches(outside), { timeout: 15_000 }).toEqual([newCache])
  expect(await outside.evaluate(() => caches.keys())).toContain(OTHER_APP_CACHE)
})

test('an install that cannot fetch every file keeps the old worker and cache', async ({ page, context }) => {
  await openControlled(page)
  const [oldCache] = await shellCaches(page)
  await deployNewWorker(page, (source) => source.replace('icon-192.png', 'icon-gone.png'))

  await checkForUpdate(page)
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.ready
    return !registration.installing && !registration.waiting
  })
  await expect.poll(() => shellCaches(page)).toEqual([oldCache])

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
})

test('the kill-switch removes the worker and this app\'s caches, and keeps the game open', async ({ page }) => {
  await openControlled(page)
  await addOtherAppCache(page)
  await markPage(page)
  writeFileSync(join(SERVED_DIR, 'sw.js'), readFileSync('web/sw-kill-switch.js'))

  await checkForUpdate(page)
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  await expect.poll(() => shellCaches(page)).toEqual([])
  expect(await page.evaluate(() => caches.keys())).toContain(OTHER_APP_CACHE)
  expect(await pageWasKept(page)).toBe(true)
})
