type RoamRoute = { kind: "page"; uid: string } | { kind: "daily-notes"; uid?: never };

// Pages and zoomed blocks share /page/<uid>. Only the graph root is Daily Notes.
export function parseRoamRoute(hash: string): RoamRoute | undefined {
  const match = /^#\/(?:app|offline)\/([^/?#]+)(?:\/page\/([^/?#]+))?\/?(?:\?.*)?$/.exec(hash);
  if (!match) return;
  try {
    if (decodeURIComponent(match[1]) !== window.roamAlphaAPI.graph.name) return;
    if (!match[2]) return { kind: "daily-notes" };
    return { kind: "page", uid: decodeURIComponent(match[2]) };
  } catch {
    // Ignore malformed percent escapes in either segment.
    return;
  }
}
