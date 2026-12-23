def sub(f,*prs):
    s=open(f,encoding='utf-8').read()
    for a,b,*n in prs:
        assert s.count(a)==(n[0] if n else 1),(a,s.count(a)); s=s.replace(a,b)
    open(f,'w',encoding='utf-8').write(s)
SH="border-radius: 16px 16px 0 0; margin-top: -16px; position: relative"
sub('kit.py',('<text x="150" y="216" transform="rotate(8 150 216)">Main Road</text>','<text x="14" y="203">Main Road</text>'),
 ("'.split()\nassert","'.split()\nA2.append('ph-ramesh'); I2.append('RAMESHID')\nassert"))
sub('user2.py',(f", x='{SH}')","",2),("tr += scroll(sec(",f"tr += scroll(x='{SH}', *[sec("),("al += scroll(sec(",f"al += scroll(x='{SH}', *[sec("),
 ("t('2nd floor. Call on arrival', 12, 400, SUB)))))","t('2nd floor. Call on arrival', 12, 400, SUB))))])"),
 ("x='padding-bottom: 14px'))","x='padding-bottom: 14px')])"),
 ('4 items, ₹612 paid by UPI','4 items, ₹612 cash on delivery'),
 ("ph('imran', 48, 48, 24, 'RAMESH PARMAR')","ph('ramesh', 48, 48, 24, 'RAMESH PARMAR')"),
 ("row(star('4.8'), t('620 trips', 12, 400, SUB), g=6)), f'<span style=\"border: 1.5px solid {INK}; border-radius: 6px; padding: 4px 7px; font-size: 12.5px; font-weight: 700; white-space: nowrap\">GJ-06-AB-1234</span>',","row(f'<span style=\"border: 1.5px solid {INK}; border-radius: 5px; padding: 2px 6px; font-size: 12px; font-weight: 700; white-space: nowrap\">GJ-06-AB-1234</span>', star('4.8'), t('620 trips', 12, 400, SUB), g=7), g=4),"))
sub('work.py',(f", x='{SH}')",""),("rd += scroll(sec(",f"rd += scroll(x='{SH}', *[sec("),("t('Cash in hand ₹2,340', 12.5, 600))))","t('Cash in hand ₹2,340', 12.5, 600)))])"),("ad, 1360, 800,","ad, 1360, 844,"))
