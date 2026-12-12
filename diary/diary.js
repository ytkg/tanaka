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
    let sourceUrl;
    if (entry.source?.url) {
      try {
        const url = new URL(entry.source.url);
        const isArticle = url.origin === 'https://masusono.com' && /^\/articles\/[^/]+\/?$/.test(url.pathname);
        if (isArticle || url.href === 'https://caudex-days.com/') sourceUrl = url.href;
      } catch { /* Leave invalid links as text. */ }
    }
    const label = entry.source?.inlineLabel;
    let linked = false;
    for (const paragraph of entry.body.split(/\n\s*\n/)) {
      const p = document.createElement('p');
      p.style.whiteSpace = 'pre-line';
      const at = sourceUrl && !linked && typeof label === 'string' && label ? paragraph.indexOf(label) : -1;
      if (at >= 0) {
        const anchor = el('a', label);
        anchor.href = sourceUrl;
        p.append(paragraph.slice(0, at), anchor, paragraph.slice(at + label.length));
        linked = true;
      } else {
        p.textContent = paragraph;
      }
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
    if (sourceUrl && !linked) {
      const anchor = el('a', entry.source.title || '元の記事を読む');
      anchor.href = sourceUrl;
      const line = document.createElement('p');
      line.append(anchor);
      article.append(line);
    }
    list.append(article);
  }
  status.textContent = entries.length ? '' : 'まだ日記はありません。';
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch {
  status.textContent = '日記を読み込めませんでした。時間をおいて開き直してください。';
}
