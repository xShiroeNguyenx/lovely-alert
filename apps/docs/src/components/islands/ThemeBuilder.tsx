// The theme builder: edit tokens, preview them in both colour schemes, open real overlays with
// them (defineTheme), and copy the CSS (themeCss). Token descriptions come from the catalog.
import { defineTheme, dialog, form, type ThemeTokens, themeCss, toast } from '@lovely-alert/react'
import { type CSSProperties, type MouseEvent, useEffect, useMemo, useState } from 'react'
import {
  type BuilderState,
  COLOR_DEFAULTS,
  type ColorToken,
  FONTS,
  previewStyle,
  SIZE_DEFAULTS,
  type SizeToken,
  SKINS,
  type Skin,
  STARTER,
  toTokens,
} from '../../lib/theme-builder'

interface Props {
  /** Token descriptions from the catalog reference, by token name. */
  descriptions: Record<string, string>
}

const COLOR_GROUPS: { title: string; tokens: ColorToken[] }[] = [
  {
    title: 'Surface and text',
    tokens: ['surface', 'onSurface', 'muted', 'accent', 'onAccent', 'focus'],
  },
  { title: 'Tones', tokens: ['success', 'danger', 'warning', 'info', 'question'] },
  { title: 'Toasts', tokens: ['toastBg', 'toastFg'] },
]

const SIZE_LABELS: Record<SizeToken, string> = {
  radius: 'Surface radius',
  radiusControl: 'Control radius',
  width: 'Dialog width',
  toastWidth: 'Toast width',
}

const label = (name: string) => name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)

/** Defaults for every editable token, so the static preview always has a value. */
function fullTokens(state: BuilderState): ThemeTokens {
  return toTokens({
    colors: { ...COLOR_DEFAULTS, ...state.colors },
    sizes: {
      ...Object.fromEntries(
        Object.entries(SIZE_DEFAULTS).map(([name, size]) => [name, size.value]),
      ),
      ...state.sizes,
    },
    font: state.font,
  })
}

function Preview({ scheme, style }: { scheme: 'light' | 'dark'; style: CSSProperties }) {
  return (
    <figure className={`tb-preview ${scheme}`} style={style} data-testid={`preview-${scheme}`}>
      <figcaption>{scheme === 'light' ? 'Light' : 'Dark'}</figcaption>
      <div className="mock-dialog">
        <div className="mock-head">
          <span className="mock-icon" aria-hidden="true">
            ?
          </span>
          <div>
            <p className="mock-title">Publish this post?</p>
            <p className="mock-desc">It goes live right away.</p>
          </div>
        </div>
        <div className="mock-field">
          <span>Title</span>
          <span className="mock-input">Spring launch</span>
        </div>
        <div className="mock-actions">
          <span className="mock-btn secondary">Cancel</span>
          <span className="mock-btn primary" data-testid={`preview-${scheme}-confirm`}>
            Publish
          </span>
        </div>
      </div>
      <div className="mock-tones" aria-hidden="true">
        {(['success', 'danger', 'warning', 'info', 'question'] as const).map((tone) => (
          <span key={tone} style={{ background: `var(--la-${tone})` }} />
        ))}
      </div>
      <div className="mock-toast">
        <span className="mock-dot" aria-hidden="true" />
        Changes saved
      </div>
    </figure>
  )
}

export default function ThemeBuilder({ descriptions }: Props) {
  const [state, setState] = useState<BuilderState>(STARTER)
  const [skin, setSkin] = useState<Skin>('solid')
  const [name, setName] = useState('')
  const [format, setFormat] = useState<'css' | 'js'>('css')
  const [copied, setCopied] = useState('')

  const tokens = useMemo(() => toTokens(state), [state])
  const style = useMemo(() => previewStyle(fullTokens(state)) as CSSProperties, [state])
  const validName = /^[a-z][a-z0-9-]{0,31}$/.test(name)
  const css = useMemo(
    () => themeCss(tokens, name && validName ? { name } : {}),
    [tokens, name, validName],
  )
  const js = useMemo(() => {
    const options = name && validName ? `, { name: '${name}' }` : ''
    return `import { defineTheme } from 'lovely-alert'\n\ndefineTheme(${JSON.stringify(tokens, null, 2)}${options})\n`
  }, [tokens, name, validName])

  // The real overlays on this page use the tokens being edited.
  useEffect(() => {
    defineTheme(tokens)
  }, [tokens])

  const setColor = (token: ColorToken, scheme: 'light' | 'dark', value: string) =>
    setState((current) => {
      const pair = current.colors[token] ?? COLOR_DEFAULTS[token]
      return { ...current, colors: { ...current.colors, [token]: { ...pair, [scheme]: value } } }
    })
  const setSize = (token: SizeToken, value: number) =>
    setState((current) => ({ ...current, sizes: { ...current.sizes, [token]: value } }))

  const open = {
    dialog: (event: MouseEvent) =>
      dialog({
        title: 'Publish this post?',
        description: 'It goes live right away and subscribers get an email.',
        tone: 'question',
        confirm: 'Publish',
        cancel: 'Not yet',
        skin,
        from: event.nativeEvent,
      }),
    toast: () => {
      toast.success('Changes saved', { description: 'Your theme applies to toasts too.' })
      toast('A compact pill')
    },
    form: (event: MouseEvent) =>
      form({
        title: 'Invite a teammate',
        description: 'They get an email with a link to join.',
        skin,
        from: event.nativeEvent,
        confirm: 'Send invite',
        fields: {
          email: { type: 'email', label: 'Email', placeholder: 'name@example.com', required: true },
          role: { type: 'radio', label: 'Role', options: ['Viewer', 'Editor'], value: 'Viewer' },
          notify: { type: 'switch', label: 'Send a welcome message' },
        },
      }),
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(format === 'css' ? css : js)
      setCopied('Copied')
    } catch {
      setCopied('Copy failed')
    }
    setTimeout(() => setCopied(''), 1600)
  }

  return (
    <div className="tb">
      <form
        className="tb-controls"
        aria-label="Theme tokens"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="tb-row-buttons">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setState(STARTER)}
          >
            Starter theme
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setState({ colors: {}, sizes: {} })}
          >
            Library defaults
          </button>
        </div>

        {COLOR_GROUPS.map((group) => (
          <fieldset key={group.title}>
            <legend>{group.title}</legend>
            <div className="tb-color-head" aria-hidden="true">
              <span />
              <span>Light</span>
              <span>Dark</span>
            </div>
            {group.tokens.map((token) => {
              const pair = state.colors[token] ?? COLOR_DEFAULTS[token]
              const edited = token in state.colors
              return (
                <div className="tb-color" key={token} title={descriptions[token]}>
                  <span className="tb-name">
                    {label(token)}
                    {edited && <span className="tb-edited"> · edited</span>}
                  </span>
                  <input
                    type="color"
                    value={pair.light}
                    aria-label={`${label(token)}, light scheme`}
                    data-token={`${token}-light`}
                    onChange={(event) => setColor(token, 'light', event.target.value)}
                  />
                  <input
                    type="color"
                    value={pair.dark}
                    aria-label={`${label(token)}, dark scheme`}
                    data-token={`${token}-dark`}
                    onChange={(event) => setColor(token, 'dark', event.target.value)}
                  />
                </div>
              )
            })}
          </fieldset>
        ))}

        <fieldset>
          <legend>Shape</legend>
          {(Object.keys(SIZE_DEFAULTS) as SizeToken[]).map((token) => {
            const control = SIZE_DEFAULTS[token]
            const value = state.sizes[token] ?? control.value
            return (
              <label className="tb-size" key={token} title={descriptions[token]}>
                <span className="tb-name">{SIZE_LABELS[token]}</span>
                <input
                  type="range"
                  min={control.min}
                  max={control.max}
                  step={control.step}
                  value={value}
                  data-token={token}
                  onChange={(event) => setSize(token, Number(event.target.value))}
                />
                <output>
                  {value}
                  {control.unit}
                </output>
              </label>
            )
          })}
          <label className="tb-font">
            <span className="tb-name">Font</span>
            <select
              value={state.font ?? 'inherit'}
              onChange={(event) =>
                setState((current) => ({ ...current, font: event.target.value }))
              }
            >
              {FONTS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      </form>

      <div className="tb-side">
        <section className="tb-card" aria-labelledby="tb-preview-title">
          <h2 id="tb-preview-title">Preview</h2>
          <div className="tb-previews">
            <Preview scheme="light" style={style} />
            <Preview scheme="dark" style={style} />
          </div>
          <div className="tb-live">
            <fieldset className="seg">
              <legend className="visually-hidden">Skin for the live overlays</legend>
              {SKINS.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={skin === entry}
                  onClick={() => setSkin(entry)}
                >
                  {entry}
                </button>
              ))}
            </fieldset>
            <div className="tb-open">
              <button type="button" className="btn btn-primary btn-small" onClick={open.dialog}>
                Open a dialog
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={open.toast}>
                Show toasts
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={open.form}>
                Open a form
              </button>
            </div>
          </div>
        </section>

        <section className="tb-card" aria-labelledby="tb-export-title">
          <div className="tb-export-head">
            <h2 id="tb-export-title">Export</h2>
            <fieldset className="seg">
              <legend className="visually-hidden">Export format</legend>
              <button
                type="button"
                aria-pressed={format === 'css'}
                onClick={() => setFormat('css')}
              >
                CSS
              </button>
              <button type="button" aria-pressed={format === 'js'} onClick={() => setFormat('js')}>
                defineTheme
              </button>
            </fieldset>
          </div>
          <label className="tb-theme-name">
            <span>Theme name (optional)</span>
            <input
              type="text"
              value={name}
              placeholder="e.g. brand"
              spellCheck={false}
              aria-invalid={name !== '' && !validName}
              aria-describedby="tb-name-hint"
              onChange={(event) => setName(event.target.value.trim())}
            />
          </label>
          <p id="tb-name-hint" className="tb-hint">
            {name && !validName
              ? 'Use a lowercase letter first, then a-z, 0-9 or "-".'
              : 'With a name the theme applies where skin matches: configure({ skin: name }).'}
          </p>
          <div className="code-block">
            <button
              type="button"
              className="btn btn-ghost btn-small copy"
              onClick={() => void copy()}
            >
              {copied || 'Copy'}
            </button>
            <pre className="tb-code" data-testid="theme-css">
              <code>{format === 'css' ? css : js}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  )
}
