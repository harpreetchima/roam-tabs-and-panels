// Only own the inline declaration while the split is visible. A theme or
// another extension may replace it between layout passes, even during a drag.
const property = "grid-template-columns";
let saved: { style: CSSStyleDeclaration; value: string; priority: string; applied: string } | undefined;

function ownsColumns(style: CSSStyleDeclaration) {
  return saved?.style === style && style.gridTemplateColumns === saved.applied && !style.getPropertyPriority(property);
}

export function setGridColumns(style: CSSStyleDeclaration, value: string) {
  if (!ownsColumns(style)) {
    restoreGridColumns();
    saved = { style, value: style.gridTemplateColumns, priority: style.getPropertyPriority(property), applied: "" };
  }
  style.setProperty(property, value);
  // CSSOM can normalize fractional sizes when serializing them.
  saved.applied = style.gridTemplateColumns;
}

export function restoreGridColumns() {
  if (!saved) return;
  const { style, value, priority } = saved;
  if (ownsColumns(style)) style.setProperty(property, value, priority);
  saved = undefined;
}
