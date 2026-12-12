const motion = matchMedia('(prefers-reduced-motion: reduce)');
const backdrop = document.querySelector('.motion-backdrop');
const selector = '.official-hero, .chapter, .home-room, #entries article, .notes article, .shelf-grid, .profile-copy';
let panels = [];
let visible = new Set();
let observer;
let queued = false;
function render() {
  queued = false;
  if (motion.matches) return;
  const scroll = Math.max(0, window.scrollY);
  const height = window.innerHeight;
  const pending = [...visible].map(panel => {
    const rect = panel.getBoundingClientRect();
    const amount = Math.min(420, Math.max(-420, height * .48 - rect.top));
    return [panel, amount];
  });
  backdrop?.style.setProperty('--travel', (Math.log1p(scroll / 240) * 360) + 'px');
  for (const [panel, amount] of pending) {
    panel.style.setProperty('--drift', (amount * .32) + 'px');
    panel.style.setProperty('--float', (amount * -.24) + 'px');
  }
}
function schedule() {
  if (!motion.matches && !queued) {
    queued = true;
    requestAnimationFrame(render);
  }
}
function connect() {
  observer?.disconnect();
  visible.clear();
  panels = [...document.querySelectorAll(selector)];
  if (motion.matches) {
    backdrop?.style.removeProperty('--travel');
    for (const panel of panels) {
      panel.style.removeProperty('--drift');
      panel.style.removeProperty('--float');
    }
    return;
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      schedule();
    }, {rootMargin: '25% 0px'});
    for (const panel of panels) observer.observe(panel);
  } else {
    visible = new Set(panels);
  }
  schedule();
}
addEventListener('scroll', schedule, {passive:true});
addEventListener('resize', schedule, {passive:true});
motion.addEventListener('change', connect);
const entries = document.querySelector('#entries');
if (entries) new MutationObserver(connect).observe(entries, {childList:true});
connect();
