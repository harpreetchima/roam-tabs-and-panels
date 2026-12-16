import assert from "node:assert/strict";
import test from "node:test";
import { parseRoamRoute } from "../src/routes.ts";

globalThis.window = { roamAlphaAPI: { graph: { name: "Test Graph" } } };

for (const prefix of ["app", "offline"]) {
  const root = `#/${prefix}/Test%20Graph`;

  test(`${prefix} resolves page and block UIDs in the current graph`, () => {
    assert.deepEqual(parseRoamRoute(`${root}/page/12-16-2026`), { kind: "page", uid: "12-16-2026" });
    assert.deepEqual(parseRoamRoute(`${root}/page/a%2Db?view=1`), { kind: "page", uid: "a-b" });
  });

  test(`${prefix} recognizes Daily Notes only at the current graph root`, () => {
    assert.deepEqual(parseRoamRoute(root), { kind: "daily-notes" });
    assert.deepEqual(parseRoamRoute(`${root}/`), { kind: "daily-notes" });
    assert.equal(parseRoamRoute(`${root}/search`), undefined);
    assert.equal(parseRoamRoute(`#/${prefix}/Other`), undefined);
    assert.equal(parseRoamRoute(`#/${prefix}/Other/page/abc`), undefined);
  });

  test(`${prefix} ignores incomplete or malformed routes`, () => {
    assert.equal(parseRoamRoute(`${root}/page/`), undefined);
    assert.equal(parseRoamRoute(`${root}/page/%FF`), undefined);
    assert.equal(parseRoamRoute(`#/${prefix}/%GG/page/abc`), undefined);
  });
}

test("unknown prefixes are ignored", () => {
  assert.equal(parseRoamRoute("#/other/Test%20Graph/page/abc"), undefined);
});
