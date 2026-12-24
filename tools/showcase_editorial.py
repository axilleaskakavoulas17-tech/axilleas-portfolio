"""Curated public showcase. All original files remain untouched in the checkout.
Invoked only on the fresh, generated Cloudflare dist directory. Never deletes files.
"""
from pathlib import Path
from urllib.parse import urlparse
import base64, hashlib, html, json, re

APPROVED = {'maintenance-manager', 'pi-server'}
ALLOWED_GUIDES = {'maintenance-manager', 'pi-server','cv'}
# Require a confirmed client relationship, permission, actual build, and (for a
# coming-soon website) a real agreed release date. Nothing unverified is listed.
CLIENT_CASES = [{
    'confirmed_client': True, 'showcase_permission': True, 'actual_build': True,
    'status': 'live', 'url': 'https://katerina-argyropoulou.gr/',
    'title_en': 'Katerina Argyropoulou',
    'title_el': 'Κατερίνα Αργυροπούλου',
    'description_en': 'Professional portfolio for a mechanical engineer focused on technical operations and renewable energy. Bilingual presentation of expertise, career experience and CV.',
    'description_el': 'Επαγγελματικό portfolio μηχανολόγου μηχανικού με αντικείμενο την τεχνική λειτουργία εγκαταστάσεων και τις ανανεώσιμες πηγές ενέργειας. Δίγλωσση παρουσίαση εξειδίκευσης, εμπειρίας και βιογραφικού.',
    'screenshot': {'path':'assets/client-proof/katerina-hero.jpg','verified_actual':True,'permission':True,'width':1440,'height':649},
    'preview': {'video':'assets/client-proof/katerina-devices-preview.mp4','poster':'assets/client-proof/katerina-devices-poster.webp','verified_actual':True,'permission':True,'silent':True,'seconds':11.916667,'width':1280,'height':680}
}]
# Set this only after the independent Hub has a reviewed, verified HTTPS URL.
VERIFIED_HUB_URL = None
OLD = 'https://axilleaskakavoulas17-tech.github.io/axilleas-portfolio/'
A = re.compile(r'<a\b[^>]*>.*?</a>', re.I | re.S)
ARTICLE = re.compile(r'<article\b[^>]*>.*?</article>', re.I | re.S)
SECTION = re.compile(r'<section\b[^>]*>.*?</section>', re.I | re.S)
NAV = [('index','Home','Αρχική'),('websites','Websites','Ιστοσελίδες'),('apps','Apps','Εφαρμογές'),('about','About','Σχετικά'),('contact','Contact','Επικοινωνία')]

def guide_allowed(stem):
    return re.sub(r'-(?:en|el)$','',stem) in ALLOWED_GUIDES

def copy_ignore(folder, names):
    """Suppress unapproved assets at copy time, preserving original source/archive."""
    root=Path(folder)
    if root.name=='projects': return [n for n in names if n.endswith('.html') and Path(n).stem not in APPROVED]
    if root.name=='guides': return [n for n in names if n.endswith('.pdf') and not guide_allowed(Path(n).stem)]
    if root.name=='reader-pages': return [n for n in names if not guide_allowed(n)]
    return []

def bi(en,el,tag='span',cls=''):
    attr=' class="'+cls+'"' if cls else ''
    return '<'+tag+attr+' data-en="'+html.escape(en,quote=True)+'" data-el="'+html.escape(el,quote=True)+'">'+html.escape(en)+'</'+tag+'>'

def link(url,en,el,cls='btn secondary'):
    return '<a class="'+cls+'" href="'+html.escape(url,quote=True)+'">'+bi(en,el)+'</a>'

def href(markup):
    m=re.match(r'<a\b[^>]*?\bhref="([^"]*)"',markup,re.I)
    return html.unescape(m[1]) if m else ''

def slug(url):
    m=re.search(r'(?:^|/)projects/([a-z0-9-]+?)(?:\.html)?/?$',urlparse(url).path)
    return m[1] if m else None

def guide(url):
    m=re.search(r'(?:[?&]guide=|(?:^|/)guides/)([a-z0-9-]+)(?:\.pdf)?(?:$|[&#])',url)
    return m[1] if m else None

def bilingual(source,old,en,el):
    # Rewrite bilingual leaf text without reserializing the original HTML/CSP.
    candidates=(html.escape(old,quote=True),html.escape(old,quote=False),old)
    pat=re.compile(r'(<(?P<tag>[a-zA-Z][\w-]*)\b[^>]*\bdata-en="(?:'+ '|'.join(re.escape(x) for x in dict.fromkeys(candidates))+r')"[^>]*>)[^<]*</(?P=tag)>')
    def sub(m):
        start=re.sub(r'data-en="[^"]*"',lambda _:'data-en="'+html.escape(en,quote=True)+'"',m[1],count=1)
        start=re.sub(r'data-el="[^"]*"',lambda _:'data-el="'+html.escape(el,quote=True)+'"',start,count=1)
        return start+html.escape(en)+'</'+m['tag']+'>'
    return pat.sub(sub,source)

def filter_anchor(m,view):
    a=m[0];u=href(a);p=slug(u);g=guide(u)
    if p and p not in APPROVED:return ''
    if g and not guide_allowed(g):return ''
    if view=='apps' and p and p!='maintenance-manager':return ''
    if view=='hardware' and p and p!='pi-server':return ''
    if re.search(r'(?:^|/)software(?:\.html)?(?:$|[?#])',u):
        a=re.sub(r'\bsoftware\.html\b','apps.html',a).replace('href="/software"','href="/apps"')
        a=bilingual(a,'Software','Apps','Εφαρμογές').replace('>Software</a>','>Apps</a>').replace('data-keywords="Software Software"','data-keywords="Apps Εφαρμογές"')
    return a

def main(source,body):
    return re.sub(r'(<main\b[^>]*>).*?</main>',lambda m:m[1]+body+'</main>',source,count=1,flags=re.S)

def heading(en,el,desc,desc_el):
    return '<section class="pagehead"><h1>'+bi(en,el)+'</h1>'+bi(desc,desc_el,'p','lead')+'</section>'

def optional_proof(w, index):
    # Recorded evidence is only rendered when the owner has reviewed genuine
    # source captures and consent. The data fields are intentionally empty today.
    result=''; comparison=w.get('comparison'); demo=w.get('demo')
    def asset(path):
        if not isinstance(path,str) or not re.fullmatch(r'assets/client-proof/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|mp4|webm)',path):raise ValueError('Unsafe proof path')
        return html.escape(path,quote=True)
    if comparison:
        if not (comparison.get('verified_actual') is True and comparison.get('same_viewport') is True and comparison.get('permission') is True and isinstance(comparison.get('viewport'),list) and len(comparison['viewport'])==2 and all(type(n) is int and n>0 for n in comparison['viewport'])):raise ValueError('Comparison must be genuine, approved and same viewport')
        before=asset(comparison['before']);after=asset(comparison['after'])
        result+='<details data-axi-comparison><summary>'+bi('Compare before / after','Σύγκριση πριν / μετά')+'</summary><div class="axi-comparison-stage"><img src="'+after+'" alt="After redesign"><img class="axi-comparison-before" src="'+before+'" alt="Before redesign"></div><label>'+bi('Before / after slider','Ρυθμιστικό πριν / μετά')+'<input type="range" min="0" max="100" value="50"></label></details>'
    if demo:
        seconds=demo.get('verified_seconds')
        if not (demo.get('verified_actual') is True and demo.get('permission') is True and type(seconds) in (int,float) and 15<=seconds<=30):raise ValueError('Demo requires genuine authorized 15–30 second recording')
        video=asset(demo['video']);identifier='axi-demo-'+str(index)
        result+='<button type="button" class="btn secondary" data-axi-demo="'+identifier+'">'+bi('View demo','Δες το demo')+'</button><dialog class="axi-proof-dialog" id="'+identifier+'" aria-label="Project demo"><button type="button" data-axi-close class="btn secondary">'+bi('Close','Κλείσιμο')+'</button><video controls playsinline preload="none" src="'+video+'"></video></dialog>'
    return result

def body_websites():
    # Empty state is honest, never a placeholder project.
    from datetime import date
    cards=[]
    for i,w in enumerate(CLIENT_CASES):
        if not (w.get('confirmed_client') is True and w.get('showcase_permission') is True and w.get('actual_build') is True):raise ValueError('Unverified client website')
        if w['status']=='coming-soon':
            date.fromisoformat(w['agreed_release_date']);status=bi('Coming soon','Σύντομα');detail=bi('Agreed release: '+w['agreed_release_date'],'Συμφωνημένη κυκλοφορία: '+w['agreed_release_date'],'p')
        elif w['status']=='live' and urlparse(w.get('url','')).scheme=='https':
            status=bi('Live','Διαθέσιμο','span','axi-case-status');detail='<a class="btn primary" href="'+html.escape(w['url'],quote=True)+'" target="_blank" rel="noopener noreferrer">'+bi('Visit live website ↗','Άνοιγμα ιστοσελίδας ↗')+'</a>'
        else: raise ValueError('Client site requires approved status and address/date')
        screenshot=w.get('screenshot');figure=''
        if screenshot:
            path=screenshot['path'];width=screenshot['width'];height=screenshot['height']
            if screenshot.get('verified_actual') is not True or screenshot.get('permission') is not True or not re.fullmatch(r'assets/client-proof/[a-zA-Z0-9_-]+\.(?:png|webp|jpg)',path) or not all(type(n) is int and n>0 for n in (width,height)):raise ValueError('Unverified image')
            figure='<figure class="axi-case-visual"><img src="'+html.escape(path,quote=True)+'" width="'+str(width)+'" height="'+str(height)+'" decoding="async" alt="Katerina Argyropoulou’s professional website"></figure>'
        preview=w.get('preview')
        if preview:
            video=preview['video'];poster=preview['poster'];width=preview['width'];height=preview['height'];seconds=preview['seconds']
            if not (preview.get('verified_actual') is True and preview.get('permission') is True and preview.get('silent') is True and type(seconds) in (int,float) and 1<=seconds<=30 and all(type(n) is int and n>0 for n in (width,height)) and re.fullmatch(r'assets/client-proof/[a-zA-Z0-9_-]+\.(?:mp4|webm)',video) and re.fullmatch(r'assets/client-proof/[a-zA-Z0-9_-]+\.(?:webp|jpg|png)',poster)):raise ValueError('Unverified device preview')
            figure='<figure class="axi-case-visual axi-device-preview" data-axi-device-preview><video data-axi-preview-video muted playsinline preload="none" width="'+str(width)+'" height="'+str(height)+'" poster="'+html.escape(poster,quote=True)+'" src="'+html.escape(video,quote=True)+'" aria-label="Desktop and mobile website preview"></video><button class="axi-preview-toggle" type="button" data-axi-preview-toggle hidden aria-pressed="false" aria-label="Play preview">'+bi('Play preview','Αναπαραγωγή προεπισκόπησης')+'</button></figure>'
        cards.append('<article class="buildpanel axi-case'+(' axi-case-motion' if preview else '')+'">'+figure+'<div class="axi-case-copy">'+status+bi(w['title_en'],w['title_el'],'h2')+bi(w['description_en'],w['description_el'],'p')+detail+optional_proof(w,i)+'</div></article>')
    content=''.join(cards) or '<article class="axi-web-empty"><div class="axi-work-index"><span aria-hidden="true">—</span>'+bi('Client work','Έργα πελατών','p')+'</div><div>'+bi('No case studies published yet.','Δεν έχουν δημοσιευτεί ακόμη έργα.','h2')+bi('This portfolio features only completed client work, or an already built website with an agreed release date and permission to showcase it.','Το portfolio παρουσιάζει μόνο ολοκληρωμένα έργα πελατών ή έτοιμες ιστοσελίδες με συμφωνημένη ημερομηνία κυκλοφορίας και άδεια προβολής.','p')+link('contact.html?start=web#start-project','Discuss a website ↗','Συζήτησε μια ιστοσελίδα ↗','btn primary')+'</div></article>'
    return '<div class="wrap">'+heading('Websites','Ιστοσελίδες','Selected website work for others.','Επιλεγμένες δουλειές ιστοσελίδων για άλλους.')+'<section class="section axi-editorial-cases">'+content+'</section></div>'

def body_hub():
    return '<div class="wrap">'+heading('AXI Web Hub','AXI Web Hub','A separate home for my own free websites and online tools.','Ξεχωριστός κατάλογος για τις δικές μου δωρεάν ιστοσελίδες και online εργαλεία.')+'<section class="section"><article class="buildpanel axi-empty">'+bi('Coming soon','Σύντομα','p','eyebrow')+bi('The independent directory is not published yet.','Ο ανεξάρτητος κατάλογος δεν έχει δημοσιευτεί ακόμη.','h2')+bi('The verified address will be added when it is available.','Η επιβεβαιωμένη διεύθυνση θα προστεθεί όταν είναι διαθέσιμη.','p')+link('index.html','Back to portfolio','Επιστροφή στο portfolio')+'</article></section></div>'

def template(source,view,en,el,desc):
    source=re.sub(r'<title\b[^>]*>.*?</title>',bi(en,el,'title'),source,count=1,flags=re.S)
    source=re.sub(r'<meta\b(?=[^>]*(?:name="description"|property="og:description"|name="twitter:description"))[^>]*>',lambda m:re.sub(r'content="[^"]*"',lambda _:'content="'+html.escape(desc,quote=True)+'"',m[0]),source)
    source=re.sub(r'<meta\b(?=[^>]*(?:property="og:title"|name="twitter:title"))[^>]*>',lambda m:re.sub(r'content="[^"]*"',lambda _:'content="'+html.escape(en,quote=True)+'"',m[0]),source)
    source=re.sub(r'<script type="application/ld\+json">.*?</script>','',source,flags=re.S)
    return source.replace(OLD+'software.html',OLD+view+'.html')

def replace_section(source,signature,body):
    return SECTION.sub(lambda m:m[0].split('>',1)[0]+'>'+body+'</section>' if signature in m[0] else m[0],source)

def contact(source):
    source=bilingual(source,'I agree that Formspree processes this message to deliver it by email. Please do not send confidential information.','I agree to the processing of this message for email delivery as described in the Privacy Policy. Do not send sensitive information.','Συμφωνώ με την επεξεργασία του μηνύματος για αποστολή email όπως περιγράφεται στην Πολιτική Απορρήτου. Μην αποστέλλεις ευαίσθητα στοιχεία.')
    source=bilingual(source,'Spam protection and email delivery are handled by Formspree.','Email delivery and spam protection are handled by the contact service.','Η αποστολή email και η προστασία από spam παρέχονται από την υπηρεσία επικοινωνίας.')
    source=source.replace('<a href="https://formspree.io/" rel="noopener noreferrer" target="_blank">Formspree ↗</a>',link('privacy.html','Privacy policy ↗','Πολιτική απορρήτου ↗','textlink'))
    # Rehash the only changed inline script; don't weaken CSP or change form flow.
    for m in list(re.finditer(r'<script(?:\s[^>]*)?>(.*?)</script>',source,re.S)):
        old=m[1]
        if 'Connecting to Formspree' not in old:continue
        new=old.replace('Connecting to Formspree…','Connecting securely…').replace('Σύνδεση με Formspree…','Ασφαλής σύνδεση…').replace('Formspree accepted your message. Thank you!','Your message was accepted. Thank you!').replace('Το Formspree αποδέχτηκε το μήνυμά σου. Ευχαριστώ!','Το μήνυμά σου έγινε αποδεκτό. Ευχαριστώ!')
        digest=lambda s:base64.b64encode(hashlib.sha256(s.encode('utf-8')).digest()).decode('ascii')
        source=source.replace('sha256-'+digest(old),'sha256-'+digest(new)).replace(old,new)
    return source.replace('id="topic" maxlength=','id="topic" autocomplete="off" maxlength=').replace('id="axi-timing" name=','id="axi-timing" autocomplete="off" name=')

def transform(source,view):
    if view=='index':
        source=re.sub(r'<div class="axi-disciplines">.*?</div>','',source,count=1,flags=re.S)
        source=replace_section(source,'what-i-can-build','<div class="wrap"><div class="axi-collaboration"><div>'+bi('Let’s collaborate.','Ας συνεργαστούμε.','h2')+bi('Have a website in mind? Tell me what you need, and we can discuss the design and functionality.','Έχεις μια ιστοσελίδα στο μυαλό σου; Πες μου τι χρειάζεσαι, για να συζητήσουμε τον σχεδιασμό και τις λειτουργίες.','p')+'</div>'+link('contact.html?start=web#start-project','Discuss a website ↗','Συζήτησε μια ιστοσελίδα ↗','btn primary')+'</div></div>')
        source=SECTION.sub(lambda m:'' if '02 / EXPLORE' in m[0] else m[0],source)
        source=SECTION.sub(lambda m:m[0].replace('<section class="section">','<section class="section axi-library">',1) if 'LAB / LIBRARY' in m[0] else m[0],source)
        source=bilingual(source,'Go deeper','Resources','Εργαλεία και λήψεις')
    elif view=='hardware':
        source=bilingual(source,'Raspberry Pi and ESP32 experiments, embedded systems and future device concepts.','Personal hardware builds.','Προσωπικές κατασκευές hardware.')
        source=source.replace('8 / 8 projects','1 / 1 project')
        source=source.replace('PROJECT INDEX / HARDWARE','PERSONAL BUILDS').replace('HARDWARE / 08','HARDWARE / 01')
        source=bilingual(source,'A completed personal Raspberry Pi server; the guide proposes a reproducible local setup.','A personal Raspberry Pi server for local services and network learning.','Προσωπικός Raspberry Pi server για τοπικές υπηρεσίες και εκμάθηση δικτύων.')
        source=re.sub(r'<select id="focusFilter">.*?</select>','<select id="focusFilter"><option value="" data-en="All categories" data-el="Όλες οι κατηγορίες">All categories</option><option value="Raspberry Pi">Raspberry Pi</option></select>',source,count=1,flags=re.S)
    elif view=='apps':
        source=bilingual(source,'Software projects','Applications','Εφαρμογές')
        source=bilingual(source,'Local AI assistants, desktop software, automation and web development. Every project is labelled with its current stage.','Applications and tools for everyday workflows.','Εφαρμογές και εργαλεία για καθημερινές εργασίες.')
        source=source.replace('10 / 10 projects','1 / 1 project')
        source=source.replace('PROJECT INDEX / SOFTWARE','COMPLETED APPLICATIONS').replace('SOFTWARE / 03','APPLICATION / 01')
        source=bilingual(source,'A completed personal workflow application, not a claim of production certification.','An application for organising maintenance requests, reports and exports. The preview uses sample data.','Εφαρμογή οργάνωσης αιτημάτων συντήρησης, αναφορών και εξαγωγών. Η προεπισκόπηση χρησιμοποιεί δοκιμαστικά δεδομένα.')
        source=re.sub(r'<select id="focusFilter">.*?</select>','<select id="focusFilter"><option value="" data-en="All categories" data-el="Όλες οι κατηγορίες">All categories</option><option value="Desktop">Desktop</option></select>',source,count=1,flags=re.S)
    elif view=='explorer':
        source=bilingual(source,'A complete visual index of my software, hardware and ideas.','Explore completed applications and hardware.','Εξερεύνησε ολοκληρωμένες εφαρμογές και hardware.')
        source=source.replace('<option value="software">Software</option>','<option value="software" data-en="Apps" data-el="Εφαρμογές">Apps</option>').replace('AI, Raspberry Pi, Python…','Raspberry Pi, PDF, Excel…')
    elif view=='downloads':
        source=ARTICLE.sub(lambda m:m[0] if not ('download-row' in m[0] and not any(guide_allowed(x) for x in re.findall(r'guide=([a-z0-9-]+)',m[0]))) else '',source)
        source=bilingual(source,'18 projects, separate English and Greek guides. Educational reconstructions, not private source code.','English and Greek guides for the published work. Educational instructions, not private source code.','Ελληνικοί και αγγλικοί οδηγοί για τα δημοσιευμένα έργα. Εκπαιδευτικές οδηγίες, όχι ιδιωτικός κώδικας.')
    elif view=='gallery':
        source=replace_section(source,'axi-new-tour','<div class="wrap"><p class="eyebrow">AXI / CURRENT PORTFOLIO</p>'+bi('Current portfolio','Τρέχον portfolio','h2')+bi('Explore the current website.','Εξερεύνησε την τρέχουσα ιστοσελίδα.','p')+link('websites.html','Websites ↗','Ιστοσελίδες ↗')+link('apps.html','Apps ↗','Εφαρμογές ↗')+link('hardware.html','Hardware ↗','Hardware ↗')+'</div>')
    elif view=='about':
        source=bilingual(source,'AI Systems & Agency','Learning and practical development','Μάθηση και πρακτική ανάπτυξη')
        source=bilingual(source,'Explore my universe.','Experience and learning.','Εμπειρία και μάθηση.')
        source=bilingual(source,'Start journey','View timeline','Δες τη διαδρομή')
        source=source.replace('AXI / INTERACTIVE EDITION','PROFILE / EXPERIENCE').replace('01 / THE JOURNEY','01 / TIMELINE').replace('AXI / PROFILE','ABOUT ME').replace('AXI / 3D STUDIO','INTERACTIVE MODEL')
        source=source.replace('</main>','<div class="wrap axi-editorial-secondary">'+link('hardware.html','Completed hardware ↗','Ολοκληρωμένο hardware ↗')+link('explore.html','Explore the library ↗','Εξερεύνηση βιβλιοθήκης ↗')+'</div></main>',1)
    elif view=='contact':
        source=contact(source)
        hub_status=bi('Coming soon','Σύντομα','p','axi-hub-status')
        if VERIFIED_HUB_URL is not None:
            if not isinstance(VERIFIED_HUB_URL,str) or urlparse(VERIFIED_HUB_URL).scheme!='https' or not urlparse(VERIFIED_HUB_URL).hostname:raise ValueError('Hub requires reviewed HTTPS address')
            hub_status='<a class="btn secondary" target="_blank" rel="noopener noreferrer" href="'+html.escape(VERIFIED_HUB_URL,quote=True)+'">'+bi('Open AXI Web Hub ↗','Άνοιγμα AXI Web Hub ↗')+'</a>'
        card='<aside class="axi-hub-card" aria-label="AXI Web Hub">'+bi('AXI Web Hub','AXI Web Hub','h2')+bi('Explore my free websites and online tools.','Εξερεύνησε τις δωρεάν ιστοσελίδες και online εργαλεία μου.','p')+hub_status+'</aside>'
        source=source.replace('</div></section><section class="section contact-layout"','</div>'+card+'</section><section class="section contact-layout"',1)
    elif view=='software':
        source=main(source,'<div class="wrap">'+heading('Apps','Εφαρμογές','The application showcase has moved.','Η παρουσίαση εφαρμογών μεταφέρθηκε.')+'<div class="buildpanel">'+link('apps.html','Open Apps','Άνοιγμα εφαρμογών','btn primary')+'</div></div>')
        source=source.replace('</head>','<meta name="robots" content="noindex,follow"></head>',1)
    elif view=='websites':source=main(source,body_websites())
    elif view=='web-hub':source=main(source,body_hub())
    public_copy=[
        ('Completed (owner confirmed)','Completed','Ολοκληρωμένο'),
        ('Completed applications, with accurate descriptions and redacted demonstrations where appropriate.','Applications and tools for everyday workflows.','Εφαρμογές και εργαλεία για καθημερινές εργασίες.'),
        ('Email/PDF intake → validated record → duplicate check → preview → human approval → Excel export. The example uses fabricated records only.','Email/PDF intake → validated record → duplicate check → preview → human approval → Excel export. Example with sample data.','Εισαγωγή email/PDF → έλεγχος εγγραφής → έλεγχος διπλοτύπων → προεπισκόπηση → ανθρώπινη έγκριση → εξαγωγή Excel. Παράδειγμα με δοκιμαστικά δεδομένα.'),
        ('Demo screenshot · redacted','Demo · sample data','Demo · δοκιμαστικά δεδομένα'),
        ('Screenshot preview','Preview','Προεπισκόπηση'),
        ('A completed personal workflow application, not a claim of production certification.','An application for organising maintenance requests, reports and exports.','Εφαρμογή οργάνωσης αιτημάτων συντήρησης, αναφορών και εξαγωγών.'),
        ('Concept illustration — not a build photo','Project illustration','Εικονογράφηση έργου'),
        ('Udemy C++ and IBM SkillsBuild Foundations in Generative AI; completion self-reported.','Courses: Udemy C++ and IBM SkillsBuild Foundations in Generative AI.','Μαθήματα: Udemy C++ και IBM SkillsBuild Foundations in Generative AI.'),
        ('Display name; no verified direct link.','Display name','Όνομα προφίλ'),
        ('Written walkthrough: serve a test folder locally; bind to 127.0.0.1 for private testing. No unverified video added.','Written walkthrough: serve a test folder locally; bind to 127.0.0.1 for private testing.','Γραπτός οδηγός: τρέξε έναν δοκιμαστικό φάκελο τοπικά στην 127.0.0.1.'),
        ('The hardware I explore, from single-board computers to microcontrollers and sensors. Reference photographs are not photos of my own setup.','Hardware I explore, from single-board computers to microcontrollers and sensors. Images are equipment illustrations.','Hardware που εξερευνώ, από single-board υπολογιστές μέχρι μικροελεγκτές και αισθητήρες. Οι εικόνες παρουσιάζουν τον εξοπλισμό.'),
        ('The example uses fabricated records only.','Examples use sample data.','Τα παραδείγματα χρησιμοποιούν δοκιμαστικά δεδομένα.')
    ]
    for old,en,el in public_copy:source=bilingual(source,old,en,el)
    # Decorative numbered/technical eyebrow labels are not functional statuses.
    source=re.sub(r'<p class="eyebrow">(?:[0-9]{2}\s*/|AXI\s*/|PROFILE\s*/|PROJECTS\s*/|LAB\s*/|MEDIA\s*/|EXPLORE\s*/|CONTACT\s*/|POLICY\s*/|LIBRARY\s*/|CONTINUE\s*/|NODE\s*/|PRACTICAL\s*/|COMPLETED APPLICATIONS|PERSONAL BUILDS|ABOUT ME)[^<]*</p>','',source,flags=re.I)
    # The site is a portfolio, not an app. Leave the offline guide service intact.
    source=re.sub(r'<button[^>]*id="installApp"[^>]*>.*?</button>','',source,flags=re.S)
    base='../' if view.startswith('projects/') else ''
    nav='<div class="navlinks" id="navlinks">'+''.join('<a href="'+base+n+'.html"'+(' aria-current="page"' if n==view else '')+'>'+bi(en,el)+'</a>' for n,en,el in NAV)+'</div>'
    source=re.sub(r'<div class="navlinks" id="navlinks">.*?</div>',lambda _:nav,source,count=1,flags=re.S)
    # Home's client-site CTA must not route to the Apps listing.
    source=A.sub(lambda m:filter_anchor(m,view),source)
    if 'id="palette"' in source and 'data-keywords="Websites Ιστοσελίδες"' not in source:source=source.replace('</dialog>','<a data-keywords="Websites Ιστοσελίδες" href="'+base+'websites.html">Websites</a></dialog>',1)
    if 'assets/axi-editorial.css' not in source:source=source.replace('</head>','<link rel="stylesheet" href="'+base+'assets/axi-editorial.css"></head>',1)
    if view=='websites' and 'assets/axi-proof.js' not in source:source=source.replace('</body>','<script defer src="assets/axi-proof.js"></script></body>',1)
    return source

def stage_showcase(root):
    root=Path(root); count=0
    for c in CLIENT_CASES:
        if c.get('screenshot') and not (root/c['screenshot']['path']).is_file():raise ValueError('Missing actual client screenshot')
        if c.get('preview') and not all((root/c['preview'][f]).is_file() for f in ('poster','video')):raise ValueError('Missing device preview')
        for k,fields in [('comparison',('before','after')),('demo',('video',))]:
            data=c.get(k)
            if data and not all((root/data[f]).is_file() for f in fields):raise ValueError('Missing proof asset')
    for p in [*root.glob('*.html'), *root.glob('projects/*.html')]:
        if p.name in ('admin.html','card.html','links.html') or p.name.startswith('google'):continue
        view=p.relative_to(root).as_posix().removesuffix('.html')
        if view.startswith('projects/') and view.split('/')[-1] not in APPROVED:raise ValueError('Unexpected public project: '+view)
        p.write_text(transform(p.read_text(encoding='utf-8'),view),encoding='utf-8');count+=1
    p=root/'assets/catalog.js';m=re.fullmatch(r'window\.AXI_PROJECTS=(\[.*\]);\s*',p.read_text(),re.S)
    if not m:raise ValueError('Unknown public project catalog')
    p.write_text('window.AXI_PROJECTS='+json.dumps([x for x in json.loads(m[1]) if x['slug'] in APPROVED],ensure_ascii=False)+';\n',encoding='utf-8')
    p=root/'assets/reader-index.js';m=re.fullmatch(r'window\.AXI_GUIDES=(\{.*\});\s*',p.read_text(),re.S)
    if not m:raise ValueError('Unknown guide index')
    p.write_text('window.AXI_GUIDES='+json.dumps({k:v for k,v in json.loads(m[1]).items() if guide_allowed(k)})+';\n')
    p=root/'sitemap.xml';s=p.read_text();s=re.sub(r'<url><loc>([^<]+)</loc></url>',lambda m:'' if slug(m[1]) and slug(m[1]) not in APPROVED or m[1].endswith('/software.html') else m[0],s)
    s=s.replace('</urlset>', ''.join('<url><loc>'+OLD+n+'.html</loc></url>' for n in ['websites','apps'])+'</urlset>');p.write_text(s)
    p=root/'sw.js';s=p.read_text();s=re.sub(r'(const VERSION="[^"]+)(";)',r'\1-editorial4\2',s,count=1)
    s=re.sub(r'const GUIDES=(\[.*?\]);',lambda m:'const GUIDES='+json.dumps([x for x in json.loads(m[1]) if guide_allowed(Path(x).stem)])+';',s,count=1,flags=re.S)
    s=s.replace('"index.html","assets/style.css"','"index.html","websites.html","apps.html","hardware.html","assets/axi-editorial.css","assets/style.css"')
    # Change current cache key, don't remove old archive caches as an unrelated edit.
    s=s.replace("const pdfName='axi-v5-esp32-20261206-'","const pdfName='axi-v6-editorial4-'");p.write_text(s)
    p=root/'assets/site.js';s=p.read_text();s=s.replace('NEMESIS / JARVIS / Axis AI Brain','Completed applications').replace('AI Agency / Maintenance Manager','Maintenance Manager').replace('Raspberry Pi / ESP32 Pantry Wand','Raspberry Pi Server').replace('Sensor experiments / Home dashboard concept','Implemented personal hardware');p.write_text(s)
    # Keep only immediate/low-amplitude navigation. The old hover video and
    # fake model previews, and the full page-cover transition, are not shipped.
    p=root/'assets/v6-professional.js';s=p.read_text();cut=s.find(";(()=>{'use strict';const reduced=matchMedia('(prefers-reduced-motion: reduce)'),key='axi-nav-motion-v2';")
    if cut>=0:p.write_text(s[:cut])
    p=root/'assets/site.js';s=p.read_text();cut=s.find('/* Site-wide pointer glow')
    if cut>=0:p.write_text(s[:cut])
    return count
