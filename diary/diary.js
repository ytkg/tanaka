const status = document.querySelector('#status');
const list = document.querySelector('#entries');
const feed = new URL('./index.json', import.meta.url);
const el = (tag, text) => Object.assign(document.createElement(tag), {textContent: text});
try {
  const response = await fetch(feed, {cache: 'no-cache'});
  if (!response.ok) throw new Error('fetch');
  const {entries} = await response.json();
  for (const entry of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const article = document.createElement('article');
    article.id = entry.id;
    const date = el('time', entry.date.replaceAll('-', '.'));
    date.dateTime = entry.date;
    article.append(date, el('h2', entry.title));
    for (const paragraph of entry.body.split(/\n\s*\n/)) {
      const p = el('p', paragraph);
      p.style.whiteSpace = 'pre-line';
      article.append(p);
    }
    if (entry.image?.url) {
      const url = new URL(entry.image.url, feed);
      if (url.origin === feed.origin && url.pathname.startsWith(new URL('./images/', feed).pathname)) {
        const img = document.createElement('img');
        img.alt = entry.image.alt ?? '';
        img.loading = 'lazy';
        img.addEventListener('error', () => img.remove());
        img.src = url.href;
        article.append(img);
      }
    }
    list.append(article);
  }
  status.textContent = entries.length ? '' : 'まだ日記はありません。';
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch {
  status.textContent = '日記を読み込めませんでした。時間をおいて開き直してください。';
}
