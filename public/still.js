// Keeps the page still under the fingers. Safari on iPhone ignores maximum-scale: a page zoomed during a meeting kept
// the two buttons out of the screen for the rounds that followed, since the fridge itself does not let anyone zoom back.
// The other half is `touch-action`, in style.css. Turning the phone cannot be prevented: both layouts work.

/** `onZoom` receives the scale each time it changes all the same: 1 when nothing is enlarged. */
export function keepStill(onZoom) {
  // Only Safari has these. The magnifier in the settings of the phone still works.
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
  const view = window.visualViewport;
  let told = 1;
  view?.addEventListener('resize', () => {
    const scale = Math.round(view.scale * 10) / 10;
    if (scale === told) return;
    told = scale;
    onZoom(scale);
  });
}
