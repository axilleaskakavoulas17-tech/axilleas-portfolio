"""Public presentation only. Stage after the owner field and section passes."""
from html import escape
import re


def text(en, el):
    return f'<span data-en="{escape(en)}" data-el="{escape(el)}">{escape(en)}</span>'


def copy_leaf(source, original, en, el):
    # Preserve the leaf's identity and any editor metadata.
    def update(match):
        tag = match[1]
        tag = re.sub(r'data-en="[^"]+"', lambda _: f'data-en="{escape(en)}"', tag)
        tag = re.sub(r'data-el="[^"]+"', lambda _: f'data-el="{escape(el)}"', tag)
        return tag + escape(en)
    pattern = r'(<(?:span|p) [^>]*data-en="' + re.escape(original) + r'"[^>]*>)[^<]*'
    return re.sub(pattern, update, source)


def stage_showcase(source, view):
    source = source.replace('</head>', '<link rel="stylesheet" href="/assets/showcase.css"></head>', 1)
    source = source.replace('</body>', '<script defer src="/assets/showcase.js"></script></body>', 1)
    if view == 'index':
        trigger = ('<a class="reel-link" href="gallery.html#recording">'
                   '<i aria-hidden="true"></i>' + text('Watch the tour', 'Δες την περιήγηση') + '</a>')
        source = re.sub(r'(<figure [^>]*class="axi-avatar[^"]*"[^>]*>.*?</figure>)',
                        lambda m: m[1].replace('</figure>', trigger+'</figure>'), source, count=1, flags=re.S)
    if view == 'gallery':
        source = source.replace('<section class="section axi-new-tour">', '<section class="section axi-new-tour" id="recording">', 1)
        source = source.replace('AXI / SITE TOUR · 01:25', 'AXI / SHOWREEL · 00:33')
        source = copy_leaf(source, 'Full site tour', 'Inside AXI', 'Μια ματιά στο AXI')
        source = copy_leaf(source,
            'Silent tour assembled from 46 real Chromium captures of the December 8 deployed build. Offline captures use local fallback illustrations; external tutorial playback is not recorded.',
            'A silent tour of the portfolio. Follow the projects, try the demos and open a guide.',
            'Περιήγηση χωρίς ήχο. Δες τα έργα, δοκίμασε τις εφαρμογές επίδειξης και άνοιξε έναν οδηγό.')
        source = source.replace('preload="metadata" src="assets/site-tour.mp4?v=29"',
                                'preload="none" src="assets/axi-reel.mp4"')
    if view == 'project' and 'src="../assets/maintenance-demo.webp"' in source.partition('class="section v6-related"')[0]:
        source = copy_leaf(source, 'Prototype stage. This page describes project scope, not production readiness.',
                            'Completed personal project. The demo uses fictional requests and the screenshot is redacted.',
                            'Ολοκληρωμένο προσωπικό έργο. Η επίδειξη χρησιμοποιεί υποθετικά αιτήματα και το στιγμιότυπο έχει καλυμμένα στοιχεία.')
    if view in ('software', 'explorer'):
        source = copy_leaf(source, 'A completed personal workflow application, not a claim of production certification.',
                            'Organizes service requests, prepares Excel records and turns photos into PDF reports.',
                            'Οργανώνει αιτήματα συντήρησης, ετοιμάζει εγγραφές Excel και μετατρέπει φωτογραφίες σε αναφορές PDF.')
    if view == 'project':
        source = source.replace(text('Earlier AXI walkthrough', 'Παλαιότερη περιήγηση στο AXI'),
                                text('AXI walkthrough', 'Περιήγηση στο AXI'))
    source = source.replace('assets/site-tour.mp4"', 'assets/axi-reel.mp4"')
    source = re.sub(r'assets/site-tour-poster\.webp(?:\?v=29)?', 'assets/axi-reel.webp', source)
    return source
