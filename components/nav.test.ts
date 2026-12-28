import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import MobileNav from './MobileNav'
import SiteHeader from './SiteHeader'

let pathname = '/'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

// Next hands the server '/index' when it rebuilds the cached home page; the browser says '/' (#16).
it.each([['SiteHeader', SiteHeader], ['MobileNav', MobileNav]])('%s renders the same for / and /index', (_, Nav) => {
  pathname = '/'
  const browser = renderToString(createElement(Nav))
  pathname = '/index'
  expect(renderToString(createElement(Nav))).toBe(browser)
  expect(browser.match(/aria-current="page"/g)).toHaveLength(1)
})
