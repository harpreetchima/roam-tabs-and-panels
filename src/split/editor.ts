export type Editor = {blockUid: string; selection: {start: number; end: number}};

export function rememberEditor(el: HTMLTextAreaElement): Editor | undefined {
  let focusedUid: string | undefined;
  try {
    focusedUid = window.roamAlphaAPI.ui.getFocusedBlock()?.["block-uid"];
  } catch {
    // Roam can release the editor before the pane. Fall back to its DOM identity.
  }
  const uid = focusedUid && el.id.endsWith("-" + focusedUid)
    ? focusedUid : el.closest<HTMLElement>(".roam-block-container[data-block-uid]")?.dataset.blockUid || el.id.slice(-9);
  if (!uid || !el.id.endsWith("-" + uid)) return;
  return {blockUid: uid, selection: {start: el.selectionStart, end: el.selectionEnd}};
}
