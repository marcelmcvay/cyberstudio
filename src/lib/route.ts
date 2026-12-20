// Hash routing: #/<entityId>/<stepIndex>. Step -1 uses the card's default.
// Plain <a href> hash links do the navigation; App listens to hashchange.

export interface Route {
  id: string | null
  step: number
}

export function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '')
  if (!raw) return { id: null, step: -1 }
  const [id, stepRaw] = raw.split('/')
  const step = Number(stepRaw)
  return {
    id: decodeURIComponent(id),
    step: Number.isInteger(step) && step >= 0 ? step : -1,
  }
}

export function entityHash(id: string, step = -1): string {
  const base = `#/${encodeURIComponent(id)}`
  return step >= 0 ? `${base}/${step}` : base
}

/**
 * A valid requested tab always opens. Otherwise the preferred tab, else the last
 * one; `primary` keeps that fallback to the tabs it accepts, when there are any.
 */
export function resolveStep(count: number, requested: number, preferred?: number, primary?: (index: number) => boolean): number {
  const valid = (value: number | undefined): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < count
  if (valid(requested)) return requested
  const accepted = (index: number) => !primary || primary(index)
  if (valid(preferred) && accepted(preferred)) return preferred
  for (let index = count - 1; index >= 0; index--) if (accepted(index)) return index
  return valid(preferred) ? preferred : count - 1
}
