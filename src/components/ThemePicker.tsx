import { useState } from 'react'
import { setWorkspaceSkin, setWorkspaceTheme, tokensFor, useWorkspaceSkin, useWorkspaceTheme, type WorkspaceTheme } from '../lib/workspace-theme'
import { BUILT_IN, type SkinId } from '../lib/skins'
import type { WorkspaceLook } from '../types'

const STUDIO = ['#0e0c0b', '#171311', '#ece4d8', '#ff4636', '#dcb35c']

export default function ThemePicker() {
  const { preference, resolved } = useWorkspaceTheme()
  const { skin, projectLook } = useWorkspaceSkin()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError('')
    try { await work() }
    catch (error) { setError(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }
  const swatches = (look: WorkspaceLook | null) => {
    const tokens = tokensFor(look, resolved)
    return tokens ? ['--bg', '--surface-solid', '--text', '--servo', '--nutrient'].map(name => tokens[name]) : STUDIO
  }
  const skins: { id: SkinId; name: string; note: string; look: WorkspaceLook | null; off?: boolean }[] = [
    { id: 'studio', name: 'Shell', note: 'The studio default', look: null },
    { id: 'project', name: 'Chameleon', note: projectLook ? `Wears ${projectLook.name}` : 'This project has no look yet', look: projectLook, off: !projectLook },
    ...Object.entries(BUILT_IN).map(([id, look]) => ({ id: id as SkinId, name: look.name, note: '', look })),
  ]
  return <div className="workspace-theme-picker">
    <label>Workspace theme<select aria-label="Workspace theme" value={preference} disabled={busy} onChange={event => void run(() => setWorkspaceTheme(event.target.value as WorkspaceTheme))}>
      <option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option>
    </select></label>
    <p>Light uses dark text on a white background. System follows your device. Applies to Workspace and standard reports.</p>
    <fieldset className="skin-picker" disabled={busy}>
      <legend>Skin</legend>
      {skins.map(item => <label key={item.id} className={`skin-option${skin === item.id ? ' on' : ''}`}>
        <input type="radio" name="workspace-skin" value={item.id} checked={skin === item.id} disabled={item.off} onChange={() => void run(() => setWorkspaceSkin(item.id))} />
        <span className="skin-swatches" aria-hidden="true">{swatches(item.look).map((color, index) => <i key={index} style={{ background: color }} />)}</span>
        <span className="skin-name">{item.name}{item.note && <small>{item.note}</small>}</span>
      </label>)}
    </fieldset>
    <p>Chameleon takes its colours from the project and changes when the project does.</p>
    {error && <p role="alert">{error}</p>}
  </div>
}
