// Weak phones: when frames take too long, the endless motion (drifting background, breathing figure, pulse at the edge)
// is switched off for this start of the app by the class "calm" on <html>. Nothing else changes.
const root = document.documentElement;
export const calm = () => root.classList.contains('calm');

/** Counts frames for up to 1.5 s: 2 = far too slow, 1 = slow, 0 = fine, -1 = not usable (app was in the background) */
function sample(done: (r: -1 | 0 | 1 | 2) => void) {
  const t0 = performance.now(); let n = 0, over = false;
  const end = () => {
    if (over) return; over = true;
    const ms = performance.now() - t0;
    done(document.hidden ? -1 : n < 8 && ms >= 1400 ? 2 : ms / Math.max(1, n) > 45 ? 1 : 0);
  };
  const tick = () => { if (over) return; if (++n >= 24) end(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setTimeout(end, 1500);
}

/** Looks a few times during the first minutes. Two slow samples in a row, or one very slow one, are enough. */
export function watchFrames() {
  let slow = 0, looks = 0;
  const look = () => sample(r => {
    if (r === 2 || (r === 1 && ++slow >= 2)) { root.classList.add('calm'); return; }
    if (r === 0) slow = 0;
    if (++looks < 20) setTimeout(look, looks < 6 ? 4000 : 15000);
  });
  setTimeout(look, 3000);
}
