import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { WorkspaceEntity } from './types'
import { useWorkspace, archiveCutoff } from './lib/workspace'
import { parseHash, entityHash, type Route } from './lib/route'
import { viewStep, signature, loadSeen, saveSeen } from './lib/views'
import { agentGroups, agentItemCount, entityStep, isRowStep } from './lib/sections'
import { homeTarget } from './lib/home'
import { MAP_ROUTE, TEAM_ROUTE, currentMilestone, needsOf, processOf, stagePages } from './lib/process'
import { publishLook } from './lib/workspace-theme'
import type { ViewRow } from './components/Sidebar'
import MakLogo from './components/MakLogo'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import Readout from './components/Readout'
import HomeGrid from './components/HomeGrid'
import ReportBoundary from './components/ReportBoundary'
import AgentContextIndex from './components/AgentContextIndex'
import HomeLabel from './components/HomeLabel'
import ProcessRail from './components/ProcessRail'
import ProcessMap from './components/ProcessMap'
import TeamView from './components/TeamView'
import { contentUrl, freshWorkspaceWindow, isDesktop } from './desktop/client'

const Compare3D = lazy(() => import('./components/Compare3D'))
const Scene3D = lazy(() => import('./components/Scene3D'))
const ReportViewer = lazy(() => import('./components/ReportViewer'))

// Freshly-touched work always burns at the top: sort by `updated` (falls back
// to `created`), regardless of status — a report Mak just edited must not sink
// under long-lived "active" entities. Status only breaks ties.
const lastTouched = (e: WorkspaceEntity) => e.updated ?? e.created
const statusRank = (e: WorkspaceEntity) => (e.status === 'active' ? 0 : 1)
const byFreshness = (a: WorkspaceEntity, b: WorkspaceEntity) =>
  lastTouched(b).localeCompare(lastTouched(a)) || statusRank(a) - statusRank(b)

export default function App() {
  const { workspace, offline, lastSync } = useWorkspace()
  const [route, setRoute] = useState<Route>(parseHash)
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  // Review views and project quick links keep the menu available between cards.
  const [viewId, setViewId] = useState<string | null>(() => localStorage.getItem('mak.view'))
  const viewRef = useRef(viewId)
  const [collapsed, setCollapsed] = useState(
    () => (isDesktop && !localStorage.getItem('mak.view')) || localStorage.getItem('mak.sidebarCollapsed') === '1',
  )
  const projectMenu = useRef<string | null>(null)
  const navigation = workspace?.navigation
  const hasNavigation = useRef(false)
  const [, setSeenTick] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  // The Agent context index: closed, open on everything (null) or on one card.
  const [agentIndex, setAgentIndex] = useState<{ card: string | null } | null>(null)

  useEffect(() => {
    const key = projectMenu.current ? `mak.sidebarCollapsed:${projectMenu.current}` : 'mak.sidebarCollapsed'
    localStorage.setItem(key, collapsed ? '1' : '0')
  }, [collapsed])

  useEffect(() => {
    hasNavigation.current = !!navigation
    if (!navigation || projectMenu.current === navigation.id) return
    projectMenu.current = navigation.id
    const preference = localStorage.getItem(`mak.sidebarCollapsed:${navigation.id}`)
    // First visit opens the project menu on a wide screen. Explicit hides persist.
    setCollapsed(preference ? preference === '1' : window.innerWidth < 1000)
  }, [navigation])

  const chooseView = useCallback((id: string | null) => {
    viewRef.current = id
    setViewId(id)
    if (id) localStorage.setItem('mak.view', id)
    else localStorage.removeItem('mak.view')
  }, [])

  const entities = workspace?.entities ?? []
  const look = workspace?.look
  useEffect(() => { if (workspace) publishLook(look) }, [workspace, look])

  // The process map: which milestone is being read, and which stage the open page is in.
  const process = processOf(workspace)
  const [milestoneId, setMilestoneId] = useState<string | null>(null)
  const milestone = process && (process.milestones.find(m => m.id === milestoneId) ?? currentMilestone(process))
  const pagesByStage = process ? process.stages.map(stage => stagePages(stage, entities)) : []
  const entity = entities.find(e => e.id === route.id) ?? null
  const views = workspace?.views ?? []
  const view = views.find(v => v.id === viewId) ?? null

  const markSeen = useCallback((e: WorkspaceEntity) => {
    const id = viewRef.current
    if (!id) return
    const seen = loadSeen(id) ?? new Set<string>()
    seen.add(signature(e))
    saveSeen(id, seen)
    setSeenTick(t => t + 1)
  }, [])

  // A direct route opens any tab, flagged or not; the default stays on the card's own row.
  const stepIndex = entity ? entityStep(entity, route.step) : -1
  const step = entity?.steps[stepIndex]
  const activeStage = !entity ? -1 : pagesByStage.findIndex(pages => pages.some(page => page.entity.id === entity.id && page.index === stepIndex))
  const onMap = !!process && route.id === MAP_ROUTE
  const onTeam = route.id === TEAM_ROUTE
  const reportUrl = entity && step ? contentUrl(`/workspace/${entity.folder}/${step.path}`) : null

  // Hash → state: entity links navigate natively; this also covers back/forward.
  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash())
      if (isDesktop && !viewRef.current && (!hasNavigation.current || window.innerWidth < 1000)) setCollapsed(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Reports run in a frame (sandboxed on desktop), so their "#/card/tab" links
  // arrive from report.js as a message instead of a navigation.
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const frames = [...document.querySelectorAll('iframe')].map(f => f.contentWindow)
      if (!ev.source || !frames.includes(ev.source as Window)) return
      const hash = ev.data?.type === 'mrmak:open' ? ev.data.hash : null
      if (typeof hash === 'string' && /^#\/~?[\w.-]+(\/\d+)?$/.test(hash)) window.location.hash = hash
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  // "/" focuses search; "[" toggles the sidebar (handy for a clean screen recording).
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null
      const typing =
        t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      if (typing) return
      if (ev.key === '/') {
        ev.preventDefault()
        searchRef.current?.focus()
      } else if (ev.key === '[') {
        ev.preventDefault()
        setCollapsed(v => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.title = entity ? `CyberStudio — ${entity.title}` : 'CyberStudio — Workspace'
  }, [entity])

  // A clicked card or crumb unmounts, which leaves the next Tab starting in the
  // content. Restart keyboard order at the top bar so tabs come before content.
  const shownId = useRef(route.id)
  useEffect(() => {
    if (shownId.current === route.id) return
    shownId.current = route.id
    const active = document.activeElement
    if (!active || active === document.body) document.querySelector<HTMLElement>('.topbar')?.focus({ preventScroll: true })
  }, [route.id])

  const goHome = useCallback(() => {
    history.pushState(null, '', window.location.pathname + window.location.search)
    setRoute({ id: null, step: -1 })
  }, [])

  const selectStep = useCallback((id: string, index: number) => {
    history.replaceState(null, '', entityHash(id, index))
    setRoute({ id, step: index })
  }, [])

  // Home: the registry's start page. A fresh window opens there, ahead of the route an
  // agent showed last; reloads and explicit links keep their own route.
  const home = homeTarget(workspace)
  const homeHash = home?.hash ?? (process ? `#/${MAP_ROUTE}` : null)
  const launching = useRef(isDesktop ? freshWorkspaceWindow : !window.location.hash)
  useEffect(() => {
    if (!workspace || offline || !launching.current) return
    launching.current = false
    if (!homeHash || window.location.hash === homeHash) return
    history.replaceState(null, '', window.location.pathname + window.location.search + homeHash)
    // Lets the route state, and the desktop's saved route, follow.
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }, [workspace, offline, homeHash])
  const goLanding = useCallback(() => {
    if (homeHash) window.location.hash = homeHash
  }, [homeHash])

  if (!workspace) {
    return (
      <div className="boot">
        <MakLogo size={76} />
      </div>
    )
  }

  const q = query.trim().toLowerCase()
  const searching = q.length > 0
  const cutoff = archiveCutoff()
  // An explicit `archived` status always wins, so a card can be put away by hand
  // while it is still inside the 7-day window. Otherwise it is the date rule,
  // which `pinned` overrides in the other direction.
  const isArchived = (e: WorkspaceEntity) =>
    e.status === 'archived' || (!e.pinned && !e.sample && lastTouched(e) < cutoff)
  const matchesQuery = (e: WorkspaceEntity) =>
    !searching ||
    [e.title, e.description, e.category, e.id].some(s => s && s.toLowerCase().includes(q))

  // History and agent cards leave the main lists. History has its own group,
  // and search lists it after the main results; agent cards only the index lists.
  const mainEntities = entities.filter(e => !e.section)
  // Search digs through everything, archive included; otherwise the
  // archive stays hidden behind the toggle.
  const visible = mainEntities.filter(
    e => matchesQuery(e) && (searching || showArchived || !isArchived(e)),
  )
  const archivedCount = mainEntities.filter(isArchived).length
  // History is old by nature, so the 7-day rule does not fold it; only a hand archive does.
  const historyCards = entities
    .filter(e => e.section === 'history' && matchesQuery(e) && (searching || showArchived || e.status !== 'archived'))
    .sort(byFreshness)
  const agentIndexGroups = agentGroups(entities)
  const onLanding = !!home && !!entity && entity.id === home.entity.id && stepIndex === home.index

  const pinned = visible.filter(e => e.pinned).sort(byFreshness)
  const rest = visible.filter(e => !e.pinned).sort(byFreshness)
  // Category grouping is for the short working set only. With the archive open or a
  // search running the list is long and the useful order is purely "what did I touch
  // last", so buckets are dropped and everything stays in one date-sorted run.
  const flat = showArchived || searching
  const grouped = new Map<string, WorkspaceEntity[]>()
  for (const e of rest) {
    const cat = flat ? 'by date' : e.category || 'other'
    if (!grouped.has(cat)) grouped.set(cat, [])
    grouped.get(cat)!.push(e)
  }

  // Review view: the cards with the view's tab, plus every card in a category
  // that takes part in any view and does not have it yet, so the list fills in.
  // First visit to a view: everything already there counts as seen. Writing
  // that once is idempotent, so doing it while rendering is safe.
  let seen = view ? loadSeen(view.id) : null
  if (view && !seen) {
    seen = new Set(entities.filter(e => viewStep(e, view) >= 0).map(signature))
    saveSeen(view.id, seen)
  }
  // Views and project links reach the whole project. The 7-day rule only folds the
  // default card list; a card leaves a view only when it is archived by hand.
  const reachable = entities.filter(e => matchesQuery(e) && e.status !== 'archived')
  const viewCounts: Record<string, number> = {}
  for (const v of views) viewCounts[v.id] = reachable.filter(e => viewStep(e, v) >= 0).length
  let viewRows: Map<string, ViewRow[]> | null = null
  if (view) {
    // Flagged cards join a view only through a tab it accepts, which can only be For review.
    const pool = reachable.filter(e => !e.section || viewStep(e, view) >= 0).sort(byFreshness)
    const cats = new Set(pool.filter(e => views.some(v => viewStep(e, v) >= 0)).map(e => e.category || 'other'))
    viewRows = new Map()
    for (const e of pool) {
      const cat = e.category || 'other'
      if (!cats.has(cat)) continue
      const step = viewStep(e, view)
      if (!viewRows.has(cat)) viewRows.set(cat, [])
      viewRows.get(cat)!.push({ entity: e, step, fresh: step >= 0 && !!seen && !seen.has(signature(e)) })
    }
    for (const rows of viewRows.values()) rows.sort((a, b) => Number(b.step >= 0) - Number(a.step >= 0))
    // Categories with something to review lead; the rest keep their order below.
    const ready = (rows: ViewRow[]) => rows.some(r => r.step >= 0)
    viewRows = new Map([...viewRows].sort(([, a], [, b]) => Number(ready(b)) - Number(ready(a))))
  }

  return (
    <div className={`app-layout${collapsed ? ' sidebar-collapsed' : ''}${navigation ? ' has-project-nav' : ''}${process ? ' has-process' : ''}`} data-entity={route.id}>
      <Sidebar
        pinned={pinned}
        grouped={grouped}
        activeId={route.id}
        activeStep={stepIndex}
        entities={entities}
        navigation={navigation}
        query={query}
        onQuery={setQuery}
        searchRef={searchRef}
        archivedCount={archivedCount}
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived(v => !v)}
        total={entities.length}
        offline={offline}
        lastSync={lastSync}
        onCollapse={() => setCollapsed(true)}
        views={views}
        viewId={view?.id ?? null}
        onView={chooseView}
        viewCounts={viewCounts}
        viewRows={viewRows}
        reachable={reachable}
        onOpenRow={markSeen}
        history={historyCards}
        agentCount={agentItemCount(agentIndexGroups)}
        onAgentIndex={() => setAgentIndex({ card: null })}
      />

      <button
        className="sidebar-reopen"
        onClick={() => setCollapsed(false)}
        title="Show menu — press the eye ( [ )"
        aria-label="Show menu"
      >
        <MakLogo size={38} animated={route.id !== 'my-dream-game'} />
      </button>

      <main className="main">
        {process && milestone && (
          <ProcessRail process={process} milestoneId={milestone.id} onMilestone={setMilestoneId} pages={pagesByStage} activeStage={activeStage} route={route.id} cardsOpen={!entity && !onMap && !onTeam} onCards={goHome} />
        )}
        {/* With a process the rail is the navigation: one slim row holds the page's tabs and the readout. */}
        <div className={process ? 'stage-bar' : 'header-rows'}>
        {(!process || entity) && <Topbar
          entity={entity}
          stepIndex={stepIndex}
          onStep={selectStep}
          onHome={goHome}
          // A 3D step's "report" is a JSON manifest — opening it raw in a
          // tab helps nobody, so the external link is hidden for those.
          reportUrl={step?.viewer ? null : reportUrl}
          onAgentIndex={card => setAgentIndex({ card })}
          home={home && !process ? { active: onLanding, onGo: goLanding } : null}
          hasProcess={!!process}
          stage={process && activeStage >= 0 ? { label: process.stages[activeStage].label, pages: pagesByStage[activeStage] } : null}
        />}
        {!process && onLanding && home && step && workspace.home && (
          <HomeLabel key={home.hash} home={workspace.home} entity={home.entity} stepPath={step.path} />
        )}
        <Readout />
        </div>

        <div
          className="content"
          {...(entity && step && { id: 'step-panel', role: 'tabpanel', ...(activeStage < 0 && isRowStep(entity, step) ? { 'aria-labelledby': `step-tab-${stepIndex}` } : { 'aria-label': step.name }) })}
        >
          <ReportBoundary key={reportUrl || (onMap || onTeam ? route.id : 'home')} onHome={goHome}>
          {onMap && process && milestone ? (
            <ProcessMap process={process} milestoneId={milestone.id} onMilestone={setMilestoneId} pages={pagesByStage} needs={needsOf(process, milestone, entities)} focus={route.step} />
          ) : onTeam ? (
            <TeamView process={process} />
          ) : entity && reportUrl && step?.viewer === 'compare3d' ? (
            <Suspense fallback={<div className="boot"><MakLogo size={56} animated={false} /></div>}><Compare3D
              key={reportUrl}
              manifestUrl={reportUrl}
              baseUrl={reportUrl.slice(0, reportUrl.lastIndexOf('/'))}
            /></Suspense>
          ) : entity && reportUrl && step?.viewer === 'scene3d' ? (
            <Suspense fallback={<div className="boot"><MakLogo size={56} animated={false} /></div>}><Scene3D key={reportUrl} manifestUrl={reportUrl} /></Suspense>
          ) : entity && reportUrl ? (
            <Suspense fallback={<div className="boot"><MakLogo size={56} animated={false} /></div>}><ReportViewer key={reportUrl} url={reportUrl} title={step?.name ?? entity.title} relativePath={`workspace/${entity.folder}/${step?.path}`} /></Suspense>
          ) : (
            <HomeGrid
              entities={mainEntities}
              pinned={pinned}
              grouped={grouped}
              history={searching ? historyCards : []}
              offline={offline}
              searching={searching}
              query={query}
              viewRows={viewRows}
              viewLabel={view?.label}
              onOpenRow={markSeen}
            />
          )}
          </ReportBoundary>
        </div>
      </main>

      {agentIndex && (
        <AgentContextIndex
          groups={agentIndexGroups}
          cardId={agentIndex.card}
          onCard={card => setAgentIndex({ card })}
          onClose={() => setAgentIndex(null)}
        />
      )}
    </div>
  )
}
