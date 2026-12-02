import skinsCss from './skins.css?inline'
import springsCss from './springs.css?inline'
import tokensCss from './tokens.css?inline'

/** Tokens, spring easings and built-in skins: shared by dialogs and toasts, adopted once. */
export const BASE_CSS = tokensCss + springsCss + skinsCss
