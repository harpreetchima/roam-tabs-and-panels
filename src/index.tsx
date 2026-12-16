import { extension_helper } from "./helper";
import { initConfig, stopConfig, disposeConfig, handleNavigation, openNativeLink } from "./config";
import { disposeHorizontalApp } from "./extension";
import { disposeSwitchCommand } from "./SwitchCommand";
import { disposeSplit } from "./split/Layout";
import { disposeSplitViews } from "./split/views";
import { initNavigationTracking } from "./hooks/useOnUidChangeElementClicked";
import type { RoamExtensionAPI } from "roam-types";

let generation = 0;

async function onload({ extensionAPI }: { extensionAPI: RoamExtensionAPI }) {
  // A newer load or unload can arrive while the previous workspace is saving.
  // Only the latest request may install listeners in this module.
  const request = ++generation;
  await extension_helper.uninstall();
  if (request !== generation) return;
  // Flush settings last so a slow save cannot keep overlays/listeners mounted.
  extension_helper.on_uninstall(disposeConfig);
  extension_helper.on_uninstall(disposeSplitViews);
  extension_helper.on_uninstall(disposeSplit);
  extension_helper.on_uninstall(disposeHorizontalApp);
  extension_helper.on_uninstall(disposeSwitchCommand);
  let stopNavigation = () => {};
  extension_helper.on_uninstall(() => stopNavigation());
  // Disposers run in reverse: disable state work before any asynchronous cleanup.
  extension_helper.on_uninstall(stopConfig);
  try {
    initConfig(extensionAPI);
    if (request !== generation) return extension_helper.uninstall();
    stopNavigation = initNavigationTracking((uid, newTab) => {
      void handleNavigation(uid, newTab);
    }, openNativeLink);
  } catch (error) {
    await extension_helper.uninstall();
    throw error;
  }
}

function onunload() {
  generation++;
  return extension_helper.uninstall();
}
export default { onload, onunload };
