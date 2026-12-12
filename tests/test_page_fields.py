import unittest
from pathlib import Path
import re
from tools.page_fields import Fields,PAGES

class FieldTests(unittest.TestCase):
    def test_markup_preserved_and_exclusions(self):
        src='<html><head><title data-en="A &amp; B" data-el="Α">A &amp; B</title><meta name="description" content="Meta"></head><body>\n<p data-en="hello" data-el="γειά">hello</p><p data-en="parent" data-el="γονέας"><b>nested</b></p><a data-project href="p"><span data-en="private-card" data-el="κάρτα">private-card</span></a><script>const s = "<p data-en=foo>";</script></body></html>'
        result, fields=Fields(src).result()
        self.assertEqual(re.sub(r' data-axi-field="[^"]+"','',result),src)
        self.assertEqual(len(fields),3)
        self.assertEqual(next(x for x in fields if x['key']=='seo-title')['en'],'A & B')
        self.assertEqual(result.count('data-axi-field='),2)
        self.assertNotIn('private-card',[x['en'] for x in fields])
    def test_stable_duplicate_fields(self):
        src='<p data-en="x" data-el="ψ">x</p>'
        _,a=Fields(src).result()
        result,b=Fields(src+'\n'+src).result()
        self.assertEqual(a,b)
        self.assertEqual(result.count('data-axi-field='),2)
    def test_real_pages(self):
        root=Path(__file__).resolve().parents[1]
        for page in PAGES:
            src=(root/(page+'.html')).read_text(encoding='utf-8')
            result, fields=Fields(src).result()
            self.assertEqual(re.sub(r' data-axi-field="[^"]+"','',result),src,page)
            self.assertTrue(10<len(fields)<=600,page)
            self.assertTrue({'seo-title','seo-description'}.issubset({f['key'] for f in fields}),page)
            print(page,len(fields))

if __name__=='__main__':
    unittest.main()
