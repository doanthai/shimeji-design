# Convert Android vector drawables (res/drawable/*.xml <vector>) to SVG.
# Usage: python3 prototype/tools/vec2svg.py app/src/main/res prototype/assets/icons
import sys,os,re,xml.etree.ElementTree as ET
A='{http://schemas.android.com/apk/res/android}'
res=sys.argv[1]; out=sys.argv[2]; os.makedirs(out,exist_ok=True)
AAPT='{http://schemas.android.com/aapt}'
colors={}
for vf in sorted(os.listdir(f'{res}/values')):
    if vf.endswith('.xml'):
        for c in ET.parse(f'{res}/values/{vf}').getroot():
            if c.tag=='color': colors[c.get('name')]=(c.text or '').strip()
DEFS=[]  # <defs> of the file being converted (gradients, clip paths)
def gradient(e, attr):
    """aapt:attr android:fillColor / strokeColor holding a <gradient> → url(#id)."""
    for a in e.findall(AAPT+'attr'):
        if a.get('name')!=attr: continue
        g=a.find('gradient')
        if g is None: return None
        gid=f'g{len(DEFS)}'
        stops=[(it.get(A+'offset','0'),col(it.get(A+'color'))) for it in g.findall('item')]
        if not stops:
            cs=[g.get(A+k) for k in ('startColor','centerColor','endColor') if g.get(A+k)]
            stops=[(str(i/(len(cs)-1) if len(cs)>1 else 0),col(c)) for i,c in enumerate(cs)]
        st=''.join(f'<stop offset="{o}" stop-color="{c[0]}" stop-opacity="{c[1]:.3f}"/>' for o,c in stops)
        if g.get(A+'type')=='radial':
            DEFS.append(f'<radialGradient id="{gid}" gradientUnits="userSpaceOnUse" cx="{g.get(A+"centerX","0")}" cy="{g.get(A+"centerY","0")}" r="{g.get(A+"gradientRadius","1")}">{st}</radialGradient>')
        else:
            DEFS.append(f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{g.get(A+"startX","0")}" y1="{g.get(A+"startY","0")}" x2="{g.get(A+"endX","0")}" y2="{g.get(A+"endY","0")}">{st}</linearGradient>')
        return f'url(#{gid})'
    return None
def col(v):
    if v is None: return None
    for _ in range(5):
        if v.startswith('@color/'): v=colors.get(v[7:],'#000')
        elif v.startswith('@android:color/'):
            v={'white':'#FFFFFF','black':'#000000','transparent':'#00000000'}.get(v[15:],'#000')
        else: break
    if v.startswith('?'): return '#161616',1
    v=v.lstrip('#')
    if len(v)==3: v=''.join(ch*2 for ch in v)
    if len(v)==4: v=''.join(ch*2 for ch in v)
    if len(v)==8: return '#'+v[2:], int(v[:2],16)/255
    return '#'+v,1
def node(e):
    t=e.tag
    if t=='path':
        d=e.get(A+'pathData'); s=f'<path d="{d}"'
        f=col(e.get(A+'fillColor')); gf=gradient(e,'android:fillColor')
        if gf: s+=f' fill="{gf}" fill-opacity="{e.get(A+"fillAlpha","1")}"'
        elif f: s+=f' fill="{f[0]}"'+(f' fill-opacity="{f[1]*float(e.get(A+"fillAlpha","1")):.3f}"' )
        else: s+=' fill="none"'
        st=col(e.get(A+'strokeColor')); gs=gradient(e,'android:strokeColor')
        if gs: st=(gs,1)
        if st:
            s+=f' stroke="{st[0]}" stroke-opacity="{st[1]*float(e.get(A+"strokeAlpha","1")):.3f}" stroke-width="{e.get(A+"strokeWidth","1")}"'
            if e.get(A+'strokeLineCap'): s+=f' stroke-linecap="{e.get(A+"strokeLineCap")}"'
            if e.get(A+'strokeLineJoin'): s+=f' stroke-linejoin="{e.get(A+"strokeLineJoin")}"'
        if e.get(A+'fillType')=='evenOdd': s+=' fill-rule="evenodd"'
        return s+'/>'
    if t=='group':
        tr=[]
        tx,ty=e.get(A+'translateX'),e.get(A+'translateY')
        if tx or ty: tr.append(f'translate({tx or 0} {ty or 0})')
        px,py=e.get(A+'pivotX','0'),e.get(A+'pivotY','0')
        if e.get(A+'rotation'): tr.append(f'rotate({e.get(A+"rotation")} {px} {py})')
        if e.get(A+'scaleX') or e.get(A+'scaleY'):
            tr.append(f'translate({px} {py}) scale({e.get(A+"scaleX","1")} {e.get(A+"scaleY","1")}) translate(-{px} -{py})')
        inner=children(e)
        return f'<g transform="{" ".join(tr)}">{inner}</g>' if tr else f'<g>{inner}</g>'
    return ''
def children(e):
    """Child nodes; a <clip-path> clips every later sibling of its group, as on Android."""
    out=''; clip=None
    for c in e:
        if c.tag=='clip-path':
            cid=f'c{len(DEFS)}'; DEFS.append(f'<clipPath id="{cid}"><path d="{c.get(A+"pathData")}"/></clipPath>'); clip=cid
            out+=f'<g clip-path="url(#{cid})">'
            continue
        out+=node(c)
    return out+('</g>'*sum(1 for c in e if c.tag=='clip-path'))
ok=bad=0
for fn in sorted(os.listdir(f'{res}/drawable')):
    if not fn.endswith('.xml'): continue
    try: r=ET.parse(f'{res}/drawable/{fn}').getroot()
    except Exception: continue
    if r.tag!='vector': continue
    vw,vh=r.get(A+'viewportWidth'),r.get(A+'viewportHeight')
    w,h=[re.sub('[a-z]','',r.get(A+k,'24')) for k in('width','height')]
    tint=r.get(A+'tint')
    DEFS.clear()
    body=children(r)
    if DEFS: body=f'<defs>{"".join(DEFS)}</defs>'+body
    if tint:
        tc=col(tint); body=re.sub(r'fill="(#[0-9A-Fa-f]{6}|url\(#g\d+\))"',f'fill="{tc[0]}"',body)
    open(f'{out}/{fn[:-4]}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {vw} {vh}">{body}</svg>')
    ok+=1
print('converted',ok)
