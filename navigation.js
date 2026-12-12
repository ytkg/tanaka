const site = new URL('./', import.meta.url);
const routes = new Set(['', 'diary/', 'notes/', 'shelf/', 'profile/'].map(path => new URL(path, site).pathname));
const documents = new Map();
const positions = new Map();
let locationKey = location.href;
let navId = 0;
let rendering = false;
const stage = document.querySelector('.site-scroll');
const narrow = matchMedia('(max-width:39rem)');
function scroller() {
  return stage && narrow.matches && document.documentElement.hasAttribute('data-installed') ? stage : window;
}
function remember() {
  if (rendering) return;
  const target = scroller();
  positions.set(locationKey, target === window ? window.scrollY : target.scrollTop);
}

function isSitePage(url) {
  return url.origin === site.origin && routes.has(url.pathname);
}
function loadPage(url) {
  const key = url.pathname + url.search;
  const existing = documents.get(key);
  if (existing && Date.now() - existing.at < 30000) return existing.request;
  if (documents.size >= 8) documents.delete(documents.keys().next().value);
  const request = fetch(key, {cache:'no-cache'}).then(async response => {
    if (!response.ok || new URL(response.url).pathname !== url.pathname) throw Error('page');
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (!page.querySelector('main') || !page.querySelector('.site-footer') || !page.body.className.startsWith('theme-')) throw Error('markup');
    return page;
  }).catch(error => {
    if (documents.get(key)?.request === request) documents.delete(key);
    throw error;
  });
  documents.set(key,{at:Date.now(),request});
  return request;
}
async function renderPage(url, main) {
  if (url.pathname === site.pathname) {
    const {renderHome} = await import('./home.js?v=17');
    await renderHome(main);
  }
  if (url.pathname === new URL('diary/', site).pathname) {
    const {renderDiary} = await import('./diary/diary.js?v=17');
    await renderDiary(main);
  }
}
function scrollToPage(url, restore, savedY = positions.get(url.href)) {
  const id = url.hash.slice(1);
  if (restore && savedY !== undefined) {
    scroller().scrollTo(0,savedY);
  } else if (!id || !document.getElementById(id)) {
    scroller().scrollTo(0,0);
  } else {
    document.getElementById(id).scrollIntoView();
  }
}
async function navigate(url, {push = false, restore = false} = {}) {
  const ticket = ++navId;
  const savedY = positions.get(url.href);
  rendering = true;
  try {
    const page = await loadPage(url);
    if (ticket !== navId) return;
    if (push) history.pushState({tanaka:true},'',url);
    const main = document.importNode(page.querySelector('main'),true);
    const footer = document.importNode(page.querySelector('.site-footer'),true);
    document.querySelector('main').replaceWith(main);
    document.querySelector('.site-footer').replaceWith(footer);
    document.body.className = page.body.className;
    document.title = page.title;
    locationKey = url.href;
    scrollToPage(url,restore,savedY);
    window.dispatchEvent(new Event('tanaka:navigate'));
    if (push) {
      const heading = main.querySelector('h1') || main;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
    try { await renderPage(url, main); } catch { /* The normal URL remains directly loadable. */ }
    if (ticket === navId && (url.hash || restore)) scrollToPage(url,restore,savedY);
  } catch {
    if (ticket === navId) {
      if (push) location.assign(url.href);
      else location.reload();
    }
  } finally {
    if (ticket === navId) {rendering = false; remember();}
  }
}

function menuUrl(target) {
  const anchor = target instanceof Element && target.closest('.bottom-nav a');
  if (!anchor) return null;
  const url = new URL(anchor.href);
  return isSitePage(url) ? url : null;
}
function warm(event) {
  const url = menuUrl(event.target);
  if (url && url.pathname !== location.pathname) loadPage(url).catch(() => {});
}
for (const type of ['pointerdown','pointerover','focusin']) document.addEventListener(type,warm,{passive:true});
document.addEventListener('click',event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = menuUrl(event.target);
  if (!url) return;
  event.preventDefault();
  if (url.href === location.href) return;
  remember();
  const next = event.target.closest('.bottom-nav a');
  const nav = next.closest('.bottom-nav');
  nav.querySelector('[data-pending]')?.removeAttribute('data-pending');
  nav.dataset.navigating = '';
  next.dataset.pending = '';
  navigate(url,{push:true});
});
history.scrollRestoration = 'manual';
addEventListener('scroll', remember,{passive:true});
stage?.addEventListener('scroll', remember,{passive:true});
addEventListener('popstate',() => {
  const url = new URL(location.href);
  if (!isSitePage(url)) {location.reload();return;}
  if (url.pathname === new URL(locationKey).pathname) {
    locationKey = url.href;
    scrollToPage(url,true);
  } else {
    navigate(url,{restore:true});
  }
});
const initial = new URL(location.href);
renderPage(initial,document.querySelector('main')).then(() => {
  if (navId === 0 && initial.hash) scrollToPage(initial,false);
}).catch(() => {});
