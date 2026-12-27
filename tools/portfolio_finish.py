"""Editorial finishing pass for the verified, bilingual portfolio only."""
import html
import re
from .showcase_editorial import bi, link

def change(s, before, after):
    if before not in s:
        raise ValueError('Public template changed near '+before[:68])
    return s.replace(before,after,1)

def translate(s, old, en, el):
    """Preserve CMS attributes and the heading structure on rewritten text."""
    pattern = r'<(?P<t>span|p|h[1-5])(?P<attrs>[^>]*data-en="'+re.escape(old)+r'[^"]*"[^>]*)>[^<]*</(?P=t)>'
    def sub(m):
        attrs=re.sub(r'data-(en|el)="[^"]*"',lambda v:'data-'+v[1]+'="'+html.escape(en if v[1]=='en' else el)+'"',m['attrs'])
        return '<'+m['t']+attrs+'>'+html.escape(en)+'</'+m['t']+'>'
    return re.sub(pattern,sub,s)

def website(kind):
    title = bi('Katerina Argyropoulou','Κατερίνα Αργυροπούλου','h3' if kind=='home' else 'h2')
    image = '<img src="/assets/client-proof/katerina-devices-poster.webp" alt="Katerina Argyropoulou · Desktop &amp; mobile" class="ax-photo" loading="lazy" decoding="async">'
    summary = bi('A bilingual site for a mechanical engineer, with a career timeline and CV.','Δίγλωσσο portfolio μηχανολόγου μηχανικού με επαγγελματική διαδρομή και βιογραφικό.','p')
    label = bi('Live website','Δημοσιευμένη ιστοσελίδα')
    tags = '<div class="tags"><span class="tag">Web</span><span class="tag">EL / EN</span><span class="tag">Responsive</span></div>'
    search = 'data-search="Katerina Argyropoulou Κατερίνα Αργυροπούλου engineer website ιστοσελίδα ιστοσελίδες μηχανολόγος μηχανικός portfolio web responsive CV βιογραφικό"'
    if kind=='home':
        return ('<a class="project reveal pf-client" '+search+' href="websites.html"><div class="art">'+image+
            '</div><div class="cardbody"><span class="status completed">'+label+'</span>'+title+summary+tags+
            '<div class="cardbottom">'+bi('See the website','Δες την ιστοσελίδα')+'<span>↗</span></div></div></a>')
    if kind=='gallery':
        return '<a class="clean-card pf-gallery" href="websites.html">'+image+'<div>'+title+bi('Desktop and mobile views','Προβολή σε υπολογιστή και κινητό','p')+'</div></a>'
    return ('<a class="clean-card explorer-entry pf-client" data-category="website" '+search+' href="websites.html">'+image+
        '<div><p class="eyebrow">'+label+'</p>'+title+summary+tags+'</div></a>')

def lab(maintenance):
    if maintenance:
        title=bi('From request to report','Από το αίτημα στην αναφορά','h2')
        copy=bi('Choose a sample request and adjust the work time to see the estimate. The rates and records are fictional.','Διάλεξε ένα δοκιμαστικό αίτημα και άλλαξε τη διάρκεια για να δεις το κόστος. Οι εγγραφές και οι τιμές είναι υποθετικές.','p')
        controls=('<label>'+bi('Sample request','Δοκιμαστικό αίτημα')+
           '<select id="pf-scenario"><option value="lights" data-en="A-104 · Lighting" data-el="A-104 · Φωτισμός">A-104 · Lighting</option>'
           '<option value="tap" data-en="B-208 · Water leak" data-el="B-208 · Διαρροή νερού">B-208 · Water leak</option></select></label>'
           '<p id="pf-mail"></p><label>'+bi('Time on site','Διάρκεια εργασίας')+
           '<output id="pf-duration" for="pf-hours"></output><input type="range" min="1" max="16" value="4" step="1" id="pf-hours"></label>')
        action='<button class="btn secondary" type="button" id="pf-csv">'+bi('Download CSV ↓','Λήψη CSV ↓')+'</button>'
    else:
        title=bi('Can the files be recovered?','Μπορούν να ανακτηθούν τα αρχεία;','h2')
        copy=bi('Try a simulated recovery of a local file service. The simulation runs entirely in this page.','Δες πώς επανέρχεται ένας τοπικός διακομιστής αρχείων σε λειτουργία. Η προσομοίωση εκτελείται εξ ολοκλήρου στη σελίδα.','p')
        controls=('<div class="pf-nodes" aria-hidden="true"><span>Pi</span><i></i><span>SSD</span><i></i><span>Backup</span></div>'
            '<p id="pf-case"></p><div class="pf-switch">'+
            ''.join('<button type="button" class="btn secondary" data-pi="'+key+'">'+bi(*pair)+'</button>' for key,pair in [
               ('fail',('Simulate failure','Δοκίμασε βλάβη')),('restore',('Restore backup','Επαναφορά αντιγράφου')),
               ('verify',('Check files','Έλεγχος αρχείων'))])+ '</div>')
        action='<button class="btn secondary" id="pf-restart" type="button">'+bi('Restart','Από την αρχή')+'</button>'
    return ('<section class="section pf-lab" id="walkthrough" hidden><div class="pf-title">'+
       bi('Interactive example','Διαδραστικό παράδειγμα','span','pf-kicker')+title+copy+'</div>'+
       '<div class="pf-console"><div class="pf-controls">'+controls+'</div><div class="pf-reading">'+
       '<div id="pf-output" role="status" aria-live="polite"></div>'+action+'</div></div></section>')

def project(s,maintenance):
    # The photo and its fallback share one caption.
    s=re.sub(r'<p(?: class="smallprint image-label")?><span [^>]*data-en="Project illustration"[^>]*>Project illustration</span></p>','',s,count=1)
    other,target=('Raspberry Pi Server','pi-server') if maintenance else ('Maintenance Manager','maintenance-manager')
    related=('<section class="section v6-related pf-next">'+bi('Explore next','Δες επίσης','h2')+
        '<div>'+link(target+'.html',other+' ↗',other+' ↗')+
        link('../websites.html','Client website ↗','Ιστοσελίδα πελάτη ↗')+'</div></section>')
    s=re.sub(r'<section class="section v6-related">.*?</section>',lambda _:related,s,flags=re.S)
    s=change(s,'<section class="section build-section"',lab(maintenance)+'<section class="section build-section"')
    if maintenance:
        s=translate(s,'A personal maintenance workflow application','I built a desktop app to turn incoming requests into structured Excel records and inspection photos into PDF reports.','Έφτιαξα μια εφαρμογή υπολογιστή που οργανώνει τα εισερχόμενα αιτήματα σε Excel και μετατρέπει τις φωτογραφίες επιθεώρησης σε αναφορές PDF.')
        s=translate(s,'Prototype stage.','A completed personal application. The walkthrough uses sample records.','Ολοκληρωμένη προσωπική εφαρμογή. Η επίδειξη χρησιμοποιεί δοκιμαστικές εγγραφές.')
        s=translate(s,'Implementation roadmap','How the workflow is tested','Πώς ελέγχεται η ροή εργασίας')
        s=change(s,'<p>€0 development tools; deployment varies / 0€ εργαλεία, μεταβλητή εγκατάσταση</p>',bi('The development tools are free. Deployment costs vary.','Τα εργαλεία ανάπτυξης είναι δωρεάν. Το κόστος εγκατάστασης διαφέρει ανά περίπτωση.','p'))
    else:
        s=translate(s,'A completed personal Raspberry Pi server used','I built a local Raspberry Pi server to learn how to run services, organise files and test backups. The guide uses an example configuration.','Έστησα έναν τοπικό Raspberry Pi server για να μάθω πώς λειτουργούν οι υπηρεσίες, η οργάνωση αρχείων και η ανάκτηση αντιγράφων. Ο οδηγός χρησιμοποιεί ενδεικτικές ρυθμίσεις.')
        s=re.sub(r'(<div class="buildpanel">)<p><span [^>]*data-en="Pi OS Lite[^>]*>.*?</p><p>.*?</p>(<ul class="resources">)',r'\1'+bi('The guide covers first boot, a local service and a recovery test. These are the tools used in the example.','Ο οδηγός καλύπτει την πρώτη εκκίνηση, μια τοπική υπηρεσία και μια δοκιμή ανάκτησης. Εδώ θα βρεις τα εργαλεία του παραδείγματος.','p')+r'\2',s,count=1)
        s=change(s,'<p>€0–60 extra depending on storage / 0–60€ ανάλογα με αποθήκευση</p>',bi('Allow €0–60 for extra storage, depending on what you already have.','Υπολόγισε 0–60 € για αποθήκευση, ανάλογα με τον εξοπλισμό που ήδη έχεις.','p'))
    return s

def editorial_copy(root):
    # Apply changed translations before generating the editor's field catalog.
    for view in ('about','index','explorer','hardware'):
        p=root/(view+'.html')
        s=p.read_text(encoding='utf-8')
        s=translate(s,'A completed personal Raspberry Pi server;','My local server for hosting services, storing files and testing backups.','Προσωπικός server για τοπικές υπηρεσίες, αποθήκευση αρχείων και δοκιμές ανάκτησης.')
        if view=='explorer':
            s=translate(s,'Explore completed applications and hardware.','Explore a client website, a desktop application and a hardware build.','Δες μια επαγγελματική ιστοσελίδα, μια εφαρμογή υπολογιστή και μια κατασκευή με Raspberry Pi.')
        elif view=='about':
            s=translate(s,'Personal projects','Published work','Δημοσιευμένα έργα')
            s=translate(s,'Completed Maintenance Manager and a personal Raspberry Pi server.','My portfolio includes a bilingual engineering website, Maintenance Manager and a personal Raspberry Pi server.','Στο portfolio μου θα βρεις τη δίγλωσση ιστοσελίδα μιας μηχανολόγου μηχανικού, το Maintenance Manager και τον προσωπικό μου Raspberry Pi server.')
        p.write_text(s,encoding='utf-8')

def polish(root):
    count=0
    for p in [*root.glob('*.html'), *root.glob('projects/*.html')]:
        if p.name in ('admin.html','card.html','links.html') or p.name.startswith('google'):continue
        s=p.read_text(encoding='utf-8')
        view=p.stem
        s=s.replace('>Apps</a>', '>'+bi('Apps','Εφαρμογές')+'</a>')
        s=s.replace('>Websites</a>', '>'+bi('Websites','Ιστοσελίδες')+'</a>')
        s=s.replace('data-search="Maintenance Manager Desktop','data-search="συντήρηση συντηρήσεις αιτήματα έγγραφα αναφορές Maintenance Manager Desktop')
        s=s.replace('data-search="Raspberry Pi Server','data-search="διακομιστής δίκτυο αρχεία αποθήκευση αντίγραφα Raspberry Pi Server')
        if view=='index':
            s=change(s,'<div class="grid"><a class="project reveal','<div class="grid pf-featured">'+website('home')+'<a class="project reveal')
            s=re.sub(r'<span class="index">(?:SOFTWARE|HARDWARE) / \d+</span>','',s)
        elif view=='explorer':
            s=change(s,'<option value="software"', '<option value="website" data-en="Websites" data-el="Ιστοσελίδες">Websites</option><option value="software"')
            s=change(s,'<div class="clean-grid" id="work-grid">','<div class="clean-grid" id="work-grid">'+website('explorer'))
        elif view=='gallery':
            chapter='<a class="buildpanel" data-pf-guide href="reader.html?guide=maintenance-manager-en"><span class="mono accent">08</span><strong>'+bi('Guide reader','Ανάγνωση οδηγών')+'</strong> ↗</a>'
            prefix='<a class="buildpanel" href="explorer.html"><span class="mono accent">09'
            s=change(s,prefix,chapter+prefix)
            target='<div class="clean-grid"><a class="clean-card" href="projects/maintenance-manager.html">'
            pi='<a class="clean-card pf-gallery" href="projects/pi-server.html"><img loading="lazy" alt="" src="/assets/studio/pi-server.svg"><div><h2>Raspberry Pi Server</h2>'+bi('Project illustration','Εικονογράφηση έργου','p')+'</div></a>'
            s=change(s,target,'<div class="clean-grid pf-gallery-grid">'+website('gallery')+pi+target.split('>',1)[1])
        elif view=='websites':
            s=change(s,'</article></section>','</article><div class="pf-cta">'+bi('Have a website in mind?','Σκέφτεσαι τη δική σου ιστοσελίδα;','h2')+link('contact.html?start=web#start-project','Discuss your project ↗','Ας το συζητήσουμε ↗','btn primary')+'</div></section>')
        elif p.parent.name=='projects':
            s=project(s,view=='maintenance-manager')
        elif view=='contact':
            row='<div class="pf-draft" hidden><span role="status"></span><button type="button" class="textlink" id="pf-forget">'+bi('Discard draft','Διαγραφή πρόχειρου')+'</button></div>'
            s=change(s,'<label class="consent">',row+'<label class="consent">')
            s=change(s,'</textarea>','</textarea>'+bi('A draft stays in this tab for up to 12 hours. You can delete it before you leave.','Το πρόχειρο μένει σε αυτή την καρτέλα έως 12 ώρες. Μπορείς να το διαγράψεις πριν φύγεις.','p','smallprint pf-disclosure'))
        elif view=='privacy':
            note=bi('Contact drafts','Πρόχειρα επικοινωνίας','h3')+bi('While you type, session storage in this tab keeps your message, contact details and form choices for up to 12 hours after the last edit. Consent is never saved. Use Discard draft to clear it. A confirmed form submission also clears the draft.','Καθώς γράφεις, η καρτέλα κρατά προσωρινά το μήνυμα, τα στοιχεία επικοινωνίας και τις επιλογές σου για έως 12 ώρες από την τελευταία αλλαγή. Η συγκατάθεση δεν αποθηκεύεται. Μπορείς να διαγράψεις το πρόχειρο με το αντίστοιχο κουμπί. Διαγράφεται επίσης με την επιβεβαίωση αποστολής της φόρμας.','p')
            s=re.sub(r'(<section class="section">.*?)(</section>)',lambda m:m[1]+note+m[2],s,count=1,flags=re.S)
        s=change(s,'</head>','<link rel="stylesheet" href="/assets/portfolio-finish.css"></head>')
        s=change(s,'</body>','<script defer src="/assets/portfolio-finish.js"></script></body>')
        p.write_text(s,encoding='utf-8')
        count+=1
    return count
