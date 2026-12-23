def sub(f,*prs):
    s=open(f,encoding='utf-8').read()
    for a,b in prs:
        assert s.count(a)==1,(f,a,s.count(a)); s=s.replace(a,b)
    open(f,'w',encoding='utf-8').write(s)
names='ambulance babybottle bandage bone brain clipboard cream doctors drop eye heart helpdesk homevisit inhaler lab locker medicines monitor package shield syringe thermometer tooth video xray'
ids='3cb6594416c77f38b68142966de75ac1 dd976db3cf746fab539d2839ac53d77c a95f8b16b890e01ea2fbef439d52504e 48d52493550d0b6acd8369954c9d0adf 4878203d8911ed8a3b09a5326bf187c4 983d06c9cec7fad757d77f41f80bf617 be6224868748b93680755e1bab57340b 64d8170e53c8925fc03f462bb5e24735 95bb4ab0a5c3f965d5ac26cfcacb89a3 82275c7e3e3e26d106f78dd22532d5ee f0416191ccfaedf967757ae140847def 49808515ff997fd4f7394bb8c4169732 58b3e8177d3e2a69015b3ddecdf6a613 e8ea70edc607eff80b5fa5c3a7b6efe7 7793e5767cc687664463845d94ca2006 63b67e907bd3d5a9754abfb0211163c1 363eb39d012faf0045c64e181c9edb15 78cb6226d3e6200c25c056ba1ba38915 f6c99d260426b02922abaa4558daf6fd 09ca60aaee0cf2f65ecb31a321f10bf9 2dbd46566cabb398d444fa575296dce1 72df56b67ed5d5962aef68e6b4e18667 865404a7c37604e02bc4b8ef2fe63162 28ebfbbb8ad40505c2a87ac1a20e0cd4 7a261e91855c50c092e2f80d3fc22c56'
assert len(names.split())==len(ids.split())==25
s=open('kit.py',encoding='utf-8').read()
s=s.replace("URL = dict(zip(A1 + A2, I1 + I2))",f"URL = dict(zip(A1 + A2, I1 + I2))\nURL.update(zip(['td-' + x for x in '{names}'.split()], '{ids}'.split()))\nTD = dict(stethoscope='doctors', pill='medicines', test_tube='lab', video_camera='video', house='homevisit', file_folder='locker', headphone='helpdesk', anatomical_heart='heart', lotion_bottle='cream', teddy_bear='babybottle', lungs='inhaler', adhesive_bandage='bandage', drop_of_blood='drop', dna='drop', memo='clipboard', hospital='monitor', microscope='lab', receipt='package', locked='locker'); TD['x-ray'] = 'xray'")
s=s.replace("src=\"@ic-{n}@\"","src=\"@td-{TD.get(n, n)}@\"").replace("@((?:ic|ph)-","@((?:ic|ph|td)-").replace("m[1].startswith('ic')","m[1][:2] != 'ph'")
open('kit.py','w',encoding='utf-8').write(s)
sub('user1.py',
 ("height: 66px; border-radius: 14px; background: {PT}\">{i3(i, 44)}","height: 64px\">{i3(i, 64)}"),
 ("top: -6px; right: -2px;","top: -4px; right: 0;"),
 ("<span style=\"width: 52px; height: 52px; border-radius: 50%; background: {BG}; display: flex; align-items: center; justify-content: center; margin: 0 auto\">{i3(i, 32)}</span>","<span style=\"display: flex; justify-content: center\">{i3(i, 52)}</span>"),
 ("i3('pill', 36)","i3('pill', 44)"),("i3('pill', 40)","i3('pill', 46)"),("i3('shield', 34)","i3('shield', 40)"))
sub('user2.py',
 ("<span style=\"height: 58px; border-radius: 12px; background: {BG}; display: flex; align-items: center; justify-content: center\">{i3(i, 36)}</span>","<span style=\"display: flex; justify-content: center\">{i3(i, 54)}</span>"),
 ("i3('memo', 46)","i3('memo', 66)"),("i3('coin', 36)","i3('pill', 44)"),
 ('{i3("motor_scooter", 34)}','<span style="width: 34px; height: 34px; border-radius: 17px; background: {P}; display: flex; align-items: center; justify-content: center">{ic("bike", 21, W, 2)}</span>'),
 ("i3('receipt', 34)","i3('receipt', 42)"),("i3('house', 34), fx","i3('house', 42), fx"),
 ("col(i3(i, 30), t(n, 11.5","col(i3(i, 44), t(n, 11.5"),("row(i3(i, 34, 'margin-right: auto')","row(i3(i, 46, 'margin-right: auto')"),
 ("i3('ambulance', 44, 'margin: 0 9px')","i3('ambulance', 58, 'margin: -7px 2px')"),("i3('hospital', 42, 'margin: 0 10px')","i3('hospital', 48, 'margin: -3px 7px')"),
 ("def fol(i, n, c): return card(row(i3(i, 34)","def fol(i, n, c): return card(row(i3(i, 46)"),
 ("<span style=\"width: 40px; height: 40px; border-radius: 10px; background: {BG}; display: flex; align-items: center; justify-content: center; flex: none\">{i3(i, 25)}</span>","{i3(i, 42)}"),
 ("rec('hospital', 'Discharge","rec('memo', 'Discharge"),("rec('memo', 'Prescription'","rec('pill', 'Prescription'"),("i3('syringe', 36)","i3('syringe', 44)"),
 ("sq = lambda i: f'<span style=\"width: 44px; height: 44px; border-radius: 10px; background: {PT}; display: flex; align-items: center; justify-content: center; flex: none\">{i3(i, 29)}</span>'","sq = lambda i: i3(i, 48)"),("i3('headphone', 34)","i3('headphone', 44)"),
 ("fol('memo', 'Prescriptions'","fol('pill', 'Prescriptions'"),('{i3("ambulance", 36)}','{i3("ambulance", 42)}'))
sub('work.py',
 ("<span style=\"height: 54px; border-radius: 12px; background: {BG}; display: flex; align-items: center; justify-content: center\">{i3(i, 32)}</span>","<span style=\"display: flex; justify-content: center\">{i3(i, 52)}</span>"),
 ("tool('package', 'Stock'), tool('motor_scooter', 'Riders'), tool('receipt', 'Invoices'), tool('clipboard', 'Licences')","tool('pill', 'Stock'), tool('package', 'Deliveries'), tool('clipboard', 'Invoices'), tool('shield', 'Licences')"),
 ("i3('coin', 36)","f'<span style=\"width: 38px; height: 38px; border-radius: 10px; background: {GT}; display: flex; align-items: center; justify-content: center; flex: none\">{ic(\"rupee\", 20, GRN, 2.2)}</span>'"),
 ("{i3(i, 36)}' + fx(t(v, 21","<span style=\"width: 40px; height: 40px; border-radius: 10px; background: {PT}; display: flex; align-items: center; justify-content: center; flex: none\">{ic(i, 20, P, 2)}</span>' + fx(t(v, 21"),
 ('kp("clipboard"','kp("doc"'),('kp("memo"','kp("swap"'),('kp("calendar"','kp("cal"'),('kp("locked"','kp("info"'),
 ("<span style=\"width: 60px; height: 60px; border-radius: 14px; background: {PT}; display: flex; align-items: center; justify-content: center\">{i3(i, 40)}</span>","{i3(i, 72)}"),
 ("H('3D service icons')","H('3D service images, made for this app')"),("'Colour comes from 3D icons and real photos'","'3D images sit directly on white, with no box'"))
