// Every runnable example, in display order. Importing this module loads `lovely-alert` (and its
// subpaths), so it is meant for browsers: the docs and the browser test. Node code should read
// `@lovely-alert/catalog/catalog.json` instead.
import type { Example } from '../define.js'
import alertBasic from './alert-basic.js'
import asyncAbort from './async-abort.js'
import asyncConfirm from './async-confirm.js'
import asyncError from './async-error.js'
import configureGlobal from './configure-global.js'
import confirmBasic from './confirm-basic.js'
import confirmDestructive from './confirm-destructive.js'
import contentMarkup from './content-markup.js'
import createLovely from './create-lovely.js'
import dialogCustom from './dialog-custom.js'
import dialogDeny from './dialog-deny.js'
import dialogLocked from './dialog-locked.js'
import dialogSheet from './dialog-sheet.js'
import dialogTimer from './dialog-timer.js'
import dialogTones from './dialog-tones.js'
import dialogUpdate from './dialog-update.js'
import effectsCelebrate from './effects-celebrate.js'
import elementLovelyDialog from './element-lovely-dialog.js'
import formAsyncValidate from './form-async-validate.js'
import formCrossField from './form-cross-field.js'
import formFields from './form-fields.js'
import formSchema from './form-schema.js'
import inputsOtp from './inputs-otp.js'
import inputsRatingTags from './inputs-rating-tags.js'
import localeVi from './locale-vi.js'
import promptBasic from './prompt-basic.js'
import promptNumber from './prompt-number.js'
import stackNested from './stack-nested.js'
import stackQueue from './stack-queue.js'
import stackReplace from './stack-replace.js'
import stepsWizard from './steps-wizard.js'
import themeDefine from './theme-define.js'
import themeSkins from './theme-skins.js'
import toastAction from './toast-action.js'
import toastPositions from './toast-positions.js'
import toastPromise from './toast-promise.js'
import toastQueue from './toast-queue.js'
import toastUpdate from './toast-update.js'
import toastVariants from './toast-variants.js'

export const examples: readonly Example[] = [
  alertBasic,
  confirmBasic,
  confirmDestructive,
  dialogTones,
  dialogDeny,
  dialogSheet,
  dialogTimer,
  dialogUpdate,
  dialogLocked,
  dialogCustom,
  asyncConfirm,
  asyncError,
  asyncAbort,
  stackNested,
  stackQueue,
  stackReplace,
  contentMarkup,
  promptBasic,
  promptNumber,
  formFields,
  formAsyncValidate,
  formSchema,
  formCrossField,
  stepsWizard,
  inputsOtp,
  inputsRatingTags,
  toastVariants,
  toastAction,
  toastPromise,
  toastUpdate,
  toastPositions,
  toastQueue,
  themeDefine,
  themeSkins,
  effectsCelebrate,
  elementLovelyDialog,
  createLovely,
  localeVi,
  configureGlobal,
]

export type { Example }
