# Keep collaborator workspaces separate across Roam graphs

Completed · Unreleased

Prepared by Codex · Updated 2026-12-17

## Overview

A collaborator who uses two graphs in one browser should get back the tabs, panels and history they saved in each one. Give each account and graph its own Tabs and Panels storage key. Leave the original Roam Tabs data alone.

## The problem

[The Depot reviewer](https://github.com/Roam-Research/roam-depot/pull/1593#issuecomment-7809808012) flagged the account-only key. In a production build of [0.10.3](https://github.com/harpreetchima/roam-tabs-and-panels/tree/536363df2f1edb91eb906cb6c7e5aca3e576c171), Codex opened a split in a simulated first graph and then opened a second graph as the same collaborator. The second graph saved its own page on the left and the first graph’s page on the right. Both wrote to `ClientConfig-reader`. A [workspace](../src/split/model.ts) can include page titles, block excerpts and history, even for tabs that are now closed.

The original Roam Tabs also reads and writes this key. Its Depot mirror was unavailable, but the exact Depot commit is an ancestor of this repository. See [key selection and restore](https://github.com/harpreetchima/roam-tabs-and-panels/blob/0f330c511e6cc0bb8157f6fb7d9943d36a7a4976/src/config.tsx#L290-L354) and [save](https://github.com/harpreetchima/roam-tabs-and-panels/blob/0f330c511e6cc0bb8157f6fb7d9943d36a7a4976/src/config.tsx#L500-L541).

## Proposed solution

Use Roam’s graph type, graph name and signed-in user ID under the extension’s own prefix. Without a usable identity or the owner’s opt-in, skip browser storage. With no saved workspace, use the current graph’s **Initial Tabs for Visitors**. Collaborators may need to reopen their own tabs once. Hosted owners and offline users keep their existing Roam settings.

Apply the same graph identity check to navigation. A hosted graph and an offline graph can share a name and even a page UID, such as a daily note. Leave links to another graph to Roam. If the host identity changes before unload, stop adding pages to the previous workspace.

On encrypted graphs, keep the owner’s opt-in and restore the collaborator’s workspace from IDs, pins and layout. Read current labels from Roam after unlock. This keeps readable page titles and block excerpts out of new browser saves.

## Alternatives considered

- Keeping the old key, even as a fallback, can restore private labels from another graph. Adding only a prefix would still mix graphs. Deleting the old entry could erase another extension’s data.
- Roam settings already separate extensions, but an owner-installed extension can have read-only settings for collaborators. Moving those workspaces there would also change the browser-local behavior.
- On encrypted graphs, keeping tabs only in memory avoids writing any workspace metadata to disk. A refresh would also lose pins, layout and panel history. Saving IDs and layout instead lets the extension rebuild labels when the graph opens. This costs a lookup per open tab and leaves metadata, including daily note IDs that reveal dates, visible on the device.

## Scope and limitations

This prevents accidental reuse. Scripts running on the same origin can still access browser storage. The graph name, user ID and workspace metadata remain readable. This change adds no encryption, permissions, dependencies or automatic cleanup. A graph rename can leave an unused entry. Reusing the same name and type for a replacement graph remains a limitation.

## How implementation will proceed

First demonstrate the collision with a shared storage fixture. Then isolate restore and save together and verify that opt-in and role boundaries hold. Finally check graph links and route changes, document the one-time reset and run the full release build and tests.

## Risks and unresolved questions

The old key cannot establish which graph or extension owned it. No automatic migration is safe. A restored tab whose label Roam cannot resolve can display its ID. Mocked Roam APIs can verify the extension’s choices but cannot establish the timing of graph switches in every Roam client.

## What success looks like

Two graphs and two accounts can alternate in one browser without inheriting one another’s panels or changing one another’s saved values. The original key stays untouched. Same-name hosted and offline routes resolve only in the matching graph. Regular page navigation, Daily Notes and offline reloads still work.

---

## Implementation specification

### Current state

Inspected `harpreetchima/roam-tabs-and-panels` at `main` (`536363d`, 2026-12-17). [PR #19](https://github.com/harpreetchima/roam-tabs-and-panels/pull/19) established offline persistence. [PR #21](https://github.com/harpreetchima/roam-tabs-and-panels/pull/21) implements this plan on `chima/1593-address-security-review-feedback`. Follow [CI](../.github/workflows/ci.yml). Release and changes to the Depot submission remain separate decisions.

### Architecture and contracts

- [Configuration](../src/config.tsx) selects one workspace destination per load. Keep offline `Tabs`, hosted owner `Tabs-<uid>` and their existing settings fallbacks. The graph’s `ClientConfig` setting supplies visitor defaults.
- For an opted-in hosted collaborator, use `tabs-and-panels:<type>:<encoded name>:<encoded uid>`. Encode each variable component separately with `encodeURIComponent` to keep separators unambiguous. Never probe a less specific browser key.
- For encrypted collaborator saves, `serializeTabs` selects only the workspace metadata fields. The [workspace model](../src/split/model.ts) accepts missing titles and reconstructs the native tab mirror. Use `relabel` for open tabs on load and for history targets on navigation. Keep the full labels in memory for display.
- [Routes](../src/routes.ts) map Roam’s `hosted` to `#/app/` and `offline` to `#/offline/`. Compare the decoded name exactly. The API type belongs in the storage key.

### Implementation sequence

1. **S1 · Reproduce.** Build the base. Share one browser store across loads in [the extension tests](../tests/extension.test.mjs). Seed the old key, save a split and change graphs and users. Confirm the new tests fail on the base.
2. **S2 · Isolate persistence.** After S1, use the scoped destination for reads, immediate writes and retries on unload. Check that a missing identity or disabled setting produces zero browser accesses. Reload the first graph and verify its split and history.
3. **S3 · Check navigation.** Exercise both graph types in [the route tests](../tests/routes.test.mjs). In [link resolution](../src/links.ts) avoid retrying a different graph’s URL as a local title. In [navigation tracking](../src/hooks/useOnUidChangeElementClicked.tsx) distinguish foreign routes from local non-page views.
4. **S4 · Protect graph changes.** Bind visitor settings callbacks and commands to their original load. Discard any failed final save before installing a new settings API. Simulate a rejected save followed by a startup error and a stale settings panel. Neither may write to the new graph.
5. **S5 · Protect encrypted labels.** After S2, inspect every immediate and retried browser write. Check that pins, layout and history IDs survive without a title field anywhere. Change a page title and a block between loads, then verify both labels refresh. Run the full checks.

### Verification strategy

Run `./build.sh`, `npm run typecheck`, `node --test tests/*.test.mjs` and `test -s extension.js && test -s extension.css && test -s README.md`. Rebuild before testing changes to the extension. The lifecycle tests load the actual bundle with simulated storage and Roam APIs before the first layout tick. They check the saved values and access paths. They do not exercise browser rendering or a live shared graph.

### Deployment and recovery

No data conversion or release in this PR. A future release should call out the one-time collaborator reset. If a regression appears, disable **Collaborator Tabs** and reload before reverting, since 0.10.3 resumes using the shared key. Verify that visitor defaults still load and leave both generations of keys intact.

### Progress and decisions

- 2026-12-17 · Baseline build and 27 tests passed. The shared-store reproduction exposed the mixed split. A hosted graph also accepted an offline hash with the same name.
- Opus xhigh and Neon Extra independently traced the old-format restore followed by an immediate rewrite. Both recommended leaving the old entry untouched and keeping the existing Roam workspace settings.
- Both reviewers flagged the missing route type check. Neon also identified the loss of the active tab on a foreign route. Codex reproduced this and found that a starred link to a different graph fell back to a matching local title. When the API changed graphs ahead of unload, a page from the second graph entered the first graph’s history.
- Codex reproduced both of Neon’s additional write paths in fixtures. A rejected save followed by failed startup wrote once to the next graph. An old settings callback could publish visitor tabs to it. Guard both paths and keep the existing save queue.
- Neon raised an Auto-Focus overwrite concern. Roam documents that non-admin writes on an owner-installed extension have no effect. No cross-user overwrite was established. Keep that preference unchanged. Let Roam save its built-in **Collaborator Tabs** switch once, as documented.
- Both reviews raised plaintext storage. Harpreet chose to save IDs and layout for encrypted collaborator workspaces and look up labels in Roam. Codex verified changed page and block labels on reload using a development build with simulated Roam data. A separate four-process check using Node’s file-backed Web Storage preserved the first graph’s split across visits to a second graph and a second account.
- 2026-12-17 · S1–S5 implemented in [ba4b6b2](https://github.com/harpreetchima/roam-tabs-and-panels/commit/ba4b6b28ae9825997c91485e353a62352e41e59b). Clean production build, typecheck, all 39 tests and artifact checks passed locally on Node 26.13.1. The extended suite had 14 failures against the base, including assertions for the revised route contract.
- 2026-12-17 · [Live Chrome verification](https://github.com/harpreetchima/roam-tabs-and-panels/pull/21) on a shared, unencrypted graph confirmed the collaborator’s split, pin and history survived a refresh. The two developer installs had separate settings, so the collaborator’s test preference was set independently. A graph-wide install and live encrypted graph remain untested.
- 2026-12-17 · Keep owner workspace sync and existing privacy controls unchanged for this submission. The encrypted-graph change applies to collaborator browser saves.

### References

- [Roam Alpha API](https://roamdocs.fyi/developer-documentation/roam-alpha-api) documents graph types and nullable user IDs. [Roam Depot Extension API](https://roamdocs.fyi/developer-documentation/roam-depot-extension-api) documents settings scope and write permissions. [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) describes browser storage scope.
- [Persistent Sidebar](https://github.com/sweenzor/roam-persistent-sidebar/blob/4cb3289d1109566cc9c4ea95835d3833fbce1385/src/index.js#L17-L20) uses graph type and name. [Discourse Graph](https://github.com/DiscourseGraphs/discourse-graph/blob/2fe3d6f2a95bbd759d62788a5d416aef013adebd/apps/roam/src/utils/canvasSessionState.ts#L99-L114) encodes graph and user components separately.
- [Roam’s encrypted graph guide](https://roamdocs.fyi/help/encrypted-graphs) explains which fields Roam encrypts and what extensions can access. [Workspaces](https://github.com/mlava/workspaces/blob/161f5250eea3569f4851b3bc9083ecc9e3623d90/src/sidebar.js#L142-L159) and [Persistent Sidebar](https://github.com/sweenzor/roam-persistent-sidebar/blob/4cb3289d1109566cc9c4ea95835d3833fbce1385/src/sidebar.js#L14-L29) save page and block targets by ID. The latter also stores search queries for search windows.
