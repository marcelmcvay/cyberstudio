import { useLayoutEffect } from 'react'
import { surface } from '../desktop/client'
import { tokensFor, useWorkspaceSkin, useWorkspaceTheme } from '../lib/workspace-theme'

export default function WorkspaceTheme() {
  const { resolved } = useWorkspaceTheme()
  const { skin, look } = useWorkspaceSkin()
  const tokens = surface === 'workspace' ? tokensFor(look, resolved) : null
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.themeSwitching = ''
    root.dataset.workspaceTheme = surface === 'workspace' ? resolved : 'dark'
    let second = 0
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => { delete root.dataset.themeSwitching }) })
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); delete root.dataset.themeSwitching }
  }, [resolved])
  // Inline tokens win over both theme blocks; removing them restores the studio skin.
  useLayoutEffect(() => {
    if (!tokens) return
    const root = document.documentElement
    root.dataset.workspaceSkin = skin
    root.dataset.skinTexture = look?.texture ?? 'grain'
    for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value)
    return () => {
      delete root.dataset.workspaceSkin
      delete root.dataset.skinTexture
      for (const name of Object.keys(tokens)) root.style.removeProperty(name)
    }
  }, [tokens, skin, look?.texture])
  return null
}
