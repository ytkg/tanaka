if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) {
  document.documentElement.dataset.installed = '';
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('./sw.js', import.meta.url), {updateViaCache:'none'}).catch(() => {});
}
