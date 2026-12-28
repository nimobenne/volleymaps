/** Next gives the server '/index' when it rebuilds the cached home page, the browser says '/' (#16). */
export function isActivePath(href: string, pathname: string) {
  return href === '/' ? pathname === '/' || pathname === '/index' : pathname.startsWith(href)
}
