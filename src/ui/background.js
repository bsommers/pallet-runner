// Stage background: a photo (bg.png) when the stage declares one and it loads, a solid placeholder
// otherwise (TC-06: "missing bg.png -> placeholder bg; play continues"). Photo backgrounds are
// optional data (plan.md §5): the warehouse photos land later, so the default stage ships without
// bgPath and this module must never block or throw while that's true.
// ImageCtor is injectable so this is unit-testable in Node (test/ui/background.test.mjs) without a DOM.
export const PLACEHOLDER_COLOR = '#1b2026';

export function createBackground(path, { ImageCtor } = {}) {
  const Ctor = ImageCtor ?? (typeof Image !== 'undefined' ? Image : null);
  const state = { path: path || null, ready: false, failed: false, img: null };
  if (!path || !Ctor) { state.failed = true; return state; } // no path, or no Image available: placeholder
  const img = new Ctor();
  state.img = img;
  const onLoad = () => { state.ready = true; };
  const onError = () => { state.failed = true; state.ready = false; };
  if (typeof img.addEventListener === 'function') { img.addEventListener('load', onLoad); img.addEventListener('error', onError); }
  else { img.onload = onLoad; img.onerror = onError; }
  img.src = path;
  return state;
}

/** Draw the photo if it's ready, else fill a solid placeholder. Never throws; play continues either way. */
export function drawBackground(ctx, state, w, h, placeholderColor = PLACEHOLDER_COLOR) {
  if (state?.ready && state.img && !state.failed) {
    try { ctx.drawImage(state.img, 0, 0, w, h); return; } catch { /* fall through to placeholder */ }
  }
  ctx.fillStyle = placeholderColor;
  ctx.fillRect(0, 0, w, h);
}
