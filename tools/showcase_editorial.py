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
    'screenshot': {'path':'assets/client-proof/katerina-hero.jpg','verified_actual':True,'permission':True,'width':1440,'height':649}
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
            figure='<figure class="axi-case-visual"><img src="'+html.escape(path,quote=True)+'" width="'+str(width)+'" height="'+str(height)+'" decoding="async" alt="Actual homepage of Katerina Argyropoulou’s professional website"><figcaption>'+bi('Actual homepage screenshot (cropped).','Πραγματικό screenshot της αρχικής (περικοπή).')+'</figcaption></figure>'
        cards.append('<article class="buildpanel axi-case">'+figure+'<div class="axi-case-copy">'+status+bi(w['title_en'],w['title_el'],'h2')+bi(w['description_en'],w['description_el'],'p')+detail+optional_proof(w,i)+'</div></article>')
    content=''.join(cards) or '<article class="axi-web-empty"><div class="axi-work-index"><span aria-hidden="true">—</span>'+bi('Client work','Έργα πελατών','p')+'</div><div>'+bi('No case studies published yet.','Δεν έχουν δημοσιευτεί ακόμη έργα.','h2')+bi('This portfolio features only completed client work, or an already built website with an agreed release date and permission to showcase it.','Το portfolio παρουσιάζει μόνο ολοκληρωμένα έργα πελατών ή έτοιμες ιστοσελίδες με συμφωνημένη ημερομηνία κυκλοφορίας και άδεια προβολής.','p')+link('contact.html?start=web#start-project','Discuss a website ↗','Συζήτησε μια ιστοσελίδα ↗','btn primary')+'</div></article>'
    notes='<section class="axi-web-notes"><div>'+bi('The work, not the pitch.','Τα έργα, όχι η υπόσχεση.','h2')+bi('What you will find in each published case.','Τι θα βρεις σε κάθε δημοσιευμένη παρουσίαση.','p')+'</div><div><article>'+bi('01  /  Website','01  /  Ιστοσελίδα','h3')+bi('A short brief and a real view of the interface.','Σύντομη περιγραφή και πραγματική εικόνα του UI.','p')+'</article><article>'+bi('02  /  Demo','02  /  Demo','h3')+bi('A genuine recording, up to 30 seconds, where available.','Πραγματική καταγραφή έως 30 δευτερόλεπτα, όπου διατίθεται.','p')+'</article><article>'+bi('03  /  Redesign','03  /  Ανασχεδιασμός','h3')+bi('Before and after, when the original and new design can be shown with permission.','Πριν και μετά, όταν υπάρχει άδεια προβολής του αρχικού και νέου σχεδιασμού.','p')+'</article></div></section>'
    return '<div class="wrap">'+heading('Websites','Ιστοσελίδες','Selected website work for others.','Επιλεγμένες δουλειές ιστοσελίδων για άλλους.')+'<section class="section axi-editorial-cases">'+content+'</section>'+notes+'</div>'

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
        source=re.sub(r'<div class="axi-disciplines">.*?</div>',lambda _:'<div class="axi-disciplines">'+link('websites.html','Client websites','Ιστοσελίδες πελατών','textlink')+link('apps.html','Completed apps','Ολοκληρωμένες εφαρμογές','textlink')+link('hardware.html','Hardware builds','Κατασκευές hardware','textlink')+'</div>',source,count=1,flags=re.S)
        source=replace_section(source,'what-i-can-build','<div class="wrap"><div class="sectionhead">'+bi('Let’s build something useful.','Ας δημιουργήσουμε κάτι χρήσιμο.','h2')+bi('Practical websites with a clear brief, thoughtful design and responsive implementation.','Πρακτικές ιστοσελίδες με σαφή στόχο, προσεγμένο σχεδιασμό και προσαρμογή σε κάθε οθόνη.','p')+'</div><div class="axi-cap-grid"><article class="axi-cap-card">'+bi('Websites','Ιστοσελίδες','h3')+bi('Selected website work for others.','Επιλεγμένα έργα ιστοσελίδων για πελάτες.','p')+link('websites.html','View Websites ↗','Δες ιστοσελίδες ↗')+'</article><article class="axi-cap-card">'+bi('Applications','Εφαρμογές','h3')+bi('Completed software work.','Ολοκληρωμένα έργα λογισμικού.','p')+link('apps.html','View apps ↗','Δες εφαρμογές ↗')+'</article><article class="axi-cap-card">'+bi('Collaborate','Συνεργασία','h3')+bi('Discuss your project and its requirements.','Συζήτησε το έργο σου και τις απαιτήσεις του.','p')+link('contact.html#start-project','Contact me ↗','Επικοινώνησε μαζί μου ↗','btn primary')+'</article></div></div>')
        source=replace_section(source,'02 / EXPLORE','<div class="wrap"><div class="sectionhead"><p class="eyebrow">02 / EXPLORE</p>'+bi('Discover the work.','Ανακάλυψε τα έργα.','h2')+'</div><div class="pathgrid"><a class="path reveal" href="websites.html"><div>'+bi('Websites for others','Ιστοσελίδες για άλλους','h3')+bi('Verified client work.','Επιβεβαιωμένα έργα πελατών.','p')+'</div></a><a class="path reveal" href="apps.html"><div>'+bi('Completed apps','Ολοκληρωμένες εφαρμογές','h3')+bi('Software that has actually been built.','Λογισμικό που έχει πραγματικά δημιουργηθεί.','p')+'</div></a><a class="path reveal" href="hardware.html"><div>'+bi('Hardware builds','Κατασκευές hardware','h3')+bi('Completed personal builds.','Ολοκληρωμένες προσωπικές κατασκευές.','p')+'</div></a></div></div>')
    elif view=='hardware':
        source=bilingual(source,'Raspberry Pi and ESP32 experiments, embedded systems and future device concepts.','Completed personal hardware builds only.','Μόνο ολοκληρωμένες προσωπικές κατασκευές hardware.')
        source=source.replace('8 / 8 projects','1 / 1 project')
        source=source.replace('PROJECT INDEX / HARDWARE','PERSONAL BUILDS').replace('HARDWARE / 08','HARDWARE / 01')
        source=bilingual(source,'A completed personal Raspberry Pi server; the guide proposes a reproducible local setup.','A completed personal Raspberry Pi server. The guide describes a reproducible local setup; the cover is an illustration, not a build photo.','Ολοκληρωμένος προσωπικός Raspberry Pi server. Ο οδηγός περιγράφει αναπαραγώγιμο setup· η εικόνα είναι εικονογράφηση, όχι φωτογραφία της κατασκευής.')
        source=re.sub(r'<select id="focusFilter">.*?</select>','<select id="focusFilter"><option value="" data-en="All categories" data-el="Όλες οι κατηγορίες">All categories</option><option value="Raspberry Pi">Raspberry Pi</option></select>',source,count=1,flags=re.S)
    elif view=='apps':
        source=bilingual(source,'Software projects','Applications','Εφαρμογές')
        source=bilingual(source,'Local AI assistants, desktop software, automation and web development. Every project is labelled with its current stage.','Completed applications, with accurate descriptions and redacted demonstrations where appropriate.','Ολοκληρωμένες εφαρμογές, με ακριβή περιγραφή και απόκρυψη στοιχείων όπου απαιτείται.')
        source=source.replace('10 / 10 projects','1 / 1 project')
        source=source.replace('PROJECT INDEX / SOFTWARE','COMPLETED APPLICATIONS').replace('SOFTWARE / 03','APPLICATION / 01')
        source=bilingual(source,'A completed personal workflow application, not a claim of production certification.','A completed personal workflow application, shown with redacted test data. Not a claim of production certification.','Ολοκληρωμένη εφαρμογή διαχείρισης εργασιών, με ανωνυμοποιημένα δεδομένα δοκιμής. Χωρίς ισχυρισμό πιστοποίησης παραγωγής.')
        source=re.sub(r'<select id="focusFilter">.*?</select>','<select id="focusFilter"><option value="" data-en="All categories" data-el="Όλες οι κατηγορίες">All categories</option><option value="Desktop">Desktop</option></select>',source,count=1,flags=re.S)
    elif view=='explorer':
        source=bilingual(source,'A complete visual index of my software, hardware and ideas.','Explore completed applications and hardware.','Εξερεύνησε ολοκληρωμένες εφαρμογές και hardware.')
        source=source.replace('<option value="software">Software</option>','<option value="software" data-en="Apps" data-el="Εφαρμογές">Apps</option>').replace('AI, Raspberry Pi, Python…','Raspberry Pi, PDF, Excel…')
    elif view=='downloads':
        source=ARTICLE.sub(lambda m:m[0] if not ('download-row' in m[0] and not any(guide_allowed(x) for x in re.findall(r'guide=([a-z0-9-]+)',m[0]))) else '',source)
        source=bilingual(source,'18 projects, separate English and Greek guides. Educational reconstructions, not private source code.','English and Greek guides for the published work. Educational instructions, not private source code.','Ελληνικοί και αγγλικοί οδηγοί για τα δημοσιευμένα έργα. Εκπαιδευτικές οδηγίες, όχι ιδιωτικός κώδικας.')
    elif view=='gallery':
        source=replace_section(source,'axi-new-tour','<div class="wrap"><p class="eyebrow">AXI / CURRENT PORTFOLIO</p>'+bi('Current portfolio','Τρέχον portfolio','h2')+bi('The earlier recording is archived. This gallery uses live navigation.','Η προηγούμενη καταγραφή αρχειοθετήθηκε. Η συλλογή χρησιμοποιεί ζωντανή πλοήγηση.','p')+link('websites.html','Websites ↗','Ιστοσελίδες ↗')+link('apps.html','Apps ↗','Εφαρμογές ↗')+link('hardware.html','Hardware ↗','Hardware ↗')+'</div>')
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
    p=root/'sw.js';s=p.read_text();s=re.sub(r'(const VERSION="[^"]+)(";)',r'\1-editorial3\2',s,count=1)
    s=re.sub(r'const GUIDES=(\[.*?\]);',lambda m:'const GUIDES='+json.dumps([x for x in json.loads(m[1]) if guide_allowed(Path(x).stem)])+';',s,count=1,flags=re.S)
    s=s.replace('"index.html","assets/style.css"','"index.html","websites.html","apps.html","hardware.html","assets/axi-editorial.css","assets/style.css"')
    # Change current cache key, don't remove old archive caches as an unrelated edit.
    s=s.replace("const pdfName='axi-v5-esp32-20261206-'","const pdfName='axi-v6-editorial3-'");p.write_text(s)
    p=root/'assets/site.js';s=p.read_text();s=s.replace('NEMESIS / JARVIS / Axis AI Brain','Completed applications').replace('AI Agency / Maintenance Manager','Maintenance Manager').replace('Raspberry Pi / ESP32 Pantry Wand','Raspberry Pi Server').replace('Sensor experiments / Home dashboard concept','Implemented personal hardware');p.write_text(s)
    # Keep only immediate/low-amplitude navigation. The old hover video and
    # fake model previews, and the full page-cover transition, are not shipped.
    p=root/'assets/v6-professional.js';s=p.read_text();cut=s.find(";(()=>{'use strict';const reduced=matchMedia('(prefers-reduced-motion: reduce)'),key='axi-nav-motion-v2';")
    if cut>=0:p.write_text(s[:cut])
    p=root/'assets/site.js';s=p.read_text();cut=s.find('/* Site-wide pointer glow')
    if cut>=0:p.write_text(s[:cut])
    return count
