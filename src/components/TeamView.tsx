import { useEffect, useState } from 'react'
import type { WorkspaceProcess } from '../types'
import { api, isDesktop } from '../desktop/client'
import { MarkdownView } from './MarkdownDocument'
import './process.css'

interface Agent { id: string; description: string; tools: string[]; kit: boolean; body: string }

const name = (id: string) => { const text = id.replace(/-/g, ' '); return /^(qa|ux|ui)\b/i.test(text) ? text.replace(/^\w+/, word => word.toUpperCase()) : text[0].toUpperCase() + text.slice(1) }
const firstSentence = (text: string) => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text

function Role({ agent, stages }: { agent: Agent; stages: string[] }) {
  const edits = agent.tools.some(tool => /^(edit|write|\*)$/i.test(tool)) || agent.tools.length === 0
  const rest = agent.description.slice(firstSentence(agent.description).length).trim()
  return <details className="role">
    <summary>
      <span className="role-name">{name(agent.id)}</span>
      <span className="role-from">{agent.kit ? 'Studio' : 'This project'}</span>
      <span className="role-line">{firstSentence(agent.description)}</span>
      <span className="role-facts">{stages.length > 0 && <>{stages.join(', ')} · </>}{edits ? 'Can change files' : 'Reports only'}</span>
    </summary>
    <div className="role-body">
      {rest && <p>{rest}</p>}
      {agent.tools.length > 0 && <p className="role-tools">Tools: {agent.tools.join(', ')}</p>}
      <MarkdownView text={agent.body} />
    </div>
  </details>
}

/** Who does what, grouped by stage and read live from the project's role files. */
export default function TeamView({ process }: { process: WorkspaceProcess | null }) {
  const [agents, setAgents] = useState<Agent[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isDesktop) return
    let alive = true
    const load = () => { api<{ agents: Agent[] }>('/team').then(value => { if (alive) { setAgents(value.agents); setError('') } }).catch(error => { if (alive) setError(String(error.message || error)) }) }
    load()
    window.addEventListener('mrmak-workspace-changed', load)
    return () => { alive = false; window.removeEventListener('mrmak-workspace-changed', load) }
  }, [])
  const stages = process?.stages ?? []
  const of = (id: string) => stages.filter(stage => stage.crew?.includes(id)).map(stage => stage.label)
  // Each role is listed once, under the first stage it works on.
  const placed = new Set<string>()
  const groups = stages.map(stage => {
    const listed = (stage.crew ?? []).flatMap(id => agents?.find(agent => agent.id === id) ?? [])
    const here = listed.filter(agent => !placed.has(agent.id))
    here.forEach(agent => placed.add(agent.id))
    return { stage, here, also: listed.filter(agent => !here.includes(agent)), missing: (stage.crew ?? []).filter(id => agents && !agents.some(agent => agent.id === id)) }
  })
  const others = agents?.filter(agent => !placed.has(agent.id)) ?? []
  return <div className="process-map team-view">
    <header className="map-head"><div><h1>Team</h1><p className="map-intro">Who works on each stage. Open a role to read exactly what it is told. The list comes from the role files, so it is always current.</p></div></header>
    {!isDesktop && <p className="map-note">The team list needs the desktop app.</p>}
    {error && <p className="map-note" role="alert">{error}</p>}
    {groups.map(({ stage, here, also, missing }) => <section key={stage.id} className="team-stage">
      <div className="team-stage-head"><h2>{stage.label}</h2>{stage.asks && <p>{stage.asks}</p>}</div>
      <div className="team-roles">
        {stage.people?.map(person => <div key={person} className="role person"><span className="role-name">{person}</span><span className="role-from">Person</span></div>)}
        {here.map(agent => <Role key={agent.id} agent={agent} stages={of(agent.id)} />)}
        {also.length > 0 && <p className="team-also">Also here: {also.map(agent => name(agent.id)).join(', ')}</p>}
        {missing.length > 0 && <p className="team-also">No role file for: {missing.join(', ')}</p>}
        {!stage.people?.length && !stage.crew?.length && <p className="team-also">Nobody yet.</p>}
      </div>
    </section>)}
    {others.length > 0 && <section className="team-stage"><div className="team-stage-head"><h2>{stages.length ? 'Across the project' : 'Agents'}</h2></div><div className="team-roles">{others.map(agent => <Role key={agent.id} agent={agent} stages={[]} />)}</div></section>}
    {agents?.length === 0 && <p className="map-empty">No role files in .claude/agents yet.</p>}
  </div>
}
