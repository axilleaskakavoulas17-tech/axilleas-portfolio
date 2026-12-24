"""Index existing public bilingual leaf text without reserializing HTML."""
from html.parser import HTMLParser
from pathlib import Path
import hashlib
import json

PAGES = ('index','about','contact','software','hardware','explore','explorer','lab','journal','downloads','gallery','privacy','reader','websites','apps')
TAGS = {'title','span','p','h1','h2','h3','h4','h5','h6','small','strong','b','em','label','li','a','button','div','option'}
VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
BLOCK = {'script','style','svg','template','noscript','canvas','textarea','select'}
class Fields(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.offsets = [0]
        for i, ch in enumerate(source):
            if ch == '\n':
                self.offsets.append(i+1)
        self.stack, self.edits, self.fields = [], [], {}
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.stack:
            self.stack[-1]['child'] = True
        blocked = (bool(self.stack and self.stack[-1]['blocked']) or tag in BLOCK
                   or 'data-project' in a or 'explorer-entry' in (a.get('class') or '').split())
        if tag == 'meta' and a.get('name') == 'description' and a.get('content'):
            self.fields['seo-description'] = {'key':'seo-description','tag':'meta','en':a['content'],'el':a['content']}
        if tag in VOID:
            return
        line, col = self.getpos()
        self.stack.append(dict(tag=tag,a=a,blocked=blocked,child=False,offset=self.offsets[line-1]+col,
                               raw=self.get_starttag_text()))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)
    def handle_endtag(self, tag):
        idx = next((i for i in range(len(self.stack)-1,-1,-1) if self.stack[i]['tag']==tag),None)
        if idx is None:
            return
        node = self.stack[idx]
        del self.stack[idx:]
        a = node['a']
        en, el = a.get('data-en'), a.get('data-el')
        if node['blocked'] or node['child'] or tag not in TAGS or not en or not el:
            return
        if not en.strip() or not el.strip() or max(len(en),len(el)) > 4000:
            return
        key = 'seo-title' if tag == 'title' else hashlib.sha256(json.dumps([tag,en,el],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()[:24]
        field = dict(key=key,tag=tag,en=en,el=el)
        if key in self.fields and self.fields[key] != field:
            raise ValueError('Field hash collision')
        self.fields[key] = field
        if 'data-axi-field' in a:
            raise ValueError('Unexpected existing field marker')
        pos = node['offset'] + len(node['raw']) - 1
        self.edits.append((pos,' data-axi-field="'+key+'"'))
    def result(self):
        self.feed(self.source)
        self.close()
        result = self.source
        for pos, insert in sorted(self.edits,reverse=True):
            result = result[:pos]+insert+result[pos:]
        return result,list(self.fields.values())

def stage_fields(root):
    root = Path(root)
    manifest = {}
    for page in PAGES:
        file = root / (page+'.html')
        source = file.read_text(encoding='utf-8')
        result, fields = Fields(source).result()
        if not fields or len(fields)>600:
            raise ValueError('Unexpected field count: '+page)
        file.write_text(result,encoding='utf-8')
        manifest[page] = fields
    (root/'assets'/'axi-page-fields.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    return {p:len(f) for p,f in manifest.items()}
