import { configure, type Lovely, type LovelyConfig } from 'lovely-alert'
import {
  getCurrentInstance,
  getCurrentScope,
  type InjectionKey,
  inject,
  onScopeDispose,
  type Plugin,
} from 'vue'
import { createVueLovely, defaultLovely, type VueLovely, type VueToast } from './lovely'

/** What the plugin provides: the overlay functions bound to the app. */
export const LOVELY_KEY: InjectionKey<VueLovely> = Symbol('lovely-alert')
/** The core instance composables open overlays in (the default one unless the plugin got one). */
const BASE_KEY: InjectionKey<Lovely> = Symbol('lovely-alert.base')

export interface LovelyPluginOptions extends LovelyConfig {
  /** Open overlays in an isolated `createLovely()` instance instead of the default one. */
  instance?: Lovely
}

/**
 * `app.use(LovelyAlert, config?)`: applies `config` to the default instance and exposes the
 * overlay functions as `$la` in templates and through `inject(LOVELY_KEY)`. Optional: the
 * composables and components work without it.
 */
export const LovelyAlert: Plugin<[LovelyPluginOptions?]> = {
  install(app, options = {}) {
    const { instance, ...config } = options
    if (!instance && Object.keys(config).length > 0) configure(config)
    const base = instance ?? defaultLovely
    const lovely = createVueLovely(base, app._context)
    app.provide(BASE_KEY, base)
    app.provide(LOVELY_KEY, lovely)
    app.config.globalProperties.$la = lovely
  },
}

declare module 'vue' {
  interface ComponentCustomProperties {
    /** LovelyAlert's overlay functions, from `app.use(LovelyAlert)`. */
    $la: VueLovely
  }
}

/** The core instance to open in: the plugin's, else the default one. */
export function useBase(): Lovely {
  return (getCurrentInstance() && inject(BASE_KEY, null)) || defaultLovely
}

/**
 * The overlay functions, accepting VNodes as content. Inside a component, VNodes get the
 * app's context, and dialogs opened through them are dismissed when the component unmounts
 * (dialogs opened anywhere else are left alone).
 */
export function useLovely(): VueLovely {
  const instance = getCurrentInstance()
  let controller: AbortController | null = null
  const owned = !!getCurrentScope()
  if (owned) {
    onScopeDispose(() => {
      controller?.abort()
      controller = null
    })
  }
  const signal = (): AbortSignal => {
    controller ??= new AbortController()
    return controller.signal
  }
  return createVueLovely(useBase(), instance?.appContext ?? null, owned ? signal : undefined)
}

/** `confirm()` accepting VNodes. */
export const useConfirm = (): VueLovely['confirm'] => useLovely().confirm
/** `alert()` accepting VNodes. */
export const useAlert = (): VueLovely['alert'] => useLovely().alert
/** `prompt()` accepting VNodes. */
export const usePrompt = (): VueLovely['prompt'] => useLovely().prompt
/** `dialog()` accepting VNodes, also in `handle.update()`. */
export const useDialog = (): VueLovely['dialog'] => useLovely().dialog
/** `toast` accepting VNodes, also in `handle.update()`. */
export const useToast = (): VueToast => useLovely().toast
