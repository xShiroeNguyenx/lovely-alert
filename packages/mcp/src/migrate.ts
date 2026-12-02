// Pattern-based conversion of LovelyAlert 0.x code (`la.*`) to the 1.0 API. Pure. It rewrites
// the calls it understands and explains everything it cannot convert, instead of guessing.

export interface Migration {
  code: string
  /** One line per converted call: `la.success(…) → alert({ tone: 'success' })`. */
  changes: string[]
  /** What could not be converted automatically, and what to do instead. */
  notes: string[]
}

// Scanning ---------------------------------------------------------------------------------------

/** Index just past the string, template or comment starting at `index`, or -1. */
function skipLiteral(text: string, index: number): number {
  const char = text[index]
  if (char === '/' && text[index + 1] === '/') {
    const end = text.indexOf('\n', index)
    return end < 0 ? text.length : end
  }
  if (char === '/' && text[index + 1] === '*') {
    const end = text.indexOf('*/', index + 2)
    return end < 0 ? text.length : end + 2
  }
  if (char === "'" || char === '"') {
    let i = index + 1
    while (i < text.length && text[i] !== char) i += text[i] === '\\' ? 2 : 1
    return i + 1
  }
  if (char === '`') {
    let i = index + 1
    while (i < text.length && text[i] !== '`') {
      if (text[i] === '\\') i += 2
      else if (text[i] === '$' && text[i + 1] === '{') i = matchBracket(text, i + 1) + 1
      else i += 1
    }
    return i + 1
  }
  return -1
}

/** Index of the bracket closing the one at `open`. */
function matchBracket(text: string, open: number): number {
  let depth = 0
  let i = open
  while (i < text.length) {
    const skipped = skipLiteral(text, i)
    if (skipped >= 0) {
      i = skipped
      continue
    }
    const char = text[i]
    if (char === '(' || char === '[' || char === '{') depth += 1
    else if (char === ')' || char === ']' || char === '}') {
      depth -= 1
      if (depth === 0) return i
    }
    i += 1
  }
  return text.length - 1
}

/** Split on a character at bracket depth 0, outside strings. */
function splitTop(text: string, separator: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  let i = 0
  while (i < text.length) {
    const skipped = skipLiteral(text, i)
    if (skipped >= 0) {
      i = skipped
      continue
    }
    const char = text[i]
    if (char === '(' || char === '[' || char === '{') depth += 1
    else if (char === ')' || char === ']' || char === '}') depth -= 1
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
    i += 1
  }
  parts.push(text.slice(start))
  return parts.map((part) => part.trim()).filter((part) => part.length > 0)
}

interface Entry {
  key: string | null
  value: string
}

/** The top-level entries of an object literal, or null when `text` is not one. */
function parseObject(text: string): Entry[] | null {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{') || matchBracket(trimmed, 0) !== trimmed.length - 1) return null
  return splitTop(trimmed.slice(1, -1), ',').map((part) => {
    if (part.startsWith('...')) return { key: null, value: part }
    const colon = splitTop(part, ':')
    if (colon.length >= 2 && /^(['"]?)[\w$-]+\1$/.test(colon[0] ?? '')) {
      const key = (colon[0] ?? '').replace(/^['"]|['"]$/g, '')
      return { key, value: part.slice(part.indexOf(':') + 1).trim() }
    }
    if (/^[\w$]+$/.test(part)) return { key: part, value: part }
    // A method (`didOpen() {…}`): keep its source as an arrow-less function value.
    const method = /^(async\s+)?([\w$]+)\s*\(/.exec(part)
    if (method?.[2])
      return {
        key: method[2],
        value: `${method[1] ?? ''}function ${part.slice((method[1] ?? '').length)}`,
      }
    return { key: null, value: part }
  })
}

const stringValue = (value: string): string | undefined => {
  const match = /^(['"])(.*)\1$/s.exec(value.trim())
  return match ? match[2] : undefined
}

const printObject = (entries: [string, string][]): string => {
  const items = entries.map(([key, value]) => (key.startsWith('...') ? key : `${key}: ${value}`))
  const flat = `{ ${items.join(', ')} }`
  if (flat.length <= 90 && !flat.includes('\n')) return flat
  return `{\n${items.map((item) => `  ${item.replace(/\n/g, '\n  ')},`).join('\n')}\n}`
}

// Option conversion -------------------------------------------------------------------------------

const TONE_OF: Record<string, string> = {
  success: 'success',
  error: 'danger',
  warning: 'warning',
  info: 'info',
  question: 'question',
}

const TOAST_POSITION: Record<string, string> = {
  top: 'top-center',
  'top-start': 'top-start',
  'top-end': 'top-end',
  'top-left': 'top-start',
  'top-right': 'top-end',
  bottom: 'bottom-center',
  'bottom-start': 'bottom-start',
  'bottom-end': 'bottom-end',
  'bottom-left': 'bottom-start',
  'bottom-right': 'bottom-end',
}

/** Options 0.x had and 1.0 dropped, with what to do instead. */
const DROPPED: Record<string, string> = {
  position: 'Dialogs are centred (or a bottom sheet with `presentation`); `position` was dropped.',
  grow: '`grow` was dropped; use `width` or `presentation: "sheet"`.',
  padding: '`padding` was dropped; style `.la-surface` with your own CSS or theme tokens.',
  background: '`background` was dropped; use the `surface` theme token (defineTheme).',
  color: '`color` was dropped; use the `onSurface` theme token (defineTheme).',
  backdrop: '`backdrop` was dropped; use the `backdrop` theme token.',
  image: '`image` was dropped; put an <img> in `body` with a render function.',
  footer: '`footer` was dropped; put it in `body`.',
  template: '`template` was dropped; use `body` with a render function.',
  animation: 'Animations follow prefers-reduced-motion automatically; `animation` was dropped.',
  showClass: '`showClass` was dropped: entrances are spring animations now.',
  hideClass: '`hideClass` was dropped: exits are spring animations now.',
  draggable: 'Only bottom sheets are draggable now (`presentation: "sheet"`).',
  topLayer: 'Dialogs always use the top layer now.',
  heightAuto: '`heightAuto` is no longer needed.',
  reverseButtons: 'Button order follows the platform; `reverseButtons` was dropped.',
  styledButtons: '`styledButtons` was dropped; use theme tokens.',
  loaderHtml: '`loaderHtml` was dropped; the confirm button shows a spinner while onConfirm runs.',
  iconColor: '`iconColor` was dropped; use `tone` or the tone tokens (success, danger…).',
  target: '`target` moved to the configuration: configure({ target }) or createLovely({ target }).',
  rtl: 'Direction follows the page (`dir`); `rtl` was dropped.',
  scrollbarPadding: '`scrollbarPadding` is handled automatically.',
  returnFocus: 'Focus always returns to the opener; `returnFocus` was dropped.',
  autoFocus: 'The first field (or the confirm button) is focused automatically.',
  allowEnterKey: '`allowEnterKey` was dropped: Enter submits the dialog form.',
  stopKeydownPropagation: '`stopKeydownPropagation` was dropped.',
  keydownListenerCapture: '`keydownListenerCapture` was dropped.',
  returnInputValueOnDeny:
    '`returnInputValueOnDeny` was dropped; use form() and read values in onDeny.',
  timerProgressBar: 'Timers have no progress bar in 1.0; `timerProgressBar` was dropped.',
  progressSteps:
    'Use steps() for multi-step flows; `progressSteps` was dropped (an `eyebrow` can show "Step 1 of 3").',
  currentProgressStep: 'Use steps() for multi-step flows; `currentProgressStep` was dropped.',
  progressStepsDistance: '`progressStepsDistance` was dropped.',
  didRender: '`didRender` was dropped; use onOpen.',
  didDestroy: '`didDestroy` was dropped; use onClose.',
  sound: 'Call chime(tone) from lovely-alert/effects inside a click handler instead of `sound`.',
  input: 'Dialogs with an input are prompt() (one value) or form() (several) in 1.0.',
}

class Context {
  readonly imports = new Map<string, Set<string>>()
  readonly changes: string[] = []
  readonly notes = new Set<string>()
  use(name: string, module = 'lovely-alert'): string {
    const names = this.imports.get(module) ?? new Set<string>()
    names.add(name)
    this.imports.set(module, names)
    return name
  }
}

/** Convert a 0.x options object literal to 1.0 entries. */
function convertOptions(
  text: string | undefined,
  ctx: Context,
  mode: 'dialog' | 'toast',
): [string, string][] {
  if (text === undefined) return []
  const entries = parseObject(text)
  if (!entries) {
    ctx.notes.add(
      `Options passed by reference (${text.trim().slice(0, 40)}) were spread as-is: rename 0.x keys inside it by hand (text → description, icon → tone, buttons → confirm/cancel, timer → duration for toasts).`,
    )
    return [[`...${text.trim()}`, '']]
  }
  const out: [string, string][] = []
  const dismissible: string[] = []
  for (const { key, value } of entries) {
    if (key === null) {
      out.push([value.startsWith('...') ? value : `...${value}`, ''])
      continue
    }
    const raw = convert(value, ctx)
    switch (key) {
      case 'title':
      case 'theme':
      case 'closeButton':
      case 'description':
        if (key === 'closeButton' && raw.trim().startsWith('{')) {
          out.push(['closeButton', 'true'])
          ctx.notes.add('closeButton no longer takes custom HTML; it is a boolean.')
        } else out.push([key, raw])
        break
      case 'text':
        out.push(['description', raw])
        break
      case 'html':
        out.push(['description', `${ctx.use('html')}(${raw})`])
        ctx.notes.add(
          'html() content is sanitized by the browser; use trusted() only for markup you fully control.',
        )
        break
      case 'iconHtml':
        out.push(['icon', `${ctx.use('trusted')}(${raw})`])
        break
      case 'icon': {
        const name = stringValue(raw)
        if (name && TONE_OF[name]) out.push(['tone', `'${TONE_OF[name]}'`])
        else {
          out.push(['tone', raw])
          ctx.notes.add("`icon` became `tone`; the 0.x 'error' icon is the 'danger' tone.")
        }
        break
      }
      case 'type':
        out.push(['tone', raw])
        break
      case 'buttons': {
        const buttons = parseObject(raw)
        if (!buttons) {
          ctx.notes.add('`buttons` passed by reference: use the confirm, deny and cancel options.')
          break
        }
        for (const button of buttons) {
          if (!button.key || !['confirm', 'deny', 'cancel'].includes(button.key)) continue
          const config = parseObject(button.value)
          if (config) {
            const label = config.find((entry) => entry.key === 'text')?.value
            out.push([button.key, label ?? 'undefined'])
            if (config.some((entry) => entry.key !== 'text')) {
              ctx.notes.add(
                'Button colours and loaders were dropped; a button takes `{ label, variant }`.',
              )
            }
          } else out.push([button.key, button.value])
        }
        break
      }
      case 'confirmText':
      case 'confirmButtonText':
        out.push(['confirm', raw])
        break
      case 'cancelText':
      case 'cancelButtonText':
        out.push(['cancel', raw])
        break
      case 'denyText':
        out.push(['deny', raw])
        break
      case 'danger':
        if (raw.trim() === 'true') out.push(['tone', "'danger'"])
        break
      case 'timer':
        out.push([mode === 'toast' ? 'duration' : 'timer', raw])
        break
      case 'width': {
        const pixels = /^\d+(\.\d+)?$/.test(raw.trim())
        out.push(['width', pixels ? `'${raw.trim()}px'` : raw])
        break
      }
      case 'allowOutsideClick':
        dismissible.push(`outside: ${raw}`)
        break
      case 'allowEscapeKey':
        dismissible.push(`escape: ${raw}`)
        break
      case 'preConfirm':
        out.push(['onConfirm', raw])
        ctx.notes.add(
          'onConfirm (was preConfirm) receives no input value; with fields, use form() and its onSubmit.',
        )
        break
      case 'preDeny':
        out.push(['onDeny', raw])
        break
      case 'didOpen':
      case 'willOpen':
        out.push([mode === 'toast' ? 'onDismiss' : 'onOpen', raw])
        if (mode === 'toast') ctx.notes.add('Toasts have no open hook; only onDismiss.')
        break
      case 'didClose':
      case 'willClose':
        out.push([mode === 'toast' ? 'onDismiss' : 'onClose', raw])
        ctx.notes.add(
          'onClose receives the result ({ status, value | reason }); it runs after the exit animation.',
        )
        break
      case 'customClass': {
        const classes = parseObject(raw)
        const popup = classes?.find((entry) => entry.key === 'popup')?.value
        if (popup) out.push(['class', popup])
        ctx.notes.add(
          'customClass became `class` (on the <dialog>); style the parts with .la-* selectors.',
        )
        break
      }
      case 'toast':
        ctx.notes.add('`toast: true` dialogs are toast() calls in 1.0.')
        break
      case 'confetti':
        if (raw.trim() === 'true') {
          out.push(['onOpen', `() => void ${ctx.use('confetti', 'lovely-alert/effects')}()`])
        }
        break
      case 'position':
        if (mode === 'toast') {
          const name = stringValue(raw)
          const mapped = name ? TOAST_POSITION[name] : undefined
          if (mapped) out.push(['position', `'${mapped}'`])
          else {
            out.push(['position', raw])
            ctx.notes.add(
              `Toast position ${raw} has no 1.0 equivalent; use top-start, top-center, top-end, bottom-start, bottom-center or bottom-end.`,
            )
          }
        } else ctx.notes.add(DROPPED.position ?? '')
        break
      default: {
        const dropped = DROPPED[key]
        if (dropped) ctx.notes.add(dropped)
        else {
          out.push([key, raw])
          ctx.notes.add(
            `Kept \`${key}\` as-is; check it against the 1.0 reference (validate_options).`,
          )
        }
      }
    }
  }
  if (dismissible.length) out.push(['dismissible', `{ ${dismissible.join(', ')} }`])
  return out
}

// Calls -------------------------------------------------------------------------------------------

interface Call {
  /** e.g. `success`, `toast.error`, `theme.set`, `build`. */
  method: string
  args: string[]
  start: number
  end: number
}

const CALL = /\bla\s*\.\s*((?:toast|theme|locale)\s*\.\s*\w+|\w+)\s*\(/g

function convertCall(call: Call, ctx: Context, rest: string): { text: string; consumed: number } {
  const [first, second] = call.args.map((arg) => convert(arg, ctx))
  const method = call.method.replace(/\s/g, '')
  const note = (text: string) => ctx.notes.add(text)
  const done = (text: string, consumed = 0) => {
    const target = /^[\w.]+(?=\()/.exec(text)?.[0]
    ctx.changes.push(`la.${method}(…) → ${target ? `${target}(…)` : 'a plain expression'}`)
    return { text, consumed }
  }
  switch (method) {
    case 'open':
    case 'fire': {
      note(
        'dialog() returns a handle: await `handle.result` for { status: "confirmed" | "denied" | "dismissed" }. Replace `result.confirmed` with `result.status === "confirmed"` and `result.dismissed` with `result.status === "dismissed"`.',
      )
      const entries = convertOptions(call.args[0], ctx, 'dialog')
      return done(`${ctx.use('dialog')}(${printObject(entries)}).result`)
    }
    case 'success':
    case 'error':
    case 'warning':
    case 'info':
    case 'question': {
      const entries: [string, string][] = []
      if (first) entries.push(['title', first])
      if (second && second !== 'undefined') entries.push(['description', second])
      entries.push(['tone', `'${TONE_OF[method]}'`], ...convertOptions(call.args[2], ctx, 'dialog'))
      note(
        'alert() resolves with nothing once closed; use dialog(…).result when you need to know how it was closed.',
      )
      return done(`${ctx.use('alert')}(${printObject(entries)})`)
    }
    case 'confirm': {
      const entries: [string, string][] = first ? [['title', first]] : []
      entries.push(...convertOptions(call.args[1], ctx, 'dialog'))
      if (!entries.some(([key]) => key === 'confirm')) {
        note(
          'confirm()\'s default button label is now "Confirm" (0.x used "Yes"); pass `confirm: \'Yes\'` to keep it.',
        )
      }
      return done(`${ctx.use('confirm')}(${printObject(entries)})`)
    }
    case 'prompt': {
      const entries: [string, string][] = first ? [['title', first]] : []
      const options = call.args[1] ? parseObject(call.args[1]) : []
      const input = options?.find((entry) => entry.key === 'input')
      const remaining = options
        ? `{ ${options
            .filter((entry) => entry.key !== 'input')
            .map((entry) => (entry.key ? `${entry.key}: ${entry.value}` : entry.value))
            .join(', ')} }`
        : call.args[1]
      entries.push(...convertOptions(remaining, ctx, 'dialog'))
      if (input) {
        const type = stringValue(input.value)
        entries.push([
          'input',
          type
            ? `{ type: '${type === 'checkbox' ? 'checkbox' : type}' }`
            : `{ type: ${input.value} }`,
        ])
      }
      return done(`${ctx.use('prompt')}(${printObject(entries)})`)
    }
    case 'toast.show':
    case 'toast.success':
    case 'toast.error':
    case 'toast.warning':
    case 'toast.info':
    case 'toast.question': {
      const kind = method.slice('toast.'.length)
      const entries = convertOptions(call.args[1], ctx, 'toast')
      if (kind === 'question') entries.unshift(['tone', "'question'"])
      note(
        'toast() returns a handle ({ id, update(), dismiss() }) instead of a promise of a result.',
      )
      const name = ctx.use('toast')
      const fn = kind === 'show' || kind === 'question' ? name : `${name}.${kind}`
      return done(
        `${fn}(${[first ?? "''", ...(entries.length ? [printObject(entries)] : [])].join(', ')})`,
      )
    }
    case 'chain': {
      const list = call.args[0] ? /^\[[\s\S]*\]$/.test(call.args[0].trim()) : false
      const items = list && call.args[0] ? splitTop(call.args[0].trim().slice(1, -1), ',') : []
      const converted = list
        ? `[${items.map((item) => printObject(convertOptions(item, ctx, 'dialog'))).join(', ')}]`
        : (first ?? '[]')
      note(
        'la.chain() became a loop over dialog(); for a sequence of forms, steps() shows them in one dialog with Back/Next.',
      )
      return done(
        `(async () => {\n  const results = []\n  for (const options of ${converted}) {\n    const result = await ${ctx.use('dialog')}(options).result\n    results.push(result)\n    if (result.status === 'dismissed') break\n  }\n  return results\n})()`,
      )
    }
    case 'build': {
      // la.build().title('…').text('…').show()
      const entries: [string, string][] = []
      let consumed = 0
      const segment = /^\s*\.\s*(\w+)\s*\(/
      for (;;) {
        const match = segment.exec(rest.slice(consumed))
        if (!match?.[1]) break
        const open = consumed + match[0].length - 1
        const close = matchBracket(rest, open)
        const args = splitTop(rest.slice(open + 1, close), ',').map((arg) => convert(arg, ctx))
        consumed = close + 1
        const name = match[1]
        if (name === 'show') {
          note('The builder is gone: the chain became one dialog() call with an options object.')
          return done(`${ctx.use('dialog')}(${printObject(entries)}).result`, consumed)
        }
        const value = args[0] ?? 'true'
        const mapped: Record<string, () => void> = {
          title: () => entries.push(['title', value]),
          text: () => entries.push(['description', value]),
          html: () => entries.push(['description', `${ctx.use('html')}(${value})`]),
          icon: () => {
            const tone = stringValue(value)
            entries.push(['tone', tone && TONE_OF[tone] ? `'${TONE_OF[tone]}'` : value])
          },
          theme: () => entries.push(['theme', value]),
          width: () => entries.push(['width', /^\d+$/.test(value) ? `'${value}px'` : value]),
          timer: () => entries.push(['timer', value]),
          closeButton: () => entries.push(['closeButton', 'true']),
          confirmButton: () => entries.push(['confirm', value]),
          denyButton: () => entries.push(['deny', value]),
          cancelButton: () => entries.push(['cancel', value]),
          customClass: () => note('customClass became `class` on the <dialog>.'),
        }
        const apply = mapped[name]
        if (apply) apply()
        else note(DROPPED[name] ?? `Builder step .${name}() has no 1.0 equivalent and was dropped.`)
      }
      note('la.build() without .show() was converted to an options object.')
      return done(printObject(entries), consumed)
    }
    case 'mixin':
      note(
        'la.mixin(preset) has no direct equivalent: keep the preset as a plain object and spread it into each call, e.g. dialog({ ...preset, title }). For shared config (theme, skin, locale, target) use createLovely(config).',
      )
      return done(first ?? '{}')
    case 'update':
      note('la.update() needs the handle now: const handle = dialog(…); handle.update({…}).')
      return done(`handle.update(${printObject(convertOptions(call.args[0], ctx, 'dialog'))})`)
    case 'close':
      note(
        'la.close() needs the handle now: const handle = dialog(…); handle.dismiss() or handle.close(value).',
      )
      return done('handle.dismiss()')
    case 'theme.set':
      return done(`${ctx.use('configure')}({ theme: ${first} })`)
    case 'theme.define':
    case 'theme.export': {
      const tokens = convertTokens(call.args[1], ctx)
      const fn = method === 'theme.define' ? ctx.use('defineTheme') : ctx.use('themeCss')
      note(
        'Named themes apply where `skin` matches: configure({ skin: name }) or dialog({ skin: name }).',
      )
      return done(`${fn}(${tokens}, { name: ${first} })`)
    }
    case 'confetti':
      return done(`${ctx.use('confetti', 'lovely-alert/effects')}(${first ?? ''})`)
    case 'locale.set': {
      const name = first ? stringValue(first) : undefined
      if (name === 'vi')
        return done(
          `${ctx.use('configure')}({ locale: ${ctx.use('vi', 'lovely-alert/locales/vi')} })`,
        )
      if (name === 'en') return done(`${ctx.use('configure')}({ locale: ${ctx.use('en')} })`)
      note('Locales are objects now: configure({ locale: { ok: …, cancel: … } }).')
      return done(`${ctx.use('configure')}({ locale: ${first} })`)
    }
    case 'locale.define':
      note('Locales are plain objects now; pass yours to configure({ locale }).')
      return done(`${ctx.use('configure')}({ locale: ${second ?? '{}'} })`)
    default:
      note(`la.${method}() has no 1.0 equivalent and was left unchanged.`)
      return { text: `la.${call.method}(${call.args.join(', ')})`, consumed: 0 }
  }
}

const TOKEN_RENAMES: Record<string, string> = {
  primary: 'accent',
  accent: 'accent',
  bg: 'surface',
  background: 'surface',
  text: 'onSurface',
  fg: 'onSurface',
  muted: 'muted',
  border: 'border',
  radius: 'radius',
  font: 'font',
  success: 'success',
  error: 'danger',
  danger: 'danger',
  warning: 'warning',
  info: 'info',
  question: 'question',
}

function convertTokens(text: string | undefined, ctx: Context): string {
  const entries = text ? parseObject(text) : null
  if (!entries) {
    ctx.notes.add(
      'Theme tokens were renamed (primary → accent, bg → surface, text → onSurface, error → danger); check your token object.',
    )
    return text ?? '{}'
  }
  const out: [string, string][] = []
  for (const { key, value } of entries) {
    const renamed = key ? TOKEN_RENAMES[key] : undefined
    if (renamed) out.push([renamed, value])
    else
      ctx.notes.add(
        `Theme token \`${key}\` has no 1.0 equivalent; see the theme reference for the token list.`,
      )
  }
  return printObject(out)
}

/** Convert every `la.*` call in `text`, innermost first. */
function convert(text: string, ctx: Context): string {
  // Strings, template literals and comments are left alone, even when they mention `la.`.
  const literals: [number, number][] = []
  for (let i = 0; i < text.length; ) {
    const end = skipLiteral(text, i)
    if (end >= 0) {
      literals.push([i, end])
      i = end
    } else i += 1
  }
  const inLiteral = (at: number): boolean =>
    literals.some(([start, end]) => at >= start && at < end)

  let output = ''
  let index = 0
  let searchFrom = 0
  const pattern = new RegExp(CALL.source, 'g')
  for (;;) {
    pattern.lastIndex = searchFrom
    const match = pattern.exec(text)
    if (!match?.[1]) break
    if (inLiteral(match.index)) {
      searchFrom = match.index + 1
      continue
    }
    const open = match.index + match[0].length - 1
    const close = matchBracket(text, open)
    const call: Call = {
      method: match[1],
      args: splitTop(text.slice(open + 1, close), ','),
      start: match.index,
      end: close + 1,
    }
    const converted = convertCall(call, ctx, text.slice(call.end))
    output += text.slice(index, call.start) + converted.text
    index = call.end + converted.consumed
    searchFrom = index
  }
  return output + text.slice(index)
}

/**
 * Convert LovelyAlert 0.x code to 1.0: `la.success/error/…` → alert(), `la.confirm` → confirm(),
 * `la.prompt` → prompt(), `la.open/fire` → dialog(), `la.toast.*` → toast(), `la.build()…show()`
 * → dialog(), `la.chain` → a dialog loop, `la.theme.*`, `la.locale.*`, `la.confetti`. The import
 * line is rewritten to the names actually used. Pure.
 */
export function migrateFrom0x(source: string): Migration {
  const ctx = new Context()
  let code = convert(source, ctx)
  const importLine = /^import\s*\{([^}]*)\}\s*from\s*['"]lovely-alert['"];?[ \t]*$/m
  const lines = [...ctx.imports].map(([module, names]) =>
    module === 'lovely-alert/locales/vi'
      ? `import vi from '${module}'`
      : `import { ${[...names].sort().join(', ')} } from '${module}'`,
  )
  const existing = importLine.exec(code)
  if (existing) {
    const others = (existing[1] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(
        (name) =>
          name &&
          name !== 'la' &&
          !/^type\s/.test(name) &&
          !ctx.imports.get('lovely-alert')?.has(name),
      )
    if (others.length) {
      ctx.notes.add(`These 0.x imports were removed and need a manual look: ${others.join(', ')}.`)
    }
    code = code.replace(importLine, lines.join('\n'))
  } else if (lines.length) {
    code = `${lines.join('\n')}\n\n${code}`
  }
  if (/\bla\s*\./.test(code)) {
    ctx.notes.add(
      'Some `la.` references remain (stored in variables or used in unusual ways); convert them by hand.',
    )
  }
  if (ctx.changes.length === 0) ctx.notes.add('No LovelyAlert 0.x calls (la.*) were found.')
  return { code, changes: ctx.changes, notes: [...ctx.notes].filter(Boolean) }
}
