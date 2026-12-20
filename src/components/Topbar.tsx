import { useRef, useState, type KeyboardEvent } from 'react'
import type { WorkspaceEntity, WorkspaceSection } from '../types'
import { isDesktop } from '../desktop/client'
import type { StagePage } from '../lib/process'
import { entityStep, foldedTabs, isRowStep, shownSection } from '../lib/sections'
import BrowserSettings from './BrowserSettings'
import './sections.css'
import './home.css'

interface TopbarProps {
  entity: WorkspaceEntity | null
  stepIndex: number
  onStep: (id: string, index: number) => void
  onHome: () => void
  reportUrl: string | null
  /** Opens the Agent context index on one card's items. */
  onAgentIndex: (id: string) => void
  /** The registry's home page; null when the registry names none. */
  home?: { active: boolean; onGo: () => void } | null
  /** The process stage this page belongs to. Its pages replace the card's tabs. */
  stage?: { label: string; pages: StagePage[] } | null
  /** The process rail above already names the place, so no breadcrumb is needed. */
  hasProcess?: boolean
}

const SECTION_LABEL: Record<WorkspaceSection, string> = { history: 'History', agent: 'Agent context' }

/** Arrow keys move focus along the tabs; Enter or Space opens the focused one. */
function tabKeys(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
  const current = tabs.indexOf(document.activeElement as HTMLButtonElement)
  if (current < 0) return
  const next = event.key === 'ArrowRight' ? current + 1 : event.key === 'ArrowLeft' ? current - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null
  if (next === null) return
  event.preventDefault()
  tabs[(next + tabs.length) % tabs.length].focus()
}

export default function Topbar({ entity, stepIndex, onStep, onHome, reportUrl, onAgentIndex, home = null, stage = null, hasProcess = false }: TopbarProps) {
  // With a home page, the card grid is one destination among others: All cards.
  const gridLabel = home || hasProcess ? 'All cards' : 'Workspace'
  // The History list belongs to one card; opening another card closes it.
  const [historyFor, setHistoryFor] = useState<string | null>(null)
  const historyButton = useRef<HTMLButtonElement>(null)

  // Tabs keep their original index everywhere: ids, onStep and routes. History and
  // agent tabs leave the row for two muted items at its end.
  const row = entity ? entity.steps.flatMap((step, index) => isRowStep(entity, step) ? [{ index, step }] : []) : []
  const history = entity ? foldedTabs(entity, 'history') : []
  const agent = entity ? foldedTabs(entity, 'agent') : []
  const historyOpen = !!entity && history.length > 0 && historyFor === entity.id
  // Keyboard entry into the row: the open tab, or the first one while a folded tab is open.
  const focusable = row.some(tab => tab.index === stepIndex) ? stepIndex : row[0]?.index

  // A flagged page says where it is and offers a way back: a folded tab returns to
  // its card's main tabs, a flagged card to the Workspace.
  const section = entity ? shownSection(entity, entity.steps[stepIndex]) : undefined
  const backStep = entity && section && section !== entity.section ? entityStep(entity) : -1
  const backToCard = entity && backStep >= 0 && backStep !== stepIndex && isRowStep(entity, entity.steps[backStep])

  return (
    <div className="topbar" tabIndex={-1}>
      {!(hasProcess && stage && !section) && <nav className="breadcrumb" aria-label="Breadcrumb">
        {home && (
          <button
            type="button"
            className={`crumb-home${home.active ? ' active' : ''}`}
            aria-current={home.active ? 'page' : undefined}
            title="Home"
            onClick={home.onGo}
          >
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M2 7.5 8 2l6 5.5V14H9.8v-4H6.2v4H2z" fill="currentColor" /></svg>
            Home
          </button>
        )}
        {!hasProcess && <button className="crumb-link" onClick={onHome}>
          {gridLabel}
        </button>}
        {entity && (
          <>
            {!hasProcess && <span className="crumb-sep">/</span>}
            <span className="crumb-current">{stage ? stage.label : entity.title}</span>
          </>
        )}
        {entity && section && (
          <span className="section-marker" data-section={section}>
            <span className="section-marker-label">{SECTION_LABEL[section]}</span>
            {backToCard
              ? <button type="button" className="section-back" onClick={() => onStep(entity.id, backStep)}>← Back to {entity.steps[backStep].name}</button>
              : <button type="button" className="section-back" onClick={onHome}>← Back to {gridLabel}</button>}
          </span>
        )}
        {!isDesktop && !hasProcess && <BrowserSettings />}
      </nav>}

      {entity && (
        <div className="topbar-right">
          {stage && (
            <nav className="step-tabs stage-pages" aria-label={`${stage.label} pages`}>
              {stage.pages.map(page => {
                const active = page.entity.id === entity.id && page.index === stepIndex
                return <a key={page.hash} href={page.hash} className={`step-tab${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>{page.label}</a>
              })}
            </nav>
          )}
          {!stage && entity.steps.length > 0 && (
            <div className="step-row">
              {row.length > 0 && (
                <div className="step-tabs" role="tablist" aria-label="Card tabs" onKeyDown={tabKeys}>
                  {row.map(({ index: i, step: s }) => (
                    <button
                      key={i}
                      role="tab"
                      id={`step-tab-${i}`}
                      aria-controls="step-panel"
                      tabIndex={i === focusable ? 0 : -1}
                      aria-selected={i === stepIndex}
                      className={`step-tab${i === stepIndex ? ' active' : ''}`}
                      onClick={() => onStep(entity.id, i)}
                      title={s.name}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
              {history.length > 0 && (
                <button
                  ref={historyButton}
                  type="button"
                  className={`step-more${history.some(tab => tab.index === stepIndex) ? ' current' : ''}`}
                  data-section="history"
                  aria-expanded={historyOpen}
                  aria-controls="history-tabs"
                  title="Earlier versions, records and provenance"
                  onClick={() => setHistoryFor(historyOpen ? null : entity.id)}
                >
                  History ({history.length})
                </button>
              )}
              {agent.length > 0 && (
                <button
                  type="button"
                  className={`step-more${agent.some(tab => tab.index === stepIndex) ? ' current' : ''}`}
                  data-section="agent"
                  aria-haspopup="dialog"
                  title="Pages written for agents"
                  onClick={() => onAgentIndex(entity.id)}
                >
                  Agent ({agent.length})
                </button>
              )}
              {historyOpen && (
                <div
                  id="history-tabs"
                  className="step-more-list"
                  role="group"
                  aria-label="History tabs"
                  onKeyDown={event => {
                    if (event.key !== 'Escape') return
                    setHistoryFor(null)
                    historyButton.current?.focus()
                  }}
                >
                  {history.map(({ index, step }) => (
                    <button
                      key={index}
                      type="button"
                      className={`step-more-item${index === stepIndex ? ' active' : ''}`}
                      aria-current={index === stepIndex ? 'page' : undefined}
                      onClick={() => { setHistoryFor(null); onStep(entity.id, index) }}
                    >
                      {step.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {reportUrl && (
            <a
              className="open-ext"
              href={reportUrl}
              target="_blank"
              rel="noreferrer"
              title="Open report in a new tab"
            >
              ↗
            </a>
          )}
        </div>
      )}
    </div>
  )
}
