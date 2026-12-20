# Visual documents

A Markdown file becomes a laid-out page as soon as it holds one `doc:` block. It stays
Markdown: you can edit it by hand, compare versions and let an agent change one line.
Each `##` heading becomes a stop on the path at the side.

Use it where a picture or a comparison says it faster: design documents, art bibles,
pitches. Plain notes should stay plain.

A block is a fence with JSON inside:

````markdown
```doc:quote
{ "text": "One boat, one storm.", "cite": "Where it comes from." }
```
````

| Block | For | Data |
| --- | --- | --- |
| `hero` | The opening picture | `{src, caption, note}` |
| `strip` | Four or so facts in a row | `[{label, value, note, tone}]` |
| `cards` | Ideas side by side, with or without pictures | `[{title, text, tag, image, alt, tone}]` |
| `versus` | Two or three things compared | `{columns: [{title, tag, tone}], rows: [["label", "a", "b"]]}` |
| `flow` | Steps, and what loops back | `{steps: [{title, note, tone}], back}` |
| `dials` | Items that differ by level | `{dials: [{key, label, max, words}], items: [{title, tag, text, image, tone, values: {key: 2}}]}` |
| `swatches` | Colours, click to copy | `[{name, hex, role}]` |
| `gallery` | Pictures that scroll sideways | `[{src, caption}]` |
| `road` | Milestones in order | `[{id, title, text, status, tone}]` |
| `quote` | One line that matters | `{text, cite}` |

- `tone` is `accent` or `highlight`. Use it on the one or two items that matter.
- For `dials`, `words` names each level from zero: `["None", "Thin", "Standard", "Thick"]`.
- Picture paths are relative to the document's real file, even when a card links to it.
- Colours come from the current skin. Never put colours in the document, except as swatches.
- A block that cannot be read shows its source and the reason.
