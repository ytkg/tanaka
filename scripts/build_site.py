"""Copy only public website assets into the Cloudflare deployment directory."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
shutil.rmtree(dist, ignore_errors=True)
dist.mkdir()
for name in ('assets', 'diary', 'icons', 'profile', 'shelf'):
    shutil.copytree(root / name, dist / name, ignore=shutil.ignore_patterns('.DS_Store', '__pycache__'))
for name in ('index.html', 'offline.html', 'feed.xml', 'sitemap.xml', 'manifest.webmanifest', 'home.js', 'motion.js', 'navigation.js', 'pwa.js', 'sw.js'):
    shutil.copy2(root / name, dist / name)
(dist / 'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: https://tanaka.nz/sitemap.xml\n')
print(f'{sum(p.is_file() for p in dist.rglob("*"))} public assets')
