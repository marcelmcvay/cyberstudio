import { useEffect, useRef } from 'react'
import type { WorkspaceProcess } from '../types'
import { MILESTONE_LABEL, STATE_LABEL, TEAM_ROUTE, stageState, type Need, type StagePage } from '../lib/process'
import './process.css'

const web = (link?: string) => link && /^https:\/\//.test(link) ? link : undefined

/** The whole process on one page: every milestone as a run along the same line. */
export default function ProcessMap({ process, milestoneId, onMilestone, pages, needs, focus }: {
  process: WorkspaceProcess
  milestoneId: string
  onMilestone: (id: string) => void
  pages: StagePage[][]
  needs: Need[]
  /** A stage to bring into view, or -1. */
  focus: number
}) {
  const milestone = process.milestones.find(m => m.id === milestoneId) ?? process.milestones[0]
  const target = useRef<HTMLElement>(null)
  useEffect(() => { if (focus >= 0) target.current?.scrollIntoView({ block: 'center' }) }, [focus])
  return <div className="process-map">
    <header className="map-head">
      <div>
        <h1>{process.title}</h1>
        {process.tagline && <p className="map-tagline">{process.tagline}</p>}
        {process.intro && <p className="map-intro">{process.intro}</p>}
      </div>
      {needs.length > 0 && <section className="map-needs" aria-labelledby="map-needs">
        <h2 id="map-needs">Needs you</h2>
        <ul>{needs.map(need => <li key={need.hash + need.text}><a href={need.hash}>{need.text}</a><small>{need.stage}</small></li>)}</ul>
      </section>}
    </header>

    <div className="map-scroll" role="region" aria-label="Milestones by stage" tabIndex={0}>
      <table className="map-grid">
        <thead><tr><th scope="col"><span className="rail-spoken">Milestone</span></th>{process.stages.map(stage => <th key={stage.id} scope="col">{stage.label}</th>)}</tr></thead>
        <tbody>{process.milestones.map(m => <tr key={m.id} data-milestone={m.state} className={m.id === milestone.id ? 'selected' : ''}>
          <th scope="row"><button type="button" aria-pressed={m.id === milestone.id} onClick={() => onMilestone(m.id)}><b>{m.id}</b><span>{m.title}<small>{MILESTONE_LABEL[m.state]}</small></span></button></th>
          {process.stages.map(stage => { const state = stageState(stage, m); return <td key={stage.id} data-state={state}><i className="station" title={`${m.id} ${stage.label}: ${STATE_LABEL[state]}`} /><span className="rail-spoken">{STATE_LABEL[state]}</span></td> })}
        </tr>)}</tbody>
      </table>
      <ul className="map-key" aria-label="Key">{(['done', 'now', 'waiting', 'next', 'later', 'parked', 'skipped'] as const).map(state => <li key={state} data-state={state}><i className="station" aria-hidden="true" />{STATE_LABEL[state]}</li>)}</ul>
    </div>

    <section className="map-lap" aria-labelledby="map-lap">
      <div className="map-lap-head">
        <h2 id="map-lap">{milestone.id} · {milestone.title}</h2>
        {milestone.goal && <p><b>Done when:</b> {milestone.goal}</p>}
        {web(milestone.link) && <a href={milestone.link} target="_blank" rel="noreferrer">Open what it left behind</a>}
      </div>
      <ol className="map-stages">
        {process.stages.map((stage, index) => {
          const state = stageState(stage, milestone)
          const crew = [...(stage.people ?? []), ...(stage.crew ?? []).map(name => name.replace(/-/g, ' '))]
          return <li key={stage.id} id={`map-${stage.id}`} data-state={state} className={focus === index ? 'focus' : ''} ref={node => { if (focus === index) target.current = node }}>
            <div className="map-stage-head"><i className="station" aria-hidden="true" /><h3>{stage.label}</h3><span>{STATE_LABEL[state]}</span></div>
            {stage.asks && <p className="map-asks">{stage.asks}</p>}
            {milestone.state === 'now' && stage.note && <p className="map-note">{stage.note}</p>}
            {pages[index].length > 0 ? <ul className="map-pages">{pages[index].map(page => <li key={page.hash}><a href={page.hash}>{page.label}</a></li>)}</ul> : <p className="map-empty">No pages yet.</p>}
            <p className="map-crew"><a href={`#/${TEAM_ROUTE}`}>{crew.length ? crew.join(', ') : 'Nobody yet'}</a></p>
          </li>
        })}
      </ol>
      {process.loop && <p className="map-loop"><span aria-hidden="true">↺</span> {process.loop}</p>}
    </section>
  </div>
}
