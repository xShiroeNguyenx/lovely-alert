// @lovely-alert/catalog: example metadata, the option reference and pure helpers. Nothing here
// imports lovely-alert at runtime, so it is safe in Node and in browsers. Runnable examples live
// in `@lovely-alert/catalog/examples`; snippets in `@lovely-alert/catalog/catalog.json`.
export {
  type Catalog,
  type CatalogEntry,
  type CategoryId,
  categories,
  defineExample,
  type Example,
  type ExampleMeta,
} from './define.js'
export { referenceMarkdown, sectionMarkdown, topicMarkdown } from './markdown.js'
export {
  BUILTIN_SKINS,
  type FunctionDoc,
  fieldTypes,
  type OptionDoc,
  type OptionDocs,
  type OptionKind,
  type ReferenceSection,
  type ReferenceTopic,
  type SectionId,
  sections,
  TEXT_TYPES,
  THEMES,
  TOAST_POSITIONS,
  TONES,
  TOPIC_IDS,
  type TopicId,
  topics,
  VALIDATION_KINDS,
  type ValidationKind,
} from './reference.js'
export { getExample, listExamples, type SearchHit, searchExamples, tokenize } from './search.js'
export { extractSnippet, type Snippet } from './snippet.js'
export {
  describeKind,
  didYouMean,
  type ValidationIssue,
  type ValidationResult,
  validateAgainst,
  validateOptions,
} from './validate.js'
