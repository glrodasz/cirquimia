// iOS lets a pinch or a double tap zoom the page whatever the viewport tag says, and the game swallows the gestures
// that would zoom back out: menus end up wider than the screen with their close button out of reach.
const ZOOMED = 1.02;
const MAX_RESETS = 3;
const RESET_GAP_MS = 600;

const isTyping = () => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;

export function guardZoom(): void {
  const seen = window.visualViewport;
  if (!seen) return;
  const root = document.documentElement;
  const viewportTag = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  let resets = 0;
  let lastReset = -Infinity;

  // Changing the viewport tag makes WebKit clamp the current zoom to the tag's limits again.
  const zoomOut = () => {
    if (!viewportTag || isTyping() || resets >= MAX_RESETS || performance.now() - lastReset < RESET_GAP_MS) return;
    resets++;
    lastReset = performance.now();
    const content = viewportTag.content;
    viewportTag.content = `${content}, minimum-scale=1`;
    requestAnimationFrame(() => (viewportTag.content = content));
  };

  const follow = () => {
    const zoomed = seen.scale > ZOOMED;
    root.classList.toggle('zoomed', zoomed);
    if (!zoomed) {
      resets = 0;
      return;
    }
    // Where the zoom cannot be undone (a browser's own page zoom), the menus fit what is visible instead.
    root.style.setProperty('--zoom-left', `${seen.offsetLeft}px`);
    root.style.setProperty('--zoom-top', `${seen.offsetTop}px`);
    root.style.setProperty('--zoom-width', `${seen.width}px`);
    root.style.setProperty('--zoom-height', `${seen.height}px`);
    zoomOut();
  };

  seen.addEventListener('resize', follow);
  seen.addEventListener('scroll', follow);
  follow();
}
