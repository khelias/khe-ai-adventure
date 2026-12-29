/* eslint-disable @typescript-eslint/no-floating-promises -- node:test registration calls intentionally return promises. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { AppSiteHeader } from '../../src/components/AppSiteHeader'

const render = (language: 'et' | 'en') =>
  renderToStaticMarkup(createElement(AppSiteHeader, { language, onLanguageChange: () => {} }))

describe('AppSiteHeader', () => {
  it('shows the rooms button with the game current, and its logo and name without a link', () => {
    const html = render('et')
    assert.match(html, /<button class="site-header__rooms"[^>]*data-khe-room="adventure"/)
    const current = [...html.matchAll(/<a class="site-header__room"[^>]*aria-current="true"[^>]*>/g)]
    assert.equal(current.length, 1)
    assert.match(current[0][0], /data-khe-room="adventure"/)
    assert.match(html, /<strong class="site-header__title"><span class="site-header__logo" data-khe-logo="adventure"[^>]*><\/span><span class="site-header__title-text">AI Seiklus<\/span><\/strong>/)
    assert.doesNotMatch(html, /KHE Games/)
  })

  it('marks the page as a product on the game\'s own path', () => {
    assert.match(render('et'), /<header[^>]*data-khe-product="\/adventure\/"/)
  })

  it('links the game\'s own code in the header and in the menu', () => {
    for (const part of ['site-header__code', 'site-header__menu-code']) {
      assert.match(render('et'), new RegExp(`<a class="${part}" href="https://github\\.com/khelias/khe-ai-adventure"[^>]*>.*?Kood GitHubis`))
    }
  })

  it('leads the mark to the khe.ee front page in the chosen language', () => {
    assert.match(render('en'), /<a class="site-header__brand[^"]*" href="https:\/\/khe\.ee\/\?lang=en" aria-label="KHE\.ee home page"/)
  })
})
