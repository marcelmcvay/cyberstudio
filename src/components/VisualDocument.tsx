import { useEffect, useMemo, useRef, useState } from 'react'
import { sections } from '../lib/visual-doc'
import { MarkdownView } from './MarkdownDocument'
import './visual-doc.css'

/** A Markdown file laid out as a designed document: a lead, sections and a path of waypoints. */
export default function VisualDocument({ text, baseUrl }: { text: string; baseUrl?: string }) {
  const { intro, parts } = useMemo(() => sections(text), [text])
  const scroller = useRef<HTMLDivElement>(null)
  const [here, setHere] = useState(-1)
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    let frame = 0
    const read = () => {
      frame = 0
      const edge = root.getBoundingClientRect().top + root.clientHeight * 0.3
      const nodes = [...root.querySelectorAll<HTMLElement>('section.vdoc-section')]
      // A short last section never reaches the edge, so the end of the page counts as it.
      const end = root.scrollTop + root.clientHeight >= root.scrollHeight - 4
      setHere(end && root.scrollTop > 0 ? nodes.length - 1 : nodes.filter(node => node.getBoundingClientRect().top <= edge).length - 1)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read) }
    read()
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => { cancelAnimationFrame(frame); root.removeEventListener('scroll', onScroll) }
  }, [parts])
  const go = (index: number) => {
    const root = scroller.current
    const node = index < 0 ? null : root?.querySelectorAll<HTMLElement>('section.vdoc-section')[index]
    if (!node) { root?.scrollTo({ top: 0 }); return }
    node.scrollIntoView({ block: 'start' })
    node.focus({ preventScroll: true })
  }
  return <div className="vdoc" ref={scroller}>
    <nav className="vdoc-path" aria-label="Sections">
      <ol>
        <li><button type="button" aria-current={here < 0 ? 'true' : undefined} onClick={() => go(-1)}>Top</button></li>
        {parts.map((part, index) => <li key={part.id}><button type="button" aria-current={here === index ? 'true' : undefined} onClick={() => go(index)}>{part.title}</button></li>)}
      </ol>
    </nav>
    <div className="vdoc-body">
      <div className="vdoc-lead"><MarkdownView text={intro} baseUrl={baseUrl} /></div>
      {parts.map(part => <section key={part.id} className="vdoc-section" aria-labelledby={`vdoc-${part.id}`} tabIndex={-1}>
        <h2 id={`vdoc-${part.id}`}>{part.title}</h2>
        <MarkdownView text={part.text} baseUrl={baseUrl} />
      </section>)}
    </div>
  </div>
}
