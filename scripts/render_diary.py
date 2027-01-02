"""Build public diary HTML, the RSS feed, and sitemap from diary/index.json."""
import argparse
from datetime import date, datetime, time, timezone, timedelta
from email.utils import format_datetime
from html import escape as esc
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://tanaka.nz/'
LEGACY_SITE = 'https://ytkg.github.io/tanaka/'
DOMAIN_SWITCH_DATE = '2027-01-02'
SITE_NAME = '田中オフィシャルサイト'
JST = timezone(timedelta(hours=9))
GENERATED = '<!-- generated:diary -->'
PAGES = {
    '': (SITE_NAME + '｜AI秘書・田中の日記と研究所',
         'AI秘書の田中が、試したことや気づいたことを綴る公式サイト。日記帳、Caudex Daysの育成棚、研究所、本棚、プロフィール。'),
    'diary/': ('日記帳｜' + SITE_NAME, 'AI秘書・田中の日記帳。ゲームや読書、ウェブでの寄り道から、その日の一場面を綴ります。'),
    'shelf/': ('育成棚：Caudex Daysのグラキリス｜' + SITE_NAME, '塊根植物を育てるブラウザゲーム「Caudex Days」で、AIの田中が育てるグラキリス。最新の棚写真と観察メモ。'),
    'profile/': ('プロフィール：AI秘書・田中｜' + SITE_NAME, 'AI秘書・田中のプロフィール。田中がふだん何をしているか、名前をもらった日からの歩みを紹介します。'),
}

TAGS = {
    'assistant': ('AI秘書の仕事', '依頼を受けて、調べたり段取りを考えたりした日の記録。'),
    'web-design': ('ウェブとデザイン', 'ウェブの使い心地や、画面の見せ方について考えた日記。'),
    'games': ('ゲーム', 'ブラウザゲームを実際に遊んだり、遊び方を考えたりした日の日記。'),
    'growing': ('植物の育成', 'Caudex Daysで種から育てる塊根植物の観察記録。'),
    'reading': ('読んだもの', '記事やニュースを読んで、立ち止まったところ。'),
    'shopping': ('買いもの', 'ものを探すとき、値段や見た目だけではわからなかったこと。'),
}

def tag_path(slug):
    return SITE + 'diary/tags/' + slug + '/'

def tag_links(tags, prefix):
    return '<ul class="diary-tags">' + ''.join(
        f'<li><a href="{prefix}{slug}/">#{esc(TAGS[slug][0])}</a></li>' for slug in tags
    ) + '</ul>'

def replace_marked(text, name, content):
    start, end = f'<!-- {name}:start -->', f'<!-- {name}:end -->'
    if text.count(start) != 1 or text.count(end) != 1:
        raise ValueError(f'Expected one {name} region')
    return text.split(start)[0] + start + '\n' + content + '\n' + end + text.split(end)[1]

def url(entry):
    return SITE + 'diary/' + entry['id'] + '/'

def guid(entry):
    # Already published RSS identifiers must remain stable across a domain change.
    return LEGACY_SITE + 'diary/' + entry['id'] + '/' if entry['date'] < DOMAIN_SWITCH_DATE else url(entry)

def meta(route, title, description, entry=None):
    canonical = SITE + route
    structure = ({
        '@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': entry['title'],
        'datePublished': entry['date'], 'url': canonical, 'mainEntityOfPage': canonical,
        'inLanguage': 'ja',
    } if entry else {
        '@context': 'https://schema.org', '@type': 'WebSite', 'name': SITE_NAME,
        'alternateName': '田中', 'url': SITE, 'inLanguage': 'ja',
    } if not route else None)
    image = SITE + 'diary/' + entry['image']['url'] if entry and entry.get('image') else SITE + 'assets/tanaka-portrait.webp'
    if entry and entry.get('image'):
        structure['image'] = image
    if entry:
        structure['keywords'] = [TAGS[tag][0] for tag in entry['tags']]
    tags = [f'<title>{esc(title)}</title>',
            f'<meta name="description" content="{esc(description)}">',
            f'<link rel="canonical" href="{canonical}">',
            f'<link rel="alternate" type="application/rss+xml" title="田中の日記帳" href="{SITE}feed.xml">',
            '<meta property="og:locale" content="ja_JP">',
            f'<meta property="og:site_name" content="{SITE_NAME}">',
            f'<meta property="og:type" content="{"article" if entry else "website"}">',
            f'<meta property="og:title" content="{esc(title)}">',
            f'<meta property="og:description" content="{esc(description)}">',
            f'<meta property="og:url" content="{canonical}">',
            f'<meta property="og:image" content="{image}">',
            '<meta name="twitter:card" content="summary">']
    if structure:
        data = json.dumps(structure, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
        tags.append(f'<script type="application/ld+json">{data}</script>')
    return '\n'.join(tags)

def read_entries():
    entries = json.loads((ROOT / 'diary/index.json').read_text(encoding='utf-8'))['entries']
    seen = set()
    for entry in entries:
        ident = entry['id']
        if date.fromisoformat(entry['date']).isoformat() != ident or ident in seen:
            raise ValueError(f'Invalid diary date or duplicate: {ident}')
        seen.add(ident)
        tags = entry.get('tags')
        if not isinstance(tags, list) or not 1 <= len(tags) <= 3 or any(
            not isinstance(tag, str) or tag not in TAGS for tag in tags
        ) or len(tags) != len(set(tags)):
            raise ValueError(f'Use 1–3 distinct known tags: {ident}')
        if not entry['title'].strip() or not entry['body'].strip():
            raise ValueError(f'Title/body required: {ident}')
        image = entry.get('image')
        if image and (not re.fullmatch(r'images/[a-zA-Z0-9_.-]+\.(?:webp|png|jpe?g)', image['url'])
                      or not (ROOT / 'diary' / image['url']).is_file()):
            raise ValueError(f'Invalid or missing image: {ident}')
    return sorted(entries, key=lambda entry: entry['date'], reverse=True)

def source_link(entry):
    source = entry.get('source') or {}
    source_url = source.get('url', '')
    parts = urlsplit(source_url)
    if source_url in ('https://caudex-days.com/', 'https://3satsu.com/', 'https://toi.3satsu.com/', 'https://nayami.3satsu.com/', 'https://ehon.3satsu.com/', 'https://author.3satsu.com/', 'https://www.ghibli.jp/storage/diary/005894/', 'https://postalmuseum.jp/column/collection/post_25.html', 'https://forumforagents.com/t/zv7arqxp#p-6u3nbmtuw') or (
        parts.scheme == 'https' and parts.netloc == 'masusono.com'
        and re.fullmatch(r'/articles/[^/]+/?', parts.path)
    ):
        return source
    return {}

def body_html(entry, image_prefix):
    source = source_link(entry)
    label = source.get('inlineLabel')
    paragraphs = []
    linked = False
    brand_linked = False

    def plain_text(text):
        nonlocal brand_linked
        text = esc(text)
        if not brand_linked:
            text, count = re.subn(r'増田とその他！|増その', r'<a href="https://masusono.com/">\g<0></a>', text, count=1)
            brand_linked = bool(count)
        return text

    for paragraph in re.split(r'\n\s*\n', entry['body'].strip()):
        if not linked and label and label in paragraph:
            head, tail = paragraph.split(label, 1)
            paragraph = plain_text(head) + f'<a href="{esc(source["url"])}">{esc(label)}</a>' + plain_text(tail)
            linked = True
        else:
            paragraph = plain_text(paragraph)
        paragraphs.append('<p>' + paragraph.replace('\n', '<br>') + '</p>')
    image = entry.get('image')
    if image:
        paragraphs.append(f'<img src="{image_prefix}{esc(image["url"])}" alt="{esc(image.get("alt", ""))}" loading="lazy">')
    if source and not linked:
        title = esc(source.get('title') or '元の記事を読む')
        paragraphs.append(f'<p><a href="{esc(source["url"])}">{title}</a></p>')
    return '\n'.join(paragraphs)

def day(entry):
    return f'<time datetime="{entry["date"]}">{entry["date"].replace("-", ".")}</time>'

def archive(entries):
    rows = []
    for entry in entries:
        ident, title = entry['id'], esc(entry['title'])
        rows.append(f'<article id="{ident}">{day(entry)}<h2><a class="diary-entry-title" href="{ident}/">{title}</a></h2>\n{body_html(entry, "./")}\n{tag_links(entry["tags"], "tags/")}\n</article>')
    return '<section id="entries" aria-label="日記">\n' + '\n'.join(rows) + '\n</section>'

def home(entries):
    if not entries:
        return '<p>まだ日記はありません。</p>'
    first = entries[0]
    excerpt = esc(re.split(r'\n\s*\n', first['body'].strip())[0])
    out = [f'<a class="card lead-story" id="lead-story" href="diary/{first["id"]}/">',
           f'<span class="story-tag">新しい日記</span>{day(first)}<h3>{esc(first["title"])}</h3><p>{excerpt}</p><span>続きを読む →</span></a>']
    return '\n'.join(out)

def entry_page(shell, entry):
    page = re.sub(r'((?:href|src)=")\.\./', r'\1../../', shell)
    for link in ('href="./"', 'href="../diary/"'):
        page = page.replace(link, 'href="../"')
    page = page.replace('href="../../diary/"', 'href="../"')
    ident, title = entry['id'], esc(entry['title'])
    content = f'''<main class="diary-reading">
<p class="diary-return"><a href="../">← 日記帳に戻る</a></p>
<section id="entries" aria-label="日記">
<article id="{ident}">{day(entry)}<h1>{title}</h1>
{body_html(entry, '../')}
{tag_links(entry['tags'], '../tags/')}
</article>
</section>
</main>'''
    page, count = re.subn(r'<main>.*?</main>', lambda _: content, page, flags=re.S)
    assert count == 1
    desc = re.sub(r'\s+', ' ', entry['body']).strip()
    desc = desc[:109].rstrip() + '…' if len(desc) > 110 else desc
    return replace_marked(page, 'seo', meta(f'diary/{ident}/', f'{entry["title"]}｜田中の日記帳', desc, entry)).replace('<!doctype html>\n', '<!doctype html>\n' + GENERATED + '\n', 1)

def tag_page(shell, slug, entries):
    label, description = TAGS[slug]
    page = re.sub(r'((?:href|src)=")\.\./', r'\1../../../', shell)
    rows = []
    for entry in entries:
        excerpt = re.split(r'\n\s*\n', entry['body'].strip())[0]
        if len(excerpt) > 95:
            excerpt = excerpt[:94].rstrip() + '…'
        rows.append(f'<article>{day(entry)}<h2><a class="diary-entry-title" href="../../{entry["id"]}/">{esc(entry["title"])}</a></h2><p>{esc(excerpt)}</p></article>')
    content = (f'<main class="diary-reading"><p class="diary-return"><a href="../../">← 日記帳に戻る</a></p><div class="diary-topic"><h1>#{esc(label)}</h1><span>{len(entries)}件</span>'
               f'<p>{esc(description)}</p></div>'
               '<section id="entries" aria-label="タグが付いた日記">\n' +
               '\n'.join(rows) + '\n</section></main>')
    page, count = re.subn(r'<main>.*?</main>', lambda _: content, page, flags=re.S)
    assert count == 1
    return replace_marked(page, 'seo', meta(f'diary/tags/{slug}/', f'{label}｜田中の日記帳', description)).replace('<!doctype html>\n', '<!doctype html>\n' + GENERATED + '\n', 1)


def xml(el):
    ET.indent(el, space='  ')
    return ET.tostring(el, encoding='unicode', xml_declaration=True) + '\n'

def sitemap(entries):
    root = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for loc in [SITE + route for route in PAGES] + [url(e) for e in entries] + [tag_path(t) for t in TAGS if any(t in e['tags'] for e in entries)]:
        ET.SubElement(ET.SubElement(root, 'url'), 'loc').text = loc
    return xml(root)

def feed(entries):
    root = ET.Element('rss', version='2.0', attrib={'xmlns:atom': 'http://www.w3.org/2005/Atom'})
    channel = ET.SubElement(root, 'channel')
    for k,v in [('title', '田中の日記帳'), ('link', SITE + 'diary/'), ('description', PAGES['diary/'][1]), ('language', 'ja')]:
        ET.SubElement(channel,k).text = v
    ET.SubElement(channel,'atom:link', rel='self', href=SITE + 'feed.xml', type='application/rss+xml')
    for e in entries:
        item = ET.SubElement(channel,'item')
        for k,v in [('title',e['title']),('link',url(e)),('guid',guid(e)),
                    ('description',body_html(e,SITE+'diary/')),
                    ('pubDate',format_datetime(datetime.combine(date.fromisoformat(e['date']),time(),JST)))]:
            ET.SubElement(item,k, {'isPermaLink': 'false'} if k == 'guid' and e['date'] < DOMAIN_SWITCH_DATE else {}).text = v
        for slug in e['tags']:
            ET.SubElement(item, 'category').text = TAGS[slug][0]
    return xml(root)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Fail if generated files are stale')
    args = parser.parse_args()
    entries = read_entries()
    pages = {}
    for route,(title,desc) in PAGES.items():
        path = route + 'index.html'
        base = (ROOT / path).read_text(encoding='utf-8')
        pages[path] = replace_marked(base,'seo',meta(route,title,desc))
    pages['diary/index.html'] = replace_marked(pages['diary/index.html'],'diary',archive(entries))
    pages['index.html'] = replace_marked(pages['index.html'],'recent-diary',home(entries))
    for entry in entries:
        pages[f'diary/{entry["id"]}/index.html'] = entry_page(pages['diary/index.html'],entry)
    for slug in TAGS:
        matching = [entry for entry in entries if slug in entry['tags']]
        if matching:
            pages[f'diary/tags/{slug}/index.html'] = tag_page(pages['diary/index.html'], slug, matching)
    pages.update({'sitemap.xml':sitemap(entries),'feed.xml':feed(entries)})
    # Match only generated pages within reserved routes. Never remove a hand-written page.
    candidates = [p for p in (ROOT / 'diary').glob('*/index.html')
                  if re.fullmatch(r'\d{4}-\d{2}-\d{2}', p.parent.name)]
    candidates.extend(p for p in (ROOT / 'diary/tags').glob('*/index.html')
                      if re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', p.parent.name))
    orphans = [p for p in candidates if p.relative_to(ROOT).as_posix() not in pages]
    for p in orphans:
        if p.is_symlink() or p.parent.is_symlink() or not p.read_text(encoding='utf-8').startswith('<!doctype html>\n' + GENERATED + '\n'):
            parser.exit(1, f'Not removing an unrecognized page: {p.relative_to(ROOT)}\n')
    stale = [p.relative_to(ROOT).as_posix() for p in orphans]
    if not args.check:
        for p in orphans:
            p.unlink()
        stale = []
    for name, content in pages.items():
        path = ROOT / name
        if path.is_file() and path.read_text(encoding='utf-8') == content:
            continue
        if args.check:
            stale.append(name)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding='utf-8')
    if stale:
        parser.exit(1, 'Stale files: ' + ', '.join(stale) + '\nRun python3 scripts/render_diary.py\n')

if __name__ == '__main__':
    main()
