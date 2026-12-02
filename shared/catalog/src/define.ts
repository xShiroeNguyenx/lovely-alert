/** Example categories, in the order docs and tools list them. */
export const categories = [
  {
    id: 'dialog',
    title: 'Dialogs',
    description: 'alert(), confirm() and dialog(): tones, actions, sheets, timers.',
  },
  {
    id: 'async',
    title: 'Async actions',
    description: 'onConfirm work with a loading state, errors shown in place, abort signals.',
  },
  {
    id: 'stacking',
    title: 'Stacking',
    description: 'Several dialogs at once: stack on top, queue up, or replace.',
  },
  {
    id: 'content',
    title: 'Content',
    description: 'Text by default; opt-in markup with html(), trusted() and render functions.',
  },
  {
    id: 'form',
    title: 'Forms',
    description: 'prompt(), form() and steps(): built-in fields, validation, Standard Schema.',
  },
  {
    id: 'inputs',
    title: 'Rich inputs',
    description: 'One-time codes, star ratings and tags from lovely-alert/inputs.',
  },
  {
    id: 'toast',
    title: 'Toasts',
    description: 'Pills and cards, promises, actions, updates, positions and queueing.',
  },
  {
    id: 'theme',
    title: 'Theming',
    description: 'Tokens with defineTheme(), named skins, light and dark.',
  },
  {
    id: 'effects',
    title: 'Effects',
    description: 'Confetti and chimes from lovely-alert/effects.',
  },
  {
    id: 'elements',
    title: 'Custom elements',
    description: 'Declarative <lovely-dialog> for plain HTML.',
  },
  {
    id: 'advanced',
    title: 'Advanced',
    description: 'Global configuration, isolated instances, locales.',
  },
] as const

export type CategoryId = (typeof categories)[number]['id']

export interface ExampleMeta {
  /** Stable, kebab-case. Also the file name under `src/examples/`. */
  id: string
  title: string
  description: string
  category: CategoryId
  tags: readonly string[]
}

/** A runnable example. Its `run` body is what users see as the snippet. */
export interface Example extends ExampleMeta {
  /**
   * Runs the example. Settles once whatever it opened has been closed, so callers (the docs,
   * the browser test) can await it.
   */
  run: () => Promise<unknown>
}

/** An example as it appears in `catalog.json`: metadata plus the snippet. */
export interface CatalogEntry extends ExampleMeta {
  /** Self-contained snippet: the import lines it needs, then the body of `run`. */
  code: string
  /** Module specifiers the snippet imports, e.g. `lovely-alert`, `lovely-alert/inputs`. */
  imports: string[]
}

export interface Catalog {
  version: string
  examples: CatalogEntry[]
}

/** Identity helper that type-checks an example. */
export function defineExample<const E extends Example>(example: E): E {
  return example
}
