import { useEffect, useRef } from 'react'
import type { WorkspaceProcess } from '../types'
import { MAP_ROUTE, MILESTONE_LABEL, STATE_LABEL, TEAM_ROUTE, stageState, type StagePage } from '../lib/process'
import { isDesktop } from '../desktop/client'
import BrowserSettings from './BrowserSettings'
import './process.css'

/** The process as a line across the top: one station per stage, read for one milestone. */
export default function ProcessRail({ process, milestoneId, onMilestone, pages, activeStage, route, cardsOpen, onCards }: {
  process: WorkspaceProcess
  milestoneId: string
  onMilestone: (id: string) => void
  pages: StagePage[][]
  /** The stage the open page belongs to, or -1. */
  activeStage: number
  route: string | null
  cardsOpen: boolean
  onCards: () => void
}) {
  const milestone = process.milestones.find(m => m.id === milestoneId) ?? process.milestones[0]
  // On a narrow window the line scrolls; keep the open stage in view.
  const line = useRef<HTMLElement>(null)
  useEffect(() => {
    const here = line.current?.querySelector<HTMLElement>('[aria-current=step]')?.parentElement
    if (here && line.current) line.current.scrollLeft = here.offsetLeft - line.current.clientWidth / 2 + here.clientWidth / 2
  }, [activeStage])
  return <div className="process-rail">
    <label className="rail-milestone">
      <span className="rail-milestone-hint">Milestone</span>
      <select aria-label="Milestone" value={milestone.id} onChange={event => onMilestone(event.target.value)}>
        {process.milestones.map(m => <option key={m.id} value={m.id}>{m.id} · {m.title}{m.state === 'now' ? ' (now)' : ''}</option>)}
      </select>
    </label>
    <nav className="rail-line" ref={line} aria-label="Process">
      <ol>
        {process.stages.map((stage, index) => {
          const state = stageState(stage, milestone)
          const active = index === activeStage
          // A stage without pages still opens: the map says what it is waiting for.
          return <li key={stage.id} data-state={state}>
            <a href={pages[index][0]?.hash ?? `#/${MAP_ROUTE}/${index}`} className={active ? 'active' : ''} aria-current={active ? 'step' : undefined}
              title={stage.asks}>
              <i className="station" aria-hidden="true" />
              <span className="station-name">{stage.label}</span>
              <span className="station-state">{STATE_LABEL[state]}</span>
            </a>
          </li>
        })}
      </ol>
    </nav>
    <div className="rail-ends">
      <a href={`#/${MAP_ROUTE}`} className={route === MAP_ROUTE ? 'active' : ''} aria-current={route === MAP_ROUTE ? 'page' : undefined}>Map</a>
      <a href={`#/${TEAM_ROUTE}`} className={route === TEAM_ROUTE ? 'active' : ''} aria-current={route === TEAM_ROUTE ? 'page' : undefined}>Team</a>
      <button type="button" className={cardsOpen ? 'active' : ''} aria-current={cardsOpen ? 'page' : undefined} onClick={onCards}>Cards</button>
      {!isDesktop && <BrowserSettings />}
    </div>
    <span className="rail-spoken" role="status">{milestone.id} {milestone.title}: {MILESTONE_LABEL[milestone.state]}</span>
  </div>
}
