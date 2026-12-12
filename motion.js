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
  const y = Math.max(0, window.scrollY);
  const height = window.innerHeight;
  const total = Math.max(1, document.documentElement.scrollHeight - height);
  const p = Math.min(1, y / total);
  const pending = [...visible].map(panel => {
    const rect = panel.getBoundingClientRect();
    const amount = Math.min(560, Math.max(0, -rect.top));
    const reveal = Math.min(1, Math.max(0, (height - rect.top) / (height * .46)));
    return [panel, amount, reveal];
  });
  backdrop?.style.setProperty('--sky', (p * height * .47) + 'px');
  backdrop?.style.setProperty('--middle', (-p * height * .78) + 'px');
  backdrop?.style.setProperty('--near', (p * height * 1.26) + 'px');
  for (const [panel, amount, reveal] of pending) {
    panel.style.setProperty('--drift', (amount * .54) + 'px');
    panel.style.setProperty('--float', (amount * -.30) + 'px');
    panel.style.setProperty('--entry', ((1 - reveal) * 30) + 'px');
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
    for (const k of ['--sky','--middle','--near']) backdrop?.style.removeProperty(k);
    for (const panel of panels) for (const k of ['--drift','--float','--entry']) panel.style.removeProperty(k);
    return;
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      schedule();
    }, {rootMargin:'35% 0px'});
    for (const panel of panels) observer.observe(panel);
  } else {
    visible = new Set(panels);
  }
  schedule();
}
addEventListener('scroll', schedule, {passive:true});
addEventListener('resize', schedule, {passive:true});
motion.addEventListener('change', connect);
const observedEntries = new MutationObserver(connect);
function bindPage() {
  observedEntries.disconnect();
  const entries = document.querySelector('#entries');
  if (entries) observedEntries.observe(entries, {childList:true});
  connect();
}
addEventListener('tanaka:navigate', bindPage);
bindPage();
