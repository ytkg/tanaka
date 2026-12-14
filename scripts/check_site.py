"""Check generated content, canonical pages, local links, and RSS against the diary."""
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree as ET

sys.dont_write_bytecode = True
from render_diary import PAGES, ROOT, SITE, TAGS

class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.nodes = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        self.nodes.append((tag, dict(attrs)))


def local_path(url):
    route = unquote(urlsplit(url).path.removeprefix(urlsplit(SITE).path))
    return ROOT / (route + 'index.html' if not route or route.endswith('/') else route)


def main():
    for script in ('render_diary.py', 'render_notes.py'):
        subprocess.run([sys.executable, ROOT / 'scripts' / script, '--check'], check=True)
    data = json.loads((ROOT / 'diary/index.json').read_text())['entries']
    entries = sorted(data, key=lambda row: row['id'], reverse=True)
    post_urls = [SITE + f'diary/{entry["id"]}/' for entry in entries]
    topics = {slug for entry in entries for slug in entry['tags']}
    topic_urls = {SITE + f'diary/tags/{slug}/' for slug in topics}
    expected = {SITE + page for page in PAGES} | set(post_urls) | topic_urls
    actual = [el.text for el in ET.parse(ROOT / 'sitemap.xml').findall('.//{*}loc')]
    assert len(actual) == len(expected) and set(actual) == expected, 'Sitemap contents'
    rss = ET.parse(ROOT / 'feed.xml').findall('./channel/item')
    assert [item.findtext('link') for item in rss] == post_urls, 'RSS article links'
    for item, entry, url in zip(rss, entries, post_urls):
        assert item.findtext('guid') == url and item.findtext('title') == entry['title'], url
        assert [c.text for c in item.findall('category')] == [TAGS[tag][0] for tag in entry['tags']], url
    for url in actual:
        page = Page(local_path(url).read_text(encoding='utf-8'))
        assert [a.get('href') for t, a in page.nodes if t == 'link' and a.get('rel') == 'canonical'] == [url], url
        assert sum(t == 'h1' for t, _ in page.nodes) == 1, url
        for _, attrs in page.nodes:
            for key in ('href', 'src'):
                if key in attrs:
                    target = urljoin(url, attrs[key])
                    if target.startswith(SITE):
                        assert local_path(target).is_file(), (url, target)
    print(f'{len(actual)} public pages, {len(rss)} RSS entries, generated output and local links verified.')

if __name__ == '__main__':
    main()
