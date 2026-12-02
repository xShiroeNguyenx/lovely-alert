// The MCP Apps view for `preview_alert`: one self-contained HTML document with the LovelyAlert
// IIFE and the ext-apps app bridge inlined, so it needs no network access and no CSP
// exceptions. scripts/build-preview.ts writes it to dist/preview.html at build time; when that
// file is missing (running from source), it is assembled on first use.
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

export const PREVIEW_URI = 'ui://lovely-alert/preview'

const require = createRequire(import.meta.url)

/** Turn the ext-apps ES module bundle into a script that defines `const ExtApps = {…}`. Pure. */
export function bridgeScript(moduleSource: string): string {
  const match = /export\s*\{([^}]*)\}\s*;?\s*(\/\/# sourceMappingURL=\S*\s*)?$/.exec(moduleSource)
  if (!match) throw new Error('Unexpected ext-apps bundle: no trailing export statement.')
  const members = (match[1] ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [local, exported] = part.split(/\s+as\s+/)
      return exported ? `${JSON.stringify(exported)}: ${local}` : `${local}`
    })
  return `${moduleSource.slice(0, match.index)}\nconst ExtApps = { ${members.join(', ')} };\n`
}

/** Inline script text safely: `</script` and `<!--` would end or confuse the element. Pure. */
export const inlineScript = (source: string): string =>
  source.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')

const VIEW = `
const L = window.LovelyAlert;
const status = document.getElementById('status');
const codeBlock = document.getElementById('code');
const again = document.getElementById('again');
let last = null;

const INPUTS = new Set(['otp', 'rating', 'tags']);
function fields(map) {
  if (!map || typeof map !== 'object') return map;
  const out = {};
  for (const [name, field] of Object.entries(map)) {
    if (field && INPUTS.has(field.type)) {
      const { type, ...rest } = field;
      out[name] = L[type](rest);
    } else out[name] = field;
  }
  return out;
}
function prepare(call, args) {
  if (call === 'form' && args[0]) return [{ ...args[0], fields: fields(args[0].fields) }];
  if (call === 'prompt' && args[0] && args[0].input && INPUTS.has(args[0].input.type)) {
    const { type, ...rest } = args[0].input;
    return [{ ...args[0], input: L[type](rest) }];
  }
  if (call.startsWith('toast') && call !== 'toast.promise' && args[1] && args[1].action) {
    return [args[0], { ...args[1], action: { ...args[1].action, onClick: () => {} } }];
  }
  if (call === 'steps' && Array.isArray(args[0])) {
    return [args[0].map((step) => ({ ...step, fields: fields(step.fields) })), args[1]];
  }
  return args;
}
async function run(preview) {
  if (!preview || typeof preview.call !== 'string') return;
  last = preview;
  again.hidden = true;
  status.textContent = 'Preview: ' + preview.call + '()';
  const args = prepare(preview.call, preview.args || []);
  try {
    let result;
    if (preview.call === 'toast.promise') {
      const work = new Promise((resolve) => setTimeout(() => resolve('done'), 1500));
      result = await L.toast.promise(work, args[0], args[1]);
    } else {
      const [head, member] = preview.call.split('.');
      const target = member ? L[head][member].bind(L[head]) : L[head];
      if (typeof target !== 'function') throw new Error('Unknown call ' + preview.call);
      result = target(...args);
      if (result && typeof result.then === 'function') result = await result;
      else if (result && result.result && typeof result.result.then === 'function') result = await result.result;
    }
    status.textContent = 'Result: ' + JSON.stringify(result ?? null);
  } catch (error) {
    status.textContent = 'Preview failed: ' + (error && error.message ? error.message : String(error));
  }
  again.hidden = false;
}
again.addEventListener('click', () => run(last));

const app = new ExtApps.App({ name: 'LovelyAlert preview', version: '__VERSION__' }, {}, { autoResize: true });
function applyTheme(context) {
  const theme = context && context.theme;
  if (theme === 'light' || theme === 'dark') {
    if (ExtApps.applyDocumentTheme) ExtApps.applyDocumentTheme(theme);
    L.configure({ theme });
  }
}
app.ontoolresult = (result) => {
  const data = result && result.structuredContent;
  if (data && typeof data.code === 'string') codeBlock.textContent = data.code;
  run(data && data.preview);
};
app.onhostcontextchanged = applyTheme;
app.connect().then(() => applyTheme(app.getHostContext()), (error) => {
  status.textContent = 'Not connected to a host: ' + (error && error.message ? error.message : String(error));
});
`

/** The whole preview document. Pure. */
export function assemblePreview(parts: { iife: string; bridge: string; version: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LovelyAlert preview</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
  body { margin: 0; min-height: 460px; display: grid; place-items: center; background: Canvas; color: CanvasText; }
  main { display: grid; gap: 12px; justify-items: center; padding: 16px; max-width: 100%; }
  #status { margin: 0; font-size: 13px; opacity: 0.75; }
  #again { font: inherit; padding: 6px 14px; border-radius: 8px; border: 1px solid GrayText; background: transparent; color: inherit; cursor: pointer; }
  #code { margin: 0; max-width: min(640px, 92vw); max-height: 220px; overflow: auto; font-size: 12px; padding: 10px; border-radius: 8px; background: color-mix(in srgb, CanvasText 6%, Canvas); }
  #code:empty { display: none; }
</style>
</head>
<body>
<main>
  <p id="status">Waiting for the tool result…</p>
  <button id="again" type="button" hidden>Show it again</button>
  <pre id="code"></pre>
</main>
<script>${inlineScript(parts.iife)}</script>
<script type="module">${inlineScript(parts.bridge)}
// The view lives in its own block: the minified bridge above owns many short top-level names.
{
${VIEW.replace('__VERSION__', parts.version.replace(/[^\w.-]/g, ''))}
}</script>
</body>
</html>
`
}

/** Read the IIFE and the bridge from node_modules and assemble the document. */
export function buildPreviewFromSources(version: string): string {
  const iife = readFileSync(require.resolve('lovely-alert/iife'), 'utf8')
  const bridge = bridgeScript(
    readFileSync(require.resolve('@modelcontextprotocol/ext-apps/app-with-deps'), 'utf8'),
  )
  return assemblePreview({ iife, bridge, version })
}

let cached: string | undefined

/** The preview document: the built file when present, otherwise assembled now. */
export function previewHtml(version: string): string {
  if (cached) return cached
  const built = new URL('../dist/preview.html', import.meta.url)
  cached = existsSync(built) ? readFileSync(built, 'utf8') : buildPreviewFromSources(version)
  return cached
}
