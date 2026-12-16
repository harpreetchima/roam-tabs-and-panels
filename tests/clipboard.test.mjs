import assert from "node:assert/strict";
import test from "node:test";
import { cancelPendingCopy, copyToClipboard } from "../src/clipboard.ts";

const denied = () => Promise.reject(new Error("Permission denied"));

function browser(writeText, exec = () => true) {
  const attempts = [];
  const warnings = [];
  const nodes = new Set();
  class Element {
    isConnected = true;
    focus() { document.activeElement = this; }
  }
  class Textarea extends Element {
    style = {};
    select() { this.setSelectionRange(0, this.value.length, "forward"); }
    setSelectionRange(selectionStart, selectionEnd, selectionDirection) {
      Object.assign(this, { selectionStart, selectionEnd, selectionDirection });
    }
    remove() { nodes.delete(this); }
  }
  const editor = new Textarea();
  editor.setSelectionRange(2, 6, "backward");
  Object.assign(globalThis, {
    HTMLElement: Element, HTMLTextAreaElement: Textarea, HTMLInputElement: class extends Element {},
    document: {
      activeElement: editor,
      body: { appendChild: node => nodes.add(node) },
      createElement: () => new Textarea(),
      getSelection: () => null,
      execCommand(command) {
        attempts.push([command, document.activeElement.value]);
        editor.setSelectionRange(0, 0, "none");
        return exec();
      },
    },
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true, value: { clipboard: writeText && { writeText } },
  });
  return {
    attempts, warnings,
    copy: text => copyToClipboard(text, () => warnings.push(text)),
    checkRestored() {
      assert.equal(nodes.size, 0);
      assert.equal(document.activeElement, editor);
      assert.deepEqual([editor.selectionStart, editor.selectionEnd, editor.selectionDirection], [2, 6, "backward"]);
    },
  };
}

test("a successful browser write needs no fallback or warning", async () => {
  const writes = [];
  const b = browser(async text => writes.push(text));
  await b.copy("[[Page]]");
  assert.deepEqual(writes, ["[[Page]]"]);
  assert.deepEqual(b.attempts, []);
  assert.deepEqual(b.warnings, []);
  b.checkRestored();
});

for (const [reason, write] of [
  ["rejects", denied],
  ["throws", () => { throw new Error("Blocked"); }],
  ["is unavailable", undefined],
]) {
  test(`when the Clipboard API ${reason}, the fallback copies once and restores the editor`, async () => {
    const b = browser(write);
    await b.copy("((block))");
    assert.deepEqual(b.attempts, [["copy", "((block))"]]);
    assert.deepEqual(b.warnings, []);
    b.checkRestored();
  });
}

for (const [reason, exec] of [
  ["returns false", () => false],
  ["throws", () => { throw new Error("Copy disabled"); }],
]) {
  test(`when the fallback ${reason}, Copy warns once and cleans up`, async () => {
    const b = browser(denied, exec);
    await b.copy("[[Page]]");
    assert.deepEqual(b.attempts, [["copy", "[[Page]]"]]);
    assert.deepEqual(b.warnings, ["[[Page]]"]);
    b.checkRestored();
  });
}

test("a late rejection cannot retry over a newer copy or after unload", async () => {
  for (const unload of [false, true]) {
    const pending = Promise.withResolvers();
    const b = browser(text => text === "old" ? pending.promise : Promise.resolve());
    const first = b.copy("old");
    if (unload) cancelPendingCopy();
    else await b.copy("new");
    pending.reject(new Error("Late denial"));
    await first;
    assert.deepEqual(b.attempts, []);
    assert.deepEqual(b.warnings, []);
    b.checkRestored();
  }
});

test("a lost selection never copies unrelated text", async () => {
  const b = browser(denied);
  document.createElement = () => Object.assign(new HTMLTextAreaElement(), { select() {} });
  await b.copy("((block))");
  assert.deepEqual(b.attempts, []);
  assert.deepEqual(b.warnings, ["((block))"]);
  b.checkRestored();
});

test("restores a backward document selection after the fallback", async () => {
  const b = browser(denied);
  const node = {};
  let restored;
  document.activeElement = new HTMLElement();
  document.getSelection = () => ({
    rangeCount: 1, anchorNode: node, anchorOffset: 7, focusNode: node, focusOffset: 2,
    setBaseAndExtent: (...args) => { restored = args; },
  });
  await b.copy("[[Page]]");
  assert.deepEqual(restored, [node, 7, node, 2]);
  assert.deepEqual(b.warnings, []);
});
