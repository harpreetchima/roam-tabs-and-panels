type RoamRoute = { kind: "page"; uid: string } | { kind: "daily-notes" | "other"; uid?: never };

// Non-page views in this graph clear the active tab. A route for another
// graph must leave this workspace alone, even when the two names match.
export function parseRoamRoute(hash: string): RoamRoute | undefined {
  const match = /^#\/(app|offline)\/([^/?#]+)(\/[^?#]*)?(?:\?.*)?$/.exec(hash);
  if (!match) return;
  const [, prefix, name, path] = match;
  const graph = window.roamAlphaAPI.graph;
  if (graph?.type !== (prefix === "app" ? "hosted" : "offline")) return;
  try {
    if (decodeURIComponent(name) !== graph.name) return;
    if (!path || path === "/") return { kind: "daily-notes" };
    if (!path.startsWith("/page/")) return { kind: "other" };
    const page = /^\/page\/([^/]+)\/?$/.exec(path);
    if (page) return { kind: "page", uid: decodeURIComponent(page[1]) };
  } catch {
    // Ignore malformed percent escapes in either segment.
    return;
  }
}
