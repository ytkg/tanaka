const motion = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.querySelector('.site-scroll');
const narrow = matchMedia('(max-width:39rem)');
const backdrop = document.querySelector('.motion-backdrop');
const selector = '.official-hero, .chapter, .home-room, #entries article, .notes article, .shelf-grid, .profile-copy';
let panels = [];
let visible = new Set();
let observer;
let queued = false;
function render() {
  queued = false;
  if (motion.matches) return;
  const installed = stage && narrow.matches && document.documentElement.hasAttribute('data-installed');
  const y = Math.max(0, installed ? stage.scrollTop : window.scrollY);
  const height = installed ? stage.clientHeight : window.innerHeight;
  const top = installed ? stage.getBoundingClientRect().top : 0;
  const total = Math.max(1, (installed ? stage.scrollHeight : document.documentElement.scrollHeight) - height);
  const p = Math.min(1, y / total);
  const pending = [...visible].map(panel => {
    const rect = panel.getBoundingClientRect();
    const amount = Math.min(560, Math.max(0, top - rect.top));
    return [panel, amount];
  });
  backdrop?.style.setProperty('--sky', (p * height * .47) + 'px');
  backdrop?.style.setProperty('--middle', (-p * height * .78) + 'px');
  backdrop?.style.setProperty('--near', (p * height * 1.26) + 'px');
  for (const [panel, amount] of pending) {
    panel.style.setProperty('--drift', (amount * .54) + 'px');
    panel.style.setProperty('--float', (amount * -.30) + 'px');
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
    for (const panel of panels) for (const k of ['--drift','--float']) panel.style.removeProperty(k);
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
stage?.addEventListener('scroll', schedule, {passive:true});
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
