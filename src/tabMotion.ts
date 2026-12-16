// Open and close motion for the horizontal tab strip.
//
// A tab that joins a pane grows from zero width, so the track and the + slide out
// with it. A closed tab collapses the same way. React has already removed a closed
// tab's node when this runs, so the collapse plays on an inert copy put back in its
// place. Both are skipped when the system asks for reduced motion.

const DURATION = 220;
const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// [collapsed, resting]. The resting width is the tab's size before flex shrinking,
// which is what an explicit width resolves against, so the motion ends exactly on
// the laid-out strip even when the strip is full. The negative margin takes up the
// gap the tab adds to the track.
function frames(tab: HTMLElement): [Keyframe, Keyframe] {
  const flex = tab.style.flex;
  tab.style.flex = "none";
  const {width, paddingLeft, paddingRight} = getComputedStyle(tab);
  tab.style.flex = flex;
  const gap = parseFloat(getComputedStyle(tab.parentElement!).columnGap) || 0;
  return [
    {width: "0px", minWidth: "0px", paddingLeft: "0px", paddingRight: "0px", marginLeft: `${-gap}px`},
    {width, minWidth: "0px", paddingLeft, paddingRight, marginLeft: "0px"},
  ];
}

export type TabMotion = { finished: Promise<void>; cancel: () => void };

// Treat the label and button fades, width animation and scroll follow as one
// operation. A closing tab is a disposable copy; an opening tab belongs to React.
function play(tab: HTMLElement, opening: boolean, update: () => void): TabMotion {
  const [collapsed, resting] = frames(tab);
  // Resolve the selected tab's width before fading its copy out.
  if (!opening) tab.classList.remove("roam-tab-active");
  const timing: KeyframeAnimationOptions = {duration: DURATION, fill: opening ? "none" : "forwards"};
  const fade = opening ? [{opacity: 0, offset: 0}, {opacity: 0, offset: 0.35}] : [{opacity: 0, offset: 0.5}, {opacity: 0, offset: 1}];
  const children = Array.from(tab.children, child => child.animate(fade, timing));
  const motion = tab.animate(opening ? [collapsed, resting] : [resting, collapsed], {...timing, easing: EASING});
  let frame = 0;
  function follow() {
    update();
    if (motion.playState === "running") frame = requestAnimationFrame(follow);
  }
  if (opening) frame = requestAnimationFrame(follow);
  function cleanup() {
    cancelAnimationFrame(frame);
    children.forEach(child => child.cancel());
    if (!opening) tab.remove();
  }
  const finished = motion.finished.then(() => {
    cleanup();
    update();
  }, cleanup);
  return { finished, cancel: () => motion.cancel() };
}

export function openTab(tab: HTMLElement, follow: () => void): TabMotion | undefined {
  if (!still()) return play(tab, true, follow);
}

// `tab` is the node React removed; its copy goes in before `next` (the end, if null).
export function closeTab(tab: HTMLElement, strip: HTMLElement, next: Element | null, done: () => void): TabMotion | undefined {
  if (still()) return;
  const ghost = tab.cloneNode(true) as HTMLElement;
  // Appearance only: no tab semantics, no focus stop, no pointer or drop target.
  for (const {name} of Array.from(ghost.attributes)) if (name !== "class") ghost.removeAttribute(name);
  ghost.classList.remove("roam-tab-drop-before", "roam-tab-drop-after");
  ghost.classList.add("roam-tab-leaving");
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("inert", "");
  strip.insertBefore(ghost, next);
  return play(ghost, false, done);
}
