from PIL import Image,ImageOps
import os,glob
os.makedirs('up',exist_ok=True)
for f in glob.glob('ic/*.png'):
    a=Image.open(f).convert('RGBA');a.thumbnail((160,160));a.save('up/ic-'+os.path.basename(f))
def c(src,out,box,size):
    a=Image.open('ph/'+src).convert('RGB');w,h=a.size
    a=a.crop((int(box[0]*w),int(box[1]*h),int(box[2]*w),int(box[3]*h)));ImageOps.fit(a,size).save('up/ph-'+out+'.jpg',quality=86)
F=(0,0,1,1)
c('dr-priya.jpg','priya',(.12,.05,.88,.95),(300,340));c('dr-arjun.jpg','arjun',(.25,0,1,.9),(300,340));c('dr-kavya.jpg','kavya',(.1,.02,.9,.95),(300,340));c('dr-imran.jpg','imran',(.15,.05,.85,.8),(300,300))
c('doctors-xray.webp','farah',(.66,.06,.98,.66),(300,340));c('doctor-consultation.webp','rohan',(.44,.13,.66,.55),(300,340));c('support-agent.webp','agent',(.25,.02,.75,.95),(240,240))
c('senior-couple.webp','couple',F,(420,420));c('banner-family.jpg','family',F,(480,320));c('lab-technician.webp','lab',F,(480,340));c('lab-sample.webp','sample',F,(480,340));c('ambulance-pune.webp','amb',(.18,.35,.9,.92),(560,300))
c('medicine-strips.webp','med1',(.3,.35,1,.8),(260,260));c('medicine-tablets.webp','med2',(0,.25,1,.95),(260,260));c('banner-meds.jpg','med3',(0,.1,.6,.9),(260,260));c('hero-doctor-patient.webp','care',F,(480,400))
c('senior-couple.webp','man',(.12,.05,.5,.42),(200,200));c('senior-couple.webp','woman',(.45,.12,.83,.49),(200,200))
fs=sorted(glob.glob('up/ph-*'));im=Image.new('RGB',(6*170,3*170),'white')
for i,f in enumerate(fs):
    a=Image.open(f);a.thumbnail((165,165));im.paste(a,(i%6*170,i//6*170))
im.save('ph2.png');print([os.path.basename(f) for f in fs])
