// Programmatic entry: embed the server, or use the pure helpers directly.
export { forFramework, loadCatalog } from './data.js'
export {
  FIELD_TYPES,
  type FieldSpec,
  FRAMEWORKS,
  type Framework,
  GENERATE_KINDS,
  type Generated,
  type GenerateKind,
  type GenerateSpec,
  generateCode,
  type PreviewCall,
  type StepSpec,
} from './generate.js'
export { type HttpOptions, originAllowed, type RunningHttpServer, startHttpServer } from './http.js'
export { type Migration, migrateFrom0x } from './migrate.js'
export { PREVIEW_URI, previewHtml } from './preview.js'
export { createServer } from './server.js'
export { VERSION } from './version.js'
