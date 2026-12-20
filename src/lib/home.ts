import type { WorkspaceEntity, WorkspaceState } from '../types'
import { entityHash } from './route'
import { entityStep } from './sections'

export interface HomeTarget {
  entity: WorkspaceEntity
  /** Tab index, resolved from the tab name so reordering cannot misdirect Home. */
  index: number
  hash: string
}

/** The registry's home card and tab, or null when it is unset or no longer resolves. */
export function homeTarget(workspace: WorkspaceState | null): HomeTarget | null {
  const home = workspace?.home
  if (!home || typeof home.entity !== 'string') return null
  const entity = workspace.entities.find(e => e.id === home.entity)
  if (!entity) return null
  const index = home.step === undefined ? entityStep(entity) : entity.steps.findIndex(s => s.name === home.step)
  return index < 0 ? null : { entity, index, hash: entityHash(entity.id, index) }
}

/** Asset IDs a scene manifest places: the folder after `assets/` in each model path, once each. */
export function placedAssets(manifest: unknown): string[] {
  const models = (manifest as { models?: { path?: unknown }[] } | null)?.models
  if (!Array.isArray(models)) return []
  const ids = models.flatMap(model => {
    const match = typeof model?.path === 'string' ? /(?:^|\/)assets\/([^/]+)\//.exec(model.path) : null
    return match ? [match[1]] : []
  })
  return [...new Set(ids)]
}

const COMPLETION = /\b(final|finished|complete|completed|done|approved)\b/i

/**
 * The status word on the landing. The record's word, except that a completion
 * claim is never shown while an asset the model places is unapproved.
 */
export function landingStatus(recordStatus: string | undefined, approved: number | null, total: number): string | undefined {
  const pending = approved === null || approved < total
  if (recordStatus) return COMPLETION.test(recordStatus) && pending ? 'in review' : recordStatus
  if (approved === null || total === 0) return undefined
  return pending ? 'in review' : 'all approved'
}

/** "2026-11-13" as "13 Nov 2026", read as a local date. */
export function shortDate(value: string | undefined): string | undefined {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (!match) return value || undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
