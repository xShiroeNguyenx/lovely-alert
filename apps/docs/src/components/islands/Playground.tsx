// The playground: CodeMirror 6, Run with the whole API in scope, sync and async errors in the
// output, and share links in the URL hash.
import { javascript } from '@codemirror/lang-javascript'
import { Compartment, EditorState, Prec } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorView, keymap } from '@codemirror/view'
import { basicSetup } from 'codemirror'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { codeFromHash, describeError, encodeShare, parseSnippet } from '../../lib/code'
import { ensureContrast, luminance, parseColor, toCss } from '../../lib/contrast'
import { resetLovely } from '../../scripts/site'

export interface Preset {
  id: string
  title: string
  code: string
}

interface Props {
  presets: Preset[]
  initial: string
}

type LineKind = 'log' | 'info' | 'warn' | 'error' | 'result'
interface Line {
  id: number
  kind: LineKind
  text: string
}

type Namespace = Record<string, unknown>

/** Modules a snippet may import. The framework packages re-export the core, so they map to it. */
const MODULES: Record<string, () => Promise<Namespace>> = {
  'lovely-alert': () => import('lovely-alert'),
  'lovely-alert/inputs': () => import('lovely-alert/inputs'),
  'lovely-alert/effects': () => import('lovely-alert/effects'),
  'lovely-alert/elements': () => import('lovely-alert/elements'),
  'lovely-alert/locales/vi': () => import('lovely-alert/locales/vi'),
  '@lovely-alert/react': () => import('lovely-alert'),
  '@lovely-alert/vue': () => import('lovely-alert'),
  '@lovely-alert/svelte': () => import('lovely-alert'),
}
/** Always in scope, imported or not. */
const GLOBALS = ['lovely-alert', 'lovely-alert/inputs', 'lovely-alert/effects']

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  ...args: string[]
) => (...values: unknown[]) => Promise<unknown>

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

const format = (value: unknown): string => {
  if (typeof value === 'string') return value
  if (value instanceof Error) return describeError(value)
  if (value instanceof Node) return `<${value.nodeName.toLowerCase()}>`
  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    return String(value)
  }
}

const isDark = () => {
  const theme = document.documentElement.dataset.theme
  return theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
}

/** One Dark with line numbers that meet 4.5:1 on its background. */
const darkTheme = [
  EditorView.theme({ '.cm-gutters .cm-gutterElement': { color: '#a3abb9' } }, { dark: true }),
  oneDark,
]

/**
 * Third-party highlight styles (CodeMirror's default light one, One Dark) draw some tokens below
 * 4.5:1. Their class names are generated, so check the tokens actually on screen against the
 * editor background and add an override for each class that falls short.
 */
const contrastSheet = typeof CSSStyleSheet === 'undefined' ? null : new CSSStyleSheet()
const contrastRules = new Map<string, string>()
/** The first opaque background colour at or above an element. */
function backgroundOf(element: Element | null): ReturnType<typeof parseColor> {
  for (let node = element; node; node = node.parentElement) {
    const value = normalizeColor(getComputedStyle(node).backgroundColor)
    const alpha = value.match(/rgba\([^)]*,\s*([\d.]+)\)/)?.[1]
    if (alpha === undefined || Number(alpha) > 0.9) return parseColor(value)
  }
  return null
}

let canvas: CanvasRenderingContext2D | null | undefined
/** Any CSS colour (oklch, color-mix…) as `rgba(r, g, b, a)`: paint one pixel and read it back. */
function normalizeColor(value: string): string {
  canvas ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext(
    '2d',
    {
      willReadFrequently: true,
    },
  )
  if (!canvas) return value
  canvas.clearRect(0, 0, 1, 1)
  canvas.fillStyle = value
  canvas.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 0] = canvas.getImageData(0, 0, 1, 1).data
  return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`
}

let contrastPending = false
function scheduleContrast(editor: EditorView): void {
  if (contrastPending) return
  contrastPending = true
  requestAnimationFrame(() => {
    contrastPending = false
    fixContrast(editor)
  })
}

function fixContrast(editor: EditorView): void {
  if (!contrastSheet) return
  const bg = backgroundOf(editor.contentDOM)
  if (!bg) return
  const scheme = luminance(bg) < 0.5 ? 'dark' : 'light'
  const host = editor.dom.parentElement
  if (host) host.dataset.scheme = scheme
  let changed = false
  for (const span of editor.contentDOM.querySelectorAll<HTMLElement>('span[class]')) {
    for (const name of Array.from(span.classList)) {
      const key = `${scheme} ${name}`
      if (!name.startsWith('ͼ') || contrastRules.has(key)) continue
      const fg = parseColor(normalizeColor(getComputedStyle(span).color))
      if (!fg) continue
      const fixed = ensureContrast(fg, bg, 4.6)
      const rule =
        fixed === fg
          ? ''
          : `.pg-editor[data-scheme="${scheme}"] .${name} { color: ${toCss(fixed)}; }`
      contrastRules.set(key, rule)
      if (rule) changed = true
    }
  }
  if (!changed) return
  contrastSheet.replaceSync([...contrastRules.values()].filter(Boolean).join('\n'))
  if (!document.adoptedStyleSheets.includes(contrastSheet)) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, contrastSheet]
  }
}

export default function Playground({ presets, initial }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const counter = useRef(0)
  const [lines, setLines] = useState<Line[]>([])
  const [status, setStatus] = useState('Ready. Press Run or Ctrl+Enter.')
  const [running, setRunning] = useState(false)
  const [preset, setPreset] = useState('')
  const ids = useId()

  const print = useCallback((kind: LineKind, text: string) => {
    counter.current += 1
    const line = { id: counter.current, kind, text }
    setLines((current) => [...current.slice(-199), line])
  }, [])

  const run = useCallback(async () => {
    const code = view.current?.state.doc.toString() ?? ''
    setRunning(true)
    setStatus('Running…')
    const started = performance.now()
    resetLovely()
    try {
      const { body, imports } = parseSnippet(code)
      const scope = new Map<string, unknown>()
      for (const name of GLOBALS) {
        const module = await (MODULES[name] as () => Promise<Namespace>)()
        for (const [key, value] of Object.entries(module)) {
          if (key !== 'default' && IDENTIFIER.test(key)) scope.set(key, value)
        }
      }
      for (const declaration of imports) {
        const load = MODULES[declaration.source]
        if (!load) {
          throw new Error(
            `Cannot import "${declaration.source}" here. The playground provides lovely-alert and its subpaths.`,
          )
        }
        const module = await load()
        for (const { imported, local } of declaration.bindings) {
          if (imported !== '*' && !(imported in module)) {
            throw new SyntaxError(`"${declaration.source}" has no export named "${imported}".`)
          }
          scope.set(local, imported === '*' ? module : module[imported])
        }
      }
      const output =
        (kind: LineKind) =>
        (...args: unknown[]) =>
          print(kind, args.map(format).join(' '))
      scope.set('console', {
        ...console,
        log: output('log'),
        info: output('info'),
        debug: output('log'),
        warn: output('warn'),
        error: output('error'),
      })
      const fn = new AsyncFunction(...scope.keys(), `${body}\n//# sourceURL=playground.js`)
      const value = await fn(...scope.values())
      if (value !== undefined) print('result', `← ${format(value)}`)
      setStatus(`Finished in ${Math.round(performance.now() - started)} ms.`)
    } catch (error) {
      print('error', describeError(error))
      setStatus('Stopped with an error.')
    } finally {
      setRunning(false)
    }
  }, [print])

  const runRef = useRef(run)
  runRef.current = run

  // Editor
  useEffect(() => {
    if (!host.current) return
    const theme = new Compartment()
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: codeFromHash(location.hash) ?? initial,
        extensions: [
          basicSetup,
          javascript(),
          theme.of(isDark() ? darkTheme : []),
          Prec.highest(
            keymap.of([
              {
                key: 'Mod-Enter',
                run: () => {
                  void runRef.current()
                  return true
                },
              },
            ]),
          ),
          EditorView.contentAttributes.of({
            'aria-label': 'Code editor',
            'aria-describedby': `${ids}-hint`,
            tabindex: '0',
          }),
          // Highlighting arrives in later updates as the parser catches up, so check after each.
          EditorView.updateListener.of((update) => scheduleContrast(update.view)),
        ],
      }),
    })
    view.current = editor
    scheduleContrast(editor)
    const sync = () => {
      editor.dispatch({ effects: theme.reconfigure(isDark() ? darkTheme : []) })
      scheduleContrast(editor)
    }
    const media = matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', sync)
    document.addEventListener('docs:theme', sync)
    const onHash = () => {
      const shared = codeFromHash(location.hash)
      if (shared !== null && shared !== editor.state.doc.toString()) {
        editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: shared } })
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      media.removeEventListener('change', sync)
      document.removeEventListener('docs:theme', sync)
      window.removeEventListener('hashchange', onHash)
      editor.destroy()
      view.current = null
    }
  }, [initial, ids])

  // Errors that escape the snippet (a throw in a timer, a promise nobody awaited).
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      print('error', `Uncaught ${describeError(event.error ?? event.message)}`)
      event.preventDefault()
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      print('error', `Unhandled rejection: ${describeError(event.reason)}`)
      event.preventDefault()
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [print])

  const load = (id: string) => {
    setPreset(id)
    const found = presets.find((entry) => entry.id === id)
    const editor = view.current
    if (!found || !editor) return
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: found.code } })
    history.replaceState(null, '', `${location.pathname}${location.search}`)
    setStatus(`Loaded “${found.title}”. Press Run.`)
  }

  const share = async () => {
    const code = view.current?.state.doc.toString() ?? ''
    const link = `${location.origin}${location.pathname}#code=${encodeShare(code)}`
    history.replaceState(null, '', link)
    try {
      await navigator.clipboard.writeText(link)
      setStatus('Share link copied to the clipboard.')
    } catch {
      setStatus('Share link is in the address bar.')
    }
  }

  return (
    <div className="playground">
      <div className="pg-toolbar">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void run()}
          aria-busy={running || undefined}
          data-testid="run"
        >
          Run
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void share()}>
          Share
        </button>
        <label className="pg-select">
          <span>Load an example</span>
          <select value={preset} onChange={(event) => load(event.target.value)}>
            <option value="">Choose…</option>
            {presets.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p id={`${ids}-hint`} className="pg-hint">
        Everything from <code>lovely-alert</code>, <code>/inputs</code> and <code>/effects</code> is
        in scope; <code>import</code> lines for them are optional. Top-level <code>await</code>{' '}
        works.
      </p>
      <div className="pg-panes">
        <div className="pg-editor" ref={host} />
        <section className="pg-output" aria-labelledby={`${ids}-out`}>
          <div className="pg-output-head">
            <h2 id={`${ids}-out`}>Output</h2>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setLines([])}>
              Clear
            </button>
          </div>
          <p className="pg-status" role="status">
            {status}
          </p>
          <div className="pg-lines" role="log" aria-live="polite" data-testid="output">
            {lines.length === 0 && (
              <p className="pg-empty">console.log output and errors show here.</p>
            )}
            {lines.map((line) => (
              <pre key={line.id} className={`pg-line ${line.kind}`}>
                {line.text}
              </pre>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
