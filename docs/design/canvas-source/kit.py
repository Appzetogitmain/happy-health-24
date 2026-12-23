import os, re
ROOT = os.path.dirname(os.path.abspath(__file__))
os.makedirs(ROOT + '/project', exist_ok=True); os.makedirs(ROOT + '/prev', exist_ok=True)
A1 = 'ic-file_folder ic-video_camera ic-teddy_bear ic-thermometer ic-syringe ic-x-ray ic-headphone ic-adhesive_bandage ph-agent ph-amb ph-arjun ph-care ph-couple ph-family ph-imran ph-kavya ph-lab ph-man ph-med1 ph-med2 ph-med3 ph-priya ph-rohan ph-sample ph-woman'.split()
I1 = '85612ba09c3c0c6b0e5fbfa93b77cd2a 6f8ea71d82c44df10d579c683d2567f1 e1835a84b5e9bfade687c3a7bb577573 27a83c924997c883cb018e9b79a536ed 562b3d7d2a33aff719525ff9b935538f b959b12da8a7710a452148107bbc5111 d48a10d3a38d80e57aaa399649fdcbfc 8723496ff50154dd4fdf12850edffaef 90dbfe3abe778e4f458a95ca5a5d5838 53f9e152182e90500cb9d2a1073624cf 7d5dc3399467aca3e2ba0a4fbe44f907 f07b03ab6e567a1c58ab4aceb8e614a8 d4fd0c1dad9b58bf4d185e1ee037451f a184df1c01a6bab5d8fdae0f6ee92c3c e371970027fea2987918a37446f7cec7 6e064ce52fa97ae63fe3bccbf8ca57ef 95aebe90efc78f9a595653eb46637d6d 88cf587b7dd0eb346f3ea32516966990 b46f6205b3cd435d446ce5afba46359f a8e8421b1a40d606da55cc5532512908 50459009ce114c8b3c2cf6235e5b26e7 5234c0024af340ce4b78784c73eeadb7 db331f77ac8cfa6bda9f89a37c335309 46db77688f3004e69f0dbf6b6ddc8135 af1288f4636432b72722b6e0c4756d49'.split()
A2 = ['ic-' + x for x in 'stethoscope pill test_tube ambulance hospital microscope tooth eye bone brain anatomical_heart lungs shield package motor_scooter dna memo calendar coin receipt clipboard locked lotion_bottle drop_of_blood house'.split()]
I2 = '448e96df0d7ae2881352157dc449d976 1bd205825b27f7e92533c91bae6da6ce 8a052ffdfd4e1260e4d59240f201ee6f 2d4d484c3f3c3eb4f0e7ca4c49b5e268 34f3260507d1015024976e48c03f837f 83dc6eb2bd49cb706e488fd4349b9320 6696bbbaab4dd8534a77f0618beab811 b02b7f26843a1bc63ea7146117640a9d 640272ee93d17b50b42eebbf32eb4b73 9cd6300af399f27408da8a254102d0b1 be73dbf5e66754e80996efbc8e83148d f244218c3d5f4c059cf58143adf1f75e e5fbb3c62bde866fb7c62cba253acd55 cc0786e54c222d4dd79c179703437a41 9b4d682aa1ec63bc9b35c7adee60d8aa caec5073630164f1fb053ad78d240ee9 bd16369457645f72728bd172cbb47b54 4b6ef0433f06fb77d575cf2ae0336ea0 28f883adafc2b2ff11694694bc4190a1 d5d30cc6451f450db88d4b5327e254d6 c60a861cad13558c26e79fd5a6e0c9f3 b37c000b29acf8a4976d5acd2c7740fa 7f598fa89dd47357339c45fcf611b0ec 6c9ab923b0f9788d6629d688c14c63a0 45dba21b48941d3b588fff8c8a0be95d'.split()
A2 += ['ph-splashd','ph-splashdend','ph-splash','ph-splashend','ph-call2','ph-manbig','ph-call','ph-nurse','ph-desk']; I2 += ['331cefcb8f393ca1675d0b04d0abb70a','5a561f5d100b9d8937071923b3764441','c2e8eeeff5e35bd69886c3d3cbd7ebe3','fd322ad6422e264b898f9f613b35be06','ae3d85b058b9be0821e7dfd84c871367','afd60b066a3a286d85979653a0b1bc44','1ff13ce997488f24148a62053d8d8798','33038a8aaead810dceb47a1cd2c7b781','5cb9492b2236709ab855e682b28e6fad']
A2.append('ph-ramesh'); I2.append('df2a8b1b949878072ffc1cd96cc79543')
assert len(A1) == len(I1) and len(A2) == len(I2)
URL = dict(zip(A1 + A2, I1 + I2))
URL.update(zip(['td-' + x for x in 'ambulance babybottle bandage bone brain clipboard cream doctors drop eye heart helpdesk homevisit inhaler lab locker medicines monitor package shield syringe thermometer tooth video xray'.split()], '3cb6594416c77f38b68142966de75ac1 dd976db3cf746fab539d2839ac53d77c a95f8b16b890e01ea2fbef439d52504e 48d52493550d0b6acd8369954c9d0adf 4878203d8911ed8a3b09a5326bf187c4 983d06c9cec7fad757d77f41f80bf617 be6224868748b93680755e1bab57340b 64d8170e53c8925fc03f462bb5e24735 95bb4ab0a5c3f965d5ac26cfcacb89a3 82275c7e3e3e26d106f78dd22532d5ee f0416191ccfaedf967757ae140847def 49808515ff997fd4f7394bb8c4169732 58b3e8177d3e2a69015b3ddecdf6a613 e8ea70edc607eff80b5fa5c3a7b6efe7 7793e5767cc687664463845d94ca2006 63b67e907bd3d5a9754abfb0211163c1 363eb39d012faf0045c64e181c9edb15 78cb6226d3e6200c25c056ba1ba38915 f6c99d260426b02922abaa4558daf6fd 09ca60aaee0cf2f65ecb31a321f10bf9 2dbd46566cabb398d444fa575296dce1 72df56b67ed5d5962aef68e6b4e18667 865404a7c37604e02bc4b8ef2fe63162 28ebfbbb8ad40505c2a87ac1a20e0cd4 7a261e91855c50c092e2f80d3fc22c56'.split()))
TD = dict(stethoscope='doctors', pill='medicines', test_tube='lab', video_camera='video', house='homevisit', file_folder='locker', headphone='helpdesk', anatomical_heart='heart', lotion_bottle='cream', teddy_bear='babybottle', lungs='inhaler', adhesive_bandage='bandage', drop_of_blood='drop', dna='drop', memo='clipboard', hospital='monitor', microscope='lab', receipt='package', locked='locker'); TD['x-ray'] = 'xray'

P, PD, PT, PL = '#176B87', '#176B87', '#E4F3F2', '#A9DAD5'
INK, SUB, LINE, BG, W = '#263746', '#5A6A79', '#E1E8EE', '#F5F8FA', '#FFFFFF'
GRN, GT, AMB, AT, RED, RT = '#0A7A43', '#E3F4EA', '#8A5300', '#FDF0DA', '#C62828', '#FDECEC'
L = {
 'lock': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 'home': '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 'cal': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 'folder': '<path d="M3 6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M12 11v5M9.500 13.500h5"/>',
 'bell': '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4"/>',
 'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
 'pin': '<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.500"/>',
 'search': '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>', 'mic': '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
 'phone': '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
 'video': '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="M15 11l7-4v10l-7-4z"/>', 'chat': '<path d="M4 4h16v12H10l-5 4v-4H4z"/>',
 'back': '<path d="M19 12H5M11 5l-7 7 7 7"/>', 'next': '<path d="M9 5l7 7-7 7"/>', 'down': '<path d="M6 9l6 6 6-6"/>', 'check': '<path d="M4 12l5 5L20 6"/>',
 'plus': '<path d="M12 5v14M5 12h14"/>', 'filter': '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 'cart': '<path d="M3 4h2l2.500 11h10L20 7H6"/><circle cx="9" cy="20" r="1.500"/><circle cx="17" cy="20" r="1.500"/>',
 'share': '<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>', 'shield': '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
 'nav': '<path d="M3 11l18-8-8 18-2-8z"/>', 'doc': '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7"/>', 'cam': '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.500" r="3.500"/>',
 'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800v.2"/>', 'rupee': '<path d="M7 4h11M7 9h11M7 4h4a4.500 4.500 0 0 1 0 9H7l7 7"/>', 'x': '<path d="M6 6l12 12M18 6L6 18"/>',
 'grid': '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
 'swap': '<path d="M7 4v15M4 16l3 3 3-3M17 20V5M14 8l3-3 3 3"/>', 'scale': '<path d="M12 4v16M8 20h8M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z"/>', 'bike': '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17h7l3-9h-3M16 8l2 9M5 11h5"/>',
}
def ic(n, s=20, c=INK, w=1.8): return f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" style="flex: none; display: block">{L[n]}</svg>'
BLUE_, PEACH, LAV, ROSE, MINT, AQUA_, BUTTER, GREY_, SAND = '#EAF3FC', '#FFF1E5', '#F2EDFB', '#FDEDED', '#E8F6EE', '#E6F5F5', '#FFF6DC', '#EEF2F6', '#F8F2E6'
TINT = dict(doctors=BLUE_, medicines=PEACH, lab=LAV, ambulance=ROSE, video=MINT, homevisit=AQUA_, locker=BUTTER, helpdesk=GREY_, heart=ROSE, tooth=BLUE_, cream=AQUA_, bone=SAND, eye=BLUE_, babybottle=BUTTER, inhaler=MINT, brain=ROSE, thermometer=MINT, syringe=BLUE_, bandage=PEACH, clipboard=AQUA_, drop=ROSE, shield=AQUA_, package=SAND, xray=GREY_, monitor=LAV)
EDGE = 'box-sizing: border-box; border: 1px solid rgba(16,36,42,.06); '
def img3(n, s, x=''): return f'<img src="@td-{TD.get(n, n)}@" alt="" style="width: {s}px; height: {s}px; object-fit: contain; flex: none; display: block; {x}">'
def i3(n, s=40, x='', box=True):
    """3D image in a small pale box. box=False for map markers."""
    if not box: return img3(n, s, x)
    o = s + 4
    return f'<span style="width: {o}px; height: {o}px; border-radius: {max(10, int(o * .24))}px; background: {TINT[TD.get(n, n)]}; {EDGE}display: flex; align-items: center; justify-content: center; flex: none; {x}">{img3(n, int(o * .82))}</span>'
def tile(n, s=56, h=None):
    """3D image in a pale box as wide as its grid cell."""
    return f'<span style="height: {h or s + 16}px; border-radius: 14px; background: {TINT[TD.get(n, n)]}; {EDGE}display: flex; align-items: center; justify-content: center">{img3(n, s)}</span>'
def ph(n, w, h, r=10, alt='', x=''):
    ww = w if isinstance(w, str) else f'{w}px'
    return f'<img src="@ph-{n}@" alt="{alt}" style="width: {ww}; height: {h}px; object-fit: cover; border-radius: {r}px; flex: none; display: block; {x}">'
def t(s, z=13, w=400, c=INK, x='', tag='div'): return f'<{tag} style="margin: 0; font-size: {z}px; font-weight: {w}; color: {c}; line-height: 1.35; {x}">{s}</{tag}>'
def row(*k, g=10, x=''): return f'<div style="display: flex; align-items: center; gap: {g}px; {x}">{"".join(k)}</div>'
def col(*k, g=2, x=''): return f'<div style="display: flex; flex-direction: column; gap: {g}px; min-width: 0; {x}">{"".join(k)}</div>'
def fx(*k, g=2, x=''): return col(*k, g=g, x='flex: 1; ' + x)
def grid(n, *k, g=8, x=''): return f'<div style="display: grid; grid-template-columns: repeat({n}, minmax(0, 1fr)); gap: {g}px; {x}">{"".join(k)}</div>'
def sec(*k, g=10, x=''): return col(*k, g=g, x=f'background: {W}; padding: 14px 16px; flex: none; ' + x)
def card(*k, g=8, x=''): return col(*k, g=g, x=f'background: {W}; border: 1px solid {LINE}; border-radius: 12px; padding: 12px; box-sizing: border-box; ' + x)
def a(h, *k, x=''): return f'<a href="{h + ".dc.html" if h != "#" else "#"}" style="text-decoration: none; color: {INK}; {x}">{"".join(k)}</a>'
def head(s, more='', h='#'): return row(t(s, 15, 700, INK, 'flex: 1; letter-spacing: -0.1px', 'h2'), a(h, t(more, 12.5, 600, P), x='padding: 6px 0') if more else '')
def tag(s, c=GRN, b=GT): return f'<span style="font-size: 11px; font-weight: 600; color: {c}; background: {b}; border-radius: 5px; padding: 3px 6px; white-space: nowrap; line-height: 1.2">{s}</span>'
def star(s): return f'<span style="display: inline-flex; align-items: center; gap: 2px; font-size: 11.5px; font-weight: 700; color: {W}; background: {GRN}; border-radius: 5px; padding: 2px 5px">{s}<svg aria-hidden="true" width="9" height="9" viewBox="0 0 24 24" fill="{W}"><path d="M12 2l3 7 7 .600-5.500 4.800 1.800 7.100L12 17.600 5.700 21.500l1.800-7.100L2 9.600 9 9z"/></svg></span>'
BTN = 'font: inherit; font-weight: 600; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-sizing: border-box; cursor: pointer; white-space: nowrap; text-decoration: none; flex: none; '
def btn(s, h=None, bg=P, c=W, b='none', z=13, ht=36, x='', i=''):
    st = f'{BTN}font-size: {z}px; height: {ht}px; padding: 0 14px; color: {c}; background: {bg}; border: {b}; {x}'
    k = (ic(i, int(z * 1.25), c, 2) if i else '') + f'<span>{s}</span>'
    return f'<a href="{h}.dc.html" style="{st}">{k}</a>' if h else f'<button type="button" style="{st}">{k}</button>'
def ghost(s, h=None, **k): return btn(s, h, bg=W, c=P, b=f'1px solid {P}', **k)
def big(s, h=None, **k):
    k.setdefault('x', 'flex: 1'); return btn(s, h, z=15, ht=48, **k)
def ib(n, label, h=None, c=INK, s=44, bg='transparent', z=21, r=10):
    st = f'width: {s}px; height: {s}px; border: none; border-radius: {r}px; background: {bg}; padding: 0; display: flex; align-items: center; justify-content: center; flex: none; cursor: pointer'
    return f'<a href="{h}.dc.html" aria-label="{label}" style="{st}">{ic(n, z, c, 2)}</a>' if h else f'<button type="button" aria-label="{label}" style="{st}">{ic(n, z, c, 2)}</button>'
def hdr(title, sub='', back='UserHome', right=''):
    return row(ib('back', 'Back', back), fx(t(title, 16, 700, INK, '', 'h1'), t(sub, 11.5, 400, SUB) if sub else '', g=0), right, g=2, x=f'height: 54px; padding: 0 6px 0 4px; background: {W}; border-bottom: 1px solid {LINE}; flex: none; box-sizing: border-box')
def scroll(*k, g=8, x=''): return f'<div class="scr" tabindex="0" aria-label="Page content" style="flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: {g}px; {x}">{"".join(k)}</div>'
def hs(*k, g=10, x=''): return f'<div class="scr" tabindex="0" aria-label="Scroll sideways" style="display: flex; gap: {g}px; overflow-x: auto; margin: 0 -16px; padding: 0 16px; {x}">{"".join(k)}</div>'
def foot(*k): return row(*k, g=12, x=f'background: {W}; border-top: 1px solid {LINE}; padding: 10px 16px 14px; flex: none; box-shadow: 0 -4px 14px rgba(16,36,42,.06)')
def tabs(on, items):
    o = ''
    for n, l, h in items:
        s = l == on; c = P if s else SUB
        o += f'<a href="{h + ".dc.html" if h else "#"}"{" aria-current=page".replace("page", chr(34) + "page" + chr(34)) if s else ""} style="flex: 1; text-decoration: none; display: flex; flex-direction: column; align-items: center; gap: 3px; height: 58px; box-sizing: border-box; padding-top: 8px; position: relative; color: {c}; font-size: 11px; font-weight: {700 if s else 500}">{ic(n, 21, c, 2.2 if s else 1.8)}<span>{l}</span>' + (f'<span style="position: absolute; bottom: 0; width: 32px; height: 3px; border-radius: 3px 3px 0 0; background: {P}"></span>' if s else '') + '</a>'
    return f'<nav aria-label="Main" style="display: flex; background: {W}; border-top: 1px solid {LINE}; flex: none">{o}</nav>'
UT = [('home', 'Home', 'UserHome'), ('cal', 'Bookings', 'Bookings'), ('folder', 'Locker', 'HealthLocker'), ('bell', 'Alerts', 'Alerts'), ('user', 'Account', 'Account')]
PTB = [('home', 'Home', 'PartnerHome'), ('doc', 'Orders', 'POrders'), ('rupee', 'Payouts', 'PWallet'), ('user', 'Account', 'PAccount')]
def chip(s, on=False, i=''): return f'<button type="button" aria-pressed="{"true" if on else "false"}" style="{BTN}font-size: 12.5px; height: 34px; padding: 0 11px; border-radius: 9px; border: 1px solid {P if on else "#C6D2DB"}; background: {PT if on else W}; color: {P if on else INK}">{ic(i, 14, P if on else INK, 2) if i else ""}<span>{s}</span></button>'
import mark as _mk
_LB = re.sub(r'(\d+\.\d)\d', r'\1', _mk.mark(13.6, 24, 24, '#FFFFFF', '#55B8B0', '#176B87'))
def logo(s=40): return f'<svg role="img" aria-label="Happy Health 24 logo" width="{s}" height="{s}" viewBox="0 0 48 48" style="flex: none; display: block"><rect width="48" height="48" rx="11" fill="#176B87"/>{_LB}</svg>'
def kv(k, v, w=500, c=INK): return row(t(k, 13, 400, SUB, 'flex: 1'), t(v, 13, w, c))
def rule(): return f'<div style="height: 1px; background: {LINE}; flex: none"></div>'
def otp(d, s=32): return row(*[f'<span style="width: {s}px; height: {int(s * 1.2)}px; border-radius: 8px; background: {PT}; border: 1px solid {PL}; display: flex; align-items: center; justify-content: center; font-size: {int(s * .58)}px; font-weight: 700; color: {PD}; box-sizing: border-box">{x}</span>' for x in d], g=5)
def steps(items, done):
    o = ''
    for i, (n, s) in enumerate(items):
        d = i < done; cur = i == done - 1
        dot = f'<span style="width: 16px; height: 16px; border-radius: 50%; background: {P if d else W}; border: 2px solid {P if d else "#B3C2CE"}; box-sizing: border-box; display: flex; align-items: center; justify-content: center; flex: none">{ic("check", 9, W, 4) if d else ""}</span>'
        ln = '' if i == len(items) - 1 else f'<span style="width: 2px; flex: 1; min-height: 14px; background: {P if i < done - 1 else "#D3DDE5"}"></span>'
        o += f'<div style="display: flex; gap: 10px"><div style="display: flex; flex-direction: column; align-items: center">{dot}{ln}</div><div style="flex: 1; padding-bottom: 10px; display: flex; gap: 8px">{t(n, 13, 600 if cur else 500, INK if d else SUB, "flex: 1; line-height: 16px")}{t(s, 11.5, 400, SUB, "line-height: 16px")}</div></div>'
    return f'<div>{o}</div>'
def mapsvg(h, route=None, a_=None, b_=None, label='Sample map', w=390, dy=0):
    blocks = ''.join(f'<rect x="{x}" y="{y}" width="{ww}" height="{hh}" rx="3"/>' for x, y, ww, hh in [(14, 18, 48, 30), (14, 56, 30, 24), (52, 60, 34, 20), (130, 20, 44, 40), (182, 24, 60, 26), (184, 58, 36, 22), (312, 112, 56, 30), (312, 150, 30, 34), (350, 152, 28, 30), (20, 150, 40, 34), (68, 148, 28, 40), (150, 166, 52, 28), (152, 202, 34, 22), (212, 170, 44, 50), (18, 262, 60, 26), (24, 296, 36, 30), (166, 276, 60, 30), (166, 314, 40, 26), (312, 262, 50, 40), (316, 310, 36, 28)])
    mk = ''
    if route: mk += f'<path d="{route}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="{route}" fill="none" stroke="{P}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    if a_: mk += f'<circle cx="{a_[0]}" cy="{a_[1]}" r="9" fill="{GRN}" stroke="#fff" stroke-width="3.500"/>'
    if b_: mk += f'<path d="M{b_[0]} {b_[1]}c-9-11-13-16-13-22a13 13 0 0 1 26 0c0 6-4 11-13 22z" fill="{RED}" stroke="#fff" stroke-width="2.500"/><circle cx="{b_[0]}" cy="{b_[1] - 22}" r="4.500" fill="#fff"/>'
    road = lambda d, wd: f'<path d="{d}" stroke-width="{wd}"/>'
    minor = road('M0 92H110M120 86H400M0 138H110M118 150H400M0 246H110M124 242H400M72 0V92M250 0V150M206 150V242M340 100V370M60 246V370M236 242V370M0 346H400', 8)
    major = road('M-10 200C90 196 150 214 260 232S380 236 400 232', 15) + road('M112 -10C108 90 118 180 120 250S134 330 130 380', 15) + road('M288 -10C292 80 290 170 290 380', 15)
    return f'<svg role="img" aria-label="{label}" width="{w}" height="{h}" viewBox="0 {dy} {w} {h}" preserveAspectRatio="xMidYMid slice" style="display: block; flex: none"><rect y="-20" width="{w}" height="460" fill="#EEF1EF"/><path d="M0 356h110v60H0zM300 18c30-12 70-8 100 0v70H300z" fill="#CFE8D2"/><path d="M0 100C30 96 60 108 106 104v26C70 128 30 134 0 130z" fill="#BFDDEE"/><g fill="#DFE4E2">{blocks}</g><g fill="none" stroke="#D3DAD9" stroke-linecap="round"><g transform="translate(0 1)">{minor.replace(chr(34) + "8" + chr(34), chr(34) + "10" + chr(34))}{major.replace(chr(34) + "15" + chr(34), chr(34) + "18" + chr(34))}</g></g><g fill="none" stroke="#fff" stroke-linecap="round">{minor}</g><g fill="none" stroke="#FFF6D6" stroke-linecap="round">{major}</g><g font-size="9.500" fill="#5A6A79" font-weight="500"><text x="14" y="203">Main Road</text><text x="318" y="60">City Park</text></g>{mk}</svg>'

FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;family=Noto+Sans+Devanagari:wght@400;600;700&amp;family=Noto+Sans+Gujarati:wght@400;600;700&amp;display=swap">'
DATA = {}
def write(name, title, body, w=390, h=844, bg=BG, js='return {};', state='', fluid=False, css=''):
    size = f'min-height: {h}px' if fluid else f'width: {w}px; height: {h}px; overflow: hidden; position: relative'
    s = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONT}
<style>
body{{margin:0}}
a{{color:{P}}}a:hover{{color:{PD}}}
.scr{{scrollbar-width:none}}.scr::-webkit-scrollbar{{display:none}}.scr>*{{flex-shrink:0}}
@keyframes slidein{{from{{transform:translateX(22px);opacity:.35}}to{{transform:none;opacity:1}}}}
.in{{animation:slidein .24s cubic-bezier(.2,.8,.2,1)}}
@media (prefers-reduced-motion: reduce){{.in{{animation:none}}}}
{css}
</style>
</helmet>
<div class="{'' if fluid else 'in'}" style="{size}; box-sizing: border-box; display: flex; flex-direction: column; background: {bg}; color: {INK}; font-family: Inter, 'Noto Sans Devanagari', 'Noto Sans Gujarati', 'Noto Sans', system-ui, sans-serif; -webkit-font-smoothing: antialiased">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
{state}
renderVals() {{
{js}
}}
}}
</script>
</body>
</html>
'''
    live = re.sub(r'@((?:ic|ph|td)-[\w-]+)@', lambda m: '/_blob/' + URL[m[1]], s)
    open(f'{ROOT}/project/{name}.dc.html', 'w', encoding='utf-8', newline='\n').write(live)
    p = re.sub(r'@((?:ic|ph|td)-[\w-]+)@', lambda m: f'../up/{m[1]}.' + ('png' if m[1][:2] != 'ph' else 'jpg'), s)
    p = re.sub(r'<script.*?</script>', '', p, flags=re.S).replace('<helmet>', '').replace('</helmet>', '')
    d = DATA.get(name)
    if d:
        def rep(m):
            o = ''
            for it in d[m[1]]:
                q = m[2]
                for k, v in it.items(): q = q.replace('{{ m.%s }}' % k, str(v))
                o += q
            return o
        p = re.sub(r'<sc-for list="{{ (\w+) }}"[^>]*>(.*?)</sc-for>', rep, p, flags=re.S)
        for k, v in d.items():
            if isinstance(v, str): p = p.replace('{{ %s }}' % k, v)
    p = p.replace('.in{animation:slidein .24s cubic-bezier(.2,.8,.2,1)}', '')  # STILL preview
    open(f'{ROOT}/prev/{name}.html', 'w', encoding='utf-8').write(p)
