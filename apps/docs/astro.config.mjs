import { unified } from '@astrojs/markdown-remark'
import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import { defineConfig } from 'astro/config'
import { normalizeBase, rewriteHref } from './src/lib/paths.ts'

// `site`/`base` come from env so the Pages deploy can serve under a project sub-path
// (https://<owner>.github.io/<repo>/) while local dev stays at "/".
const site = process.env.DOCS_SITE || undefined
const base = normalizeBase(process.env.DOCS_BASE)

/** Root-relative links in Markdown get the base; links to repo files become docs pages. */
function rehypeBaseLinks() {
  const visit = (node) => {
    if (node.type === 'element') {
      for (const attribute of ['href', 'src']) {
        const value = node.properties?.[attribute]
        if (typeof value === 'string') node.properties[attribute] = rewriteHref(value, base)
      }
    }
    for (const child of node.children ?? []) visit(child)
  }
  return (tree) => visit(tree)
}

export default defineConfig({
  site,
  base,
  outDir: process.env.DOCS_OUT_DIR || './dist',
  integrations: [react(), mdx()],
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: false,
    },
    processor: unified({ rehypePlugins: [rehypeBaseLinks] }),
  },
  devToolbar: { enabled: false },
  // CodeMirror makes the playground island about 500 kB; it loads on that page only.
  vite: { build: { chunkSizeWarningLimit: 700 } },
})
