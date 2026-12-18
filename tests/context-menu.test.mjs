import assert from "node:assert/strict";
import test from "node:test";
import { ContextMenu } from "@blueprintjs/core";
import * as tabs from "../src/contextMenu.ts";

function menu(t) {
  let dismiss;
  t.mock.method(ContextMenu, "show", (_menu, _offset, onClose) => { dismiss = onClose; });
  t.mock.method(ContextMenu, "hide", () => dismiss());
  return (pane, trigger) => {
    tabs.showTabContextMenu(JSON.stringify([pane, "same-page"]), {}, { left: 0, top: 0 }, trigger);
    return dismiss;
  };
}

test("Escape returns focus to the invoking tab in the correct panel when Blueprint closes", t => {
  const open = menu(t);
  const left = { isConnected: true, focus: t.mock.fn() };
  const right = { isConnected: true, focus: t.mock.fn() };
  const stale = open("left", left);
  const dismiss = open("right", right);
  tabs.onTabMenuKeyDown({ key: "Escape" });
  stale();
  assert.equal(left.focus.mock.callCount(), 0);
  assert.equal(right.focus.mock.callCount(), 0);
  dismiss();
  assert.equal(right.focus.mock.callCount(), 1);
  assert.deepEqual(right.focus.mock.calls[0].arguments, [{ preventScroll: true }]);
});

test("menu actions, outside clicks, removed tabs and forced cleanup leave focus alone", t => {
  const open = menu(t);
  const tab = { isConnected: true, focus: t.mock.fn() };
  const select = open("left", tab);
  tabs.onTabMenuKeyDown({ key: "Enter" });
  select();
  open("left", tab)();
  const pointer = open("left");
  tabs.onTabMenuKeyDown({ key: "Escape" });
  pointer();
  open("left", tab);
  tabs.onTabMenuKeyDown({ key: "Escape" });
  tabs.syncTabContextMenu([]);
  const removed = open("left", tab);
  tabs.onTabMenuKeyDown({ key: "Escape" });
  tab.isConnected = false;
  removed();
  assert.equal(tab.focus.mock.callCount(), 0);
});
