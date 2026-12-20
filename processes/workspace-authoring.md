# Authoring a Workspace card

1. Read the current registry and reuse the relevant project or task card.
2. Create a dated folder only for a new independent task. Keep sources and
   output media local to that task or its project folder.
3. Write the result in English by default. Use stable tab names and relative
   paths. Keep one main project pinned when it is the user's working hub.
4. Add the shared report CSS and script; use `data-mak-report="document"`.
   Markdown requires no HTML wrapper and opens in the formatted document view.
5. Make every image clickable and downloadable. Videos need native controls.
   Keep source links near claims and label historical model runs as historical.
6. Give each card a small `hero` image and mark 3D tabs `compare3d` (or `scene3d` for a placed multi-GLB scene); projects
   with many cards can add menu `views`. Update the registry's `updated` date
   after meaningful changes. Preserve the original `created` date. Do not mark
   personal work `sample: true`. Both 3D viewers use one key map: 1-8 shading,
   Shift+1 to Shift+9 scene3d cameras in manifest order, R reset, Space spin.
7. Move superseded pages, records and provenance out of the way with
   `"section": "history"`, and pages written only for agents with
   `"section": "agent"`, on the tab or the card. Keep the tab order: match tabs
   by card ID and name, and never flag a For review tab. Removing the key
   restores the page to the main navigation.
8. When a project has a current model, point the registry's top-level `home`
   at its card and tab (by name), and keep a small current-model record
   (`home.record`) with its status, capture date and provenance. Update the
   record on purpose when the model changes; do not infer it from dates.
9. Open every changed tab at wide and narrow widths, test links and media,
   then report the outcome. A built installer is not an installed update.

New HTML reports can begin with:

```html
<!doctype html>
<html lang="en" data-mak-report="document">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Project report</title>
  <link rel="stylesheet" href="../_shared/report.css">
  <link rel="stylesheet" href="../_shared/examples.css">
  <script defer src="../_shared/report.js"></script>
</head>
<body><main class="container"><h1>Project report</h1></main></body>
</html>
```

The relative paths above assume a folder immediately inside `workspace/`.
Adjust them for nested reports. All sample pages follow the same shared style.
