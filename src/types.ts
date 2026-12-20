export interface WorkspaceStep {
  name: string
  path: string
  /**
   * Omitted = HTML in an iframe, formatted Markdown, or an image preview,
   * selected by file extension. `compare3d` = a Compare3DManifest JSON and
   * the step renders the side-by-side 3D viewer instead. `scene3d` = a
   * Scene3DManifest JSON: several GLBs placed in one scene, in meters.
   */
  viewer?: 'compare3d' | 'scene3d'
  /** Omitted = main navigation. See WorkspaceSection. */
  section?: WorkspaceSection
}

/**
 * A lower-priority home for a card or tab. Absent means main navigation.
 * `history`: superseded pages, provenance and records. Listed in a muted History
 * item on the card, a collapsed History group in the menu, and in search after
 * the main results. `agent`: pages written for agents. Left out of the menu,
 * views and search, and listed in the Agent context index instead.
 * Routes (#/card/index) still open flagged items, and tab indices never change.
 * A tab named "For review" is never treated as flagged. Agent tools and the
 * service ignore this field.
 */
export type WorkspaceSection = 'agent' | 'history'

export interface WorkspaceEntity {
  id: string
  title: string
  description: string
  /** Optional project emblem, relative to this entity's folder. */
  icon?: string
  type: 'standalone' | 'group'
  category: string
  created: string
  /** Last day an agent touched this entity; dashboard sorts/archives by it. */
  updated?: string
  folder: string
  steps: WorkspaceStep[]
  /** Tab to open for a card link without an explicit step; otherwise use latest. */
  defaultStep?: number
  status: 'active' | 'done' | 'archived'
  pinned?: boolean
  /** Starter examples remain visible until explicitly archived. */
  sample?: boolean
  /** The card's hero: its newest whole-object image, relative to this entity's folder. */
  hero?: string
  /** Omitted = main navigation. The card's tabs inherit it unless they set their own. */
  section?: WorkspaceSection
}

/**
 * A review view opens cards straight on a matching tab. The menu offers only
 * matching destinations; the home gallery also tracks cards still missing the
 * tab in categories that take part in a view.
 */
export interface WorkspaceView {
  id: string
  label: string
  /** Tab names that belong to the view, matched exactly. */
  steps?: string[]
  /** Or any tab rendered by this viewer. */
  viewer?: WorkspaceStep['viewer']
}

/** Project-owned destinations. Tab names remain stable when tabs are reordered. */
export interface WorkspaceNavigation {
  /** Scopes the reader's menu preference to this project. */
  id: string
  label: string
  groups: {
    label: string
    links: { label: string; entity: string; step?: string }[]
  }[]
}

/**
 * The page a fresh window opens on and the Home button returns to, usually the
 * current model. It wins at launch over the last route an agent showed; reloads
 * and explicit links keep their own route. Omitted: launch and the top bar
 * behave as before, and the card grid is the start page.
 */
export interface WorkspaceHome {
  /** Card ID. */
  entity: string
  /** Tab name, matched exactly. Omitted opens the card's default tab. */
  step?: string
  /** Landing title shown on that tab, for example what the model is. */
  title?: string
  /** First part of the status line. Default "Current working model". */
  label?: string
  /** A CurrentModelRecord JSON file, relative to workspace/, that a person updates on purpose. */
  record?: string
}

/**
 * Names the current model. A person updates it on purpose when the model
 * changes; the landing reads it instead of guessing from dates. The landing
 * shows `status` and `captured`; the rest is provenance for people and agents.
 */
export interface CurrentModelRecord {
  /** For example "in review". A completion word (final, approved, done) is shown
   *  only while every asset the scene places is approved; otherwise "in review". */
  status?: string
  /** YYYY-MM-DD the record was taken. */
  captured?: string
  factory?: string
  entity?: string
  step?: string
  manifest?: string
  manifestSha256?: string
  commit?: string
  /** The working copy had uncommitted changes when the record was taken. */
  dirty?: boolean
  [key: string]: unknown
}

/**
 * Where one stage stands in one milestone. `waiting` needs a person. A stage left
 * out of a milestone counts as later, or as skipped once that milestone is over.
 */
export type StageState = 'done' | 'now' | 'waiting' | 'next' | 'later' | 'parked' | 'skipped'

export interface ProcessStage {
  id: string
  label: string
  /** The question this stage answers, in a few words. */
  asks?: string
  /** The pages that belong to it, in reading order. Tab names are matched exactly. */
  pages?: { label?: string; entity: string; step?: string }[]
  /** Agent file names without .md, as in .claude/agents. */
  crew?: string[]
  /** People who own part of it. */
  people?: string[]
  /** State by milestone ID. */
  state?: Record<string, StageState>
  /** One line on where it stands now. */
  note?: string
  /** What it needs from a person, shown while the stage is waiting. The card and tab say where to look. */
  needs?: { text: string; entity?: string; step?: string }[]
}

export interface ProcessMilestone {
  id: string
  title: string
  state: 'done' | 'closed' | 'now' | 'next' | 'later'
  /** Done when. */
  goal?: string
  /** An https link to the playable or published result. */
  link?: string
}

/**
 * The project's process map: the stages of work along the top bar, run once per
 * milestone. With it, the menu starts folded and a page's tabs are its stage's pages.
 */
export interface WorkspaceProcess {
  title: string
  tagline?: string
  intro?: string
  stages: ProcessStage[]
  milestones: ProcessMilestone[]
  /** What carries from the last stage back to the first. */
  loop?: string
}

/** The project's look, for the Chameleon skin. Colours are #rrggbb. */
export interface WorkspaceLook {
  name: string
  palette: {
    /** The page. */
    ground: string
    /** Text. */
    ink: string
    /** Live state, links and the selected item. */
    accent: string
    /** What needs a person. */
    highlight: string
    /** Hairlines and brackets. Defaults to the accent. */
    line?: string
    /** Raised panels. Derived when omitted. */
    panel?: string
  }
  /** Headings. Default keeps the studio's. */
  headings?: 'studio' | 'mono'
  corners?: 'studio' | 'square'
  texture?: 'grain' | 'scanlines' | 'none'
}

export interface WorkspaceState {
  entities: WorkspaceEntity[]
  /** Optional process map; see WorkspaceProcess. */
  process?: WorkspaceProcess
  /** Optional project look; see WorkspaceLook. */
  look?: WorkspaceLook
  /** Extra menu views next to the default grouping by category. */
  views?: WorkspaceView[]
  /** Optional quick links above the ordinary card list. */
  navigation?: WorkspaceNavigation
  /** Optional start page with a Home button; see WorkspaceHome. */
  home?: WorkspaceHome
}

/* ─── 3D comparison steps ─────────────────────────────────────────────────
   A manifest lives inside the entity folder next to a models/ directory. Paths
   in `file` are relative to the manifest. Model binaries stay local (gitignored,
   they run to tens of MB) — the manifest and the card are what get versioned. */

export interface Compare3DModel {
  /** Path to the .glb, relative to the manifest file. */
  file: string
  /** Shown above the pane — the generator name and version. */
  label: string
  /** Logo shown next to the label, relative to the manifest file. */
  logo?: string
  /** Optional second line: version, settings, generation time. */
  note?: string
  /** Optional colour for the pane label. */
  accent?: string
  /** Extra yaw in degrees, for exports that come out facing the wrong way. */
  rotationY?: number
  /**
   * Cover name shown instead of `label` while Redact is on. For models under
   * embargo: the card is filmed with the alias up, and the toggle reveals the
   * real name for the user's own use.
   */
  alias?: string
}

export interface Compare3DTest {
  id: string
  name: string
  /** `lowpoly` opens on the wireframe and hides texture-channel modes. */
  kind: 'lowpoly' | 'highpoly'
  /** Overrides the per-kind default opening mode. */
  defaultMode?: 'wire' | 'quads' | 'solid' | 'normals' | 'pbr' | 'albedo' | 'normalMap' | 'rough' | 'metal'
  note?: string
  /**
   * The reference image every model in this test was generated from, relative
   * to the manifest. Rendered as a thumbnail in the bar and full size on click
   * — without it there is no way to judge a result against its input.
   */
  input?: string
  models: Compare3DModel[]
}

export interface Compare3DManifest {
  title?: string
  tests: Compare3DTest[]
}

/* ─── 3D scene steps ──────────────────────────────────────────────────────
   One scene, several GLBs placed in meters. Paths are relative to the
   manifest and may point outside the card (for example ../../assets/x/x.glb),
   so the scene always shows the current canonical mesh. */

export interface Scene3DModel {
  /** Path to the .glb, relative to the manifest file. */
  path: string
  /** Readout name. Defaults to the file name. */
  label?: string
  /** Where the model's box bottom centre lands, in meters (x, y up, z). */
  position?: [number, number, number]
  /** Yaw in degrees. */
  rotationY?: number
  /**
   * `bottom` (default) stands the model on y; `top` sinks a slab so its top
   * face is y; `none` trusts the exported origin.
   */
  snap?: 'bottom' | 'top' | 'none'
  /** Centre the footprint on x/z (default true). False trusts the origin. */
  center?: boolean
}

export interface Scene3DCamera {
  id: string
  label: string
  /** Camera position in meters. */
  position: [number, number, number]
  /** Orbit target in meters. */
  target: [number, number, number]
  /** Vertical field of view in degrees. Default 45. */
  fov?: number
}

export interface Scene3DManifest {
  title?: string
  models: Scene3DModel[]
  /** Presets, switchable with the number keys. The first is the opening view. */
  cameras?: Scene3DCamera[]
  /** Opening shading. Default `pbr`. */
  defaultMode?: 'pbr' | 'solid' | 'wire'
  /** Key-light shadows. Default true. */
  shadows?: boolean
  /** Triangle budget for the readout's total line. */
  budget?: { triangles?: number }
}
