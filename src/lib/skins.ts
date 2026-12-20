import type { WorkspaceLook } from '../types'

/** `studio` is the hand-tuned default and adds nothing. `project` wears the project's look. */
export type SkinId = 'studio' | 'project' | 'blueprint' | 'phosphor' | 'ink'
export type Mode = 'dark' | 'light'

export const BUILT_IN: Record<Exclude<SkinId, 'studio' | 'project'>, WorkspaceLook> = {
  blueprint: { name: 'Blueprint', palette: { ground: '#0a1422', ink: '#d8e4f2', accent: '#6cb4ff', highlight: '#f2c14e' }, texture: 'none' },
  phosphor: { name: 'Phosphor', palette: { ground: '#060a07', ink: '#cde6d0', accent: '#6dff8a', highlight: '#e8c65a' }, headings: 'mono', texture: 'scanlines' },
  ink: { name: 'Ink', palette: { ground: '#0c0c0d', ink: '#e6e6e8', accent: '#f4f4f5', highlight: '#c9b48a', line: '#9a9aa2' }, corners: 'square', texture: 'none' },
}

type Rgb = [number, number, number]
const HEX = /^#[0-9a-f]{6}$/i
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const hex = (value: Rgb) => `#${value.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`
export const mix = (a: string, b: string, amount: number) => {
  const x = rgb(a), y = rgb(b)
  return hex(x.map((v, i) => v + (y[i] - v) * amount) as Rgb)
}
const alpha = (color: string, amount: number) => `rgba(${rgb(color).join(', ')}, ${amount})`
const luminance = (color: string) => {
  const [r, g, b] = rgb(color).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/** Moves a colour toward the readable end until it reaches the ratio on every ground. */
export function readable(color: string, grounds: string[], ratio: number) {
  const target = luminance(grounds[0]) > 0.18 ? '#000000' : '#ffffff'
  for (let step = 0; step <= 20; step++) {
    const candidate = mix(color, target, step / 20)
    if (grounds.every(ground => contrast(candidate, ground) >= ratio)) return candidate
  }
  return target
}

/** A look is data a project writes by hand, so check it before it reaches the page. */
export function validLook(look: unknown): look is WorkspaceLook {
  const palette = (look as WorkspaceLook | null)?.palette
  if (!palette || typeof (look as WorkspaceLook).name !== 'string') return false
  return (['ground', 'ink', 'accent', 'highlight'] as const).every(key => HEX.test(String(palette[key])))
    && (['line', 'panel'] as const).every(key => palette[key] === undefined || HEX.test(String(palette[key])))
}

/**
 * Every workspace token from one small palette. Text and accents are pushed until
 * they read on both the page and a panel, so a project cannot pick itself unreadable.
 */
export function skinTokens(look: WorkspaceLook, mode: Mode): Record<string, string> {
  const { palette } = look
  const light = mode === 'light'
  const source = luminance(palette.ground) > 0.18 ? palette.ink : palette.ground
  // In light mode the page is paper with a trace of the accent; a light project ground is kept.
  const bg = light ? (luminance(palette.ground) > 0.5 ? palette.ground : mix('#ffffff', palette.accent, 0.05))
    : luminance(palette.ground) > 0.18 ? mix(palette.ground, '#000000', 0.88) : palette.ground
  const ink = light ? mix(source, '#000000', 0.2) : luminance(palette.ink) > 0.18 ? palette.ink : '#e8e8e8'
  const panel = light ? mix(bg, '#ffffff', 0.6) : palette.panel && luminance(palette.panel) < 0.18 ? palette.panel : mix(bg, ink, 0.055)
  const grounds = [bg, panel]
  const text = readable(ink, grounds, 9)
  const accent = readable(palette.accent, grounds, 4.5)
  const highlight = readable(palette.highlight, grounds, 4.5)
  const line = readable(palette.line ?? palette.accent, grounds, 3)
  const bright = readable(mix(ink, light ? '#000000' : '#ffffff', 0.6), grounds, 12)
  const dim = readable(mix(text, bg, 0.26), grounds, 6)
  const muted = readable(mix(text, bg, 0.42), grounds, 4.6)
  const accentBright = readable(mix(accent, light ? '#000000' : '#ffffff', 0.25), grounds, 6)
  const surface = (amount: number) => light ? mix(bg, text, amount) : alpha(text, amount)
  const tokens: Record<string, string> = {
    '--bg': bg, '--bg-deep': mix(bg, light ? text : '#000000', light ? 0.05 : 0.35),
    '--surface-1': surface(0.03), '--surface-2': surface(0.055), '--surface-3': surface(0.09),
    '--surface-solid': panel, '--sidebar-glass': mix(bg, panel, 0.35), '--topbar-glass': alpha(bg, 0.86),
    '--text': text, '--text-bright': bright, '--text-dim': dim, '--text-muted': muted,
    '--servo': accent, '--servo-bright': accentBright, '--chrome': line, '--nutrient': highlight, '--flesh': dim,
    '--pink': accent, '--pink-bright': accentBright, '--purple': line, '--amber': highlight,
    '--pink-dim': alpha(accent, 0.12), '--purple-dim': alpha(line, 0.1), '--amber-dim': alpha(highlight, 0.13),
    '--hairline': alpha(line, light ? 0.2 : 0.16), '--hairline-strong': alpha(line, light ? 0.38 : 0.32),
    '--edge': `linear-gradient(135deg, ${alpha(line, 0.35)}, ${alpha(accent, 0.16)} 45%, ${alpha(text, 0.07)} 80%)`,
    '--edge-soft': `linear-gradient(135deg, ${alpha(line, 0.2)}, ${alpha(line, 0.07)})`,
    '--edge-amber': `linear-gradient(135deg, ${alpha(highlight, 0.5)}, ${alpha(accent, 0.18)} 60%, ${alpha(text, 0.06)})`,
    '--glow-pink': `0 0 24px ${alpha(accent, 0.08)}`, '--glow-pink-strong': `0 0 32px ${alpha(accent, 0.14)}`, '--glow-amber': `0 0 24px ${alpha(highlight, 0.1)}`,
    '--focus-ring': `0 0 0 2px ${alpha(highlight, 0.7)}`,
    '--on-accent': contrast(bg, accent) >= 4.5 ? bg : readable('#808080', [accent], 4.5),
    // Reports read their own names.
    '--mak-bg': bg, '--mak-surface': panel, '--mak-border': alpha(line, 0.2), '--mak-text': text, '--mak-muted': muted, '--mak-accent': accent,
  }
  if (look.headings === 'mono') { tokens['--font-report'] = 'var(--font-mono)'; tokens['--font-display'] = 'var(--font-mono)' }
  if (look.corners === 'square') Object.assign(tokens, { '--radius-sm': '0px', '--radius': '0px', '--radius-lg': '0px' })
  return tokens
}

/** The tokens a report may receive: its own colour names, nothing else. */
export const reportTokens = (tokens: Record<string, string>) =>
  Object.fromEntries(Object.entries(tokens).filter(([key]) => key.startsWith('--mak-')))
