"""Small local vector covers. Coordinates are SVG units in a 600 × 340 frame."""

def path(d, stroke="currentColor", width=2, fill="none", opacity=1):
    return f'<path d="{d}" stroke="{stroke}" stroke-width="{width}" fill="{fill}" opacity="{opacity}"/>'

def rect(x,y,w,h,r=8,fill="url(#glass)",stroke="currentColor",width=1.5):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'

def dot(x,y,r=4,fill='currentColor',stroke='none',width=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'

def group(body,transform='',opacity=1):
    return f'<g opacity="{opacity}" transform="{transform}">{body}</g>'

def lines(x,y,widths,gap=12):
    return ''.join(rect(x,y+i*gap,w,4,2,'currentColor','none') for i,w in enumerate(widths))

def wave(x,y,heights,pitch=10):
    return ''.join(rect(x+i*pitch,y-h/2,4,h,2,'currentColor','none') for i,h in enumerate(heights))

def chip(x,y,size):
    pins=''.join(path(f'M{v} -9v9 M{v} 80v9 M-9 {v}h9 M80 {v}h9', width=3) for v in range(10,80,10))
    return group(pins+rect(0,0,80,80)+rect(13,13,54,54,4,'#0e2423')+dot(22,22,3)+path('M28 52L40 29l12 23M37 46h11',width=3),f'translate({x} {y}) scale({size/80})')

def board():
    b=rect(0,0,245,162,12)+''.join(dot(x,y,5,'#021411','currentColor',2) for x in [14,231] for y in [14,148])
    b+=rect(40,8,157,20,3,'#091813')+''.join(path(f'M{x} 14v8',width=3) for x in range(48,193,8))
    b+=path('M130 53h29l8 8h51 M130 68h24l10 10h56 M130 98h36l12-12h43 M84 44V32M86 100H45l-10 10H8M144 112l19 19h58 M128 115l18 19v21',opacity=.5)
    b+=chip(66,46,74)+rect(166,99,23,36,3)
    b+=''.join(rect(207,y,47,37,3,'url(#edge)')+rect(245,y+4,10,29,1,'#14231e') for y in (35,80))
    b+=rect(31,130,38,38,3)+rect(88,135,31,33,3)+rect(-5,58,27,42,3)
    return group(b,'translate(164 119) matrix(.93 -.39 .42 .88 0 0)')

def pictogram(slug):
    if slug=='nemesis':
        bands=[8,22,44,32,14,54,89,47,25,42,20,12]
        return (''.join(dot(300,170,r,'none','currentColor',1) for r in [107,114])+
                rect(267,77,66,117,33)+path('M244 158a56 56 0 0 0 112 0 M300 216v34m-29 1h58',width=6)+
                lines(282,110,[36]*5)+wave(90,160,bands)+wave(397,160,bands[::-1]))
    if slug=='jarvis':
        return (''.join(group(f'<ellipse cx="300" cy="170" rx="157" ry="56" fill="none" stroke="currentColor" stroke-width="2"/>'+dot(457,170,7),f'rotate({a} 300 170)') for a in (0,60,120))+
                dot(300,170,35,'url(#edge)')+dot(300,170,15,'#edffff'))
    if slug=='axis-ai-brain':
        nodes=[(154,133),(221,61),(352,63),(433,166),(370,263),(204,253),(292,151)]
        links=[(0,1),(0,5),(1,2),(2,3),(3,4),(4,5),(1,4),(2,5)]+[(i,6) for i in range(6)]
        return (''.join(path(f'M{nodes[i][0]} {nodes[i][1]}L{nodes[j][0]} {nodes[j][1]}',opacity=.55) for i,j in links)+
                ''.join(dot(x,y,27 if x==292 else 15,'url(#glass)','currentColor',2)+dot(x,y,6) for x,y in nodes))
    if slug=='ai-agency':
        return (path('M165 172h270M300 80v181M187 170l110-87 110 87-110 87Z',opacity=.65)+
                ''.join(rect(x-36,y-25,72,50,12)+lines(x-19,y-8,[37,24],11) for x,y in [(140,170),(460,170),(300,70),(300,270)])+
                chip(261,131,78))
    if slug=='local-ai-lab':
        return (rect(119,74,360,195,18)+path('M120 111h359')+''.join(dot(x,92) for x in (139,155,171))+
                path('M159 144l19 16-19 16m28 0h27',width=5)+lines(158,211,[130,82])+chip(339,144,82)+
                path('M297 185h30M295 166h32m108 19h20m-20-19h20'))
    if slug=='file-organizer':
        f=path('M192 230V112q0-12 12-12h58l22 24h105q12 0 12 12v94Z',fill='url(#glass)')
        f+=rect(211,128,171,103)+lines(234,145,[112,60])
        f+=path('M194 255l-21-66q-3-12 10-12h235q9 0 6 12l-22 66Z',fill='url(#glass)')
        return f+path('M275 216h49m-11-11 11 11-11 11',width=4)
    if slug=='finance-goals':
        return (rect(134,67,332,209,16)+lines(161,99,[90,48])+
                ''.join(rect(168+i*47,245-h,24,h,4,'url(#edge)') for i,h in enumerate([32,62,45,79,105,136]))+
                path('M164 188l63-37 47 15 74-56 49-20m-19-7 19 7-10 17',width=4))
    if slug=='mobile-lab':
        m=rect(236,44,128,251,20)+rect(246,55,108,226,14,'#0a161c')+rect(280,61,40,6,3,'currentColor','none')
        m+=rect(259,100,14,14,4)+lines(285,104,[51])+path('M261 106l6 6 10-14',width=3)
        m+=''.join(rect(259,y,14,14,3)+lines(285,y+5,[w]) for y,w in [(138,43),(176,54)])
        m+=dot(300,237,17,'currentColor')+path('M292 237h16m-8-8v16','#102327',3)
        return group(m,'rotate(11 300 170)')
    if slug=='raspberry-pi':
        return board()
    if slug=='pi-server':
        return ''.join(rect(146,y,308,59,11)+rect(164,y+15,79,29,5,'#091918')+
                       ''.join(path(f'M{x} {y+23}v13') for x in range(174,240,9))+
                       lines(274,y+27,[80])+dot(404,y+29,5)+dot(426,y+29,5,'#f1ffff') for y in (69,141,213))
    if slug=='pantry-wand':
        return (group(rect(154,125,236,89,33)+rect(208,147,118,45,9,'#0f211e')+lines(222,160,[83,54])+dot(182,170,12)+
                      path('M405 162q8 8 0 16m14-32q21 24 0 48m15-63q32 36 0 78',width=4),'rotate(-23 300 170)'))
    if slug=='sensor-lab':
        return (rect(146,69,137,203,19)+dot(214,144,47,'url(#glass)','currentColor',2)+
                path('M179 148a35 35 0 0 1 70 0M214 144l18-23',width=4)+dot(214,144,6)+lines(171,217,[81,47])+
                path('M282 169h28l26-38 28 75 29-112 26 75h47',width=4))
    if slug=='home-dashboard':
        return (rect(123,63,354,215,16)+rect(141,82,133,176,9)+path('M164 156l43-40 44 40m-71-14v52h56v-52m-36 53v-26h16v26',width=4)+
                rect(293,82,163,77)+wave(309,121,[6,21,36,24,16,43,33,20,27,18,29,12,8])+
                rect(293,175,76,83)+rect(382,175,74,83)+dot(331,215,21,'none','currentColor',4)+lines(396,202,[42,28,21]))
    if slug=='pi-network-monitor':
        return (path('M300 129v42H150v36m150-36h150v36m-150-36v36',width=3)+
                rect(207,55,186,74,14)+wave(228,92,[8,22,36,24,8,46,32,22,14,23,18,12,20,12,5])+
                ''.join(rect(x-45,203,90,54)+dot(x,230,9)+path(f'M{x} 257v13m-21 0h42',width=3) for x in (150,300,450)))
    if slug=='pi-camera-lab':
        return (rect(160,77,280,186,14)+''.join(dot(x,y,6,'#081813','currentColor',2) for x in (180,420) for y in (96,244))+
                ''.join(dot(300,170,r,'url(#glass)','currentColor',2) for r in [79,66,51,28])+dot(282,151,9,'#c9fffc')+
                rect(393,116,29,99,3)+''.join(path(f'M398 {y}h19') for y in range(124,214,9)))
    if slug=='esp32-desk-display':
        return (rect(143,84,314,178,11)+rect(167,101,266,138,4,'#061819')+
                path('M185 197h26l15-19 17 10 38-50 37 39 33-27 21 21h41',width=4)+
                lines(186,119,[62])+lines(185,217,[137])+dot(409,121,5)+
                ''.join(path(f'M{x} 262v19',width=4) for x in range(251,352,20)))
    raise ValueError(f'No project drawing for {slug}')

PALETTES = {
    'aqua': ('#73edac','#174439'),
    'iris': ('#d7ecad','#3b5034'),
    'lime': ('#c7fa74','#264933'),
    'amber': ('#e4e996','#4a5023'),
    'sky': ('#98f6c0','#13513e')
}
PROJECTS = {
    'nemesis':'lime', 'jarvis':'sky', 'axis-ai-brain':'iris', 'ai-agency':'amber',
    'local-ai-lab':'aqua','file-organizer':'sky','finance-goals':'lime','mobile-lab':'iris',
    'raspberry-pi':'aqua','pi-server':'sky','pantry-wand':'amber','sensor-lab':'iris',
    'home-dashboard':'lime','pi-network-monitor':'aqua','pi-camera-lab':'sky','esp32-desk-display':'lime'
}

def cover(slug):
    ink,base=PALETTES[PROJECTS[slug]]
    ticks=''.join(path('M300 28v6' if i%3 else 'M300 24v11',width=1) if not i else
                  group(path('M300 27v7' if i%3 else 'M300 23v11',width=1),f'rotate({10*i} 300 170)') for i in range(36))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340" color="{ink}" stroke-linejoin="round" stroke-linecap="round">
<defs>
 <radialGradient id="lit" r=".72"><stop stop-color="{base}"/><stop offset="1" stop-color="#07120e"/></radialGradient>
 <linearGradient id="glass" x2=".8" y2="1"><stop stop-color="{ink}" stop-opacity=".38"/><stop offset=".55" stop-color="{base}"/><stop offset="1" stop-color="#07171d"/></linearGradient>
 <linearGradient id="edge" x2=".7" y2="1"><stop stop-color="#faffee"/><stop offset="1" stop-color="{ink}" stop-opacity=".25"/></linearGradient>
 <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="{ink}" opacity=".21"/></pattern>
</defs>
<rect width="600" height="340" fill="url(#lit)"/><rect width="600" height="340" fill="url(#grid)"/>
<g opacity=".28">{dot(300,170,134,'none','currentColor',.8)}{ticks}{path('M41 170h66m386 0h66M58 162v16m485-16v16',width=1)}</g>
{pictogram(slug)}
</svg>'''
