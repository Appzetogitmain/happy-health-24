import json,glob,os,re
import user1,user2,work,ua,ub,pa,ri,aw
from kit import ROOT
import kit2
T=dict(kit2.NEW); T.update({n:t for n,t,h in aw.AD}); T.update({n:t for n,t,h in aw.WB})
T.update(Main='Design system',UserHome='Home',DoctorList='Doctors',DoctorProfile='Profile and slots',Checkout='Review and pay',Confirmed='Confirmed',Medicines='Medicines',PharmacyQuotes='Compare prices',OrderTracking='Track order',LabHome='Lab tests',AmbulanceBook='Book ambulance',AmbulanceLive='Ambulance on the way',SosCountdown='SOS countdown',HealthLocker='Health Locker',Bookings='My bookings',PartnerHome='Pharmacy home',PartnerQuote='Send price',RiderDelivery='Delivery')
G={'user':[('Sign in and setup','Splash SplashDark Language Intro Login Otp Consent ProfileSetup Permissions QuickUnlock'),
('Home and search','UserHome AllServices Search AddressPicker CampDetail CampPass HelpMeBook ConciergeCart HomeSimple'),
('Book a doctor','Specialties DoctorList DoctorProfile Checkout Confirmed BookingDetail WaitingRoom VideoCall AudioCall ChatConsult ClinicCheckin HomeVisitTracking Prescription RateVisit'),
('Medicines','Medicines PharmacyList PharmacyProfile UploadRx PharmacyQuotes Generics Cart OrderTracking Refills'),
('Lab tests','LabHome TestDetail LabChoose LabCheckout LabTracking LabReport'),
('Ambulance','AmbulanceBook FindingVehicle AmbulanceLive VehiclePapers TripReceipt AirAmbulance'),
('Family and SOS','FamilyCluster AddMember AcceptInvite SosCountdown SosActive SosIncoming'),
('Health Locker','LockerUnlock HealthLocker AddRecord ShareRecord ShareHistory Vaccination'),
('Bookings and account','Bookings Invoice Reschedule CancelBooking RaiseIssue IssueStatus Alerts Account Addresses Preferences Refunds HelpSupport Legal DeleteAccount')],
'partner':[('Join as a partner','PLogin PCategory PBusiness PPhotos PLicences PBank PStatus'),('Pharmacy','PartnerHome POrders PartnerQuote PackOrder AssignRider Handover PTimings'),('Doctor','DocHome DocModes DocSchedule DocPatient DocCall DocRx'),('Laboratory','LabPHome LabCatalog EditTest AssignPhleb SampleIn UploadReport'),('Ambulance operator','AmbHome FleetMap Vehicles AddVehicle LinkDriver RateCard TripHistory'),('For all partners','PWallet PStaff PExpiry PDispute PReviews PAccount')],
'rider':[('Start work','RLogin RLink RDocs RStatus RVehicle RHome'),('Deliveries','RIncoming RJobs RPickup RiderDelivery RDone ROffline'),('Lab and doctor visits','RLabVisit RLabCollect RLabDrop RDocVisit'),('Ambulance driver','RAmbAlert RAmbPickup RAmbDrop RTripDone'),('Cash and account','RCash RSettle REarnings RAccount')],
'admin':[('Daily work','ALogin ADashboard AdminVerification ABookings ABooking ALive'),('Care desk and disputes','ACare ASafety ASupport ADisputes'),('People','APartners APartner ARiders AUsers'),('Money','ASettlements ARefunds ACash AFees'),('Catalogue and content','ACategories AQuick AAreas ABanners ACamps ALanguages AMessages ALegal'),('Reports and settings','AReports ASettings AStaff AAudit')],
'web':[('Patient portal and login','WLogin WHome WDoctor WPay'),('Partner and rider portals','WPartner WStaff WRider')]}
H={n:h for n,t,h in aw.AD+aw.WB}; B={};N={}
seen=[]
for pg,gs in G.items():
    wide=pg in('admin','web'); w=1360 if pg=='admin' else (1280 if pg=='web' else 390); per=4 if wide else 9; step=w+80
    y=0
    if pg=='user':
        B['Main.dc.html']=dict(x=0,y=0,w=1280,h=660,title='Design system',page='user'); seen.append('Main')
        N['n1']=dict(x=1360,y=0,w=360,page='user',fill='teal',text='Version 3. Each product has its own page: User app, Partner app, Rider app, Admin panel and Web.\n\nPress Play on any screen and tap through. Screens are linked and scroll.\n\nNames, prices and ratings are samples. People are stock photos. The logo is the new ribbon heart.')
        y=1080
    else: y=260
    for gi,(t,names) in enumerate(gs):
        ns=names.split(); N[f'{pg}{gi}']=dict(x=0,y=y-250,text=t,kind='title1',page=pg,maxW=min(len(ns),per)*step if len(ns)>2 else 1400)
        rows=[ns[i:i+per] for i in range(0,len(ns),per)]
        for r in rows:
            mh=max(H.get(n,844) for n in r)
            for i,n in enumerate(r):
                e=dict(x=i*step,y=y,w=w,h=H.get(n,844),title=T[n],page=pg)
                if wide: e['expand']='fill'
                e['is_interactive']=True; B[n+'.dc.html']=e; seen.append(n)
            y+=mh+120
        y+=290
files={os.path.basename(f)[:-8] for f in glob.glob(ROOT+'/project/*.dc.html')}
print('screens',len(seen),'dup',len(seen)-len(set(seen)),'unplaced',files-set(seen),'nofile',set(seen)-files)
html={n:open(f'{ROOT}/project/{n}.dc.html',encoding='utf-8').read() for n in files}
tgt=set()
for n,s in html.items():
    for h in re.findall(r'href="(\w+)\.dc\.html"',s):
        tgt.add(h)
        if h not in files: print('DEAD',n,'->',h)
print('no link in:',sorted(files-tgt-{'Main','Splash','SplashDark'}))
from html.parser import HTMLParser
V={'meta','link','input','img','br'}
for n,s in html.items():
    st=[];bad=[]
    class Q(HTMLParser):
        def handle_starttag(self,t,a):
            if t not in V: st.append(t)
        def handle_startendtag(self,t,a): pass
        def handle_endtag(self,t):
            if not st or st.pop()!=t: bad.append((t,self.getpos()))
    Q().feed(s)
    if bad or st or re.search(r'@(ic|ph|td)-',s): print('BAD',n,bad[:2])
    if re.search(r'<a [^>]*>(?:(?!</a>).)*<(?:a|button) ',s,re.S): print('nested control',n)
json.dump(dict(v=3,createdOnFiles=dict(v=1,at='2026-12-18T09:08:00Z'),title='Happy Health 24 design canvas',launch=dict(view='canvas',page='user'),pages=[dict(id=i,name=n) for i,n in (('user','User app'),('partner','Partner app'),('rider','Rider app'),('admin','Admin panel'),('web','Web'))],boards=B,order=list(B),notes=N,designSystems=[]),open(ROOT+'/project/canvas.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
