"""Reviewed public search copy and entity metadata, applied to Cloudflare dist.

Only curated public content; never inspect private records, alter admin/privacy,
or publish unapproved projects. One URL serves both languages (no hreflang).
"""
from pathlib import Path
from html import escape, unescape
import base64
import hashlib
import json
import re
from .seo_origin import ORIGIN

PERSON = ORIGIN + '/#person'
WEBSITE = ORIGIN + '/#website'
GITHUB = 'https://github.com/axilleaskakavoulas17-tech'
# Default public metadata, matched to actual curated showcase, not the archived catalog.
METADATA = {
    'index': (
        'Axilleas Kakavoulas | Αχιλλέας Κακαβούλας – AXI Portfolio',
        'Αχιλλέας Κακαβούλας | Axilleas Kakavoulas – AXI Portfolio',
        'Personal portfolio of Axilleas Kakavoulas (Αχιλλέας Κακαβούλας), student developer and maker: client websites, Maintenance Manager and Raspberry Pi Server.'),
    'websites': (
        'Client Websites by Axilleas Kakavoulas | AXI Portfolio',
        'Ιστοσελίδες από τον Αχιλλέα Κακαβούλα | AXI Portfolio',
        'Explore the published Katerina Argyropoulou professional portfolio, a bilingual client website by Axilleas Kakavoulas, with desktop and mobile preview.'),
    'apps': (
        'Applications & Workflow Tools by Axilleas Kakavoulas | AXI',
        'Εφαρμογές και αυτοματισμοί | Αχιλλέας Κακαβούλας – AXI',
        'Explore Maintenance Manager by Axilleas Kakavoulas, a personal desktop workflow application for maintenance requests, reports, Excel and PDF exports.'),
    'hardware': (
        'Raspberry Pi Server Project | Axilleas Kakavoulas – AXI',
        'Raspberry Pi Server | Αχιλλέας Κακαβούλας – AXI',
        'Explore the completed personal Raspberry Pi server by Axilleas Kakavoulas, a practical project for Linux, local hosting and service management.'),
    'downloads': (
        'Project PDF Guides & CV | AXI Portfolio',
        'Οδηγοί PDF και βιογραφικό | AXI Portfolio',
        'Read or download Greek and English guides for Maintenance Manager and Raspberry Pi Server, together with the Greek and English CV of Axilleas Kakavoulas.'),
    'gallery': (
        'Selected Work Gallery | Axilleas Kakavoulas – AXI Portfolio',
        'Συλλογή έργων | Αχιλλέας Κακαβούλας – AXI Portfolio',
        'Three published projects by Axilleas Kakavoulas: the Katerina Argyropoulou website, Maintenance Manager and a personal Raspberry Pi Server.'),
    'explorer': (
        'Completed Projects | Axilleas Kakavoulas – AXI Portfolio',
        'Ολοκληρωμένα έργα | Αχιλλέας Κακαβούλας – AXI',
        'Explore Axilleas Kakavoulas’s portfolio of websites, software and hardware with a live website, Maintenance Manager and Raspberry Pi Server.'),
}
# New visible text gets new field IDs; the existing translated leaf fields and
# their CMS identifiers remain intact. No changes to layouts, CSS or scripts.
SUMMARIES = {
    'index': ('Try a cost estimate in Maintenance Manager or restore a sample backup on the Raspberry Pi Server.',
              'Δοκίμασε τον υπολογισμό κόστους στο Maintenance Manager ή την ανάκτηση αρχείων στον Raspberry Pi Server.'),
    'about': ('My first experiments with code grew into a client website, a desktop application and a home server.',
              'Από τα πρώτα μου πειράματα με τον κώδικα έφτασα σε μια επαγγελματική ιστοσελίδα, μια εφαρμογή υπολογιστή και έναν οικιακό server.'),
    'websites': ('See how Katerina Argyropoulou’s engineering portfolio adapts from desktop to phone.',
                 'Δες πώς προσαρμόζεται το portfolio της Κατερίνας Αργυροπούλου από την οθόνη υπολογιστή στο κινητό.'),
    'apps': ('Open Maintenance Manager to price a sample request and export the result as a spreadsheet.',
             'Άνοιξε το Maintenance Manager, υπολόγισε το κόστος ενός υποθετικού αιτήματος και κατέβασε το αποτέλεσμα σε CSV.'),
    'hardware': ('Open the Raspberry Pi Server project to simulate a disk failure and recover files from a backup.',
                 'Άνοιξε το έργο Raspberry Pi Server για να δοκιμάσεις την ανάκτηση αρχείων μετά από μια προσομοίωση βλάβης δίσκου.'),
}
META_TAG = re.compile(r'<meta\b[^>]*>', re.I)
SCHEMA_TAG = re.compile(r'(<script\b[^>]*type="application/ld\+json"[^>]*>)(.*?)(</script>)', re.S|re.I)
HEAD_TAG = re.compile(r'<head\b[^>]*>[\s\S]*?</head\s*>', re.I)
def attr(tag, name):
    x = re.search(r'\b'+re.escape(name)+r'="([^"]*)"',tag,re.I)
    return unescape(x[1]) if x else None

def digest(value):
    return 'sha256-'+base64.b64encode(hashlib.sha256(value.encode()).digest()).decode('ascii')

def schema_text(data):
    # JSON-LD script data is not HTML-escaped. Escape '<' to prevent closing-script injection.
    return json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')

def update_entity(obj, old_title, old_desc, new_title, new_desc):
    if isinstance(obj, list):
        for x in obj:update_entity(x,old_title,old_desc,new_title,new_desc)
    elif isinstance(obj, dict):
        if obj.get('name')==old_title and new_title:obj['name']=new_title
        if obj.get('description')==old_desc and new_desc:obj['description']=new_desc
        if obj.get('@type')=='WebSite' and obj.get('@id')==WEBSITE:
            obj.setdefault('alternateName','AXI Portfolio')
        if obj.get('@type')=='Person' and obj.get('@id')==PERSON:
            obj.setdefault('sameAs', [GITHUB])
        for x in list(obj.values()):
            if isinstance(x,(dict,list)):update_entity(x,old_title,old_desc,new_title,new_desc)

def collection(view,title,desc):
    path = ORIGIN+'/'+view
    if view == 'websites':
        item = {'@type':'CreativeWork','@id':path+'#katerina-website',
                'name':'Katerina Argyropoulou professional portfolio',
                'alternateName':'Επαγγελματικό portfolio Κατερίνας Αργυροπούλου',
                'url':'https://katerina-argyropoulou.gr/',
                'description':'Bilingual professional portfolio for a mechanical engineer focused on technical operations and renewable energy.',
                'creator':{'@id':PERSON},'inLanguage':['en','el']}
    elif view == 'apps':
        item = {'@id':ORIGIN+'/projects/maintenance-manager#project',
                '@type':'CreativeWork','name':'Maintenance Manager',
                'url':ORIGIN+'/projects/maintenance-manager',
                'description':'Personal maintenance workflow application for requests, documents, Excel records and PDF exports.',
                'creator':{'@id':PERSON}}
    else: raise ValueError('Not a reviewed collection')
    return {'@context':'https://schema.org','@type':'CollectionPage','@id':path+'#page',
            'url':path,'name':title,'description':desc,'inLanguage':['en','el'],
            'isPartOf':{'@id':WEBSITE},'author':{'@id':PERSON},
            'mainEntity':{'@type':'ItemList','itemListElement':[{'@type':'ListItem','position':1,'item':item}]}}

def search_head(head, view):
    # Read old default values before replacing them to keep JSON-LD aligned.
    old_title_match = re.search(r'<title\b[^>]*>(.*?)</title>',head,re.S|re.I)
    old_title = unescape(old_title_match[1]) if old_title_match else None
    old_desc = next((attr(m[0],'content') for m in META_TAG.finditer(head)
                     if attr(m[0],'name')=='description'),None)
    title,el,desc = METADATA.get(view,(None,None,None))
    if title:
        head=re.sub(r'<title\b[^>]*>.*?</title>',lambda _:f'<title data-en="{escape(title,quote=True)}" data-el="{escape(el,quote=True)}">{escape(title)}</title>',head,count=1,flags=re.S|re.I)
        def meta(m):
            tag=m[0]; key=attr(tag,'name') or attr(tag,'property')
            val = title if key in ('og:title','twitter:title') else desc if key in ('description','og:description','twitter:description') else None
            return re.sub(r'\bcontent="[^"]*"',lambda _:f'content="{escape(val,quote=True)}"',tag,count=1) if val is not None else tag
        head=META_TAG.sub(meta,head)
    # Keep existing valid structured data rather than replacing it.
    for script in list(SCHEMA_TAG.finditer(head)):
        obj=json.loads(script[2])
        update_entity(obj,old_title,old_desc,title,desc)
        if view in ('explorer','gallery') and obj.get('@type') in ('CollectionPage','WebPage'):
            obj['@type']='CollectionPage'
            items=[
                {'@id':ORIGIN+'/websites#katerina-website','name':'Katerina Argyropoulou professional portfolio','url':ORIGIN+'/websites'},
                {'@id':ORIGIN+'/projects/maintenance-manager#project','name':'Maintenance Manager','url':ORIGIN+'/projects/maintenance-manager'},
                {'@id':ORIGIN+'/projects/pi-server#project','name':'Raspberry Pi Server','url':ORIGIN+'/projects/pi-server'},
            ]
            obj['mainEntity']={'@type':'ItemList','itemListElement':[{'@type':'ListItem','position':i,'item':item} for i,item in enumerate(items,1)]}
        new=schema_text(obj)
        if new!=script[2]:
            head=head.replace(script[0],script[1]+new+script[3],1).replace(digest(script[2]),digest(new))
    if view in ('apps','websites') and not SCHEMA_TAG.search(head):
        new=schema_text(collection(view,title,desc))
        # Add only the exact JSON-LD digest to the existing script allowlist.
        # No unsafe-inline and no removal of existing hashes.
        head,n=re.subn(r"(script-src[^;]*)(;)",lambda m:m[1]+" '"+digest(new)+"'"+m[2],head,count=1)
        if n!=1: raise ValueError('Missing expected script CSP for reviewed collection')
        head=head.replace('</head>','<script type="application/ld+json">'+new+'</script></head>',1)
    return head

def stage_search_content(root):
    root=Path(root); count=0
    for view in sorted(set(METADATA)|set(SUMMARIES)|{'about'}):
        p=root/(view+'.html')
        text=p.read_text(encoding='utf-8')
        changed=HEAD_TAG.sub(lambda m:search_head(m[0],view),text,count=1)
        if view in SUMMARIES and 'data-search-summary' not in changed:
            en,el=SUMMARIES[view]
            addition=f'<p class="smallprint" data-search-summary data-en="{escape(en,quote=True)}" data-el="{escape(el,quote=True)}">{escape(en)}</p>'
            changed,n=re.subn(r'(<p class="lead"[^>]*>.*?</p>)',lambda m:m[1]+addition,changed,count=1,flags=re.S)
            if n!=1:raise ValueError('Expected visible description on '+view)
        if text != changed:
            p.write_text(changed,encoding='utf-8');count+=1
    return count
