---
name: workspace-authoring
description: Create or maintain Workspace cards, report tabs and Markdown deliverables with consistent styling, working media previews and clear project organization.
---

# Workspace authoring

Read `AGENTS.md` and [the workflow](../../../processes/workspace-authoring.md).
Keep authored content in English unless the user explicitly requests another
language. Put related iterations in an existing card rather than creating
several cards for one task. Do not reorganize unrelated projects.

Use `workspace/_shared/report.css` and `report.js` in every HTML report, with
`data-mak-report="document"` on the root element. Use the shared tokens and
layout instead of inventing another visual theme. Basic cards and media grids
can use the sample CSS in `workspace/_shared/examples.css`.
Standard reports follow the reader's Dark, Light or System preference. Check
both dark and light when adding custom styles. An intentionally independent
design, such as a game demo, can keep its palette with `data-mak-theme="custom"`
on the root element. Do not invert or recolor media to implement a theme.

Every image must be clickable, preview at full size and offer a download.
Use local output paths, meaningful alt text and lazy loading. Keep motion
studies playable with native video controls. Wide tables must scroll within
the report. Never cover the document close button with the Files rail.

Design documents, art bibles and pitches can be visual documents: Markdown with
`doc:` blocks. Read `docs/visual-documents.md` in the studio kit for the blocks.

When the registry has a `process`, keep it true. After work lands, update the
stage's `state` for the current milestone, its `note` and what it `needs` from a
person. Add new cards to the stage they belong to through `pages`, or nobody will
find them from the rail. `docs/customization.md` lists the fields.

Update `workspace/workspace.json` with a stable ID, category, folder, readable
title, creation date, last updated date and steps. `sample: true` is reserved for
starter examples; ordinary work uses normal archiving behavior.

Give each card a `hero`: its newest whole-object image, relative to the card's
folder, as a small JPEG (about 720 px) rather than a full-size render. Mark 3D
tabs with `"viewer": "compare3d"` for side-by-side model comparison, or
`"viewer": "scene3d"` for several GLBs placed in one scene: a JSON manifest with
`models` (`path` relative to the manifest, `position` [x, y, z] in meters,
`rotationY` in degrees, `snap` bottom/top/none) and `cameras` presets
(`position`, `target`, optional `fov`). Point `path` at the canonical
`assets/<id>/<id>.glb` so the scene follows cleanups. Both 3D viewers share one
key map: 1-8 pick shading (Wireframe, Clay, Normals, Textured, Base color,
Normal map, Roughness, Metalness), Shift+1 to Shift+9 pick the scene3d camera
presets in manifest order, R resets and Space spins. Put the most useful
camera first; only the first nine get a key. A project with many cards can add top-level
`views`, such as `{"id": "models", "label": "3D", "viewer": "compare3d"}` or
`{"id": "references", "label": "References", "steps": ["References"]}`. Each view
becomes a menu tab that lists the cards with that tab, opens them on it, dims
the cards still missing it and marks new arrivals.

Lower-priority pages take an optional `section` on the tab or the card; absent
means main. Use `"section": "history"` for superseded pages, records and
provenance: history tabs fold into a muted History item at the end of the
card's tab row, history cards into a collapsed History group at the end of the
menu, and search lists them after the main results. Use `"section": "agent"`
for pages written for agents, such as handoffs: they leave the menu, views and
search, and people reach them through the Agent context link in the menu footer
or a card's muted Agent item. A card's tabs inherit its section. Flagged items
keep their index, so `#/card/n` links still open them, with a marker. Never
flag a For review tab: it always shows, and a flagged card that has one stays
in the For review view. Flag only hand-registered entries, since a generator
that rewrites a tab drops the key. Agents and the service ignore `section`.

A project can name a start page with a top-level `home`, such as
`{"entity": "scene", "step": "Scene", "title": "Current model", "record":
"current-model.json"}`. A fresh window opens there instead of the last route an
agent showed; reloads and explicit links keep their own route. Every page gets
a Home button, and the card grid becomes All cards. On the home tab a label
shows the title and a status line. The status and capture date come from
`record`, a JSON file relative to `workspace/` that a person updates on purpose
when the current model changes. It holds `status`, `captured` (YYYY-MM-DD), and
provenance such as `manifest`, `manifestSha256`, `commit` and `dirty`. For a
scene3d home, the line adds how many of the assets it places are approved, read
live from their sidecars; a completion word such as final is shown only when
all of them are. Remove `home` to go back to the card grid as the start page.

Open every changed tab at wide and narrow sizes. Check media and links, Markdown
rendering and image close/download controls. Preserve the selected surface during
loading. Report actual verification and any remaining limitations. Prepare
desktop changes without restarting active sessions until the user permits it.
