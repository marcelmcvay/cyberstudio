import type { WorkspaceEntity, WorkspaceSection, WorkspaceStep } from '../types'
import { resolveStep } from './route'

// Sections keep history and agent pages out of the main navigation without
// moving a file or shifting a tab index. See WorkspaceSection in types.ts.

/** The tab that holds work waiting for a decision. It is never hidden. */
export const REVIEW_STEP = 'For review'
export const isReviewStep = (step: WorkspaceStep) => step.name === REVIEW_STEP

/** Where a tab belongs: its own section, else its card's. Undefined is main; For review is always main. */
export function stepSection(entity: WorkspaceEntity, step: WorkspaceStep): WorkspaceSection | undefined {
  return isReviewStep(step) ? undefined : step.section ?? entity.section
}

/** A tab that main navigation may list or open by default: views, menu links, card defaults. */
export const isMainStep = (entity: WorkspaceEntity, step: WorkspaceStep) => stepSection(entity, step) === undefined

/** A tab in the card's own tab row: For review, or a tab in the same section as its card. */
export const isRowStep = (entity: WorkspaceEntity, step: WorkspaceStep) =>
  isReviewStep(step) || stepSection(entity, step) === entity.section

export interface SectionTab {
  /** Original position; routes and onStep use it unchanged. */
  index: number
  step: WorkspaceStep
}

/** Tabs that leave the card's tab row for one of its section items, in original order. */
export function foldedTabs(entity: WorkspaceEntity, section: WorkspaceSection): SectionTab[] {
  return entity.steps.flatMap((step, index) =>
    !isRowStep(entity, step) && stepSection(entity, step) === section ? [{ index, step }] : [])
}

/** The tab a link without a valid one opens: defaultStep, else the last tab, both kept to the card's own row when it has one. */
export function entityStep(entity: WorkspaceEntity, requested = -1): number {
  return resolveStep(entity.steps.length, requested, entity.defaultStep, index => isRowStep(entity, entity.steps[index]))
}

/** The section the reader is in, for the top bar marker. For review takes its card's. */
export function shownSection(entity: WorkspaceEntity, step?: WorkspaceStep): WorkspaceSection | undefined {
  return step && !isReviewStep(step) ? step.section ?? entity.section : entity.section
}

export interface AgentGroup {
  entity: WorkspaceEntity
  /** The whole card is agent context; it counts as one item. */
  whole: boolean
  tabs: SectionTab[]
}

/** The Agent context index: agent cards, and agent tabs on other cards, in registry order. */
export function agentGroups(entities: WorkspaceEntity[]): AgentGroup[] {
  return entities.flatMap(entity => {
    const whole = entity.section === 'agent'
    const tabs = whole
      ? entity.steps.flatMap((step, index) => !isReviewStep(step) && isRowStep(entity, step) ? [{ index, step }] : [])
      : foldedTabs(entity, 'agent')
    return whole || tabs.length > 0 ? [{ entity, whole, tabs }] : []
  })
}

export const agentItemCount = (groups: AgentGroup[]) =>
  groups.reduce((count, group) => count + (group.whole ? 1 : group.tabs.length), 0)
