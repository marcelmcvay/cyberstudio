import { useSyncExternalStore } from 'react'
import type { WorkspaceLook } from '../types'
import { BUILT_IN, skinTokens, validLook, type SkinId } from './skins'
import { api, isDesktop, useDesktop } from '../desktop/client'

export type WorkspaceTheme = 'dark' | 'light' | 'system'
export type ResolvedTheme = 'dark' | 'light'
const storageKey = 'mrmak.workspaceTheme'
const changed = 'mrmak-workspace-theme'
const system = window.matchMedia('(prefers-color-scheme: dark)')
const valid = (value: unknown): WorkspaceTheme => value === 'light' || value === 'system' ? value : 'dark'
const readPreference = () => { try { return valid(localStorage.getItem(storageKey)) } catch { return 'dark' as const } }
const subscribe = (listener: () => void) => {
  window.addEventListener('storage', listener)
  window.addEventListener(changed, listener)
  system.addEventListener('change', listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener(changed, listener)
    system.removeEventListener('change', listener)
  }
}
const skinKey = 'mrmak.workspaceSkin'
const readSkin = () => { try { return localStorage.getItem(skinKey) ?? '' } catch { return '' } }
// The open project's own look, published by the Workspace once its registry loads.
let projectLook: WorkspaceLook | null = null
export function publishLook(look: unknown) {
  const next = validLook(look) ? look : null
  if (JSON.stringify(next) === JSON.stringify(projectLook)) return
  projectLook = next
  window.dispatchEvent(new Event(changed))
}
const snapshot = () => `${readPreference()}:${system.matches}:${readSkin()}:${JSON.stringify(projectLook)}`

export function useWorkspaceTheme() {
  const { settings } = useDesktop()
  useSyncExternalStore(subscribe, snapshot)
  const preference = isDesktop ? valid(settings.workspaceTheme) : readPreference()
  const resolved: ResolvedTheme = preference === 'system' ? system.matches ? 'dark' : 'light' : preference
  return { preference, resolved }
}

export async function setWorkspaceTheme(preference: WorkspaceTheme) {
  if (isDesktop) await api('/settings', { workspaceTheme: preference })
  else {
    localStorage.setItem(storageKey, preference)
    window.dispatchEvent(new Event(changed))
  }
}

const isSkin = (value: unknown): value is SkinId => value === 'studio' || value === 'project' || (typeof value === 'string' && value in BUILT_IN)

/**
 * The skin to wear. Nobody has chosen: a project with a look gets the Chameleon,
 * any other keeps the studio's. `look` is null when the studio's own tokens apply.
 */
export function useWorkspaceSkin() {
  const { settings } = useDesktop()
  useSyncExternalStore(subscribe, snapshot)
  const saved = isDesktop ? settings.workspaceSkin : readSkin()
  const skin: SkinId = isSkin(saved) ? saved : projectLook ? 'project' : 'studio'
  const look = skin === 'studio' ? null : skin === 'project' ? projectLook : BUILT_IN[skin]
  return { skin, look, projectLook }
}

export async function setWorkspaceSkin(skin: SkinId) {
  if (isDesktop) await api('/settings', { workspaceSkin: skin })
  else {
    localStorage.setItem(skinKey, skin)
    window.dispatchEvent(new Event(changed))
  }
}

const cache = new Map<string, Record<string, string>>()
/** Stable per look and mode, so effects that depend on it do not rerun. */
export function tokensFor(look: WorkspaceLook | null, mode: ResolvedTheme) {
  if (!look) return null
  const key = `${mode}:${JSON.stringify(look)}`
  if (!cache.has(key)) cache.set(key, skinTokens(look, mode))
  return cache.get(key)!
}
