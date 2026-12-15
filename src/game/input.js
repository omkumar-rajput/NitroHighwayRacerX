/**
 * Mobile touch-control wiring.
 *
 * Extracted from main.js (Tier 4 structure pass) with zero behaviour
 * change: the pointer handlers below are the original bodies,
 * parameterised on the shared `keys` state object and the two
 * callbacks main.js owns (first-interaction audio unlock and the
 * combat slam) so the wiring can be unit-tested with stub elements.
 */
export function createTouchControls({ keys, onFirstInteraction, onSlam }) {
  function bindTouchHoldButton(el, keyCode) {
    if (!el) return;
    const activePointers = new Set();
    const press = (e) => {
      e.preventDefault();
      onFirstInteraction();
      activePointers.add(e.pointerId ?? 'touch');
      keys[keyCode] = true;
      el.classList.add('is-pressed');
    };
    const release = (e) => {
      if (e) activePointers.delete(e.pointerId ?? 'touch');
      else activePointers.clear();
      if (activePointers.size === 0) {
        keys[keyCode] = false;
        el.classList.remove('is-pressed');
      }
    };
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }

  function bindSlamButton(el) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onFirstInteraction();
      el.classList.add('is-pressed');
      onSlam();
    });
    const endSlam = () => el.classList.remove('is-pressed');
    el.addEventListener('pointerup', endSlam);
    el.addEventListener('pointercancel', endSlam);
  }

  function clearTouchControls(bindings, slamEl) {
    for (const b of bindings) {
      keys[b.key] = false;
      b.el?.classList.remove('is-pressed');
    }
    slamEl?.classList.remove('is-pressed');
  }

  return { bindTouchHoldButton, bindSlamButton, clearTouchControls };
}
