import { describe, expect, it } from 'vitest'
import { checkName, checkValue, themeCss, tokenProperty } from './theme'

describe('tokenProperty', () => {
  it('maps camelCase tokens to --la-kebab-case', () => {
    expect(tokenProperty('accent')).toBe('--la-accent')
    expect(tokenProperty('radiusControl')).toBe('--la-radius-control')
    expect(tokenProperty('toastBg')).toBe('--la-toast-bg')
  })
})

describe('themeCss', () => {
  it('writes tokens into the skins layer for every dialog and toast', () => {
    expect(themeCss({ accent: 'oklch(0.6 0.2 280)', radius: '12px' })).toBe(
      [
        '@layer lovely-alert.tokens, lovely-alert.base, lovely-alert.parts, lovely-alert.skins;',
        '@layer lovely-alert.skins {',
        '  :where(.la-dialog, .la-toaster) {',
        '    --la-accent: oklch(0.6 0.2 280);',
        '    --la-radius: 12px;',
        '  }',
        '}',
        '',
      ].join('\n'),
    )
  })

  it('turns { light, dark } into light-dark() and scopes named themes to a skin', () => {
    const css = themeCss({ surface: { light: '#fff', dark: '#111' } }, { name: 'brand' })
    expect(css).toContain(':where(.la-dialog, .la-toaster)[data-la-skin="brand"] {')
    expect(css).toContain('--la-surface: light-dark(#fff, #111);')
  })

  it('skips undefined tokens and rejects unknown ones', () => {
    expect(themeCss({ accent: undefined })).not.toContain('--la-accent')
    expect(() => themeCss({ colour: 'red' } as never)).toThrow(/Unknown theme token "colour"/)
  })
})

describe('injection guards', () => {
  it('refuses values that could escape the declaration or the rule', () => {
    for (const bad of [
      'red; } body { display: none',
      'red}',
      'a /* b',
      'url(x)\\',
      '<style>',
      '',
    ]) {
      expect(() => checkValue('accent', bad)).toThrow(TypeError)
    }
    expect(checkValue('accent', ' rgb(1 2 3 / 50%) ')).toBe('rgb(1 2 3 / 50%)')
  })

  it('refuses theme names that are not plain identifiers', () => {
    for (const bad of ['Brand', '1st', 'a"]', 'a b', '']) {
      expect(() => checkName(bad)).toThrow(TypeError)
    }
    expect(checkName('brand-2')).toBe('brand-2')
  })
})
