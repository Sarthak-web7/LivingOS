// Right-click menus as plain rows, drawn by ui/ContextMenu.jsx. A row is { id, label } and, when it applies,
// `keys` (its shortcut), `checked`, `disabled` or `items` (rows of its own, opened in place). { sep: true } is a
// thin line, and { id, swatches: true, value } the task colours, `value` undefined when several tasks differ.
const SEP = { sep: true }

// Groups with a line between them. Empty ones, and rows or groups that are false or null, are dropped.
export function grouped(...groups) {
  const out = []
  for (const g of groups.map((g) => (g || []).filter(Boolean)).filter((g) => g.length)) {
    if (out.length) out.push(SEP)
    out.push(...g)
  }
  return out
}
