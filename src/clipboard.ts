let requestId = 0;

// An in-flight browser write cannot be cancelled, but its retry and warning can.
export function cancelPendingCopy() {
  requestId++;
}

export async function copyToClipboard(text: string, onFailure: () => void) {
  const request = ++requestId;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // A browser can expose the API but reject a particular write.
  }

  if (request !== requestId) return;
  try {
    if (copySelection(text)) return;
  } catch {
    // Some browsers also reject the legacy copy command.
  }
  if (request === requestId) onFailure();
}

function rememberSelection(active: Element | null) {
  if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
    const { selectionStart, selectionEnd, selectionDirection } = active;
    if (selectionStart == null || selectionEnd == null) return;
    return () => active.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  }
  const selection = document.getSelection();
  if (!selection?.rangeCount) return;
  if (selection.rangeCount === 1) {
    // A Range alone loses the direction of a backward selection.
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    return () => selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
  }
  const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange());
  return () => {
    selection.removeAllRanges();
    for (const range of ranges) selection.addRange(range);
  };
}

function copySelection(text: string): boolean {
  if (!document.body || typeof document.execCommand !== "function") return false;
  const active = document.activeElement;
  const restoreSelection = rememberSelection(active);
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0";
  try {
    document.body.appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    // Never issue Copy against a different selection if focus was intercepted.
    return document.activeElement === area && area.selectionStart === 0 &&
      area.selectionEnd === area.value.length && document.execCommand("copy") === true;
  } finally {
    area.remove();
    try {
      if (active instanceof HTMLElement && active.isConnected) active.focus({ preventScroll: true });
      restoreSelection?.();
    } catch {
      // Roam may have replaced an editor or its selection during the copy.
    }
  }
}
