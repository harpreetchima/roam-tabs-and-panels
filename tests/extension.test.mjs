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

function graph({ type = "offline", name = "test", uid = "owner", admin = false, local = new Map() } = {}) {
  const saved = new Map();
  const reads = [];
  globalThis.localStorage = {
    getItem(key) { reads.push(key); return local.get(key) ?? null; },
    setItem: (key, value) => local.set(key, value),
  };
  const commands = [];
  const panels = [];
  window.location = { hash: `#/${type === "offline" ? "offline" : "app"}/${encodeURIComponent(name)}/page/A` };
  window.roamAlphaAPI = {
    graph: { type, name },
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
  return { saved, local, reads, commands, panels, extensionAPI };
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
  assert.deepEqual(host.reads, []);
  assert.equal(host.local.size, 0);
});

test("hosted owners keep per-user settings and collaborators need opt-in", async () => {
  const owner = graph({ type: "hosted", admin: true });
  await extension.onload(owner);
  await extension.onunload();
  assert.deepEqual([...owner.saved.keys()], ["Tabs-owner"]);
  assert.deepEqual(owner.reads, []);
  assert.equal(owner.local.size, 0);
  assert.ok(owner.panels[0].settings.some(s => s.id === "ClientCanSaveConfig"));

  const collaborator = graph({ type: "hosted", uid: "reader" });
  await extension.onload(collaborator);
  await extension.onunload();
  assert.equal(collaborator.saved.size, 0);
  assert.equal(collaborator.local.size, 0);
  assert.deepEqual(collaborator.reads, []);

  collaborator.saved.set("ClientCanSaveConfig", true);
  await extension.onload(collaborator);
  await extension.onunload();
  assert.deepEqual([...collaborator.local.keys()], ["tabs-and-panels:hosted:test:reader"]);
  assert.deepEqual([...collaborator.saved.keys()], ["ClientCanSaveConfig"]);
});

test("collaborator splits and history stay with their graph and account in one browser", async () => {
  const local = new Map();
  async function visit(name, uid, page, split = false) {
    const host = graph({ type: "hosted", name, uid, local });
    host.saved.set("ClientCanSaveConfig", true);
    window.location.hash = `#/app/${name}/page/${page}`;
    await extension.onload(host);
    if (split) host.commands.find(c => c.label.endsWith(": Split Right")).callback();
    await extension.onunload();
    return JSON.parse(local.get(host.reads[0])).panes;
  }

  await visit("alpha", "reader", "Private", true);
  const firstKey = "tabs-and-panels:hosted:alpha:reader";
  const first = local.get(firstKey);
  for (const [name, uid] of [["beta", "reader"], ["alpha", "other"]]) {
    const panes = await visit(name, uid, "Public");
    assert.equal(panes.length, 1);
    assert.deepEqual(panes[0].history.map(item => item.uid), ["Public"]);
    assert.equal(local.get(firstKey), first);
  }
  assert.equal(local.size, 3);
  const restored = await visit("alpha", "reader", "Return");
  assert.deepEqual(restored.map(p => p.activeUid), ["Return", "Private"]);
  assert.deepEqual(restored[0].history.map(item => item.uid), ["Private", "Return"]);
});

test("first load uses visitor defaults and leaves the original Roam Tabs key alone", async () => {
  const host = graph({ type: "hosted", uid: "reader" });
  const original = JSON.stringify({ tabs: [{ uid: "Legacy" }] });
  host.local.set("ClientConfig-reader", original);
  host.saved.set("ClientCanSaveConfig", true);
  host.saved.set("ClientConfig", { tabs: [{ uid: "Welcome" }] });
  await extension.onload(host);
  await extension.onunload();
  const key = "tabs-and-panels:hosted:test:reader";
  assert.deepEqual(host.reads, [key]);
  assert.equal(host.local.get("ClientConfig-reader"), original);
  assert.deepEqual(JSON.parse(host.local.get(key)).tabs.map(t => t.uid), ["Welcome", "A"]);
});

test("no browser access without graph identity, a signed-in user and explicit opt-in", async () => {
  for (const [type, name, uid, allowed] of [
    ["hosted", "test", null, true], ["hosted", "", "reader", true],
    [null, "test", "reader", true], ["hosted", "test", "reader", "false"],
  ]) {
    const host = graph({ type, name, uid });
    host.saved.set("ClientCanSaveConfig", allowed);
    host.saved.set("ClientConfig", { tabs: [{ uid: "Welcome" }] });
    await extension.onload(host);
    await extension.onunload();
    assert.deepEqual(host.reads, []);
    assert.equal(host.local.size, 0);
  }
});

test("foreign routes do not replace or clear the active tab before a graph switch", async () => {
  const host = graph({ type: "hosted", admin: true });
  await extension.onload(host);
  for (const hash of ["#/offline/test/page/B", "#/app/other/page/C"]) {
    window.location.hash = hash;
    window.dispatchEvent(new Event("hashchange"));
    await Promise.resolve();
  }
  await extension.onunload();
  const { activeTab, panes } = host.saved.get("Tabs-owner");
  assert.equal(activeTab?.uid, "A");
  assert.deepEqual(panes[0].history.map(item => item.uid), ["A"]);
});

test("a failed immediate write retries only the scoped key on unload", async t => {
  t.mock.method(console, "error", () => {});
  const host = graph({ type: "hosted", name: "Alpha:Project", uid: "reader" });
  window.roamAlphaAPI.graph.isEncrypted = true;
  host.saved.set("ClientCanSaveConfig", true);
  const writes = [];
  localStorage.setItem = (key, value) => {
    writes.push({ key, value });
    if (writes.length === 1) throw Error("Storage temporarily unavailable");
    host.local.set(key, value);
  };
  await extension.onload(host);
  const immediate = writes.length;
  await extension.onunload();
  const key = "tabs-and-panels:hosted:Alpha%3AProject:reader";
  assert.equal(immediate, 1);
  assert.deepEqual(writes.map(w => w.key), [key, key]);
  for (const { value } of writes) assert.doesNotMatch(value, /"title"/);
  assert.equal(JSON.parse(host.local.get(key)).activeTab.uid, "A");
});

test("same-graph non-page routes still deselect the active tab", async () => {
  for (const hash of ["#/offline/test", "#/offline/test/search"]) {
    const host = graph();
    await extension.onload(host);
    window.location.hash = hash;
    window.dispatchEvent(new Event("hashchange"));
    await extension.onunload();
    assert.equal(host.saved.get("Tabs").activeTab, undefined);
    assert.equal(host.saved.get("Tabs").tabs[0].uid, "A");
  }
});

test("a graph or account change before unload cannot mix new pages into the old workspace", async () => {
  for (const change of ["graph", "account"]) {
    const host = graph({ type: "hosted", uid: "reader" });
    host.saved.set("ClientCanSaveConfig", true);
    await extension.onload(host);
    const before = new Map(host.local);
    if (change === "graph") window.roamAlphaAPI.graph.name = "next";
    else window.roamAlphaAPI.user.uid = () => "next";
    window.location.hash = `#/app/${window.roamAlphaAPI.graph.name}/page/B`;
    window.dispatchEvent(new Event("hashchange"));
    await Promise.resolve();
    await extension.onunload();
    assert.deepEqual(host.local, before);
  }
});

test("a rejected final save cannot be retried through the next graph's settings API", async t => {
  t.mock.method(console, "error", () => {});
  const first = graph();
  first.extensionAPI.settings.set = async () => { throw Error("Save unavailable"); };
  await extension.onload(first);
  await extension.onunload();

  const second = graph({ name: "next" });
  second.extensionAPI.settings.get = () => { throw Error("Settings unavailable"); };
  await assert.rejects(extension.onload(second), /Settings unavailable/);
  assert.equal(second.saved.size, 0);
});

test("an old visitor settings panel cannot publish page titles to a new graph", async t => {
  window.React.createElement = (component, props) => ({ component, props });
  t.after(() => { delete window.React.createElement; });
  const first = graph({ type: "hosted", admin: true });
  await extension.onload(first);
  const panel = first.panels[0].settings.find(s => s.id === "Client").action.component();
  await extension.onunload();

  const second = graph({ type: "hosted", name: "next", admin: true });
  await extension.onload(second);
  panel.props.onSave([{ value: "A", label: "Private" }]);
  await extension.onunload();
  assert.equal(second.saved.has("ClientConfig"), false);
});

test("encrypted collaborator tabs restore pins and splits without storing readable labels", async () => {
  const host = graph({ type: "hosted", uid: "reader" });
  window.roamAlphaAPI.graph.isEncrypted = true;
  host.saved.set("ClientCanSaveConfig", true);
  host.saved.set("ClientConfig", { tabs: [{ uid: "G", title: "Visitor title" }] });
  const entity = {
    ":block/uid": "A", ":block/string": "Private block",
    ":block/page": { ":block/uid": "P", ":node/title": "Private page" },
  };
  window.roamAlphaAPI.data.pull = () => ({ ":block/uid": "G", ":node/title": "Visitor title" });
  window.roamAlphaAPI.data.async.pull = async () => entity;
  const snapshots = [];
  localStorage.setItem = (key, value) => {
    snapshots.push(value);
    host.local.set(key, value);
  };
  await extension.onload(host);
  host.commands.find(c => c.label.endsWith(": Pin")).callback();
  host.commands.find(c => c.label.endsWith(": Split Right")).callback();
  await extension.onunload();
  const key = "tabs-and-panels:hosted:test:reader";
  const saved = host.local.get(key);
  const { panes } = JSON.parse(saved);
  assert.deepEqual(panes.map(p => p.activeUid), ["A", "A"]);
  assert.equal(panes[1].tabs[0].pin, true);
  assert.equal(panes[1].tabs[0].pageUid, "P");
  assert.equal(panes[0].history[0].uid, "A");

  const lookedUp = new Set();
  window.roamAlphaAPI.data.pull = (_, [, uid]) => {
    lookedUp.add(uid);
    return uid === "A" ? entity : { ":block/uid": uid, ":node/title": "Current visitor title" };
  };
  await extension.onload(host);
  await extension.onunload();
  assert.deepEqual(lookedUp, new Set(["A", "G"]));
  for (const value of snapshots) assert.doesNotMatch(value, /"title"|Private|visitor title/i);
});
