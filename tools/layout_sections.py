"""Mark reviewed contiguous section groups in staged HTML; refuse structural drift."""
import json
import re
from pathlib import Path

def mark(source, sections):
    if '<!--AXI-LAYOUT:' in source:
        raise ValueError('Existing layout markers')
    match = re.search(r'<main\b[^>]*>[\s\S]*?</main>', source, re.I)
    if not match:
        raise ValueError('No main')
    html = match.group()
    chunks = list(re.finditer(r'<section\b[^>]*>[\s\S]*?</section>',html,re.I))
    if len(chunks) != len(sections) or len(re.findall(r'<section\b',html,re.I)) != len(sections):
        raise ValueError('Unexpected or nested sections')
    for i,(chunk,section) in enumerate(zip(chunks,sections)):
        if section['signature'] not in chunk.group():
            raise ValueError('Section signature changed: '+section['id'])
        if i > 1 and html[chunks[i-1].end():chunk.start()].strip():
            raise ValueError('Non-contiguous sections')
    start,end=chunks[1].start(),chunks[-1].end()
    region='<!--AXI-LAYOUT:START-->'+''.join('<!--AXI-LAYOUT:'+s['id']+'-->'+c.group() for s,c in zip(sections[1:],chunks[1:]))+'<!--AXI-LAYOUT:END-->'
    result=html[:start]+region+html[end:]
    return source[:match.start()]+result+source[match.end():]

def stage_layout(root):
    root=Path(root)
    catalog=json.loads((root/'assets/axi-layout-catalog.json').read_text(encoding='utf-8'))
    module=(Path(__file__).resolve().parents[1]/'lib/axi-layout.js').read_text(encoding='utf-8')
    embedded=re.search(r'^const catalog = (.+);
        path=root/(page+'.html')
        path.write_text(mark(path.read_text(encoding='utf-8'),sections),encoding='utf-8')
    return {page:len(sections) for page,sections in catalog.items()}
,module,re.M)
    if not embedded or json.loads(embedded.group(1)) != catalog:
        raise ValueError('Layout catalogs disagree')
    for page,sections in catalog.items():
        path=root/(page+'.html')
        path.write_text(mark(path.read_text(encoding='utf-8'),sections),encoding='utf-8')
    return {page:len(sections) for page,sections in catalog.items()}
