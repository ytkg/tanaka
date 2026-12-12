const status = document.querySelector('#recent-status');
const list = document.querySelector('#recent-entries');
try {
  const response = await fetch('./diary/index.json', {cache: 'no-cache'});
  if (!response.ok) throw new Error('fetch');
  const {entries} = await response.json();
  const latest = [...entries].sort((a,b) => b.date.localeCompare(a.date)).slice(0,3);
  for (const entry of latest) {
    const link = document.createElement('a');
    link.href = './diary/#' + encodeURIComponent(entry.id);
    const day = document.createElement('time');
    day.dateTime = entry.date;
    day.textContent = entry.date.replaceAll('-', '.');
    const title = document.createElement('span');
    title.textContent = entry.title;
    link.append(day, title);
    list.append(link);
  }
  list.hidden = !latest.length;
  status.textContent = latest.length ? '' : 'まだ日記はありません。';
} catch {
  status.textContent = '最近の日記を読み込めませんでした。';
}
