import {
  type ReferenceSection,
  type ReferenceTopic,
  TOPIC_IDS,
  type TopicId,
  topics,
} from './reference.js'

const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ')

/** One options table as Markdown. Pure. */
export function sectionMarkdown(section: ReferenceSection): string {
  const rows = Object.entries(section.options).map(
    ([name, doc]) =>
      `| \`${name}\`${doc.required ? ' (required)' : ''} | \`${cell(doc.type)}\` | ${
        doc.default ? `\`${cell(doc.default)}\`` : ''
      } | ${cell(doc.description)} |`,
  )
  return [
    `### ${section.title}`,
    '',
    section.description,
    '',
    '| Option | Type | Default | Description |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
}

/** A topic (functions + option tables) as Markdown. Pure. */
export function topicMarkdown(topic: ReferenceTopic): string {
  const functions = topic.functions.map(
    (doc) => `- \`${doc.signature}\` (from \`${doc.from}\`): ${doc.description}`,
  )
  return [
    `## ${topic.title}`,
    '',
    ...(functions.length ? [...functions, ''] : []),
    ...topic.sections.map(sectionMarkdown),
  ].join('\n')
}

/** The reference for one topic, or every topic for `all`, as Markdown. Pure. */
export function referenceMarkdown(topic: TopicId | 'all' = 'all'): string {
  const ids = topic === 'all' ? TOPIC_IDS : [topic]
  return ids.map((id) => topicMarkdown(topics[id])).join('\n')
}
