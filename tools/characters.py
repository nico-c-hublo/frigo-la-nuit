# Dessins des personnages. `npm run sprites` les exporte dans public/sprites/.
import math, random, re
INK='#10242E'
def p(d,fill='none',st=INK,sw=6,extra=''): return f'<path d="{d}" fill="{fill}" stroke="{st}" stroke-width="{sw}"{extra}/>'
def sh(d,fill): return f'<path d="{d}" fill="{fill}" stroke="none"/>'
def el(cx,cy,rx,ry,fill,st=INK,sw=6): return f'<ellipse cx="{cx:g}" cy="{cy:g}" rx="{rx:g}" ry="{ry:g}" fill="{fill}" stroke="{st}" stroke-width="{sw}"/>'
# id: name, colour name, main, body fn, face(x,y,gap), arms (lx,rx,y), legs (lx,rx,y), mouth colour, mouth, brow
def carotte():
    b='M100 58 C140 50 158 70 153 98 C147 138 130 172 110 189 C104 194 96 194 90 189 C70 172 53 138 47 98 C42 70 60 50 100 58 Z'
    return (p('M96 60 C70 52 56 34 60 16 C78 18 92 34 98 56 C88 34 90 14 102 2 C114 14 116 34 104 56 C110 36 124 20 142 18 C146 36 130 54 106 60 Z','#3FA34D')
      +sh(b,'#F5822A')+sh('M132 58 C152 64 156 80 153 98 C147 138 130 172 110 189 C106 192 102 193 98 192 C122 168 138 128 136 92 C136 78 136 68 132 58 Z','#DB6812')
      +p(b)+p('M56 124 h16 M144 118 h-14 M74 158 h13 M124 160 h-12',sw=5,st='#B9500A')+p('M66 74 C60 80 58 88 59 96',st='#FFC08A',sw=7))
def oeuf():
    b='M100 32 C138 32 160 92 160 130 C160 168 134 190 100 190 C66 190 40 168 40 130 C40 92 62 32 100 32 Z'
    return sh(b,'#FFF4DC')+sh('M124 42 C146 60 160 100 160 130 C160 168 134 190 100 190 C88 190 78 187 69 183 C112 184 142 160 142 122 C142 94 136 64 124 42 Z','#EBD3A6')+p(b)+p('M66 76 C60 88 57 98 56 108',st='#FFFFFF',sw=8)
def lait():
    b='M46 84 L72 48 L128 48 L154 84 L154 180 C154 186 150 190 144 190 L56 190 C50 190 46 186 46 180 Z'
    return (p('M112 40 L124 2 L156 8',sw=18)+p('M112 40 L124 2 L156 8',st='#FF7A8A',sw=7)+p('M72 26 h56 v22 h-56 Z','#FFFFFF')+sh(b,'#3B8BE0')+sh('M46 84 L72 48 L128 48 L154 84 Z','#7DB9F2')
      +sh('M46 158 C60 144 74 146 82 156 C92 168 104 146 118 148 C130 150 140 160 154 152 L154 180 C154 186 150 190 144 190 L56 190 C50 190 46 186 46 180 Z','#FFFFFF')
      +sh('M140 84 H154 V180 C154 186 150 190 144 190 H134 C139 188 140 184 140 178 Z','#2568B3')+p(b)+p('M46 84 H154'))
def tomate():
    b='M100 64 C122 50 174 58 174 122 C174 168 140 190 100 190 C60 190 26 168 26 122 C26 58 78 50 100 64 Z'
    return (sh(b,'#E63B30')+sh('M150 66 C166 78 174 96 174 122 C174 168 140 190 100 190 C84 190 70 187 58 181 C112 186 156 160 156 112 C156 94 154 78 150 66 Z','#B9241F')+p(b)
      +p('M46 100 C48 88 54 80 62 76',st='#FF9C8F',sw=8)
      +p('M100 62 C86 50 70 50 58 58 C66 70 78 74 88 70 C88 80 94 88 102 92 C108 86 112 78 112 70 C122 74 134 70 142 58 C130 50 114 50 104 62 C104 48 108 40 116 34 L104 28 C98 38 97 50 100 62 Z','#3FA34D'))
def fromage():
    b='M28 104 L148 46 C160 42 174 52 174 68 L174 176 C174 184 168 190 160 190 L42 190 C34 190 28 184 28 176 Z'
    return (sh(b,'#FFC928')+sh('M28 104 L148 46 C160 42 174 52 174 68 L174 104 Z','#FFE68A')+sh('M158 104 H174 V176 C174 184 168 190 160 190 H146 C154 190 158 184 158 176 Z','#E3A312')
      +el(134,78,13,8,'#E3A312',sw=5)+el(48,168,10,10,'#E3A312',sw=5)+el(146,172,8,8,'#C98B08',sw=5)+p('M146 104 a14 13 0 0 0 28 0',fill='#C98B08',sw=5)+p(b)+p('M28 104 H174'))
def aubergine():
    b='M104 46 C130 46 132 72 137 92 C143 112 162 124 160 152 C158 180 132 192 101 192 C68 192 42 180 40 150 C38 122 62 112 68 90 C73 68 78 46 104 46 Z'
    return (sh(b,'#8A4BB5')+sh('M126 56 C132 68 133 80 137 92 C143 112 162 124 160 152 C158 180 132 192 101 192 C88 192 76 190 66 186 C112 188 142 172 142 146 C142 122 122 112 120 88 C120 74 124 64 126 56 Z','#642F8A')+p(b)
      +p('M60 128 C56 134 54 142 55 150',st='#C79BE6',sw=8)
      +p('M106 38 C102 24 108 12 122 8',sw=18)+p('M106 38 C102 24 108 12 122 8',st='#3FA34D',sw=7)
      +p('M70 74 C68 46 84 34 104 34 C126 34 140 48 137 76 L122 64 L112 82 L101 64 L90 80 L83 64 Z','#3FA34D'))
def brocoli():
    t='M62 104 L68 178 C69 188 76 190 84 190 H116 C124 190 131 188 132 178 L138 104 Z'
    c='M46 112 C20 112 14 82 36 72 C30 44 60 30 78 40 C88 16 126 16 134 40 C160 32 178 54 166 74 C188 86 178 114 154 112 C142 124 124 120 114 110 C102 122 84 120 78 110 C70 120 56 120 46 112 Z'
    return (sh(t,'#BFE08A')+sh('M124 104 H138 L132 178 C131 188 124 190 116 190 H106 C116 188 120 184 120 176 Z','#93BD58')+p(t)
      +sh(c,'#43A548')+sh('M160 62 C172 68 176 100 146 98 C132 110 116 104 106 98 C96 110 80 106 70 98 C58 108 38 106 28 92 C30 104 36 112 46 112 C56 120 70 120 78 110 C84 120 102 122 114 110 C124 120 142 124 154 112 C178 114 188 86 166 74 C168 70 168 66 166 62 Z','#2E7F38')
      +p(c)+p('M58 64 q8 -10 18 -6 M100 42 q10 -6 18 2 M128 72 q8 -8 18 -2',st='#8FD48A',sw=6))
def yaourt():
    b='M44 78 L156 78 L140 180 C139 187 134 190 127 190 H73 C66 190 61 187 60 180 Z'
    return (sh(b,'#FF9CC0')+sh('M140 78 H156 L140 180 C139 187 134 190 127 190 H112 C120 190 125 187 126 180 Z','#E26C98')
      +sh('M56 154 H144 L140 180 C139 187 134 190 127 190 H73 C66 190 61 187 60 180 Z','#FFFFFF')+p('M57 154 H143',sw=5)+p(b)
      +p('M100 182 C90 176 88 168 92 165 C96 162 100 165 100 167 C100 165 104 162 108 165 C112 168 110 176 100 182 Z','#E63B30',sw=4)
      +p('M44 62 H156 C164 62 166 80 156 80 H44 C34 80 36 62 44 62 Z','#E6EEF1')
      +p('M112 62 C116 40 136 22 160 24 C172 26 170 38 160 40 C150 44 152 54 156 62 Z','#C2D0D6')+p('M128 54 C132 44 140 36 150 34',st='#FFFFFF',sw=5))
def maki():
    b='M42 82 V162 C42 182 70 192 100 192 C130 192 158 182 158 162 V82 Z'
    return (sh(b,'#34454F')+sh('M140 90 H158 V162 C158 182 130 192 100 192 C92 192 84 191 77 190 C116 188 140 178 140 160 Z','#1E2C34')+p(b)+p('M56 112 V148',st='#6B8290',sw=8)
      +el(100,80,58,25,'#FFFFFF')+el(100,78,30,12,'#8CCB6B',sw=5)
      +el(82,62,17,17,'#FF7A45')+el(118,62,17,17,'#FF7A45')+el(100,44,17,17,'#FF7A45')
      +''.join(f'<circle cx="{x}" cy="{y}" r="4.5" fill="#FFD9C7"/>' for x,y in((76,56),(112,56),(94,38))))
def chocolat():
    b='M64 26 H92 C90 42 100 50 110 46 C108 62 120 70 130 65 C130 76 138 82 148 80 V178 C148 186 144 190 136 190 H64 C56 190 52 186 52 178 V38 C52 30 56 26 64 26 Z'
    return (sh(b,'#8C5530')+p('M100 50 V84 M54 84 H146',st='#643A1D',sw=6)+p('M62 44 V68 M62 38 H80',st='#B87C50',sw=5)
      +sh('M136 82 H148 V178 C148 186 144 190 136 190 H128 C134 188 136 184 136 178 Z','#643A1D')
      +p('M52 152 L64 142 L76 152 L88 142 L100 152 L112 142 L124 152 L136 142 L148 152 V178 C148 186 144 190 136 190 H64 C56 190 52 186 52 178 Z','#E9C46A',sw=5)+p('M66 172 H134',st='#B98E2E',sw=6)+p(b))
CH={
'carotte':('La carotte','orange','#F5822A',carotte,(100,100,38),(54,146,122),(92,108,186),INK,'open',0),
'oeuf':('L’œuf','crème','#FFF4DC',oeuf,(100,116,40),(42,158,140),(80,120,186),INK,'o',1),
'lait':('Le lait','bleu','#3B8BE0',lait,(98,112,40),(46,154,134),(76,124,186),INK,'smile',0),
'tomate':('La tomate','rouge','#E63B30',tomate,(100,120,44),(28,172,134),(76,124,186),INK,'flat',2),
'fromage':('Le fromage','jaune','#FFC928',fromage,(98,132,42),(28,174,150),(72,130,186),INK,'tongue',0),
'aubergine':('L’aubergine','violet','#8A4BB5',aubergine,(100,130,40),(42,158,152),(78,122,188),'#FFFFFF','smirk',0),
'brocoli':('Le brocoli','vert','#43A548',brocoli,(100,136,32),(66,134,150),(84,116,186),INK,'smile',0),
'yaourt':('Le yaourt','rose','#FF9CC0',yaourt,(100,112,40),(50,150,126),(82,118,186),INK,'open',0),
'maki':('Le maki','noir','#34454F',maki,(100,136,42),(42,158,146),(76,124,188),'#FFFFFF','flat',0),
'chocolat':('Le chocolat','brun','#8C5530',chocolat,(100,110,40),(52,148,126),(78,122,186),'#FFFFFF','smile',0),
}
def eyes(x,y,g,look=(2,1),kind='n'):
    o=''
    for s in(-1,1):
        cx=x+s*g/2
        if kind=='x': o+=p(f'M{cx-8:g} {y-8:g} l16 16 m0 -16 l-16 16',sw=6); continue
        if kind=='m': o+=el(cx,y,13,15,'#FFE34D',sw=5)+f'<ellipse cx="{cx+look[0]:g}" cy="{y+look[1]:g}" rx="3.2" ry="10" fill="{INK}"/>'; continue
        o+=el(cx,y,13,15,'#FFFFFF',sw=5)+f'<circle cx="{cx+look[0]:g}" cy="{y+look[1]:g}" r="7.5" fill="{INK}"/><circle cx="{cx+look[0]-2.5:g}" cy="{y+look[1]-3:g}" r="2.6" fill="#FFFFFF"/>'
    return o
def mouth(x,y,k,c):
    y+=25
    return {'smile':p(f'M{x-8} {y-1} q8 8 16 0',st=c,sw=5),'open':p(f'M{x-9} {y-3} h18 c0 14 -18 14 -18 0 Z','#7A1F2B',st=INK,sw=4.5),
    'o':el(x,y+2,5,6,'#7A1F2B',sw=4.5),'flat':p(f'M{x-8} {y+2} h16',st=c,sw=5),'smirk':p(f'M{x-8} {y+2} q10 4 17 -5',st=c,sw=5),
    'tongue':p(f'M{x-1} {y+1} v7 a6 6 0 0 0 12 0 v-8','#FF7A8A',sw=4)+p(f'M{x-11} {y-2} q11 8 22 0',st=c,sw=5),
    'fangs':p(f'M{x-20} {y-4} C{x-10} {y+2} {x+10} {y+2} {x+20} {y-4} C{x+18} {y+16} {x-18} {y+16} {x-20} {y-4} Z','#3A0F1E',sw=5)+f'<path d="M{x-13} {y-1} l4 8 l5 -7 Z M{x+4} {y} l5 7 l4 -8 Z" fill="#FFFFFF"/>'}[k]
def brows(x,y,g,k):
    if k==1: return p(f'M{x-g/2-9:g} {y-20:g} l15 -6 M{x+g/2+9:g} {y-20:g} l-15 -6',sw=5)
    if k==2: return p(f'M{x-g/2-11:g} {y-24:g} l20 9 M{x+g/2+11:g} {y-24:g} l-20 9',sw=6)
    return ''
def foot(x,y,rot=0,d=1): return f'<ellipse cx="{x+4*d:g}" cy="{y:g}" rx="13" ry="8" fill="{INK}" stroke="{INK}" stroke-width="4" transform="rotate({rot} {x} {y})"/>'
hand=lambda x,y,c:el(x,y,9,9,c,sw=5)
def fuzz(cx,cy,r,seed,n=None,spots=True):
    rnd=random.Random(seed); n=n or max(8,int(r*.62)); pts=[]
    for i in range(n):
        a=2*math.pi*i/n; q=r*rnd.uniform(.86,1.1); pts.append((cx+q*math.cos(a),cy+q*math.sin(a)*.88))
    d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(n):
        x,y=pts[(i+1)%n]; x0,y0=pts[i]; q=math.dist((x,y),(x0,y0))*.56; d+=f' A{q:.1f} {q:.1f} 0 0 1 {x:.1f} {y:.1f}'
    o=p(d+' Z','#CFE8D6',sw=5)+f'<ellipse cx="{cx:g}" cy="{cy:g}" rx="{r*.68:.1f}" ry="{r*.58:.1f}" fill="#5FA08C"/>'
    if spots:
        for _ in range(max(2,int(r/6))):
            a=rnd.uniform(0,6.28);q=r*rnd.uniform(0,.42); o+=f'<circle cx="{cx+q*math.cos(a):.1f}" cy="{cy+q*math.sin(a)*.8:.1f}" r="{rnd.uniform(1.8,3.4):.1f}" fill="#2F6B62"/>'
    return o
MOULD={'carotte':[(134,72,24),(66,146,17),(128,150,12)],'oeuf':[(134,66,25),(56,150,20),(140,164,14)],'fromage':[(150,74,25),(46,176,18),(160,150,14)],
'tomate':[(150,86,24),(48,158,20),(140,174,14)],'maki':[(136,70,22),(56,166,19),(148,160,13)],'lait':[(134,58,22),(60,160,18),(142,160,14)],
'aubergine':[(134,96,20),(58,160,20),(144,168,14)],'brocoli':[(148,60,24),(48,88,18),(126,172,12)],
'yaourt':[(140,86,22),(62,160,17),(134,164,13)],'chocolat':[(76,42,20),(60,170,18),(142,156,14)]}
LEAN={'walk':(-4,6),'walk2':(-9,3)}
# Translucent: the floors of the fridge are of all colours, and dark at night.
SHADOW='<ellipse cx="100" cy="220" rx="54" ry="9" fill="#0A1A26" fill-opacity="0.32"/>'
def char(k,state='idle',shadow=True):
    n,cn,main,fn,(fx,fy,g),(al,ar,ay),(ll,lr,ly),mc,mk,bk=CH[k]
    o=SHADOW if shadow and state!='ghost' else ''
    up=state=='carry'; L=''; A=''; F=''
    if state=='walk':
        L=p(f'M{ll} {ly} C{ll-4} {ly+12} {ll-16} {ly+14} {ll-22} {ly+18}',sw=9)+p(f'M{lr} {ly} C{lr+8} {ly+10} {lr+12} {ly+18} {lr+14} {ly+28}',sw=9)+foot(ll-26,ly+20,40)+foot(lr+14,ly+32,-8)
        A=p(f'M{al+4} {ay} C{al-10} {ay+2} {al-20} {ay-6} {al-22} {ay-18}',sw=8)+p(f'M{ar-4} {ay} C{ar+10} {ay+8} {ar+16} {ay+12} {ar+24} {ay+4}',sw=8)+hand(al-22,ay-20,main)+hand(ar+25,ay+2,main)
    elif state=='walk2':
        L=p(f'M{ll} {ly-10} V{ly+24}',sw=9)+p(f'M{lr} {ly-10} C{lr+2} {ly+4} {lr-4} {ly+10} {lr-6} {ly+18}',sw=9)+foot(ll,ly+30,0,1)+foot(lr-6,ly+21,14,1)
    elif state=='ghost': pass
    else:
        L=''.join(p(f'M{x} {ly} V{ly+26}',sw=9) for x in(ll,lr))+foot(ll,ly+30,0,-1)+foot(lr,ly+30,0,1)
    if state in('idle','walk2','ghost'):
        A=p(f'M{al+4} {ay} C{al-10} {ay+4} {al-16} {ay+14} {al-15} {ay+26}',sw=8)+p(f'M{ar-4} {ay} C{ar+10} {ay+4} {ar+16} {ay+14} {ar+15} {ay+26}',sw=8)+hand(al-15,ay+28,main)+hand(ar+15,ay+28,main)
    if state=='mould':
        A=p(f'M{al+4} {ay} C{al-14} {ay+6} {al-24} {ay-8} {al-20} {ay-26}',sw=8)+p(f'M{ar-4} {ay} C{ar+14} {ay+6} {ar+24} {ay-8} {ar+20} {ay-26}',sw=8)
        for hx,s in((al-20,-1),(ar+20,1)):
            A+=p(f'M{hx-7} {ay-32} l-5 -12 M{hx} {ay-36} v-13 M{hx+7} {ay-32} l5 -12',sw=6)+el(hx,ay-28,10,10,'#5FA08C',sw=5)
    body=fn()
    if state=='carry':
        A=p(f'M{al+4} {ay} C{al-22} {ay-10} {al-22} {ay-60} {al+4} {ay-104}',sw=8)+p(f'M{ar-4} {ay} C{ar+22} {ay-10} {ar+22} {ay-60} {ar-4} {ay-104}',sw=8)+hand(al+5,ay-106,main)+hand(ar-5,ay-106,main)
        ice=p('M62 -40 H138 C144 -40 148 -36 148 -30 V26 C148 32 144 36 138 36 H62 C56 36 52 32 52 26 V-30 C52 -36 56 -40 62 -40 Z','#A9E2F7')+p('M66 -24 V4 M66 -26 H92',st='#FFFFFF',sw=8)+p('M130 14 l-12 10',st='#FFFFFF',sw=6)
        return o+L+body+eyes(fx,fy,g,(0,-4))+mouth(fx,fy,'flat',mc)+ice+A+p('M170 60 c6 8 6 14 0 16 c-6 -2 -6 -8 0 -16 Z','#A9E2F7',sw=4)
    if state=='mould':
        return o+L+A+body+''.join(fuzz(x,y,r,i+len(k)) for i,(x,y,r) in enumerate(MOULD[k]))+eyes(fx,fy,g,(0,0),'m')+p(f'M{fx-g/2-14:g} {fy-24:g} l22 9 M{fx+g/2+14:g} {fy-24:g} l-22 9',sw=6)+mouth(fx,fy+2,'fangs',mc)+''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#5FA08C" stroke="{INK}" stroke-width="3"/>' for x,y,r in((26,52,5),(180,40,6),(168,18,4),(38,28,4)))
    face=eyes(fx,fy,g)+brows(fx,fy,g,bk)+mouth(fx,fy,mk,mc)
    if state in LEAN: return o+L+f'<g transform="translate(0 {LEAN[state][0]}) rotate({LEAN[state][1]} 100 190)">{A}{body}{face}</g>'
    if state=='ghost':
        tail=p('M58 150 C54 180 44 196 58 214 C68 224 76 206 86 212 C96 220 100 226 110 214 C120 204 130 224 142 212 C152 198 146 176 142 150 Z','#FFFFFF')
        g_=tail+A+body+eyes(fx,fy,g,(0,-3))+mouth(fx,fy,'o',mc)
        return tint(g_)
    return o+L+A+body+face
def tint(s):
    def f(m):
        h=m.group(0)
        if h==INK: return '#3F7F9C'
        r,g,b=[int(h[i:i+2],16)/255 for i in(1,3,5)]; l=.3*r+.59*g+.11*b
        a,c=(0x9F,0xD3,0xE8),(0xF6,0xFD,0xFF); t=min(1,.15+l)
        return '#'+''.join(f'{round(a[i]+(c[i]-a[i])*t):02X}' for i in range(3))
    return re.sub(r'#[0-9A-Fa-f]{6}',f,s)
def silhouette(k): return re.sub(r'#[0-9A-Fa-f]{6}',INK,char(k,shadow=False))
# --- eliminated
def dead(k):
    g=el(100,196,88,22,'#9DB9C4',st='none',sw=0)
    if k=='oeuf':
        return (p('M18 176 C6 150 40 146 58 142 C80 124 128 124 146 142 C176 142 202 158 184 180 C178 204 140 200 118 208 C92 214 74 204 54 206 C28 206 22 192 18 176 Z','#FFFFFF')
         +el(100,162,40,32,'#FFC928')+p('M74 150 C78 142 84 138 92 137',st='#FFF0B0',sw=7)+eyes(100,160,32,kind='x')+p('M92 182 q8 -7 16 0',sw=5)
         +p('M8 132 C6 104 26 86 48 88 L54 102 L42 110 L52 122 L38 130 L42 142 C26 146 10 144 8 132 Z','#FFF4DC')+p('M160 126 L154 112 L166 106 L160 92 C182 88 198 106 194 126 C190 140 174 142 164 138 Z','#EBD3A6'))
    if k=='carotte':
        s=g
        s+=p('M48 142 C26 138 10 128 6 114 C22 110 38 118 50 134 C38 116 38 100 46 88 C60 98 62 118 58 136 Z','#3FA34D')
        s+=p('M54 134 C78 118 100 126 104 160 C106 190 84 202 62 196 C40 188 38 146 54 134 Z','#F5822A')+eyes(74,158,28,kind='x')+p('M66 182 q8 -7 16 0',sw=5)
        for x,r,c in((126,27,'#F5822A'),(158,21,'#F5822A'),(184,14,'#F5822A')): s+=el(x,200-r,r*.62+4,r,'#DB6812')+el(x+5,200-r,r*.5+3,r*.86,c,sw=4)+el(x+5,200-r,r*.2+1,r*.36,'#FFC08A',st='none',sw=0)
        return s
    if k=='lait':
        return (p('M92 190 C96 168 128 172 150 172 C186 168 204 184 190 198 C178 214 140 206 118 210 C96 212 84 204 92 190 Z','#FFFFFF')
         +p('M20 104 H108 L138 122 V178 L108 196 H20 C14 196 10 192 10 186 V114 C10 108 14 104 20 104 Z','#3B8BE0')+sh('M108 107 L135 124 V176 L108 193 Z','#7DB9F2')+p('M108 104 V196')+p('M138 122 h20 v56 h-20 Z','#FFFFFF')
         +p('M12 176 C30 166 44 184 62 176 C80 168 92 182 106 176',st='#FFFFFF',sw=8)+eyes(58,138,36,kind='x')+p('M50 164 q8 -7 16 0',sw=5))
    if k=='tomate':
        return (p('M14 186 C2 170 26 160 40 164 C44 142 70 150 100 148 C134 146 158 146 162 164 C184 158 200 174 186 188 C184 206 154 200 140 208 C120 216 104 204 84 210 C62 216 50 202 36 206 C16 206 12 196 14 186 Z','#B9241F')
         +p('M42 174 C36 134 64 118 100 122 C138 118 164 134 158 174 C150 194 52 194 42 174 Z','#E63B30')+eyes(100,156,40,kind='x')+p('M92 180 q8 -7 16 0',sw=5)
         +p('M100 124 C84 110 70 112 60 120 C70 132 82 134 90 130 C92 138 98 142 104 144 C108 140 110 134 110 130 C122 134 132 130 140 120 C128 112 114 112 104 122 L112 104 L102 100 Z','#3FA34D')
         +el(20,146,6,6,'#E63B30',sw=4)+el(182,140,8,8,'#E63B30',sw=4)+el(172,118,4,4,'#E63B30',sw=4))
def dead2(k):
    if k=='aubergine':
        s=el(100,200,88,16,'#9DB9C4',st='none',sw=0)
        s+=p('M30 150 C18 146 10 134 12 122',sw=16)+p('M30 150 C18 146 10 134 12 122',st='#3FA34D',sw=6)
        s+=p('M52 134 C82 118 112 126 114 162 C116 194 86 206 58 196 C34 186 34 146 52 134 Z','#8A4BB5')
        s+=p('M56 130 C36 134 24 150 28 176 L42 170 L48 184 L56 170 L66 178 L62 160 L74 152 L60 146 Z','#3FA34D')
        s+=eyes(92,160,26,kind='x')+p('M84 183 q8 -7 16 0',sw=5)
        for x,r_ in((134,29),(164,23),(188,16)):
            s+=el(x,202-r_,r_*.62+4,r_,'#642F8A')+el(x+5,202-r_,r_*.5+3,r_*.84,'#F6E9C9',sw=4)
            s+=''.join(f'<circle cx="{x+5+a*r_*.2:.0f}" cy="{202-r_+b*r_*.4:.0f}" r="2" fill="#B98E5A"/>' for a,b in((0,-1),(1,.2),(-1,.3),(0,1)))
        return s
    if k=='brocoli':
        def floret(x,y,q,face=False):
            t=p(f'M{x-13*q:.0f} {y-6*q:.0f} L{x-9*q:.0f} {y+30*q:.0f} H{x+9*q:.0f} L{x+13*q:.0f} {y-6*q:.0f} Z','#BFE08A')
            c=p(f'M{x-30*q:.0f} {y:.0f} C{x-52*q:.0f} {y-4*q:.0f} {x-44*q:.0f} {y-34*q:.0f} {x-26*q:.0f} {y-30*q:.0f} C{x-20*q:.0f} {y-52*q:.0f} {x+20*q:.0f} {y-52*q:.0f} {x+26*q:.0f} {y-30*q:.0f} C{x+44*q:.0f} {y-34*q:.0f} {x+52*q:.0f} {y-4*q:.0f} {x+30*q:.0f} {y:.0f} C{x+16*q:.0f} {y+8*q:.0f} {x-16*q:.0f} {y+8*q:.0f} {x-30*q:.0f} {y:.0f} Z','#43A548')
            return t+c+(eyes(x,y-16,28,kind='x')+p(f'M{x-8} {y+1} q8 -7 16 0',sw=5) if face else '')
        return el(100,200,88,16,'#9DB9C4',st='none',sw=0)+floret(36,176,.75)+floret(172,180,.65)+floret(102,164,1.15,True)+el(66,200,5,5,'#43A548',sw=3)+el(142,204,4,4,'#43A548',sw=3)
    if k=='yaourt':
        return (p('M96 186 C100 166 130 172 152 170 C186 166 206 182 192 198 C180 214 142 206 120 210 C98 212 88 202 96 186 Z','#FF9CC0')+p('M130 188 q12 -6 26 -2',st='#FFD0E1',sw=6)
          +p('M18 122 L116 106 V200 L18 184 C12 183 8 178 8 172 V134 C8 128 12 123 18 122 Z','#FF9CC0')+sh('M11 126 L34 122 V184 L18 181 C14 180 11 176 11 172 Z','#FFFFFF')+p('M36 121 V185',sw=5)
          +p('M18 122 L116 106 V200 L18 184 C12 183 8 178 8 172 V134 C8 128 12 123 18 122 Z')+p('M112 98 C126 98 126 208 112 208 C102 208 102 98 112 98 Z','#E6EEF1')
          +eyes(70,144,32,kind='x')+p('M62 170 q8 -7 16 0',sw=5)+p('M150 146 C156 128 178 122 192 132 C186 146 168 154 150 146 Z','#C2D0D6'))
    if k=='maki':
        return (el(100,202,90,14,'#9DB9C4',st='none',sw=0)+p('M10 182 C6 176 10 170 18 170 H176 C196 170 200 150 186 146 C176 144 172 154 178 158',sw=18)+p('M10 188 C6 178 12 172 20 172 H180 L190 190 C194 198 188 204 180 204 H22 C16 204 12 200 10 188 Z','#34454F')
          +p('M34 176 C24 158 42 146 56 150 C64 132 92 130 102 142 C116 132 142 138 144 152 C160 150 170 164 160 176 Z','#FFFFFF')+eyes(98,150,34,kind='x')+p('M90 169 q8 -7 16 0',sw=5)
          +el(30,140,13,13,'#FF7A45',sw=5)+el(178,120,12,12,'#FF7A45',sw=5)+el(150,122,9,9,'#8CCB6B',sw=5)+el(58,122,13,13,'#FF7A45',sw=5))
    rnd=random.Random(7)
    if k=='fromage':
        o=el(100,200,86,16,'#9DB9C4',st='none',sw=0); a='';
        for i in range(34):
            t=rnd.uniform(-1,1); x=100+78*t; y=204-rnd.uniform(0,1)*(46*(1-t*t)+6); an=rnd.uniform(-.7,.7); q=rnd.uniform(11,17)
            d=f'M{x-q*math.cos(an):.0f} {y-q*math.sin(an):.0f} L{x+q*math.cos(an):.0f} {y+q*math.sin(an):.0f}'
            a+=p(d,sw=15)+p(d,st=rnd.choice(['#FFC928','#FFE68A','#F2B40F']),sw=7)
        return o+a+p('M62 152 L128 112 C136 108 144 114 144 122 V172 C144 178 140 180 136 180 H70 C64 180 62 178 62 172 Z','#FFC928')+p('M74 146 L128 113',st='#FFE68A',sw=5)+eyes(106,150,32,kind='x')+p('M98 172 q8 -6 16 0',sw=5)
    if k=='chocolat':
        sq=lambda x,y,w,rot:f'<g transform="rotate({rot} {x+w/2} {y+w/2})">'+p(f'M{x+6} {y} h{w-12} a6 6 0 0 1 6 6 v{w-12} a6 6 0 0 1 -6 6 h-{w-12} a6 6 0 0 1 -6 -6 v-{w-12} a6 6 0 0 1 6 -6 Z','#8C5530')+p(f'M{x+10} {y+w*.42:.0f} V{y+10} H{x+w*.42:.0f}',st='#B87C50',sw=5)+'</g>'
        return (el(100,202,88,16,'#9DB9C4',st='none',sw=0)+p('M104 168 L122 156 L134 166 L148 152 L160 164 L176 156 L190 178 L184 206 L112 206 Z','#E9C46A')+p('M126 180 l8 12 M154 176 l-6 16 M172 180 l4 12',st='#B98E2E',sw=5)
          +sq(12,166,40,-10)+sq(44,128,76,6)+eyes(83,162,32,kind='x')+p('M75 184 q8 -6 16 0',st='#FFFFFF',sw=5)+sq(120,120,32,20)+el(154,138,4,4,'#8C5530',sw=3)+el(32,150,4,4,'#8C5530',sw=3))
    return dead(k)
def svg(inner,w,h,vb='-20 -10 240 250',label=None,style=''):
    a=f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
    return f'<svg {a} width="{w}" height="{h}" viewBox="{vb}" style="display: block; width: {w}px; height: {h}px; stroke-linecap: round; stroke-linejoin: round{style}">{inner}</svg>'
