import type { ProcessMilestone, ProcessStage, StageState, WorkspaceEntity, WorkspaceProcess, WorkspaceState } from '../types'
import { entityHash } from './route'
import { entityStep } from './sections'

/** Routes that are not cards. The tilde keeps them clear of every card ID. */
export const MAP_ROUTE = '~map'
export const TEAM_ROUTE = '~team'

export interface StagePage { label: string; entity: WorkspaceEntity; index: number; hash: string }

const list = (value: unknown) => Array.isArray(value)

/** The registry's process, or null when it is missing or too incomplete to draw. */
export function processOf(workspace: WorkspaceState | null): WorkspaceProcess | null {
  const value = workspace?.process
  return value && list(value.stages) && value.stages.length > 0 && list(value.milestones) && value.milestones.length > 0 ? value : null
}

/** A stage's pages that resolve today. Renamed or removed ones drop out. */
export function stagePages(stage: ProcessStage, entities: WorkspaceEntity[]): StagePage[] {
  return (stage.pages ?? []).flatMap(page => resolvePage(page, entities) ?? [])
}

function resolvePage(page: { label?: string; entity?: string; step?: string }, entities: WorkspaceEntity[]): StagePage | null {
  const entity = entities.find(e => e.id === page.entity)
  if (!entity) return null
  const index = page.step === undefined ? entityStep(entity) : entity.steps.findIndex(s => s.name === page.step)
  return index < 0 ? null : { label: page.label ?? entity.steps[index].name, entity, index, hash: entityHash(entity.id, index) }
}

export interface Need { text: string; stage: string; hash: string }

/** What waits on a person in this milestone. A need without a page opens its stage on the map. */
export function needsOf(process: WorkspaceProcess, milestone: ProcessMilestone, entities: WorkspaceEntity[]): Need[] {
  return process.stages.flatMap((stage, index) => stageState(stage, milestone) !== 'waiting' ? [] :
    (stage.needs ?? []).map(need => ({ text: need.text, stage: stage.label, hash: resolvePage(need, entities)?.hash ?? `#/${MAP_ROUTE}/${index}` })))
}

export const currentMilestone = (process: WorkspaceProcess): ProcessMilestone =>
  process.milestones.find(m => m.state === 'now') ?? process.milestones.find(m => m.state === 'next') ?? process.milestones[process.milestones.length - 1]

const over = (milestone: ProcessMilestone) => milestone.state === 'done' || milestone.state === 'closed'

export const stageState = (stage: ProcessStage, milestone: ProcessMilestone): StageState =>
  stage.state?.[milestone.id] ?? (over(milestone) ? 'skipped' : 'later')

export const STATE_LABEL: Record<StageState, string> = {
  done: 'Done', now: 'In progress', waiting: 'Needs you', next: 'Up next', later: 'Later', parked: 'Left unfinished', skipped: 'Not in this one',
}
export const MILESTONE_LABEL: Record<ProcessMilestone['state'], string> = {
  done: 'Done', closed: 'Closed unfinished', now: 'Now', next: 'Next', later: 'Later',
}
