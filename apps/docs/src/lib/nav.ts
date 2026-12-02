// Site navigation. Paths are relative to the base; pass them through `url()` when rendering.

export interface NavLink {
  title: string
  path: string
}

export interface NavGroup {
  title: string
  links: readonly NavLink[]
}

export const TOP_NAV: readonly NavLink[] = [
  { title: 'Docs', path: 'docs/' },
  { title: 'Examples', path: 'examples/' },
  { title: 'Playground', path: 'playground/' },
  { title: 'Themes', path: 'theme-builder/' },
  { title: 'API', path: 'reference/' },
]

export const DOCS_NAV: readonly NavGroup[] = [
  {
    title: 'Start',
    links: [{ title: 'Getting started', path: 'docs/' }],
  },
  {
    title: 'Overlays',
    links: [
      { title: 'Dialogs', path: 'docs/dialogs/' },
      { title: 'Toasts', path: 'docs/toasts/' },
      { title: 'Forms', path: 'docs/forms/' },
      { title: 'Rich inputs', path: 'docs/inputs/' },
    ],
  },
  {
    title: 'Look and feel',
    links: [
      { title: 'Theming', path: 'docs/theming/' },
      { title: 'Effects', path: 'docs/effects/' },
    ],
  },
  {
    title: 'Integrations',
    links: [
      { title: 'Custom element', path: 'docs/custom-element/' },
      { title: 'React', path: 'docs/frameworks/react/' },
      { title: 'Vue', path: 'docs/frameworks/vue/' },
      { title: 'Svelte', path: 'docs/frameworks/svelte/' },
      { title: 'MCP server', path: 'docs/mcp/' },
    ],
  },
  {
    title: 'Good to know',
    links: [
      { title: 'Accessibility', path: 'docs/accessibility/' },
      { title: 'Browser support', path: 'docs/browser-support/' },
      { title: 'Migrating from 0.x', path: 'docs/migration/' },
      { title: 'API reference', path: 'reference/' },
    ],
  },
]

export const DOCS_PAGES: readonly NavLink[] = DOCS_NAV.flatMap((group) => group.links)

/** Previous and next guide around a path, for the footer of each guide. */
export function neighbours(path: string): { prev?: NavLink; next?: NavLink } {
  const index = DOCS_PAGES.findIndex((link) => link.path === path)
  if (index < 0) return {}
  return { prev: DOCS_PAGES[index - 1], next: DOCS_PAGES[index + 1] }
}
