# Changelog

## [Unreleased](https://github.com/harpreetchima/roam-tabs-and-panels/compare/v0.10.3...main)

**If you use Collaborator Tabs**, you may need to reopen your tabs once after updating. Earlier versions shared a browser storage entry with Roam Tabs. Tabs and Panels leaves that entry untouched and starts with the current graph’s visitor defaults and active page.

### Fixed

- In the tab menu opened with `Shift + F10`, `Escape` returns focus to the same tab in the same panel. `Enter` and `Space` activate the focused menu item.
- Following a link to another graph no longer replaces or clears your active tab, even when a hosted graph and an offline graph have the same name.

### Security

- **Collaborator Tabs** keeps tabs, split panels and history separate for each graph and account in the same browser. Opening one graph can no longer restore or overwrite another graph’s saved workspace.
- Switching graphs no longer lets a failed save or an old settings panel write tabs to the next graph.
- On encrypted graphs, **Collaborator Tabs** saves page and block IDs, pins, layout and history by ID. It looks up labels in Roam when you return, keeping page titles and block excerpts out of new browser saves.

## 0.10.3 - 2026-12-16

### Fixed

- **Copy Page Reference** uses the new title if the page was renamed while the tab menu was open.
- If Roam can’t find the page, **Copy Page Reference** warns you and leaves your clipboard unchanged.
- If copying a page or block reference fails, Tabs and Panels tries once more and restores your text selection. If both attempts fail, you’ll see a warning.
- If you try again and copying still fails, the warning’s five-second timer starts over.

[Compare 0.10.2 and 0.10.3](https://github.com/harpreetchima/roam-tabs-and-panels/compare/v0.10.2...v0.10.3)

## 0.10.2 - 2026-12-16

### Fixed

- In offline graphs, opening a page creates a tab. Following a link updates the active tab, and Ctrl/Cmd-click or middle-click opens a new one.
- Offline graphs now restore your open tabs, split panels and focused panel when you reload Roam. No setup is needed.
- In offline graphs, selecting a **Find or Create** result in a split panel keeps Daily Notes open on the left.
- Disabling or reloading the extension removes its tab bars, menus and split panels even if Roam has already closed the editor.
- Closing the last split restores the previous column layout, including custom widths set by your theme.

[Compare 0.10.1 and 0.10.2](https://github.com/harpreetchima/roam-tabs-and-panels/compare/v0.10.1...v0.10.2)

## 0.10.1

### Fixed

- A tab follows what it shows. Zooming into another block, or clicking a breadcrumb back up to the page, updates the tab's title, so a tab turns from a page tab into a block tab and back as you navigate.
- Tab titles refresh after you finish editing a block, so a block tab's title keeps up with the block's text.
- Opening a page or block that another tab already shows switches to that tab, based on what each tab shows now rather than what it was first opened on.
- On a tab showing a block, the tab menu offers **Copy Block Reference** and copies a block reference. **Copy Page Reference** on a page tab uses the page's current title, even after a rename.
- **Open in Sidebar** and `Shift + click` on a tab open what the tab currently shows, not the block it was first opened on.

## 0.10.0

First release of **Tabs and Panels**, forked from [Roam Tabs](https://github.com/dawushi97/roam-tabs). These notes compare it with the Roam Tabs version currently in Roam Depot.

### Changing over from Roam Tabs

- Disable or uninstall **Roam Tabs** before enabling **Tabs and Panels** so the two do not conflict.
- Open tabs and settings do not carry over. Your tab strip starts fresh.

### Added

- **Split panels.** Open pages and zoomed blocks side by side in two or more columns. Each panel has its own tab strip and `←` / `→` history, and its pages stay live and editable. The leftmost panel is always Roam's native view.
  - Split with **Split Right** in a tab's menu, the `Tabs and Panels: Split Right` command, or `Ctrl/Cmd + Alt + click` on a link.
  - Drag a tab to a reading margin, a panel edge, or a divider to split, or onto another panel's strip to move it there.
  - Drag a divider to resize panels. Double-click it to make them equal, or focus it and press `←` / `→`.
  - New commands: `Focus Next Panel`, `Focus Previous Panel`, and `Close Current Panel`.
  - Find or Create, left-sidebar links, and the Tab Switcher open in the focused panel.
  - Mouse Back/Forward buttons step through the history of the panel under the pointer.
  - Roam's page width setting applies to every panel. If the window gets too narrow, panels are saved and return when it widens.
- **Tabs in the topbar.** Tabs sit in Roam's topbar between the left controls and the right icons, as pills in a rounded track, instead of in a separate bar below it.
- A `+` button beside each tab strip opens Find or Create and adds the page or block as a new tab in that panel.
- Middle-click a link to open it in a new tab, and middle-click an unpinned tab to close it.
- `Ctrl/Cmd + click` a block bullet, block reference, or zoom breadcrumb to open that block in its own tab.
- **Auto-Focus New Tabs** setting and `Tabs and Panels: Toggle Auto-Focus New Tabs` command. Turn it off to open new tabs in the background.
- **Split Right** in the tab menu.
- Keyboard navigation in the tab strip: `←` / `→` / `Home` / `End` to move, `Enter` / `Space` to switch, `Delete` / `Backspace` to close, and `Shift + F10` for the tab menu.
- The tab strip scrolls sideways with faded edges when it overflows, and plain mouse-wheel scrolling moves it.
- Tabs grow in when opened and collapse when closed, unless the system asks for reduced motion.
- Works without extra CSS in default Roam, Roam Studio, and light and dark themes. Optional `--roam-tabs-track` and `--roam-tabs-hairline` properties tune the track and the line under the topbar.

### Changed

- Renamed to **Tabs and Panels**. Settings live under **Settings → Tabs and Panels**, and commands start with `Tabs and Panels:`.
- Plain clicks always navigate the current tab. Use `Ctrl/Cmd + click` or middle-click to open a new tab.

### Removed

- **Stack Mode**, along with the **Tab Display Mode**, **Stack Page Width**, and **Remember Last Edited Block** settings and the mode-switch commands. Split panels replace it.
- **Auto Mode** and the `Roam Tabs: Toggle Auto Mode` command.

### Fixed

- `Ctrl/Cmd + click` reliably opens a new tab from Roam's page and block references, and no longer carries over to later clicks in the editor or menus.
- Switching tabs quickly no longer opens pages out of order.
- Dropping a dragged tab no longer starts Roam's file import.
- Dragging to reorder in the Tab Switcher cleans up after itself when you filter, close the switcher, or disable the extension.
- Collaborator tabs are saved immediately.
- Disabling or reloading the extension removes everything it added to Roam.
