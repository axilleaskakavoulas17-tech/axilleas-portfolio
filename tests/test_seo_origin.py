import tempfile
import unittest
from pathlib import Path
from tools.seo_origin import stage_seo, OLD, ORIGIN, complete_social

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

    def test_complete_social_preserves_existing_values_and_is_idempotent(self):
        head = f'<head><title>AXI &amp; Maker</title><link rel="canonical" href="{ORIGIN}/about"><meta name="description" content="A &quot;quote&quot;"><meta property="og:image" content="{ORIGIN}/assets/custom.jpg"><meta name="twitter:title" content="Existing"></head>'
        result = complete_social(head)
        self.assertIn('property="og:title" content="AXI &amp; Maker"', result)
        self.assertIn('name="twitter:description" content="A &quot;quote&quot;"', result)
        self.assertIn(f'name="twitter:image" content="{ORIGIN}/assets/custom.jpg"', result)
        self.assertEqual(result.count('name="twitter:title"'), 1)
        self.assertEqual(complete_social(result), result)
        blocked = head.replace('</head>', '<meta name="robots" content="noindex,nofollow"></head>')
        self.assertEqual(complete_social(blocked), blocked)
