from pathlib import Path
import tempfile
import unittest
import json
import re
from tools.search_content import (METADATA, SUMMARIES, PERSON, WEBSITE, GITHUB,
                                  search_head, digest, stage_search_content)
from tools.seo_origin import stage_seo, ORIGIN
from tools.showcase_editorial import transform
from tools.page_fields import Fields

ROOT=Path(__file__).resolve().parents[1]
def schemas(text):
    return [json.loads(v) for v in re.findall(r'<script type="application/ld\+json">(.*?)</script>',text,re.S)]
def desc(text):
    m=re.search(r'<meta\b(?=[^>]*name="description")[^>]*>',text)
    return re.search(r'content="([^"]*)"',m[0])[1]

class SearchContentTests(unittest.TestCase):
    def stage(self,root):
        targets=set(METADATA)|set(SUMMARIES)|{'about'}
        for view in targets:
            source=(ROOT/(view+'.html')).read_text(encoding='utf-8')
            (root/(view+'.html')).write_text(transform(source,view),encoding='utf-8')
        stage_seo(root)
        baseline={view:(root/(view+'.html')).read_text() for view in targets}
        for name in ('admin','privacy','reader','404','software','card'):
            (root/(name+'.html')).write_text('Protected unchanged')
        self.assertEqual(stage_search_content(root),7)
        return baseline

    def test_schema_metadata_summary_and_cms_keys(self):
        with tempfile.TemporaryDirectory() as path:
            root=Path(path);baseline=self.stage(root)
            for view in METADATA:
                text=(root/(view+'.html')).read_text()
                title,el,description=METADATA[view]
                from html import escape
                self.assertIn('<title data-en="'+escape(title,quote=True)+'" data-el="'+escape(el,quote=True)+'">',text)
                self.assertEqual(desc(text),escape(description,quote=True))
                self.assertEqual(len(re.findall(r'<h1\b',text)),1)
                self.assertIn('href="'+ORIGIN+('/' if view=='index' else '/'+view)+'"',text)
                self.assertIn('https://axiworks.gr/',text)
                self.assertNotIn('hreflang=',text)
                before={f['key'] for f in Fields(baseline[view]).result()[1]}
                after={f['key'] for f in Fields(text).result()[1]}
                self.assertTrue(before<=after,view)
                self.assertTrue(schemas(text),view)
            for view in SUMMARIES:
                text=(root/(view+'.html')).read_text()
                self.assertEqual(text.count('data-search-summary'),1)
                self.assertNotRegex(text,r'data-search-summary[^>]*(?:hidden|aria-hidden)')
                self.assertIn(escape(SUMMARIES[view][0]),text)
                self.assertIn(escape(SUMMARIES[view][1],quote=True),text)
            for name in ('admin','privacy','reader','404','software','card'):
                self.assertEqual((root/(name+'.html')).read_text(),'Protected unchanged')
            self.assertEqual(stage_search_content(root),0)

    def test_only_reviewed_work_and_schema_digests(self):
        with tempfile.TemporaryDirectory() as path:
            root=Path(path);self.stage(root)
            for view in ('apps','websites'):
                text=(root/(view+'.html')).read_text()
                result=schemas(text)[0]
                self.assertEqual(result['@type'],'CollectionPage')
                self.assertEqual(result['author']['@id'],PERSON)
                self.assertEqual(result['isPartOf']['@id'],WEBSITE)
                self.assertEqual(len(result['mainEntity']['itemListElement']),1)
                item=result['mainEntity']['itemListElement'][0]['item']
                expected='https://katerina-argyropoulou.gr/' if view=='websites' else ORIGIN+'/projects/maintenance-manager'
                self.assertEqual(item['url'],expected)
                raw=re.search(r'<script type="application/ld\+json">(.*?)</script>',text,re.S)[1]
                self.assertIn(digest(raw),text)
                self.assertNotRegex(text,r"script-src[^;]*'unsafe-inline'")
            home=schemas((root/'index.html').read_text())[0]
            person=next(x for x in home['@graph'] if x['@id']==PERSON)
            self.assertEqual(person['sameAs'],[GITHUB])
            self.assertIn('Αχιλλέας Κακαβούλας',person['alternateName'])
            self.assertEqual(schemas((root/'about.html').read_text())[0]['mainEntity']['sameAs'],[GITHUB])
