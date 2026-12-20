import { useEffect, useState } from 'react'
import type { CurrentModelRecord, WorkspaceEntity, WorkspaceHome } from '../types'
import { contentUrl } from '../desktop/client'
import { landingStatus, placedAssets, shortDate } from '../lib/home'
import { useAssetStatuses } from '../lib/reviewCounts'
import './home.css'

interface Loaded<T> { url: string; value: T }

async function readJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

/**
 * The landing's title and status line, shown on the home tab. The status comes
 * from the current-model record; the approved count is read live from the asset
 * sidecars of everything the home scene places.
 */
export default function HomeLabel({ home, entity, stepPath }: { home: WorkspaceHome; entity: WorkspaceEntity; stepPath: string }) {
  const [tick, setTick] = useState(0)
  const [placed, setPlaced] = useState<Loaded<string[]> | null>(null)
  const [record, setRecord] = useState<Loaded<CurrentModelRecord | null> | null>(null)
  const statuses = useAssetStatuses()

  // Agents rewrite the record and sidecars while the page is open; follow them.
  useEffect(() => {
    const refresh = () => setTick(t => t + 1)
    window.addEventListener('mrmak-workspace-changed', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('mrmak-workspace-changed', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const manifestUrl = /\.json$/i.test(stepPath) ? contentUrl(`/workspace/${entity.folder}/${stepPath}`) : null
  const recordUrl = home.record ? contentUrl(`/workspace/${home.record}`) : null
  useEffect(() => {
    let cancelled = false
    if (manifestUrl) readJson(manifestUrl).then(
      manifest => { if (!cancelled) setPlaced({ url: manifestUrl, value: placedAssets(manifest) }) },
      () => { if (!cancelled) setPlaced({ url: manifestUrl, value: [] }) },
    )
    if (recordUrl) readJson(recordUrl).then(
      value => { if (!cancelled) setRecord({ url: recordUrl, value: value && typeof value === 'object' ? value as CurrentModelRecord : null }) },
      () => { if (!cancelled) setRecord({ url: recordUrl, value: null }) },
    )
    return () => { cancelled = true }
  }, [manifestUrl, recordUrl, tick])

  const ids = placed && placed.url === manifestUrl ? placed.value : []
  const current = record && record.url === recordUrl ? record.value : null
  const total = ids.length
  const approved = statuses && total > 0 ? ids.filter(id => statuses[id] === 'approved').length : null
  const status = landingStatus(typeof current?.status === 'string' ? current.status : undefined, approved, total)
  const captured = shortDate(typeof current?.captured === 'string' ? current.captured : undefined)
  const line = [
    home.label || 'Current working model',
    status,
    approved !== null ? `${approved} of ${total} approved` : null,
    captured ? `captured ${captured}` : null,
  ].filter(Boolean).join(' · ')
  const provenance = current ? [
    typeof current.manifest === 'string' && `Manifest ${current.manifest}`,
    typeof current.manifestSha256 === 'string' && `sha256 ${current.manifestSha256.slice(0, 12)}…`,
    typeof current.commit === 'string' && `commit ${current.commit}${current.dirty ? ' with uncommitted changes' : ''}`,
  ].filter(Boolean).join(' · ') : ''

  return (
    <section className="home-label" aria-label="Home">
      <h1 className="home-label-title">{home.title || entity.title}</h1>
      <p className="home-label-status" title={provenance || undefined}>{line}</p>
    </section>
  )
}
