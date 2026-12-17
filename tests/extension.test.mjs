import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import test from "node:test";

// Exercise the build Roam loads. Unload before the first render tick to keep these
// lifecycle and storage tests independent of the browser's layout engine.
globalThis.window = Object.assign(new EventTarget(), {
  React: { createRef: () => ({ current: null }) }, Blueprint: { Core: {}, Select: {} }, navigation: new EventTarget(),
});
globalThis.document = new EventTarget();
globalThis.cancelAnimationFrame = () => {};
const { default: extension } = await import("../extension.js");

function graph({ type = "offline", uid = "owner", admin = false } = {}) {
  const saved = new Map();
  const local = new Map();
  globalThis.localStorage = { getItem: key => local.get(key), setItem: (key, value) => local.set(key, value) };
  const commands = [];
  const panels = [];
  window.location = { hash: `#/${type === "offline" ? "offline" : "app"}/test/page/A` };
  window.roamAlphaAPI = {
    graph: { type, name: "test" },
    user: { uid: () => uid, isAdmin: () => admin },
    data: { async: { pull: async (_, [, id]) => ({ ":block/uid": id, ":node/title": id }) } },
  };
  const extensionAPI = {
    settings: {
      get: key => saved.get(key),
      set: async (key, value) => saved.set(key, structuredClone(value)),
      panel: { create: panel => panels.push(panel) },
    },
    ui: { commandPalette: { addCommand: command => commands.push(command) } },
  };
  return { saved, local, commands, panels, extensionAPI };
}

test("an unload supersedes a load before setup begins", async () => {
  const host = graph();
  await Promise.all([extension.onload(host), extension.onunload()]);
  assert.equal(host.commands.length, 0);
  assert.equal(getEventListeners(window, "hashchange").length, 0);
});

test("overlapping loads install just one navigation handler", async () => {
  const first = graph();
  const latest = graph();
  await Promise.all([extension.onload(first), extension.onload(latest)]);
  assert.equal(first.panels.length, 0);
  assert.equal(latest.panels.length, 1);
  assert.equal(getEventListeners(window, "hashchange").length, 1);
  await extension.onunload();
  assert.equal(getEventListeners(window, "hashchange").length, 0);
});

test("a load waiting on a slow final write cannot outlive a later unload", async () => {
  const previous = graph();
  const write = Promise.withResolvers();
  previous.extensionAPI.settings.set = () => write.promise;
  await extension.onload(previous);
  const unloading = extension.onunload();
  const next = graph();
  const loading = extension.onload(next);
  const last = extension.onunload();
  write.resolve();
  await Promise.all([unloading, loading, last]);
  assert.equal(next.panels.length, 0);
  assert.equal(getEventListeners(window.navigation, "currententrychange").length, 0);
});

test("offline tabs and splits survive a reload with no user UID or sharing role", async () => {
  const host = graph();
  await extension.onload(host);
  host.commands.find(c => c.label.endsWith(": Split Right")).callback();
  await extension.onunload();
  assert.equal(host.saved.get("Tabs").panes.length, 2);
  assert.deepEqual(host.panels[0].settings.map(s => s.id), ["AutoFocusNewTab"]);

  window.roamAlphaAPI.user.uid = () => null;
  window.location.hash = "#/offline/test/page/B";
  await extension.onload(host);
  await extension.onunload();
  const { panes } = host.saved.get("Tabs");
  assert.deepEqual(panes.map(p => p.activeUid), ["B", "A"]);
  assert.deepEqual([...host.saved.keys()], ["Tabs"]);
});

test("hosted owners keep per-user settings and collaborators need opt-in", async () => {
  const owner = graph({ type: "hosted", admin: true });
  await extension.onload(owner);
  await extension.onunload();
  assert.deepEqual([...owner.saved.keys()], ["Tabs-owner"]);
  assert.ok(owner.panels[0].settings.some(s => s.id === "ClientCanSaveConfig"));

  const collaborator = graph({ type: "hosted", uid: "reader" });
  await extension.onload(collaborator);
  await extension.onunload();
  assert.equal(collaborator.saved.size, 0);
  assert.equal(collaborator.local.size, 0);

  collaborator.saved.set("ClientCanSaveConfig", true);
  await extension.onload(collaborator);
  await extension.onunload();
  assert.deepEqual([...collaborator.local.keys()], ["ClientConfig-reader"]);
  assert.deepEqual([...collaborator.saved.keys()], ["ClientCanSaveConfig"]);
});
