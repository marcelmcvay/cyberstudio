import { useEffect, useRef } from 'react'
import { entityHash } from '../lib/route'
import { agentItemCount, type AgentGroup } from '../lib/sections'
import './sections.css'

interface AgentContextIndexProps {
  groups: AgentGroup[]
  /** Show only this card's part of the index; null shows everything. */
  cardId: string | null
  onCard: (id: string | null) => void
  onClose: () => void
}

/**
 * Pages written for agents, grouped by card. They stay out of the menu, views
 * and search; people reach them here, from the menu footer or a card's Agent item.
 * Agents read the same files by path, unaffected by this index.
 */
export default function AgentContextIndex({ groups, cardId, onCard, onClose }: AgentContextIndexProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
  }, [])

  const shown = cardId ? groups.filter(group => group.entity.id === cardId) : groups
  const total = agentItemCount(groups)
  return (
    <dialog
      ref={dialog}
      className="section-index"
      aria-labelledby="agent-index-title"
      onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    >
      <div className="section-index-body">
        <header className="section-index-head">
          <h2 id="agent-index-title">Agent context{shown.length === 1 && cardId ? ` · ${shown[0].entity.title}` : ''}</h2>
          <button type="button" className="section-index-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
        </header>
        <p className="section-index-note">
          Pages written for agents: handoffs, notes and working context. They stay out of the main menu; agents read them as before.
        </p>
        {shown.map(({ entity, whole, tabs }) => (
          <section key={entity.id} className="section-index-group" aria-label={entity.title}>
            <h3>
              {whole
                ? <a href={entityHash(entity.id)} onClick={() => dialog.current?.close()}>{entity.title}</a>
                : entity.title}
              {whole && <small> · whole card</small>}
            </h3>
            {tabs.length > 0 && (
              <ul>
                {tabs.map(({ index, step }) => (
                  <li key={index}>
                    <a href={entityHash(entity.id, index)} onClick={() => dialog.current?.close()}>{step.name}</a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {cardId && shown.length < groups.length && (
          <button type="button" className="section-index-all" onClick={() => onCard(null)}>
            All agent context ({total})
          </button>
        )}
      </div>
    </dialog>
  )
}
