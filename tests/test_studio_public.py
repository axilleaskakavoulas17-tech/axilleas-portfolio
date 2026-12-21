"""Public rendering must leave owner overrides and deployment utilities intact."""
from pathlib import Path
from tempfile import TemporaryDirectory
import re
import shutil
import unittest
import xml.etree.ElementTree as ET

from tools.layout_sections import stage_layout
from tools.page_fields import PAGES, stage_fields
from tools.studio_art import PROJECTS, cover
from tools.studio_public import ICONS, drawing, stage_studio, transform


ROOT = Path(__file__).resolve().parents[1]


class StudioTests(unittest.TestCase):
    def test_artwork_is_local_and_distinct(self):
        images = {cover(slug) for slug in PROJECTS}
        self.assertEqual(len(images), len(PROJECTS))
        for svg in images:
            self.assertEqual(ET.fromstring(svg).get('viewBox'), '0 0 600 340')
            self.assertNotRegex(svg, r'<script|href=|<image')
        for view in ICONS:
            self.assertEqual(ET.fromstring(drawing(view)).get('aria-hidden'), 'true')

    def test_build_preserves_editor_keys_and_layout_boundaries(self):
        with TemporaryDirectory() as path:
            root = Path(path)
            (root/'assets').mkdir()
            (root/'projects').mkdir()
            shutil.copy(ROOT/'assets/axi-layout-catalog.json', root/'assets')
            pages = [Path(name+'.html') for name in (*PAGES, '404')]
            pages += [p.relative_to(ROOT) for p in (ROOT/'projects').glob('*.html')]
            for page in pages:
                shutil.copy(ROOT/page, root/page)
            untouched = ['admin.html', 'card.html', 'google-verification.html']
            for name in untouched:
                (root/name).write_text('unchanged', encoding='utf-8')
            stage_fields(root)
            stage_layout(root)
            markers = re.compile(r'data-axi-field="[^"]+"|<!--AXI-LAYOUT:.*?-->')
            before = {p: markers.findall((root/p).read_text(encoding='utf-8')) for p in pages}
            self.assertEqual(stage_studio(root), len(pages))
            for page in pages:
                with self.subTest(page=page):
                    source = (root/page).read_text(encoding='utf-8')
                    self.assertEqual(source.count('data-studio-view='), 1)
                    self.assertEqual(source.count('/assets/axi-studio.js'), 1)
                    self.assertEqual(source.count('/assets/axi-studio.css'), 1)
                    self.assertEqual(markers.findall(source), before[page])
                    for asset in re.findall(r'src="/(assets/studio/[^"]+)"', source):
                        self.assertTrue((root/asset).is_file(), asset)
            for name in untouched:
                self.assertEqual((root/name).read_text(encoding='utf-8'), 'unchanged')

    def test_catalog_keeps_real_media_and_replaces_reference_captions(self):
        source = transform((ROOT/'software.html').read_text(encoding='utf-8'), 'software')
        for asset in ('maintenance-demo.webp', 'axi-reel.webp', 'studio/nemesis.svg'):
            self.assertIn(asset, source)
        self.assertNotRegex(source, r'data-studio-cover="[^"]+"[^>]*><span class="ax-image-note"')
        self.assertEqual(source.count('id="projectSearch"'), 1)
        with self.assertRaises(ValueError):
            transform(source, 'software')

    def test_not_found_page_works_at_nested_paths(self):
        source = transform((ROOT/'404.html').read_text(encoding='utf-8'), '404')
        self.assertIn('href="/index.html"', source)
        self.assertNotRegex(source, r'(?:src|href)="assets/')

    def test_tour_media_and_direct_navigation(self):
        def render(name):
            return transform((ROOT/(name+'.html')).read_text(encoding='utf-8'), name)

        home, gallery, catalog = map(render, ('index','gallery','software'))
        self.assertIn('href="gallery.html#recording"', home)
        self.assertNotIn('axi-reel.mp4', home)
        self.assertIn('preload="none" src="assets/axi-reel.mp4"', gallery)
        self.assertNotIn('December 8 deployed build', gallery)
        self.assertIn('data-src="assets/axi-reel.mp4"', catalog)
        for name in ('axi-reel.mp4', 'axi-reel.webp'):
            path = ROOT/'assets'/name
            self.assertTrue(path.is_file())
            with path.open('rb') as f:
                self.assertIn(b'ftyp' if name.endswith('.mp4') else b'WEBP', f.read(24))

    def test_public_enhancements_are_scoped_and_loaded_once(self):
        for name in (*PAGES, '404'):
            page = transform((ROOT/(name+'.html')).read_text(encoding='utf-8'), name)
            with self.subTest(page=name):
                self.assertEqual(page.count('src="/assets/showcase.js"'), 1)
                self.assertEqual(page.count('href="/assets/showcase.css"'), 1)
                self.assertEqual(page.count('id="cmdSearch"'), 1)
                self.assertEqual(page.count('id="palette"'), 1)
                self.assertLess(page.index('src="/assets/axi-studio.js"'),
                                page.index('src="/assets/showcase.js"'))
