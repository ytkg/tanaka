const motion = matchMedia('(prefers-reduced-motion: reduce)');
const panels = [...document.querySelectorAll('.official-hero, .chapter')];
let queued = false;
function render() {
  queued = false;
  for (const panel of panels) {
    if (motion.matches) {
      panel.style.removeProperty('--drift');
      panel.style.removeProperty('--float');
      continue;
    }
    const y = Math.min(360, Math.max(0, -panel.getBoundingClientRect().top));
    panel.style.setProperty('--drift', (y * .36) + 'px');
    panel.style.setProperty('--float', (y * -.16) + 'px');
  }
}
function schedule() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(render);
  }
}
addEventListener('scroll', schedule, {passive:true});
motion.addEventListener('change', schedule);
schedule();
