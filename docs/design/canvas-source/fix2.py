def sub(f,*prs):
    s=open(f,encoding='utf-8').read()
    for a,b in prs:
        assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
    open(f,'w',encoding='utf-8').write(s)
sub('user2.py',("for i in range(4)], g=4),\n","for i in range(4)], g=4)),\n"),("i='share', ht=36)),\n","i='share', ht=36))),\n"))
sub('work.py',("tag('0.8 km, 4 min', INK, BG), g=6),\n","tag('0.8 km, 4 min', INK, BG), g=6)),\n"))
sub('kit.py',('RAMESHID','df2a8b1b949878072ffc1cd96cc79543'))
