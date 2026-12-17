import assert from "node:assert/strict";
import test from "node:test";
import { parseRoamRoute } from "../src/routes.ts";

globalThis.window = { roamAlphaAPI: {} };

for (const prefix of ["app", "offline"]) {
  const graph = { type: prefix === "app" ? "hosted" : "offline", name: "Test Graph" };
  const root = `#/${prefix}/Test%20Graph`;

  test(`${prefix} resolves page and block UIDs in the current graph`, () => {
    window.roamAlphaAPI.graph = graph;
    assert.deepEqual(parseRoamRoute(`${root}/page/12-16-2026`), { kind: "page", uid: "12-16-2026" });
    assert.deepEqual(parseRoamRoute(`${root}/page/a%2Db?view=1`), { kind: "page", uid: "a-b" });
  });

  test(`${prefix} recognizes Daily Notes only at the current graph root`, () => {
    window.roamAlphaAPI.graph = graph;
    assert.deepEqual(parseRoamRoute(root), { kind: "daily-notes" });
    assert.deepEqual(parseRoamRoute(`${root}/`), { kind: "daily-notes" });
    assert.deepEqual(parseRoamRoute(`${root}/search`), { kind: "other" });
    assert.equal(parseRoamRoute(`#/${prefix}/Other`), undefined);
    assert.equal(parseRoamRoute(`#/${prefix}/Other/page/abc`), undefined);
  });

  test(`${prefix} ignores a same-name graph of the other type`, () => {
    window.roamAlphaAPI.graph = graph;
    const other = `#/${prefix === "app" ? "offline" : "app"}/Test%20Graph`;
    assert.equal(parseRoamRoute(other), undefined);
    assert.equal(parseRoamRoute(`${other}/page/12-16-2026`), undefined);
  });

  test(`${prefix} ignores incomplete or malformed routes`, () => {
    window.roamAlphaAPI.graph = graph;
    assert.equal(parseRoamRoute(`${root}/page/`), undefined);
    assert.equal(parseRoamRoute(`${root}/page/%FF`), undefined);
    assert.equal(parseRoamRoute(`#/${prefix}/%GG/page/abc`), undefined);
  });
}

test("unknown prefixes are ignored", () => {
  assert.equal(parseRoamRoute("#/other/Test%20Graph/page/abc"), undefined);
});
