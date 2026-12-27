"""Cloudflare Pages build: stage public files and optionally overlay reviewed guides."""
from pathlib import Path
import hashlib, json, re, shutil, zipfile

from tools.showcase_editorial import copy_ignore, guide_allowed, stage_showcase

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'dist'
PACKAGE = ROOT / 'AXI_Rewritten_Project_Guides_EL_EN.zip'
PUBLIC_DIRS = ('assets', 'guides', 'projects', 'reader-pages')
PUBLIC_FILES = ('_headers', '_routes.json', '_redirects', 'sw.js', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'media-credits.txt', 'axi-contact.vcf', 'cv-el.pdf', 'cv-en.pdf')

if OUT.exists():
    if OUT.is_symlink() or not OUT.is_dir():
        raise ValueError('Unsafe output directory')
    shutil.rmtree(OUT)
OUT.mkdir()
for folder in PUBLIC_DIRS:
    shutil.copytree(ROOT / folder, OUT / folder, ignore=copy_ignore)
for path in [*ROOT.glob('*.html'), *(ROOT / n for n in PUBLIC_FILES)]:
    if path.is_file() and path.name != 'web-hub.html':
        shutil.copy2(path, OUT / path.name)

if PACKAGE.exists():
    with zipfile.ZipFile(PACKAGE) as z:
        names = [i.filename for i in z.infolist() if not i.is_dir()]
        if len(names) != len(set(names)) or sum(i.file_size for i in z.infolist()) > 60_000_000:
            raise ValueError('Unexpected archive size or duplicate files')
        def parse_index(raw):
            m = re.fullmatch(r'window\.AXI_GUIDES\s*=\s*(\{.*\});\s*', raw, re.S)
            if not m:
                raise ValueError('Invalid guide index')
            return json.loads(m.group(1))
        old = parse_index((OUT / 'assets/reader-index.js').read_text(encoding='utf-8'))
        new = parse_index(z.read('assets/reader-index.js').decode('utf-8'))
        ids = {k for k in old if not k.startswith('cv-')}
        if set(new) != set(old) or any(not re.fullmatch(r'[a-z0-9-]+-(en|el)', k) or new[k] != 2 for k in ids) or any(new[k] != old[k] for k in old if k.startswith('cv-')):
            raise ValueError('Guide index does not match the reviewed two-page package')
        expected = {'README.txt', 'assets/reader-index.js'}
        for k in ids:
            expected.update({f'guides/{k}.pdf', f'guides/{k[:-3]}.pdf', f'reader-pages/{k}/1.webp', f'reader-pages/{k}/2.webp', f'reader-pages/{k}/text.json'})
        if set(names) != expected:
            raise ValueError('Unexpected or missing package paths')
        for k in ids:
            data = json.loads(z.read(f'reader-pages/{k}/text.json'))
            if not isinstance(data, list) or len(data) != 2 or not all(isinstance(p, str) and p.strip() for p in data):
                raise ValueError('Invalid page text: ' + k)
            if guide_allowed(k):
                shutil.rmtree(OUT / 'reader-pages' / k)
        for n in sorted(expected - {'README.txt'}):
            if n.startswith('guides/') and not guide_allowed(Path(n).stem):continue
            if n.startswith('reader-pages/') and not guide_allowed(n.split('/')[1]):continue
            data = z.read(n)
            if n.endswith('.pdf') and not data.startswith(b'%PDF-'):
                raise ValueError('Invalid PDF: ' + n)
            if n.endswith('.webp') and not (data.startswith(b'RIFF') and data[8:12] == b'WEBP'):
                raise ValueError('Invalid preview: ' + n)
            target = OUT / n
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    sw = OUT / 'sw.js'
    if sw.is_file():
        source = sw.read_text(encoding='utf-8')
        digest = hashlib.sha256(PACKAGE.read_bytes()).hexdigest()[:12]
        source = source.replace('axi-v5-esp32-20261206-', 'axi-v6-pdf-' + digest + '-')
        source = re.sub(r'(const VERSION="[^"]+)(";)', r'\1-guides-' + digest + r'\2', source, count=1)
        sw.write_text(source, encoding='utf-8')
    print(f'Updated {len(ids)} guides and their previews.')
print('Editorial showcase:', stage_showcase(OUT))
# Normalize only published SEO metadata for the dedicated Cloudflare deployment.
from tools.seo_origin import stage_seo
print('SEO metadata:', stage_seo(OUT))
from tools.search_content import stage_search_content
print('Search content:', stage_search_content(OUT))
from tools.portfolio_finish import editorial_copy, polish
editorial_copy(OUT)
from tools.portfolio_edition import editorial, edition
editorial(OUT)
from tools.page_fields import stage_fields
print('Editable public fields:', stage_fields(OUT))
from tools.layout_sections import stage_layout
print('Layout sections:', stage_layout(OUT))
from tools.studio_public import stage_studio
print('Public design:', stage_studio(OUT))
print("Portfolio polish:", polish(OUT))
print("Portfolio edition:", edition(OUT))
from tools.media_catalog import stage_media
print('Public media files:', stage_media(OUT))
from tools.ga4_consent import stage_ga4
print('Optional analytics pages:', stage_ga4(OUT))
print('Public build ready in dist. Internal source and the ZIP are excluded.')
