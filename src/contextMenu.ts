import { ContextMenu } from "@blueprintjs/core";

// Blueprint's static ContextMenu mounts its own root under document.body, outside
// the tab strip's React root. Track which pane and tab opened it so it can be
// closed when that tab disappears, the layout changes, or the extension unloads.
let owner: { tabKey: string; escaped: boolean } | null = null;

// Blueprint's close callback doesn't say whether a menu item was chosen or
// Escape dismissed the menu. Observe the key only inside the menu.
export function onTabMenuKeyDown({ key }: Pick<KeyboardEvent, "key">) {
  if (owner) owner.escaped = key === "Escape";
}

export function showTabContextMenu(
  tabKey: string,
  menu: JSX.Element,
  offset: { left: number; top: number },
  keyboardTrigger?: HTMLElement
) {
  const opened = { tabKey, escaped: false };
  owner = opened;
  ContextMenu.show(menu, offset, () => {
    if (owner !== opened) return;
    owner = null;
    if (opened.escaped && keyboardTrigger?.isConnected) keyboardTrigger.focus({ preventScroll: true });
  });
}

export function closeTabContextMenu() {
  if (!owner) return;
  owner = null;
  try { ContextMenu.hide(); }
  catch (error) { console.error("Tabs and Panels: could not close the menu", error); }
}

/** Close a menu whose tab or layout no longer exists. */
export function syncTabContextMenu(tabKeys: readonly string[]) {
  if (owner && !tabKeys.includes(owner.tabKey)) closeTabContextMenu();
}
