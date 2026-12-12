export async function renderHome(root) {
const status = root.querySelector('#recent-status');
const list = root.querySelector('#recent-entries');
const lead = root.querySelector('#lead-story');
const el = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});
const href = entry => './diary/#' + encodeURIComponent(entry.id);
function dateLabel(entry) {
  const day = el('time', entry.date.replaceAll('-', '.'));
  day.dateTime = entry.date;
  return day;
}
try {
  const response = await fetch('./diary/index.json', {cache:'no-cache'});
  if (!response.ok) throw new Error('fetch');
  const {entries} = await response.json();
  const [first, ...more] = [...entries].sort((a,b) => b.date.localeCompare(a.date)).slice(0,3);
  if (first) {
    const points = Array.from(first.body.split('\n')[0]);
    const excerpt = points.slice(0,70).join('') + (points.length > 70 ? '…' : '');
    lead.href = href(first);
    const kind = el('span', '新しい日記');
    kind.className = 'story-tag';
    lead.append(kind, dateLabel(first), el('h3', first.title), el('p', excerpt), el('span', '続きを読む →'));
    lead.hidden = false;
  }
  for (const entry of more) {
    const link = document.createElement('a');
    link.href = href(entry);
    link.append(dateLabel(entry), el('span', entry.title));
    list.append(link);
  }
  list.hidden = !more.length;
  status.textContent = first ? '' : 'まだ日記はありません。';
} catch {
  status.textContent = '最近の日記を読み込めませんでした。';
}
}
