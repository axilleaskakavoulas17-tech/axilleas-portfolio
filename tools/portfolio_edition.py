"""The reviewed public edition only. Keep CMS keys, owner paths and original assets."""
from html import escape,unescape
import re
from .showcase_editorial import bi
from .portfolio_finish import translate
DESC={
'index':'Αχιλλέας Κακαβούλας. Δες τη δίγλωσση ιστοσελίδα μιας μηχανολόγου, την εφαρμογή Maintenance Manager και τον προσωπικό μου Raspberry Pi Server.',
'about':'Πώς ξεκίνησα τον προγραμματισμό και τι έμαθα σε κάθε κατασκευή. Κατέβασε το βιογραφικό μου σε ελληνικά ή αγγλικά.',
'apps':'Δες πώς το Maintenance Manager οργανώνει αιτήματα συντήρησης, αρχεία Excel και αναφορές PDF με φωτογραφίες.',
'websites':'Η δίγλωσση ιστοσελίδα της μηχανολόγου μηχανικού Κατερίνας Αργυροπούλου, με προεπισκόπηση σε κινητό και υπολογιστή.',
'hardware':'Ο προσωπικός μου διακομιστής Raspberry Pi. Τοπικές υπηρεσίες, αποθήκευση αρχείων και δοκιμές ανάκτησης.',
'gallery':'Εικόνες από τρία υλοποιημένα έργα και σύνδεσμοι για να τα εξερευνήσεις.',
'journal':'Πρακτικές οδηγίες για στατικές ιστοσελίδες, τοπική τεχνητή νοημοσύνη, συνδέσεις LED και διακομιστή Raspberry Pi.',
'contact':'Στείλε μήνυμα στον Αχιλλέα Κακαβούλα για ιστοσελίδα, εφαρμογή, συνεργασία ή σχόλια πάνω σε ένα έργο.',
'downloads':'Ελληνικοί και αγγλικοί οδηγοί για το Maintenance Manager και τον Raspberry Pi Server, μαζί με το βιογραφικό μου σε PDF.',
'reader':'Διάβασε έναν οδηγό PDF, μεγέθυνε το κείμενο, άλλαξε γλώσσα στην ίδια σελίδα ή κατέβασε το αρχείο.',
'explore':'Βρες το εργαστήριο, τις οδηγίες, τα έργα και τα αρχεία PDF του Αχιλλέα Κακαβούλα.',
'explorer':'Αναζήτησε τα ολοκληρωμένα έργα μου και διάλεξε ανάμεσα σε ιστοσελίδες, εφαρμογές και κατασκευές.',
'lab':'Δες τον εξοπλισμό μου και μάθε πώς λειτουργεί ο προσωπικός μου διακομιστής Raspberry Pi.',
'maintenance-manager':'Ολοκληρωμένη προσωπική εφαρμογή για αιτήματα συντήρησης και αναφορές. Δοκίμασε τον υπολογισμό κόστους με ενδεικτικά δεδομένα.',
'pi-server':'Προσωπικός διακομιστής Raspberry Pi με τοπικές υπηρεσίες Linux. Δοκίμασε την προσομοίωση ανάκτησης και άνοιξε τον δίγλωσσο οδηγό.',
'privacy':'Πώς λειτουργούν η φόρμα επικοινωνίας, τα προσωρινά πρόχειρα, οι προτιμήσεις, τα στατιστικά και οι εξωτερικές υπηρεσίες.',
'software':'Η σελίδα λογισμικού μεταφέρθηκε στην ενότητα «Εφαρμογές».',
'404':'Η σελίδα δεν βρέθηκε. Επίστρεψε στην αρχική ή αναζήτησε ένα έργο.'}
GR={'Hardware':'Κατασκευές','Tech Lab':'Εργαστήριο','Άρθρα και tutorials':'Άρθρα και οδηγίες','Έργα hardware':'Κατασκευές',
'Ολοκληρωμένο hardware ↗':'Οι κατασκευές μου ↗','Αξιολόγησε το project':'Αξιολόγησε το έργο','Αξιολόγηση project (προαιρετική)':'Αξιολόγηση έργου (προαιρετική)',
'Αποθήκευση οδηγών offline':'Αποθήκευση για χρήση εκτός σύνδεσης','Αχιλλέας Κακαβούλας · Developer & maker':'Αχιλλέας Κακαβούλας · Λογισμικό και κατασκευές',
'Δίγλωσσοι οδηγοί, CV, offline επιλογή.':'Δίγλωσσοι οδηγοί και βιογραφικό για ανάγνωση εκτός σύνδεσης.',
'Δες τα tutorials':'Δες τις οδηγίες','Δημοσίευση στατικού website':'Δημοσίευση στατικής ιστοσελίδας','Ξεκίνα ένα project':'Νέο έργο','Οδηγοί και tutorials':'Οδηγοί και παραδείγματα',
'Πειράματα hardware & τοπικού AI':'Κατασκευές και τοπική τεχνητή νοημοσύνη','Περιήγηση στο ζωντανό site':'Ευρετήριο σελίδων','Πραγματικά screenshots και αναφορές hardware.':'Στιγμιότυπα έργων και υλικό αναφοράς.',
'Πραγματικό screenshot δοκιμής':'Στιγμιότυπο δοκιμής','Πρακτικές τεχνικές σημειώσεις και tutorials.':'Τεχνικές σημειώσεις με πρακτικά βήματα.',
'Προσωπικές κατασκευές hardware.':'Οι κατασκευές μου.','Προσωπικός server και πειράματα με μικρούς υπολογιστές.':'Προσωπικός διακομιστής και δοκιμές με μικρούς υπολογιστές.',
'Προτιμήσεις και offline':'Προτιμήσεις και χρήση εκτός σύνδεσης','Τι χρησιμοποιεί το site και πώς επικοινωνείς μαζί μου.':'Πώς λειτουργεί η σελίδα και πώς επικοινωνείς μαζί μου.',
'Τοπικός web server':'Τοπικός διακομιστής','Τρέχον portfolio':'Επιλεγμένα έργα','Web development':'Ανάπτυξη ιστοσελίδων',
'Ερωτήσεις για project, προτάσεις ή συνεργασία; Στείλε μου μήνυμα.':'Έχεις ερώτηση για κάποιο έργο ή πρόταση συνεργασίας; Στείλε μου μήνυμα.',
'Πες μου τη γνώμη σου για το project ή πρότεινε μια βελτίωση.':'Πες μου τη γνώμη σου για το έργο ή πρότεινε μια βελτίωση.',
'Προσωπικό portfolio':'Προσωπική συλλογή έργων','Ολοκληρωμένος προσωπικός server.':'Ολοκληρωμένος προσωπικός διακομιστής.',
'Demo · δοκιμαστικά δεδομένα':'Δοκιμαστικά δεδομένα','Screenshot δοκιμής':'Στιγμιότυπο δοκιμής','Επικοινώνησε μαζί μου':'Επικοινωνία',
'Δίγλωσσο portfolio μηχανολόγου μηχανικού με επαγγελματική διαδρομή και βιογραφικό.':'Δίγλωσση ιστοσελίδα μηχανολόγου μηχανικού με επαγγελματική διαδρομή και βιογραφικό.',
'Προσωπικός Raspberry Pi server για Linux και αυτοφιλοξενούμενες υπηρεσίες.':'Προσωπικός διακομιστής Raspberry Pi με Linux και τοπικές υπηρεσίες.',
'Εστιάζω σε πρακτικά έργα λογισμικού και hardware, από μικρά πειράματα έως συστήματα που διευκολύνουν την καθημερινή εργασία.':'Ξεκινώ με μια πραγματική ανάγκη και δοκιμάζω τη λύση στην πράξη, είτε γράφω λογισμικό είτε στήνω μια συσκευή.',
'Δες πώς προσαρμόζεται το portfolio της Κατερίνας Αργυροπούλου από την οθόνη υπολογιστή στο κινητό.':'Δες τις ίδιες ενότητες ταυτόχρονα σε υπολογιστή και κινητό.',
'Διαθέσιμο':'Δημοσιευμένη ιστοσελίδα','Πρακτικά tutorials και επιλεγμένα σύντομα αποσπάσματα, με αναφορά στις αρχικές πηγές. Τα αποσπάσματα βίντεο δεν ξεπερνούν τα πέντε λεπτά.':'Οδηγίες με παραδείγματα και σύντομα βίντεο έως πέντε λεπτών. Κάθε ενότητα περιλαμβάνει τις πηγές της.',
'Επίσημο tutorial GitHub, 0:00–3:31: δημοσίευση από branch, Actions, domain και HTTPS.':'Στο επίσημο βίντεο του GitHub θα δεις πώς δημοσιεύεις μια σελίδα και συνδέεις το όνομα χώρου και το HTTPS.',
'Οδηγός τοπικού server MDN':'Οδηγός τοπικού διακομιστή MDN','Hardware που εξερευνώ, από single-board υπολογιστές μέχρι μικροελεγκτές και αισθητήρες. Οι εικόνες παρουσιάζουν τον εξοπλισμό.':'Ένας μικρός υπολογιστής ως τοπικός διακομιστής. Δες πώς οργανώνω τα αρχεία μου και δοκιμάζω την ανάκτηση αντιγράφων.',
'Ζωντανή πλοήγηση και επιλεγμένες εικόνες έργων.':'Τρία έργα σε εικόνες και σύνδεσμοι για να τα εξερευνήσεις.',
'Σάρωσε με την κάμερα ή συμβατό σαρωτή QR για να προσθέσεις απευθείας την επαφή μου, χωρίς να ανοίξεις το site.':'Σάρωσε τον κωδικό με την κάμερα ή έναν σαρωτή QR για να προσθέσεις απευθείας την επαφή μου.',
'Προσωπικός Raspberry Pi server για τοπικές υπηρεσίες και εκμάθηση δικτύων.':'Προσωπικός διακομιστής Raspberry Pi για τοπικές υπηρεσίες και εκμάθηση δικτύων.',
'Ελληνικό CV ↓':'Ελληνικό βιογραφικό ↓','Αγγλικό CV ↓':'Αγγλικό βιογραφικό ↓','Αγγλικό CV':'Αγγλικό βιογραφικό','Ελληνικό CV':'Ελληνικό βιογραφικό'}
def greek(s):
    def sub(m):
        t=unescape(m[1])
        val=GR.get(t,GR.get(t[:-2],t[:-2])+' ↗' if t.endswith(' ↗') else t)
        val=val.replace('Raspberry Pi server','διακομιστή Raspberry Pi').replace('οικιακό server','οικιακό διακομιστή')
        return 'data-el="'+escape(val)+'"'
    return re.sub(r'data-el="([^"]*)"',sub,s)
def pages(root):
    for slug in DESC:
        p=root/('projects' if slug in ('maintenance-manager','pi-server') else '')/(slug+'.html')
        if p.is_file():yield p

def editorial(root):
    copy={
      'index':[('Personal portfolio · Developer','Independent projects','Προσωπικά έργα'),('I build software, websites and electronics','I build websites, desktop tools and small servers. I started coding in 2021 by working on problems I could test myself.','Φτιάχνω ιστοσελίδες, εφαρμογές υπολογιστή και μικρούς διακομιστές. Ξεκίνησα το 2021 λύνοντας με κώδικα προβλήματα που μπορούσα να ελέγξω ο ίδιος.'),('Try a cost estimate','Try an estimate or a file recovery with sample data.','Δοκίμασε μια εκτίμηση κόστους ή μια ανάκτηση αρχείων με ενδεικτικά δεδομένα.')],
      'contact':[('Let’s connect','Let’s connect','Επικοινωνία')],
      'about':[('Creative developer and maker','I learn by taking things apart, writing code and building tools.','Μαθαίνω εξετάζοντας πώς λειτουργούν οι συσκευές, γράφοντας κώδικα και φτιάχνοντας εργαλεία.'),('I explore how software and hardware','I work with software and electronics. I’m particularly interested in tools that run locally, from file servers to experiments with AI.','Ασχολούμαι με το λογισμικό και τα ηλεκτρονικά. Με ενδιαφέρουν ιδιαίτερα οι εφαρμογές που λειτουργούν τοπικά, από διακομιστές αρχείων έως πειράματα τεχνητής νοημοσύνης.')],
      'websites':[('Selected website work','A bilingual website for mechanical engineer Katerina Argyropoulou.','Η δίγλωσση ιστοσελίδα της μηχανολόγου μηχανικού Κατερίνας Αργυροπούλου.'),('Professional portfolio for a mechanical','Her profile connects technical operations with renewable energy. The site brings her expertise, experience and CV together.','Η επαγγελματική της διαδρομή συνδέει τη λειτουργία τεχνικών εγκαταστάσεων με τις ανανεώσιμες πηγές ενέργειας. Η ιστοσελίδα συγκεντρώνει την εξειδίκευση, την εμπειρία και το βιογραφικό της.')],
      'gallery':[('Current portfolio','Selected work','Επιλεγμένα έργα'),('Explore the current website.','Open each project to see its implementation.','Άνοιξε κάθε έργο για να δεις πώς υλοποιήθηκε.'),('Open the current pages directly','Jump to a page or open the Maintenance Manager guide.','Πήγαινε σε μια σελίδα ή άνοιξε τον οδηγό του Maintenance Manager.')]}
    for p in pages(root):
        s=p.read_text(encoding='utf-8')
        for item in copy.get(p.stem,[]):s=translate(s,*item)
        s=re.sub(r'(id="downloadSearch"[^>]*?placeholder=")[^"]*"',r'\1Maintenance Manager / Raspberry Pi"',s)
        p.write_text(greek(s),encoding='utf-8')

def edition(root):
    credits=root/'media-credits.txt'
    if credits.is_file():
        keep=[t for t in credits.read_text().splitlines() if 'Raspberry Pi 5 Board.jpg' in t or 'Raspberry_Pi_5_Board.jpg' in t or '4 Raspberry Pi Zero Boards.jpg' in t]
        if len(keep)!=3:raise ValueError('Check reference credits')
        credits.write_text('Φωτογραφίες αναφοράς από το Wikimedia Commons / Wikimedia Commons reference photographs\n'+'\n'.join(keep)+'\n')
    count=0
    for p in pages(root):
        name=p.stem
        prefix='../' if name in ('maintenance-manager','pi-server') else ('/' if name=='404' else '')
        s=greek(p.read_text(encoding='utf-8'))
        if name=='404':s=s.replace('<title>Page not found','<title data-en="Page not found — AXI" data-el="Η σελίδα δεν βρέθηκε — AXI">Page not found')
        s=s.replace('class="status prototype"','class="status completed"').replace('>Skip to content</a>','>'+bi('Skip to content','Μετάβαση στο περιεχόμενο')+'</a>')
        s=s.replace('<small>DEV &amp; MAKER</small>',bi('DEV & MAKER','ΕΦΑΡΜΟΓΕΣ ΚΑΙ ΚΑΤΑΣΚΕΥΕΣ','small'))
        for label,translation in [('Hardware','Κατασκευές'),('Tech Lab','Εργαστήριο'),('Responsive','Προσαρμογή οθόνης'),('Automation','Αυτοματισμοί'),('Desktop','Υπολογιστής'),('Server','Διακομιστής'),('Backup','Αντίγραφο'),('English CV ↓','Αγγλικό βιογραφικό ↓'),('EXTERNAL VIDEO / YOUTUBE','ΕΞΩΤΕΡΙΚΟ ΒΙΝΤΕΟ / YOUTUBE'),('APPLICATION / 01','ΕΦΑΡΜΟΓΗ / 01'),('HARDWARE / 01','ΚΑΤΑΣΚΕΥΗ / 01'),('Formspree privacy ↗','Απόρρητο Formspree ↗'),('Google Privacy Policy ↗','Απόρρητο Google ↗')]:
            s=re.sub(r'(<(?:a|span|div|strong|small|p)\b(?![^>]*data-el=)[^>]*>)'+re.escape(label)+r'(?=</)',lambda m:m[1]+bi(label,translation),s)
        s=re.sub(r'(<span[^>]*>)(0[1-5]) / EXPLORE</span>',lambda m:m[1]+m[2]+' / '+bi('EXPLORE','ΕΞΕΡΕΥΝΗΣΗ')+'</span>',s)
        s=s.replace('<div class="footerlinks">','<div class="footerlinks"><a href="'+prefix+'explorer.html">'+bi('All work','Όλα τα έργα')+'</a><a href="'+prefix+'explore.html">'+bi('Library','Βιβλιοθήκη')+'</a><a href="'+prefix+'gallery.html">'+bi('Gallery','Συλλογή')+'</a>',1)
        m=re.search(r'<dialog\b[^>]*id="palette"[^>]*>.*?</dialog>',s,re.S)
        if m:
            part=re.sub(r'</div>(<a data-keywords="Websites[^>]+>.*?</a>)</dialog>',r'\1</div></dialog>',m[0])
            part=part.replace('<div class="dialoglinks">','<p id="edition-results" role="status" aria-live="polite"></p><div class="dialoglinks" id="edition-list">')
            part=part.replace('data-keywords="Websites Ιστοσελίδες"', 'data-keywords="Websites Ιστοσελίδες μηχανολόγος Katerina Argyropoulou Κατερίνα Αργυροπούλου"')
            part=part.replace('data-keywords="Maintenance Manager','data-keywords="συντήρηση αιτήματα Maintenance Manager').replace('data-keywords="Raspberry Pi Server','data-keywords="διακομιστής αντίγραφα Raspberry Pi Server')
            part=part.replace('id="cmdSearch"','id="cmdSearch" type="search" aria-controls="edition-list" autocomplete="off"')
            s=s[:m.start()]+part+s[m.end():]
        if name=='gallery':
            s=translate(s,'Guide reader','Maintenance Manager PDF','Οδηγός Maintenance Manager')
            visual=re.search(r'<div class="clean-grid pf-gallery-grid">.*?</a></div>',s,re.S)
            if not visual or visual[0].count('<a ')!=3:raise ValueError('Expected three verified pieces')
            s=s[:visual.start()]+s[visual.end():]
            s=re.sub(r'(<section class="section axi-new-tour">.*?</p>)(.*?)(</div></section>)',lambda m:m[1]+visual[0]+'<div class="edition-links">'+m[2]+'</div>'+m[3],s,count=1,flags=re.S)
        if name=='websites':
            notes=[('Structure','Δομή','A career timeline connects technical roles with the projects behind them.','Ένα χρονολόγιο συνδέει τους επαγγελματικούς σταθμούς της μηχανικού με τα αντίστοιχα έργα.'),('Languages','Γλώσσες','Visitors can read her profile and experience in Greek or English.','Ο επισκέπτης διαβάζει την παρουσίαση και την επαγγελματική εμπειρία στα ελληνικά ή στα αγγλικά.'),('Screen sizes','Οθόνες','The recording shows the same sections side by side on a phone and a desktop.','Η καταγραφή δείχνει δίπλα δίπλα τις ίδιες ενότητες σε κινητό και υπολογιστή.')]
            items=''.join('<div>'+bi(en,el,'dt')+bi(body,bodyel,'dd')+'</div>' for en,el,body,bodyel in notes)
            s=s.replace('<div class="pf-cta">','<dl class="edition-notes">'+items+'</dl><div class="pf-cta">',1)
        if name in ('maintenance-manager','pi-server'):
            intro=bi('Try a sample request','Δοκιμή αιτήματος') if name=='maintenance-manager' else bi('Try a recovery','Δοκιμή ανάκτησης')
            s=s.replace('<a class="btn primary" href="#details">','<a class="btn primary edition-try" href="#walkthrough">'+intro+' ↓</a><a class="btn secondary" href="#details">',1)
        metadata='<meta name="axi-description-el" content="'+escape(DESC[name])+'"><meta property="og:locale" content="en_US"><meta property="og:locale:alternate" content="el_GR">'
        css='<link rel="stylesheet" href="/assets/edition.css">'
        if name=='index':css+='<link rel="preload" href="/assets/type/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>'
        # The 15 public, canonical pages only. Keep the reader, redirects and error page clean.
        if name not in ('reader','software','404'):
            css+='<link rel="stylesheet" href="/assets/seasonal/winter.css?v=7"><script type="module" src="/assets/seasonal/winter.js?v=7"></script>'
        s=s.replace('</head>',metadata+css+'</head>',1).replace('</body>','<script defer src="/assets/edition.js"></script></body>',1)
        p.write_text(s,encoding='utf-8')
        count+=1
    return count

