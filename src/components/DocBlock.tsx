import { useState } from 'react'
import { ZoomImage } from './ImagePreview'
import './visual-doc.css'

type Row = Record<string, unknown>
const str = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : ''
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.filter((item): item is Row => !!item && typeof item === 'object') : []
const tone = (value: unknown) => ['accent', 'highlight', 'quiet'].includes(str(value)) ? str(value) : undefined

/**
 * A ```doc:kind fence: JSON the document turns into a figure. The kinds and their
 * fields are listed in docs/visual-documents.md. A bad block shows its source.
 */
export default function DocBlock({ kind, source, base }: { kind: string; source: string; base?: string }) {
  let data: unknown
  try { data = JSON.parse(source) } catch (error) { return <Broken kind={kind} source={source} why={error instanceof Error ? error.message : 'This is not valid JSON.'} /> }
  const Block = KINDS[kind]
  if (!Block) return <Broken kind={kind} source={source} why={`There is no "${kind}" block.`} />
  const image = (path: unknown) => { const file = str(path); if (!file) return undefined; try { return base ? new URL(file, base).href : file } catch { return undefined } }
  return <div className={`doc-block doc-${kind}`}><Block data={data} image={image} /></div>
}

function Broken({ kind, source, why }: { kind: string; source: string; why: string }) {
  return <div className="doc-block doc-broken"><p><b>doc:{kind}</b> could not be drawn. {why}</p><pre><code>{source}</code></pre></div>
}

type Props = { data: unknown; image: (path: unknown) => string | undefined }

/** [{label, value, note, tone}] */
function Strip({ data }: Props) {
  return <dl>{rows(data).map((item, i) => <div key={i} data-tone={tone(item.tone)}><dt>{str(item.label)}</dt><dd><b>{str(item.value)}</b>{str(item.note) && <span>{str(item.note)}</span>}</dd></div>)}</dl>
}

/** [{title, text, tag, image, tone}] */
function Cards({ data, image }: Props) {
  return <ul>{rows(data).map((item, i) => <li key={i} data-tone={tone(item.tone)}>
    {image(item.image) && <ZoomImage src={image(item.image)} alt={str(item.alt) || str(item.title)} />}
    {str(item.tag) && <small>{str(item.tag)}</small>}<h4>{str(item.title)}</h4>{str(item.text) && <p>{str(item.text)}</p>}
  </li>)}</ul>
}

/** {columns:[{title, tag, tone}], rows:[[label, a, b]]} */
function Versus({ data }: Props) {
  const value = (data ?? {}) as Row
  const columns = rows(value.columns)
  return <table><thead><tr><td />{columns.map((column, i) => <th key={i} scope="col" data-tone={tone(column.tone)}>{str(column.title)}{str(column.tag) && <small>{str(column.tag)}</small>}</th>)}</tr></thead>
    <tbody>{(Array.isArray(value.rows) ? value.rows : []).filter(Array.isArray).map((row: unknown[], i) => <tr key={i}><th scope="row">{str(row[0])}</th>{columns.map((column, c) => <td key={c} data-tone={tone(column.tone)}>{str(row[c + 1])}</td>)}</tr>)}</tbody></table>
}

/** {steps:[{title, note}], back} */
function Flow({ data }: Props) {
  const value = (data ?? {}) as Row
  return <figure><ol>{rows(value.steps).map((item, i) => <li key={i} data-tone={tone(item.tone)}><b>{str(item.title)}</b>{str(item.note) && <span>{str(item.note)}</span>}</li>)}</ol>
    {str(value.back) && <figcaption>{str(value.back)}</figcaption>}</figure>
}

/** {dials:[{key, label, max, words}], items:[{title, tag, text, image, values:{}}]} */
function Dials({ data, image }: Props) {
  const value = (data ?? {}) as Row
  const dials = rows(value.dials)
  return <ul>{rows(value.items).map((item, i) => {
    const values = (item.values ?? {}) as Row
    return <li key={i} data-tone={tone(item.tone)}>
      {image(item.image) && <ZoomImage src={image(item.image)} alt={str(item.alt) || str(item.title)} />}
      <div className="dial-head"><h4>{str(item.title)}</h4>{str(item.tag) && <small>{str(item.tag)}</small>}</div>
      {str(item.text) && <p>{str(item.text)}</p>}
      <dl>{dials.map(dial => {
        const max = Number(dial.max) || 4, level = Math.max(0, Math.min(max, Number(values[str(dial.key)]) || 0))
        const words = Array.isArray(dial.words) ? str(dial.words[level]) : ''
        return <div key={str(dial.key)}><dt>{str(dial.label)}</dt><dd><span className="dial" aria-hidden="true">{Array.from({ length: max }, (_, n) => <i key={n} className={n < level ? 'on' : ''} />)}</span>{words || `${level} of ${max}`}</dd></div>
      })}</dl>
    </li>
  })}</ul>
}

/** [{name, hex, role}] */
function Swatches({ data }: Props) {
  const [copied, setCopied] = useState('')
  return <ul>{rows(data).filter(item => /^#[0-9a-f]{6}$/i.test(str(item.hex))).map((item, i) => { const color = str(item.hex); return <li key={i}>
    <button type="button" style={{ background: color }} aria-label={`Copy ${color}`} onClick={() => void navigator.clipboard?.writeText(color).then(() => setCopied(color), () => {})} />
    <b>{str(item.name)}</b><code>{copied === color ? 'Copied' : color}</code>{str(item.role) && <span>{str(item.role)}</span>}</li> })}</ul>
}

/** [{src, caption}] */
function Gallery({ data, image }: Props) {
  return <ul tabIndex={0} aria-label="Images, scrolls sideways">{rows(data).filter(item => image(item.src)).map((item, i) => <li key={i}><figure><ZoomImage src={image(item.src)} alt={str(item.alt) || str(item.caption)} />{str(item.caption) && <figcaption>{str(item.caption)}</figcaption>}</figure></li>)}</ul>
}

/** [{id, title, text, status, tone}] */
function Road({ data }: Props) {
  return <ol>{rows(data).map((item, i) => <li key={i} data-tone={tone(item.tone)}><b className="road-id">{str(item.id)}</b><div><h4>{str(item.title)}</h4>{str(item.text) && <p>{str(item.text)}</p>}</div>{str(item.status) && <small>{str(item.status)}</small>}</li>)}</ol>
}

/** {text, cite} */
function Quote({ data }: Props) {
  const value = (data ?? {}) as Row
  return <blockquote><p>{str(value.text)}</p>{str(value.cite) && <cite>{str(value.cite)}</cite>}</blockquote>
}

/** {src, caption, note} */
function Hero({ data, image }: Props) {
  const value = (data ?? {}) as Row
  return image(value.src) ? <figure><ZoomImage src={image(value.src)} alt={str(value.alt) || str(value.caption)} /><figcaption><b>{str(value.caption)}</b>{str(value.note) && <span>{str(value.note)}</span>}</figcaption></figure> : null
}

const KINDS: Record<string, (props: Props) => React.ReactNode> = {
  hero: Hero, strip: Strip, cards: Cards, versus: Versus, flow: Flow, dials: Dials, swatches: Swatches, gallery: Gallery, road: Road, quote: Quote,
}
