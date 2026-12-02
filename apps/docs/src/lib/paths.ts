// Pure URL helpers shared by pages, components and the Markdown pipeline (astro.config.mjs).
// Everything internal goes through `joinBase` so the site works under a sub-path such as
// /lovely-alert/ on GitHub Pages.

/** `/`, `/lovely-alert`, `lovely-alert/` → `/`, `/lovely-alert/`, `/lovely-alert/`. Pure. */
export function normalizeBase(base: string | undefined): string {
  const trimmed = (base ?? '/').trim().replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}/` : '/'
}

/** Prefix a site path with the base: `joinBase('/x/', '/docs/')` → `/x/docs/`. Pure. */
export function joinBase(base: string | undefined, path = ''): string {
  return normalizeBase(base) + path.replace(/^\/+/, '')
}

/** Files outside the docs whose links should point at a docs page instead. */
export const DOC_FILE_ROUTES: Readonly<Record<string, string>> = {
  'packages/react/README.md': 'docs/frameworks/react/',
  'packages/vue/README.md': 'docs/frameworks/vue/',
  'packages/svelte/README.md': 'docs/frameworks/svelte/',
  'packages/mcp/README.md': 'docs/mcp/',
  'MIGRATION.md': 'docs/migration/',
}

/**
 * How an `href` found in Markdown should be written in the built site: root-relative links get
 * the base, links to known repo files become docs pages, everything else is left alone. Pure.
 */
export function rewriteHref(href: string, base: string | undefined): string {
  if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) return href
  const [path = '', hash = ''] = href.split(/(?=#)/)
  const repoPath = path.replace(/^(?:\.\.?\/)+/, '')
  const route = DOC_FILE_ROUTES[repoPath]
  if (route) return joinBase(base, route) + hash
  if (href.startsWith('/')) {
    const normalized = normalizeBase(base)
    return href.startsWith(normalized) ? href : joinBase(base, href)
  }
  return href
}
