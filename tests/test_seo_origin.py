import tempfile
import unittest
from pathlib import Path
from tools.seo_origin import stage_seo, OLD, ORIGIN

class SeoOriginTests(unittest.TestCase):
    def test_build_rewrites_metadata_not_body(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            p = root / 'about.html'
            p.write_text(f'<head><link rel="canonical" href="{OLD}/about.html"><meta content="{OLD}/assets/social-card.jpg"><script type="application/ld+json">{{"url":"{OLD}/about.html#person"}}</script></head><body><a href="{OLD}/about.html">Original</a></body>')
            (root/'robots.txt').write_text(f'Sitemap: {OLD}/sitemap.xml')
            (root/'sitemap.xml').write_text(f'<loc>{OLD}/index.html</loc>')
            self.assertEqual(stage_seo(root), 1)
            text = p.read_text()
            self.assertIn(f'href="{ORIGIN}/about"', text)
            self.assertIn(f'{ORIGIN}/about#person', text)
            self.assertIn(f'{ORIGIN}/assets/social-card.jpg', text)
            self.assertIn(f'<body><a href="{OLD}/about.html">', text)
            self.assertIn(f'{ORIGIN}/sitemap.xml', (root/'robots.txt').read_text())
            self.assertEqual((root/'sitemap.xml').read_text(), f'<loc>{ORIGIN}/</loc>')
            self.assertEqual(stage_seo(root), 0)
