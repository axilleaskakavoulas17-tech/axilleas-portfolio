"""Read-only browser smoke test on an existing generated dist. Never submits Contact."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
if __name__ == '__main__':
    base=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
    Thread(target=base.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{base.server_port}/'
    results=[]
    def check(name,condition,detail=None):
        results.append({'test':name,'pass':bool(condition),'detail':detail})
    def wait_play(v):
        for _ in range(50):
            if v.evaluate('(v)=>v.currentTime>0.15&&!v.paused'):return
            v.page.wait_for_timeout(160)
        raise AssertionError(v.evaluate('(v)=>({time:v.currentTime,paused:v.paused,error:v.error?.message,ready:v.readyState,codec:v.canPlayType("video/mp4")})'))
    def room(browser,width,height,*,mobile=False,reduce=False,js=True):
        c=browser.new_context(viewport={'width':width,'height':height},is_mobile=mobile,has_touch=mobile,device_scale_factor=1,reduced_motion='reduce' if reduce else 'no-preference',java_script_enabled=js,service_workers='block')
        c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
        return c
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        c=room(browser,1440,900);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        for path in ['index.html','websites.html','apps.html','hardware.html','about.html','contact.html','explorer.html']:
            p.goto(url+path,wait_until='load')
            check('desktop nav '+path,p.locator('#navlinks a').all_inner_texts()==['Home','Websites','Apps','About','Contact'])
            check('desktop no overflow '+path,p.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'))
        p.goto(url+'index.html',wait_until='load')
        p.locator('#axi-avatar').wait_for();p.locator('#axi-avatar[data-avatar-state]:not([data-avatar-state=loading])').wait_for(state='attached',timeout=5000)
        p.mouse.move(160,220);p.wait_for_timeout(400);a=p.locator('#axi-avatar').get_attribute('data-avatar-state')
        hash_canvas=lambda: p.locator('#axi-avatar canvas').evaluate('(c)=>c.toDataURL()')
        old_hash=hash_canvas();p.mouse.move(1300,360);p.wait_for_timeout(400);new_hash=hash_canvas()
        check('avatar responsive canvas',a=='active' and old_hash!=new_hash,{'state':a,'canvasChanged':old_hash!=new_hash})
        check('avatar stage is a complete circle',p.locator('.axi-avatar-stage').evaluate('(e)=>{const r=e.getBoundingClientRect();return Math.abs(r.width-r.height)<2&&getComputedStyle(e).borderRadius==="50%"}'))
        check('home has one collaboration CTA and no duplicate discovery or installer',p.locator('.axi-collaboration a').count()==1 and p.locator('#installApp,.axi-disciplines').count()==0 and 'Discover the work' not in p.locator('main').inner_text())
        p.locator('.axi-collaboration a').click();p.wait_for_url('**/contact.html?start=web#start-project')
        check('collaboration click preselects website inquiry',p.locator('#purpose').input_value()=='Project inquiry' and p.locator('#axi-kind').input_value()=='web')
        p.goto(url+'index.html',wait_until='load')
        p.locator('a.project').first.hover();p.wait_for_timeout(250);check('no hover-activated video/preview',p.locator('a.project video, .axi-six-active').count()==0)
        p.locator('#navlinks a').nth(1).focus();p.keyboard.press('Enter');p.wait_for_url('**/websites.html');check('keyboard Website navigation',p.locator('h1').inner_text()=='Websites')
        p.locator('#language').click();check('bilingual Websites',p.locator('h1').inner_text()=='Ιστοσελίδες');p.locator('#language').click()
        check('one verified client and no fabricated recording/comparison',p.locator('.axi-case').count()==1 and p.locator('[data-axi-demo],[data-axi-comparison]').count()==0)
        check('client case opens verified external URL in new tab',p.locator('.axi-case a').get_attribute('href')=='https://katerina-argyropoulou.gr/' and p.locator('.axi-case a').get_attribute('target')=='_blank' and 'noopener' in p.locator('.axi-case a').get_attribute('rel'))
        v=p.locator('[data-axi-preview-video]');toggle=p.locator('[data-axi-preview-toggle]')
        check('actual device poster and silent in-page preview',v.get_attribute('poster').endswith('katerina-devices-poster.webp') and v.get_attribute('src').endswith('.mp4') and v.evaluate('(v)=>v.muted&&v.playsInline'))
        p.mouse.move(5,5);p.locator('.axi-case').hover();wait_play(v)
        check('desktop hover starts playback',not v.evaluate('(v)=>v.paused') and toggle.get_attribute('aria-pressed')=='true')
        p.mouse.move(5,5);p.wait_for_timeout(150)
        check('pointer leave pauses and resets',v.evaluate('(v)=>v.paused&&v.currentTime<.1'))
        p.locator('.axi-case').hover();wait_play(v)
        check('rehover restarts preview from beginning',v.evaluate('(v)=>!v.paused&&v.currentTime<2'))
        p.mouse.move(5,5);toggle.focus();p.keyboard.press('Enter');wait_play(v)
        check('keyboard play works',toggle.get_attribute('aria-pressed')=='true')
        p.keyboard.press('Enter');check('keyboard pause works',v.evaluate('(v)=>v.paused') and toggle.get_attribute('aria-pressed')=='false')
        p.goto(url+'about.html',wait_until='load')
        check('About timeline all five entries visible without controls',p.locator('.axi-timeline-list li:visible').count()==5 and p.locator('.ax-tunnel,.studio-jumps,#tech-desk').count()==0)
        check('About CV downloads retained',p.locator('#axi-cv-downloads a[download]').count()==2)
        p.goto(url+'contact.html?start=web#start-project',wait_until='load');f=p.locator('#contactForm');
        check('contact prefill preserved',p.locator('#purpose').input_value()=='Project inquiry' and p.locator('#axi-kind').input_value()=='web');
        check('contact consent validation untouched',not f.evaluate('(f)=>f.checkValidity()') and f.get_attribute('action')=='https://formspree.io/f/xvkrodvo')
        check('contact privacy notice follows Send button but describes required consent',p.locator('#contactForm').evaluate('(f)=>{const c=f.querySelector("[name=consent]"),b=f.querySelector("[type=submit]"),n=f.querySelector("#contact-privacy-note");return c.required&&c.getAttribute("aria-describedby")===n.id&&!!(b.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING)}'))
        check('contact name/email autocomplete',p.locator('#sender').get_attribute('autocomplete')=='name' and p.locator('#email').get_attribute('autocomplete')=='email')
        check('Hub absent and inquiry fills the entire row',p.locator('.axi-hub-card').count()==0 and 'AXI Web Hub' not in p.locator('main').inner_text() and p.locator('#start-project').evaluate('e=>{const c=e.querySelector(".axi-connect-intro");return !!c&&Math.abs(c.getBoundingClientRect().width-e.getBoundingClientRect().width)<2}'))
        check('no visible Formspree branding', 'Formspree' not in p.locator('main').inner_text())
        check('desktop JS exceptions absent',not errors,errors)
        p.goto(url+'contact.html',wait_until='load');p.locator('html:not(.v6-entrance)').wait_for(state='attached');p.screenshot(path=str(ROOT/'AXI-Editorial-Contact.png'),full_page=False)
        p.goto(url+'index.html',wait_until='load');p.locator('html:not(.v6-entrance)').wait_for(state='attached');p.screenshot(path=str(ROOT/'AXI-Editorial-Desktop.png'),full_page=False);timing=p.evaluate("({dcl:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime})");results.append({'test':'desktop local timing (not a production benchmark)','detail':timing})
        c.close()
        c=room(browser,390,844,mobile=True);p=c.new_page();p.goto(url+'index.html',wait_until='load');
        check('mobile viewport fits',p.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'))
        check('mobile navigation button visible',p.locator('#menu').is_visible());p.locator('#menu').tap();check('mobile menu expands',p.locator('#menu').get_attribute('aria-expanded')=='true');p.locator('#navlinks a').nth(2).tap();p.wait_for_url('**/apps.html');check('mobile tap Apps navigation',p.locator('a.project').count()==1)
        p.goto(url+'websites.html',wait_until='load');v=p.locator('[data-axi-preview-video]');v.tap();wait_play(v)
        check('touch tap starts actual preview',not v.evaluate('(v)=>v.paused'))
        v.tap();check('touch tap stops and resets preview',v.evaluate('(v)=>v.paused&&v.currentTime<.1'))
        check('mobile Website preview fits',p.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'))
        p.goto(url+'contact.html',wait_until='load');check('mobile Contact fits',p.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'));check('mobile inquiry full width and Hub absent',p.locator('.axi-hub-card').count()==0 and p.locator('#start-project').evaluate('e=>{const c=e.querySelector(".axi-connect-intro");return !!c&&Math.abs(c.getBoundingClientRect().width-e.getBoundingClientRect().width)<2}'));p.locator('html:not(.v6-entrance)').wait_for(state='attached');p.locator('.axi-connect-intro').scroll_into_view_if_needed();p.screenshot(path=str(ROOT/'AXI-Editorial-Mobile.png'),full_page=False)
        timing=p.evaluate("({dcl:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime})");results.append({'test':'mobile emulation local timing (not a real iPhone benchmark)','detail':timing});c.close()
        c=room(browser,1440,900,reduce=True);p=c.new_page();p.goto(url+'index.html',wait_until='load');p.wait_for_timeout(200);state=p.locator('#axi-avatar').get_attribute('data-avatar-state');reduced=p.locator('a.project').first.evaluate('(a)=>getComputedStyle(a).transitionDuration');check('reduced motion pauses avatar and card transitions',state=='reduced-motion' and reduced=='0s',{'avatar':state,'transition':reduced})
        p.goto(url+'websites.html',wait_until='load');p.locator('.axi-case').hover();p.wait_for_timeout(400);v=p.locator('[data-axi-preview-video]')
        check('reduced motion does not autoplay device preview',v.evaluate('(v)=>v.paused&&v.currentTime===0'))
        p.locator('[data-axi-preview-toggle]').focus();p.keyboard.press('Enter');wait_play(v)
        check('reduced motion allows explicit play',not v.evaluate('(v)=>v.paused'));c.close()
        c=room(browser,1440,900,js=False);p=c.new_page();p.goto(url+'apps.html',wait_until='load');check('JS-disabled verified app still visible',p.locator('a.project').count()==1 and p.locator('a.project').first.is_visible() and p.locator('a.project').first.evaluate('(e)=>getComputedStyle(e).opacity')=='1');c.close()
        browser.close()
    base.shutdown()
    print(json.dumps(results,ensure_ascii=False,indent=2)); assert all(r.get('pass',True) for r in results),'Browser smoke test failed'
