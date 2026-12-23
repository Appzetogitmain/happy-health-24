from kit import *
# ===== HOME
wt = lambda s, z=13, w=400, x='': t(s, z, w, W, x)
top = col(
 row(ic('pin', 20, W, 2), fx(row(wt('Home', 14, 700), ic('down', 14, W, 2.4), g=3), t('12 SHANTI NAGAR, KARELIBAUG, VADODARA', 11, 400, '#D7EAF1', 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis'), g=0),
  a('SosCountdown', '<span style="font-size: 12px; font-weight: 800; letter-spacing: .3px">SOS</span>', x=f'background: {RED}; color: {W}; border-radius: 8px; height: 34px; padding: 0 12px; display: flex; align-items: center; border: 1px solid #E98A8A'),
  ph('man', 34, 34, 17, 'Your profile'), g=8),
 a('Search', ic('search', 18, SUB, 2), t('Search doctors, medicines, lab tests', 13.5, 400, SUB, 'flex: 1'), ic('mic', 18, P, 2), x='display: flex; align-items: center; gap: 10px; ' + f'background: {W}; border-radius: 10px; height: 44px; padding: 0 12px'), g=10, x=f'background: {PD}; padding: 12px 16px 14px; flex: none')
def svc(i, n, h, b=''):
    return a(h, f'<span style="position: relative; display: block">{tile(i, 58, 72)}' + (f'<span style="position: absolute; top: -6px; right: -4px; font-size: 9.5px; font-weight: 700; background: {GRN}; color: {W}; padding: 2px 5px; border-radius: 5px">{b}</span>' if b else '') + '</span>', f'<span style="display: block; font-size: 12px; font-weight: 600; text-align: center; line-height: 1.25; margin-top: 6px">{n}</span>')
def con(i, n): return a('DoctorList', tile(i, 52), t(n, 11.5, 500, INK, 'text-align: center; margin-top: 5px'))
def dmini(p, n, s, f, when): return a('DoctorProfile', ph(p, '100%', 92, 10, n), t(n, 12.5, 700, INK, 'margin-top: 7px'), t(s, 11.5, 400, SUB), row(star('4.8'), t(when, 11, 600, GRN), g=5, x='margin-top: 5px'), t('₹' + f, 13, 700, INK, 'margin-top: 5px'), x=f'width: 132px; flex: none; border: 1px solid {LINE}; border-radius: 12px; padding: 8px; box-sizing: border-box; background: {W}')
home = top + scroll(
 sec(grid(4, svc('stethoscope', 'Doctors', 'Specialties'), svc('pill', 'Medicines', 'Medicines', '-18%'), svc('test_tube', 'Lab tests', 'LabHome'), svc('ambulance', 'Ambulance', 'AmbulanceBook'), svc('video_camera', 'Video consult', 'DoctorList'), svc('house', 'Home visit', 'DoctorList'), svc('file_folder', 'Health Locker', 'HealthLocker'), svc('headphone', 'Help me book', 'HelpMeBook'), g=12, x='row-gap: 14px')),
 sec(row(ph('priya', 44, 44, 10, 'DR. MEERA SHAH'), fx(t('DR. MEERA SHAH', 13, 700), t('Video consult, today 5:30 pm', 12, 400, SUB)), tag('In 2 h 48 m', AMB, AT), btn('Join', 'WaitingRoom', i='video', ht=36)), x='padding: 11px 16px'),
 sec(hs(
  f'<div style="width: 310px; flex: none; background: {PD}; border-radius: 14px; display: flex; overflow: hidden; height: 124px">' + col(wt('Full body check-up', 16, 700), t('62 tests, sample from home', 12, 400, '#D7EAF1'), row(wt('₹1,499', 17, 800), t('<s>₹2,999</s>', 12, 400, '#D7EAF1'), g=6, x='margin-top: 3px'), btn('Book now', 'LabHome', bg=W, c=PD, ht=32, z=12.5, x='align-self: flex-start; margin-top: 5px'), g=1, x='padding: 12px 0 12px 14px; flex: 1') + ph('lab', 112, 124, 0) + '</div>',
  f'<div style="width: 310px; flex: none; background: #F2B65D; border-radius: 14px; display: flex; overflow: hidden; height: 124px">' + col(t('Free heart health camp', 16, 700), t('Sun 20 Dec, 9 am, Karelibaug', 12, 400, '#5B4A22'), t('BP, sugar and ECG check', 12, 400, '#5B4A22'), btn('I will join', 'CampDetail', ht=32, z=12.5, bg=INK, x='align-self: flex-start; margin-top: 6px'), g=1, x='padding: 12px 0 12px 14px; flex: 1') + ph('couple', 112, 124, 0) + '</div>')),
 sec(head('Find a doctor for', 'All services', 'AllServices'), grid(4, con('anatomical_heart', 'Heart'), con('tooth', 'Dental'), con('lotion_bottle', 'Skin'), con('bone', 'Bones'), con('eye', 'Eyes'), con('teddy_bear', 'Child care'), con('lungs', 'Chest'), con('brain', 'Brain'), g=6, x='row-gap: 12px')),
 sec(head('Available today near you', 'See all', 'DoctorList'), hs(dmini('priya', 'DR. MEERA SHAH', 'Cardiologist', '600', '5:30 pm'), dmini('arjun', 'DR. ARJUN NAIR', 'Dentist', '400', '4:15 pm'), dmini('rohan', 'DR. ROHAN MEHTA', 'Physician', '500', '6:00 pm'))),
 sec(row(i3('pill', 44), fx(t('Telma 40 ends in 3 days', 13, 700), t('Reorder 30 tablets from SHREE MEDICAL', 12, 400, SUB)), ghost('Reorder', 'Refills', ht=34))),
 f'<div style="padding: 4px 16px 16px">' + row(ic('phone', 16, RED, 2), t('Government emergency', 12.5, 500, INK, 'flex: 1'), t('Ambulance 108', 12.5, 700, RED), t('Police 112', 12.5, 700, RED), x=f'background: {RT}; border-radius: 10px; padding: 11px 12px') + '</div>') + tabs('Home', UT)
write('UserHome', 'Home', home)

# ===== DOCTOR LIST
def dcard(p, n, s, e, r, rv, loc, when, vis, vid, href='DoctorProfile'):
    return sec(a(href, row(ph(p, 72, 84, 10, n), fx(row(t(n, 14, 700, INK, 'flex: 1'), star(r), g=6), t(s, 12.5, 400, SUB), t(e, 12.5, 400, SUB), t(loc, 12.5, 400, SUB), g=2), g=12, x='align-items: flex-start')),
     row(ic('clock', 14, GRN, 2.2), t(when, 12, 600, GRN, 'flex: 1'), t(rv, 12, 400, SUB), g=5),
     row(ghost(f'Clinic visit ₹{vis}', href, x='flex: 1', ht=38), btn(f'Video ₹{vid}', href, x='flex: 1', ht=38, i='video'), g=8), g=10, x='padding: 12px 16px')
dl = hdr('Cardiologist', 'Karelibaug, Vadodara', 'UserHome', ib('search', 'Search', 'Search')) + row(chip('Filters', i='filter'), chip('Available today', True), chip('Video'), chip('Under ₹500'), chip('Female doctor'), g=7, x=f'background: {W}; padding: 9px 16px; border-bottom: 1px solid {LINE}; overflow: hidden; flex: none') + scroll(
 row(t('24 doctors available today', 12.5, 600, SUB, 'flex: 1'), t('Sort: Nearest', 12.5, 600, P), x='padding: 10px 16px 2px'),
 dcard('priya', 'DR. MEERA SHAH', 'Cardiologist, MD, DM', '14 years experience', '4.8', '212 reviews', 'HEARTCARE CLINIC, 2.1 km', 'Next slot today, 3:30 pm', '700', '600'),
 dcard('arjun', 'DR. KABIR SETHI', 'Interventional cardiologist, DM', '9 years experience', '4.7', '148 reviews', 'CITY HOSPITAL, 2.6 km', 'Next slot today, 4:15 pm', '800', '650'),
 dcard('kavya', 'DR. NISHA PATEL', 'Cardiologist, MD', '11 years experience', '4.6', '96 reviews', 'PATEL HEART CLINIC, 3.4 km', 'Next slot today, 6:00 pm', '600', '500'),
 dcard('rohan', 'DR. ROHAN MEHTA', 'Heart and BP specialist, MD', '18 years experience', '4.9', '331 reviews', 'MEHTA CLINIC, 4.0 km', 'Next slot tomorrow, 10:00 am', '900', '750'))
write('DoctorList', 'Doctor list', dl)

# ===== DOCTOR PROFILE (interactive)
SB = 'font: inherit; padding: 0; cursor: pointer; border: 1px solid {{ m.bd }}; background: {{ m.bg }}; color: {{ m.fg }}; transition: background .15s, color .15s; '
def loop(l, st, inner, n): return f'<sc-for list="{{{{ {l} }}}}" as="m" hint-placeholder-count="{n}"><button type="button" aria-pressed="{{{{ m.on }}}}" onClick="{{{{ m.pick }}}}" style="{SB}{st}">{inner}</button></sc-for>'
modes = loop('modes', 'flex: 1; height: 54px; border-radius: 10px; font-size: 12.5px; font-weight: 600', '<span style="display: block">{{ m.n }}</span><span style="display: block; font-size: 12px; font-weight: 400; margin-top: 2px">₹{{ m.fee }}</span>', 5)
days = loop('days', 'width: 66px; flex: none; height: 58px; border-radius: 10px; font-size: 12px; font-weight: 600', '<span style="display: block">{{ m.n }}</span><span style="display: block; font-size: 11px; font-weight: 400; margin-top: 3px">{{ m.d }}</span>', 6)
sl = lambda l: f'<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px">' + loop(l, 'height: 38px; border-radius: 9px; font-size: 12.5px; font-weight: 600', '{{ m.n }}', 4) + '</div>'
stat = lambda v, l: col(t(v, 14, 700), t(l, 11, 400, SUB), g=1, x='flex: 1; align-items: center')
dp = hdr('Doctor profile', '', 'DoctorList', ib('share', 'Share')) + scroll(
 sec(row(ph('priya', 84, 98, 12, 'DR. MEERA SHAH'), fx(t('DR. MEERA SHAH', 16, 700, INK, '', 'h2'), t('Cardiologist, MBBS, MD, DM', 12.5, 400, SUB), t('HEARTCARE CLINIC, KARELIBAUG', 12, 400, SUB), row(ic('shield', 15, GRN, 2), t('Registration verified', 12, 600, GRN), g=4, x='margin-top: 3px'), t('Speaks Hindi, Gujarati, English', 12, 400, SUB), g=3), g=12, x='align-items: flex-start'),
  row(stat('14 yrs', 'Experience'), stat('4.8', '212 reviews'), stat('3,400+', 'Patients'), stat('2.1 km', 'Away'), g=0, x=f'background: {BG}; border-radius: 10px; padding: 9px 4px')),
 sec(head('Consultation type'), row(modes, g=6)),
 sec(head('{{ slotTitle }}'), hs(days, g=8), t('{{ bandA }}', 12, 600, SUB), sl('slotsA'), t('{{ bandB }}', 12, 600, SUB), sl('slotsB')),
 sec(head('Patient reviews', 'All 212'), row(ph('woman', 32, 32, 16), fx(row(t('Sushila P.', 12.5, 600, INK, 'flex: 1'), star('5.0')), t('Explained my ECG clearly and did not rush. Medicines were easy to follow.', 12.5, 400, SUB), g=3), x='align-items: flex-start'))) + foot(fx(t('₹{{ fee }}', 17, 800), t('{{ summary }}', 11.5, 400, SUB), g=0), big('Continue', 'Checkout', x='width: 168px'))
js = f'''const s=this.state;
const look=(on)=>on?{{on:true,bd:'{P}',bg:'{P}',fg:'#FFFFFF'}}:{{on:false,bd:'#C6D2DB',bg:'#FFFFFF',fg:'{INK}'}};
const M=[['Clinic',700],['Home',1500],['Video',600],['Audio',500],['Chat',400]];
const D=[['Today','18 Dec'],['Sat','19 Dec'],['Mon','21 Dec'],['Tue','22 Dec'],['Wed','23 Dec'],['Thu','24 Dec']];
const home=s.mode===1;
const A=home?['9 - 11 am','12 - 2 pm']:['3:30 pm','3:45 pm','4:15 pm','4:45 pm'];
const B=home?['4 - 6 pm','6 - 8 pm']:['5:30 pm','5:45 pm','6:15 pm','6:30 pm'];
const all=A.concat(B);const pick=Math.min(s.slot,all.length-1);
const mk=(L,o)=>L.map((n,i)=>({{n,...look(i+o===pick),pick:()=>this.setState({{slot:i+o}})}}));
return {{
modes:M.map((m,i)=>({{n:m[0],fee:m[1],...look(i===s.mode),pick:()=>this.setState({{mode:i,slot:i===1?0:4}})}})),
days:D.map((d,i)=>({{n:d[0],d:d[1],...look(i===s.day),pick:()=>this.setState({{day:i}})}})),
slotsA:mk(A,0),slotsB:mk(B,A.length),
slotTitle:home?'Choose a 2-hour window':'Choose a time',bandA:home?'Morning':'Afternoon',bandB:'Evening',
fee:M[s.mode][1],summary:M[s.mode][0]+', '+D[s.day][0]+', '+all[pick]}};'''
on = dict(on='true', bd=P, bg=P, fg=W, pick=''); off = dict(on='false', bd='#C6D2DB', bg=W, fg=INK, pick='')
mk = lambda xs, k, sel: [dict(zip(k, v if isinstance(v, tuple) else (v,)), **(on if i == sel else off)) for i, v in enumerate(xs)]
DATA['DoctorProfile'] = dict(modes=mk([('Clinic', 700), ('Home', 1500), ('Video', 600), ('Audio', 500), ('Chat', 400)], ['n', 'fee'], 2), days=mk([('Today', '18 Dec'), ('Sat', '19 Dec'), ('Mon', '21 Dec'), ('Tue', '22 Dec'), ('Wed', '23 Dec'), ('Thu', '24 Dec')], ['n', 'd'], 0), slotsA=mk(['3:30 pm', '3:45 pm', '4:15 pm', '4:45 pm'], ['n'], 9), slotsB=mk(['5:30 pm', '5:45 pm', '6:15 pm', '6:30 pm'], ['n'], 0), slotTitle='Choose a time', bandA='Afternoon', bandB='Evening', fee='600', summary='Video, Today, 5:30 pm')
write('DoctorProfile', 'Doctor profile and slots', dp, js=js, state='state={mode:2,day:0,slot:4};')

# ===== CHECKOUT
def who(p, n, s, sel=False): return f'<button type="button" aria-pressed="{"true" if sel else "false"}" style="font: inherit; width: 76px; flex: none; background: {PT if sel else W}; border: 1px solid {P if sel else LINE}; border-radius: 12px; padding: 8px 4px; display: flex; flex-direction: column; align-items: center; gap: 4px; color: {INK}">' + (ph(p, 36, 36, 18) if p else f'<span style="width: 36px; height: 36px; border-radius: 18px; background: {BG}; display: flex; align-items: center; justify-content: center">{ic("plus", 18, P, 2)}</span>') + f'<span style="font-size: 12px; font-weight: 600">{n}</span><span style="font-size: 11px; color: {SUB}">{s}</span></button>'
def pay(n, s, i, sel=False): return f'<label style="display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid {LINE}">{i}' + fx(t(n, 13, 600), t(s, 11.5, 400, SUB) if s else '', g=0) + f'<input type="radio" name="pay"{" checked" if sel else ""} aria-label="{n}" style="width: 18px; height: 18px; accent-color: {P}; margin: 0"></label>'
bx = lambda n: f'<span style="width: 34px; height: 34px; border-radius: 9px; background: {PT}; display: flex; align-items: center; justify-content: center; flex: none">{ic(n, 18, P, 2)}</span>'
ck = hdr('Review and pay', '', 'DoctorProfile') + scroll(
 sec(row(ph('priya', 52, 60, 10, 'DR. MEERA SHAH'), fx(t('DR. MEERA SHAH', 14, 700), t('Cardiologist', 12, 400, SUB), row(ic('video', 14, P, 2), t('Video, today 18 Dec, 5:30 pm', 12.5, 600), g=5)), a('DoctorProfile', t('Change', 12.5, 600, P), x='padding: 10px 0'), x='align-items: center')),
 sec(head('Patient'), hs(who('man', 'Myself', '64, male', True), who('woman', 'Sushila', 'Wife, 61'), who('imran', 'Neel', 'Son, 32'), who('', 'Other', 'Add new'), g=8)),
 sec(head('Share with the doctor', 'Add from locker', 'HealthLocker'), row(bx('doc'), fx(t('ECG report, 12 Dec', 13, 600), t('PDF, shared until the visit ends', 11.5, 400, SUB), g=0), ib('x', 'Remove ECG report', s=36, z=16, c=SUB)), t('Chest feels heavy while climbing stairs since last week.', 12.5, 400, INK, f'background: {BG}; border-radius: 9px; padding: 9px 11px')),
 sec(head('Bill details'), kv('Consultation fee', '₹600.00'), kv('Platform fee', '₹25.00'), kv('GST on platform fee', '₹4.50'), rule(), row(t('To pay', 14, 700, INK, 'flex: 1'), t('₹629.50', 14, 700)), row(ic('shield', 15, GRN, 2), t('Full refund if you cancel 2 hours before', 12, 500, GRN), g=5), g=7),
 sec(head('Pay with'), col(pay('UPI', 'Any UPI app', bx('rupee'), True), pay('Credit or debit card', 'Indian and international', bx('doc')), pay('Net banking', '', bx('home')), g=0), g=4)) + foot(fx(t('₹629.50', 17, 800), t('UPI', 11.5, 400, SUB), g=0), big('Pay and book', 'Confirmed', x='width: 178px'))
write('Checkout', 'Review and pay', ck)

# ===== CONFIRMED
act = lambda i, n: col(bx(i), t(n, 11.5, 600, INK, 'text-align: center'), g=5, x='flex: 1; align-items: center')
cf = col(f'<span style="width: 56px; height: 56px; border-radius: 28px; background: {W}; display: flex; align-items: center; justify-content: center">{ic("check", 30, GRN, 3.2)}</span>', t('Booking confirmed', 20, 700, W, 'margin-top: 8px', 'h1'), t('Paid ₹629.50. Booking ID HH-20418', 13, 400, '#E3F4EA'), g=2, x=f'background: {GRN}; align-items: center; padding: 34px 16px 22px; flex: none') + scroll(
 sec(row(ph('priya', 52, 60, 10, 'DR. MEERA SHAH'), fx(t('DR. MEERA SHAH', 14, 700), t('Video consult, 15 minutes', 12.5, 400, SUB), t('Today 18 Dec, 5:30 pm', 13, 600)), tag('In 2 h 48 m', AMB, AT)), rule(), row(act('cal', 'Add to calendar'), act('doc', 'Invoice'), act('cal', 'Reschedule'), act('chat', 'Help'), g=4)),
 sec(head('What happens next'), steps([('Payment received', '2:42 pm'), ('Reminder on WhatsApp', '4:30 pm'), ('Join the call from Home or Bookings', '5:25 pm'), ('Prescription saved in your Health Locker', 'After the call')], 1)),
 sec(row(i3('pill', 46), fx(t('Need medicines after the visit?', 13, 700), t('Send the prescription to nearby shops and compare prices', 12, 400, SUB)), ic('next', 18, SUB, 2))),
 sec(row(i3('shield', 40), t('Your reports are visible only to DR. MEERA SHAH, and only until the visit ends.', 12.5, 400, SUB, 'flex: 1')))) + foot(ghost('Go home', 'UserHome', ht=48, z=15, x='flex: 1'), big('View booking', 'BookingDetail'))
write('Confirmed', 'Booking confirmed', cf)
