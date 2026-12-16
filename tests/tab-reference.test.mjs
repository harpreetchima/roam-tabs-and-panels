import assert from "node:assert/strict";
import test from "node:test";
import { referenceMenuItem } from "../src/tabReference.ts";

function menu(tab) {
  const copied = [];
  const notices = [];
  const lookups = [];
  const pages = new Map([["page", "Original"]]);
  globalThis.window = { roamAlphaAPI: { data: {
    pull(fields, key) {
      lookups.push([fields, key]);
      return pages.has(key[1]) ? { ":node/title": pages.get(key[1]) } : null;
    },
  } } };
  const item = referenceMenuItem(tab, text => copied.push(text), () => notices.push("missing"));
  return { item, pages, copied, lookups, notices };
}

test("opening a page menu does no lookup and Copy reads the title after a rename", () => {
  const { item, pages, copied, lookups, notices } = menu({ uid: "page", title: "Cached" });
  assert.equal(item.text, "Copy Page Reference");
  assert.deepEqual(lookups, []);
  pages.set("page", "Renamed");
  item.onClick();
  assert.deepEqual(lookups, [["[:node/title]", [":block/uid", "page"]]]);
  assert.deepEqual(copied, ["[[Renamed]]"]);
  assert.deepEqual(notices, []);
});

test("a deleted page triggers one warning on Copy and leaves the clipboard alone", () => {
  const { item, pages, copied, notices } = menu({ uid: "page", title: "Cached" });
  pages.delete("page");
  assert.deepEqual(notices, []);
  item.onClick();
  assert.deepEqual(notices, ["missing"]);
  assert.deepEqual(copied, []);
});

test("a block menu copies the block UID without looking up its parent page", () => {
  const { item, copied, lookups, notices } = menu({ uid: "block", pageUid: "page", title: "Block excerpt…" });
  assert.equal(item.text, "Copy Block Reference");
  item.onClick();
  assert.deepEqual(copied, ["((block))"]);
  assert.deepEqual(lookups, []);
  assert.deepEqual(notices, []);
});
