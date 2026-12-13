"""Normalize metadata in the Cloudflare build, leaving the repository source intact."""
import re
from pathlib import Path

OLD = 'https://axilleaskakavoulas17-tech.github.io/axilleas-portfolio'
ORIGIN = 'https://axilleas.pages.dev'

def normalize(text):
    text = text.replace(OLD + '/', ORIGIN + '/')
    text = re.sub(re.escape(ORIGIN) + r'/(?:index\.html)(?=[#?"\s<]|$)', ORIGIN + '/', text)
    return re.sub(re.escape(ORIGIN) + r'/((?:projects/)?[a-z0-9-]+)\.html(?=[#?"\s<]|$)', lambda m: ORIGIN + '/' + m.group(1), text)

def stage_seo(root):
    root = Path(root)
    count = 0
    for p in [*root.glob('*.html'), *root.glob('projects/*.html')]:
        text = p.read_text(encoding='utf-8')
        result = re.sub(r'<head\b[^>]*>[\s\S]*?</head\s*>', lambda m: normalize(m.group(0)), text, count=1, flags=re.I)
        if result != text:
            p.write_text(result, encoding='utf-8')
            count += 1
    for name in ('robots.txt', 'sitemap.xml'):
        p = root / name
        if p.is_file():
            p.write_text(normalize(p.read_text(encoding='utf-8')), encoding='utf-8')
    return count
