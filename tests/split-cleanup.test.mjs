import assert from "node:assert/strict";
import test from "node:test";
import { rememberEditor } from "../src/split/editor.ts";
import { restoreGridColumns, setGridColumns } from "../src/split/grid.ts";

test("an unavailable Roam editor cannot interrupt the pane checkpoint", () => {
  globalThis.window = { roamAlphaAPI: { ui: { getFocusedBlock() { throw Error("Editor closed"); } } } };
  const editor = {
    id: "block-input-pane-block-123",
    closest: () => ({ dataset: { blockUid: "block-123" } }),
    selectionStart: 2, selectionEnd: 7,
  };
  assert.deepEqual(rememberEditor(editor), { blockUid: "block-123", selection: { start: 2, end: 7 } });
});

function inlineStyle(value, priority = "") {
  return {
    gridTemplateColumns: value,
    getPropertyPriority: () => priority,
    setProperty(name, next, nextPriority = "") {
      assert.equal(name, "grid-template-columns");
      this.gridTemplateColumns = next;
      priority = nextPriority;
    },
  };
}

test("resizing and hiding a split restores the previous grid, including priority", () => {
  const style = inlineStyle("78px 1fr", "important");
  setGridColumns(style, "1fr 1fr");
  setGridColumns(style, "2fr 1fr");
  assert.equal(style.gridTemplateColumns, "2fr 1fr");
  restoreGridColumns();
  assert.equal(style.gridTemplateColumns, "78px 1fr");
  assert.equal(style.getPropertyPriority("grid-template-columns"), "important");
});

test("closing a split respects later host edits, including priority-only changes", () => {
  const style = inlineStyle("");
  setGridColumns(style, "1fr 1fr");
  style.setProperty("grid-template-columns", "1fr 1fr", "important");
  restoreGridColumns();
  assert.equal(style.getPropertyPriority("grid-template-columns"), "important");

  setGridColumns(style, "2fr 1fr");
  style.setProperty("grid-template-columns", "100px auto");
  setGridColumns(style, "3fr 1fr");
  restoreGridColumns();
  assert.equal(style.gridTemplateColumns, "100px auto");
});
