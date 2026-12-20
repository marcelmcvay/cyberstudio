/** Any fenced block named doc:something makes a Markdown file a visual document. */
export const isVisual = (text: string) => /^```doc:[\w-]+\s*$/m.test(text)

export interface DocSection { id: string; title: string; text: string }

/** Splits on second-level headings, ignoring any inside a fence. */
export function sections(text: string): { intro: string; parts: DocSection[] } {
  const intro: string[] = []
  const parts: { id: string; title: string; lines: string[] }[] = []
  let fence = ''
  for (const line of text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').split('\n')) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (mark) fence = !fence ? mark : mark[0] === fence[0] && mark.length >= fence.length ? '' : fence
    const heading = !fence && /^## +(.+?)\s*#*\s*$/.exec(line)
    if (heading) {
      const title = heading[1].replace(/[*_`]|\[[A-Z ]+\]/g, '').trim()
      parts.push({ id: `${parts.length + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, title, lines: [] })
    } else (parts.length ? parts[parts.length - 1].lines : intro).push(line)
  }
  return { intro: intro.join('\n'), parts: parts.map(part => ({ id: part.id, title: part.title, text: part.lines.join('\n') })) }
}
