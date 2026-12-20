# Make Workspace yours

## Change in Settings

Use the right-hand Settings rail for the available display and behavior controls.
Under **Appearance**, choose **Dark**, **Light** or **System** for Workspace.
Dark is the default. Light uses dark text on white; System follows your device.
The choice applies immediately to navigation, file previews, Markdown and
standard reports, and is saved for the next launch. It also syncs between
Workspace windows connected to the same local service. Browser Preview has a
Settings button in the top bar and saves the choice in that browser.

**Skin** sits under the theme. *Shell* is the studio's own look. *Chameleon* wears
the open project's colours, and is the default when the project has a `look`. Three
more are built in: Blueprint, Phosphor and Ink. Every skin works in dark and light,
and text is adjusted until it stays readable. Skins cover Workspace and standard
reports. Chats and terminals keep their own appearance.

Terminal text settings and tab colors live with Chats. The Win-key shortcut is
optional: when enabled, a single Win press returns to hidden CyberStudio windows;
when they are already in view, it opens Start. Win combinations remain normal.
The template leaves it disabled.

Choose chat permission bypass deliberately. Ordinary permissions are the default.
Voice settings can adjust the voice profile, speed and conversation behavior.
Some voice changes take effect on the next voice connection.

## Change with an agent

| Ask for | Where it belongs |
| --- | --- |
| “Remember how I want reports written.” | `context/preferences.md` |
| “Save this reliable modeling method.” | A focused note in `knowledge/` |
| “Make this repeatable.” | A workflow in `processes/` and, if useful, a project skill |
| “Add a report tab to this project.” | The existing card's steps in `workspace/workspace.json` |
| “Create a new research task.” | A dated Workspace folder and one registry entry |
| “Change fonts, colors or spacing everywhere.” | Shared application and report styles |
| “Add another main folder.” | Files rail defaults in the application source |

A useful instruction is: “Read AGENTS.md, propose a small change, implement it,
verify the result, and prepare the update. Ask before restarting the desktop app.”

## A small project structure

Keep one pinned project hub with Brief, Plan and Assets tabs. Put lasting source
files under `projects/<project>/`; keep the pages you read under its Workspace
folder. Add one card for an independent task, not one card per generated image.
Related iterations become tabs in the same card. Mark superseded work archived.

## Give a project its own process and look

Both live in the project's `workspace/workspace.json`, beside `entities`.

`process` puts a line across the top: one station per stage of work, from first
research to play or delivery. Milestones are laps of the same line, so choosing one
changes what every station says. **Map** shows every milestone at once and what is
waiting on you. **Team** lists the agents from `.claude/agents/` by stage.

```json
"process": {
  "title": "Harbor game", "tagline": "One line.", "intro": "Two sentences.",
  "milestones": [
    { "id": "M1", "title": "First dock", "state": "done", "goal": "What proves it." },
    { "id": "M2", "title": "Storm", "state": "now", "goal": "What proves it." }
  ],
  "stages": [
    { "id": "research", "label": "Research", "asks": "What is true?",
      "pages": [{ "entity": "harbor", "step": "References", "label": "References" }],
      "crew": ["art-director"], "people": ["You"],
      "state": { "M1": "done", "M2": "waiting" },
      "needs": [{ "text": "Pick a reference", "entity": "harbor", "step": "References" }] }
  ]
}
```

- Milestone `state`: `done`, `closed` (ended unfinished), `now`, `next`, `later`.
- Stage `state`, per milestone: `done`, `now`, `waiting` (needs a person, say what in
  `needs`), `next`, `later`, `parked`, `skipped`.
- `pages` point at existing cards and tabs. A stage with none opens on the map.
- Choose the stages that fit the work. Six to nine read well.

`look` feeds the Chameleon skin:

```json
"look": { "name": "Harbor game",
  "palette": { "ground": "#0b1218", "ink": "#dbe5ea", "accent": "#ff7a59", "highlight": "#f2c14e" },
  "headings": "mono", "corners": "square", "texture": "scanlines" }
```

`line` and `panel` colours are optional. `headings` is `studio` or `mono`, `corners`
is `studio` or `square`, and `texture` is `grain`, `scanlines` or `none`.

Design documents can be laid out too: see [visual documents](visual-documents.md).

## Optional providers

The template does not install MCP servers globally. Use the MCP panel to inspect
project and global configuration, then follow the provider's current instructions.
For this project, use `.mcp.json` for Claude and `.codex/config.toml` for Codex.
Connection credentials remain local or in the provider's own login store.
Follow the selected client's documented environment-secret support rather than
placing a token directly in a tracked connection file.

For fal.ai, read the bundled `fal-ai-generation` skill, connect the MCP or use its
Python helper, and set `FAL_KEY` in `.env`. Discover the exact model schema before
starting a paid job. Higgsfield uses its own CLI setup and account.

## Design rules

Use the shared report style, readable headings and consistent card spacing.
Standard HTML reports use `data-mak-report="document"` on the root element and
follow the reader's Workspace theme. Use shared color tokens so custom sections
remain readable. For an intentionally independent design, such as a game demo,
add `data-mak-theme="custom"` to the root element to keep its original palette.
Images, videos and canvases keep their colors in every theme.

Every report image must open at full size and offer a download. Keep wide tables
scrollable inside the report, and test tabs at narrow window widths. Preserve
the selected document surface while a tab loads so switching does not flash.

The Workspace authoring skill contains the maintained rules. If you change the
design system, update that skill and the shared implementation together.
