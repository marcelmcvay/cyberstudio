import { useState, type RefObject } from 'react'
import type { WorkspaceEntity, WorkspaceView, WorkspaceNavigation } from '../types'
import { entityHash } from '../lib/route'
import { categoryIcon } from '../lib/categories'
import { contentUrl } from '../desktop/client'
import MakLogo from './MakLogo'
import MakText from './MakText'
import { reviewLabel, useReviewCount } from '../lib/reviewCounts'
import { matchesViewStep, viewStep } from '../lib/views'
import { entityStep, isMainStep } from '../lib/sections'
import './views.css'
import './sections.css'

/** One card in a review view. step -1 means it does not have the view's tab yet. */
export interface ViewRow {
  entity: WorkspaceEntity
  step: number
  fresh: boolean
}

interface SidebarProps {
  pinned: WorkspaceEntity[]
  grouped: Map<string, WorkspaceEntity[]>
  activeId: string | null
  activeStep: number
  entities: WorkspaceEntity[]
  navigation?: WorkspaceNavigation
  query: string
  onQuery: (q: string) => void
  searchRef: RefObject<HTMLInputElement | null>
  archivedCount: number
  showArchived: boolean
  onToggleArchived: () => void
  total: number
  offline: boolean
  lastSync: Date | null
  onCollapse: () => void
  views: WorkspaceView[]
  viewId: string | null
  onView: (id: string | null) => void
  viewCounts: Record<string, number>
  viewRows: Map<string, ViewRow[]> | null
  /** Cards a view or project link may open: search matches, minus hand-archived cards. */
  reachable: WorkspaceEntity[]
  onOpenRow: (entity: WorkspaceEntity) => void
  /** Cards flagged history, in their own collapsed group at the end of the list. */
  history: WorkspaceEntity[]
  /** Items in the Agent context index; the footer link shows when there are any. */
  agentCount: number
  onAgentIndex: () => void
}

const heroUrl = (e: WorkspaceEntity) => contentUrl(`/workspace/${e.folder}/${e.hero}`)

function Item({ entity, active, muted = false }: { entity: WorkspaceEntity; active: boolean; muted?: boolean }) {
  const inReview = useReviewCount(entity.id)
  return (
    <a
      href={entityHash(entity.id)}
      className={`sidebar-item${active ? ' active' : ''}${entity.pinned && !muted ? ' pinned' : ''}${muted ? ' section-muted' : ''}`}
      aria-current={active ? 'page' : undefined}
    >
      <span className="item-icon" aria-hidden="true">
        {entity.icon ? <img src={contentUrl(`/workspace/${entity.folder}/${entity.icon}`)} width="24" height="24" alt="" decoding="async" />
          : entity.hero ? <img className="item-hero" src={heroUrl(entity)} width="24" height="24" alt="" loading="lazy" decoding="async" />
          : categoryIcon(entity.category)}
      </span>
      <span className="item-text">{entity.title}</span>
      {inReview > 0 ? <span className="review-chip">{reviewLabel(inReview)}</span>
        : entity.status !== 'active' && <span className={`status-dot ${entity.status}`} title={entity.status} />}
    </a>
  )
}

function ViewItem({ row, active, onOpen }: { row: ViewRow; active: boolean; onOpen: (e: WorkspaceEntity) => void }) {
  const { entity, step, fresh } = row
  const missing = step < 0
  return (
    <a
      href={entityHash(entity.id, step)}
      className={`sidebar-item view-item${active ? ' active' : ''}${missing ? ' missing' : ''}${fresh ? ' fresh' : ''}`}
      aria-current={active ? 'page' : undefined}
      onClick={() => { if (!missing) onOpen(entity) }}
    >
      <span className="view-thumb" aria-hidden="true">
        {entity.hero ? <img src={heroUrl(entity)} alt="" loading="lazy" decoding="async" /> : categoryIcon(entity.category)}
      </span>
      <span className="item-text">
        <span className="view-title">{entity.title}</span>
        <small>{missing ? 'not yet' : `${entity.steps[step].name} · ${entity.updated ?? entity.created}`}</small>
      </span>
      {fresh && <span className="view-new">new</span>}
    </a>
  )
}

export default function Sidebar({
  pinned,
  grouped,
  activeId,
  activeStep,
  entities,
  navigation,
  query,
  onQuery,
  searchRef,
  archivedCount,
  showArchived,
  onToggleArchived,
  total,
  offline,
  lastSync,
  onCollapse,
  views,
  viewId,
  onView,
  viewCounts,
  viewRows,
  reachable,
  onOpenRow,
  history,
  agentCount,
  onAgentIndex,
}: SidebarProps) {
  const [historyOpen, setHistoryOpen] = useState(false)
  const searching = query.trim().length > 0
  // Search results always show; otherwise the group opens on request.
  const historyShown = historyOpen || searching
  // The home gallery tracks unfinished work too. The tray only offers cards
  // that can actually open the selected view.
  const menuRows = viewRows && new Map([...viewRows].flatMap(([category, rows]) => {
    const ready = rows.filter(row => row.step >= 0)
    return ready.length ? [[category, ready] as const] : []
  }))
  // Project links stay up when their card ages out of the default list.
  const available = new Set(menuRows
    ? [...menuRows.values()].flatMap(rows => rows.map(row => row.entity.id))
    : [...pinned, ...[...grouped.values()].flat(), ...reachable].map(e => e.id))
  const view = views.find(v => v.id === viewId)
  const navigationGroups = navigation?.groups.flatMap(group => {
    const links = group.links.flatMap(link => {
      const destination = entities.find(e => e.id === link.entity)
      if (!destination || destination.status === 'archived' || !available.has(destination.id)) return []
      const index = link.step === undefined
        ? view ? viewStep(destination, view) : entityStep(destination)
        : destination.steps.findIndex(s => s.name === link.step)
      // Links to history or agent pages stay in the registry; the menu skips them.
      if (index < 0 || !isMainStep(destination, destination.steps[index])) return []
      if (view && !matchesViewStep(destination.steps[index], view)) return []
      return [{ ...link, index }]
    })
    return links.length ? [{ ...group, links }] : []
  }) ?? []
  const empty = menuRows ? available.size === 0 : pinned.length === 0 && grouped.size === 0 && navigationGroups.length === 0 && history.length === 0

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <MakLogo size={54} animated={activeId !== 'my-dream-game'} />
        <div className="brand-text">
          <MakText height={26} animated={activeId !== 'my-dream-game'} />
          <span className="brand-sub">workspace</span>
        </div>
        <button
          className="sidebar-collapse"
          onClick={onCollapse}
          title="Hide menu ( [ )"
          aria-label="Hide menu"
        >
          ‹
        </button>
      </div>

      <div className="sidebar-search">
        <span className="search-icon" aria-hidden="true">
          {'⌕'}
        </span>
        <input
          ref={searchRef}
          value={query}
          onChange={ev => onQuery(ev.target.value)}
          onKeyDown={ev => {
            if (ev.key === 'Escape') {
              onQuery('')
              ev.currentTarget.blur()
            }
          }}
          placeholder="Search…  ( / )"
          aria-label="Search entities"
        />
        {query && (
          <button className="search-clear" onClick={() => onQuery('')} aria-label="Clear search">
            ×
          </button>
        )}
      </div>

      {views.length > 0 && (
        <div className="sidebar-views" role="group" aria-label="Menu view">
          <button className={viewId ? '' : 'on'} aria-pressed={!viewId} onClick={() => onView(null)}>
            All areas
          </button>
          {views.map(v => (
            <button key={v.id} className={viewId === v.id ? 'on' : ''} aria-pressed={viewId === v.id} onClick={() => onView(v.id)}>
              {v.label}
              <span className="sidebar-count">{viewCounts[v.id] ?? 0}</span>
            </button>
          ))}
        </div>
      )}

      <div className="sidebar-list">
        {navigation && navigationGroups.length > 0 && (
          <nav className="project-navigation" aria-label={navigation.label}>
            <h2 className="project-navigation-title">{navigation.label}</h2>
            {navigationGroups.map(group => (
              <div key={group.label}>
                <div className="sidebar-section"><span className="sidebar-label">{group.label}</span></div>
                {group.links.map(link => {
                  const active = activeId === link.entity && activeStep === link.index
                  return <a key={`${link.entity}/${link.step ?? ''}`} href={entityHash(link.entity, link.index)}
                    className={`sidebar-item project-navigation-link${active ? ' active' : ''}`}
                    aria-current={active ? 'page' : undefined}>{link.label}</a>
                })}
              </div>
            ))}
          </nav>
        )}
        <nav aria-label="Workspace cards">
        {menuRows && [...menuRows.entries()].map(([cat, rows]) => (
          <div key={cat}>
            <div className="sidebar-section">
              <span className="sidebar-label">{cat.replace(/-/g, ' ')}</span>
              <span className="sidebar-count">{rows.length}</span>
            </div>
            {rows.map(r => (
              <ViewItem key={r.entity.id} row={r} active={r.entity.id === activeId} onOpen={onOpenRow} />
            ))}
          </div>
        ))}

        {!viewRows && pinned.length > 0 && (
          <div>
            <div className="sidebar-section">
              <span className="sidebar-label">{'\u{1F4CC}'} pinned</span>
            </div>
            {pinned.map(e => (
              <Item key={e.id} entity={e} active={e.id === activeId} />
            ))}
          </div>
        )}

        {!viewRows && [...grouped.entries()].map(([cat, list]) => (
          <div key={cat}>
            <div className="sidebar-section">
              <span className="sidebar-label">{cat.replace(/-/g, ' ')}</span>
              <span className="sidebar-count">{list.length}</span>
            </div>
            {list.map(e => (
              <Item key={e.id} entity={e} active={e.id === activeId} />
            ))}
          </div>
        ))}

        {empty && <div className="sidebar-empty">
          <p>{query.trim() ? 'No matches' : 'No cards'}{view ? ` in ${view.label}` : ''}{query.trim() ? ` for “${query.trim()}”` : ''}.</p>
          {query.trim() && <button className="sidebar-archive-toggle" onClick={() => onQuery('')}>Clear search</button>}
          {view && <button className="sidebar-archive-toggle" onClick={() => onView(null)}>Show all areas</button>}
        </div>}

        {!viewRows && archivedCount > 0 && !query && (
          <button className="sidebar-archive-toggle" onClick={onToggleArchived}>
            {showArchived
              ? `▼ Hide archive (${archivedCount})`
              : `▶ Show archive (${archivedCount})`}
          </button>
        )}

        {!viewRows && history.length > 0 && (
          <div className="sidebar-history">
            {searching ? (
              // Search results follow the main ones under a History heading.
              <div className="sidebar-section sidebar-history-head">
                <span className="sidebar-label">History</span>
                <span className="sidebar-count">{history.length}</span>
              </div>
            ) : (
              <button
                type="button"
                className="sidebar-archive-toggle sidebar-history-toggle"
                aria-expanded={historyOpen}
                aria-controls="sidebar-history-list"
                onClick={() => setHistoryOpen(open => !open)}
              >
                {historyOpen ? '▼' : '▶'} History ({history.length})
              </button>
            )}
            {historyShown && (
              <div id="sidebar-history-list" role="group" aria-label="History">
                {history.map(e => (
                  <Item key={e.id} entity={e} active={e.id === activeId} muted />
                ))}
              </div>
            )}
          </div>
        )}
        </nav>
      </div>

      <footer className="sidebar-foot">
        <span className={`sync-dot${offline ? ' offline' : ''}`} />
        <span>
          {total} entities ·{' '}
          {offline
            ? 'offline'
            : lastSync
              ? `synced ${lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'syncing…'}
        </span>
        {agentCount > 0 && (
          <button type="button" className="agent-context-link" aria-haspopup="dialog" onClick={onAgentIndex}>
            Agent context ({agentCount})
          </button>
        )}
      </footer>
    </aside>
  )
}
