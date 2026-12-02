// The build prepends "use client": everything here runs on the client, but importing it
// is safe on the server (nothing touches the DOM until an overlay opens).
export * from 'lovely-alert'
export type { ContentKey, ReactContent, WithReactContent } from './content'
export { toContent } from './content'
export type { DialogProps } from './Dialog'
export { Dialog } from './Dialog'
export type {
  ReactAlertOptions,
  ReactConfirmOptions,
  ReactDialogHandle,
  ReactDialogOptions,
  ReactLovely,
  ReactPromiseMessages,
  ReactPromptOptions,
  ReactToast,
  ReactToastHandle,
  ReactToastOptions,
  ReactToastUpdate,
} from './hooks'
export {
  useAlert,
  useConfirm,
  useDialog,
  useLovely,
  usePrompt,
  useToast,
} from './hooks'
export type { LovelyProviderProps } from './provider'
export { LovelyProvider } from './provider'
export type { ToasterProps } from './Toaster'
export { Toaster } from './Toaster'
