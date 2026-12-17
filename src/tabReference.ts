import type { Tab } from "./type";

export function referenceMenuItem({ uid, pageUid }: Tab, copy: (text: string) => void, onMissingPage: () => void) {
  if (pageUid) return { text: "Copy Block Reference", onClick: () => copy(`((${uid}))`) };
  return {
    text: "Copy Page Reference",
    onClick() {
      // The page may have been renamed or deleted while the menu was open.
      const title = window.roamAlphaAPI.data.pull("[:node/title]", [":block/uid", uid])?.[":node/title"];
      if (typeof title !== "string" || !title) return onMissingPage();
      copy(`[[${title}]]`);
    },
  };
}
