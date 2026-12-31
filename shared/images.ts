import type { ImageSourcePropType } from 'react-native';
import { imageTint } from './theme';
import doctorsImg from './assets/services/doctors.webp';
import medicinesImg from './assets/services/medicines.webp';
import labServiceImg from './assets/services/lab.webp';
import ambulanceImg from './assets/services/ambulance.webp';
import videoImg from './assets/services/video.webp';
import homevisitImg from './assets/services/homevisit.webp';
import lockerImg from './assets/services/locker.webp';
import helpdeskImg from './assets/services/helpdesk.webp';
import heartImg from './assets/services/heart.webp';
import toothImg from './assets/services/tooth.webp';
import creamImg from './assets/services/cream.webp';
import boneImg from './assets/services/bone.webp';
import eyeImg from './assets/services/eye.webp';
import babybottleImg from './assets/services/babybottle.webp';
import inhalerImg from './assets/services/inhaler.webp';
import brainImg from './assets/services/brain.webp';
import thermometerImg from './assets/services/thermometer.webp';
import syringeImg from './assets/services/syringe.webp';
import bandageImg from './assets/services/bandage.webp';
import clipboardImg from './assets/services/clipboard.webp';
import dropImg from './assets/services/drop.webp';
import shieldImg from './assets/services/shield.webp';
import packageImg from './assets/services/package.webp';
import xrayImg from './assets/services/xray.webp';
import monitorImg from './assets/services/monitor.webp';
import priyaPhoto from './assets/photos/priya.webp';
import arjunPhoto from './assets/photos/arjun.webp';
import rohanPhoto from './assets/photos/rohan.webp';
import kavyaPhoto from './assets/photos/kavya.webp';
import manPhoto from './assets/photos/man.webp';
import womanPhoto from './assets/photos/woman.webp';
import imranPhoto from './assets/photos/imran.webp';
import labPhoto from './assets/photos/lab.webp';
import couplePhoto from './assets/photos/couple.webp';
import carePhoto from './assets/photos/care.webp';
import med1Photo from './assets/photos/med1.webp';
import med2Photo from './assets/photos/med2.webp';
import med3Photo from './assets/photos/med3.webp';
import rameshPhoto from './assets/photos/ramesh.webp';
import agentPhoto from './assets/photos/agent.webp';
import call2Photo from './assets/photos/call2.webp';
import ambPhoto from './assets/photos/amb.webp';
import splashLightVideo from './assets/brand/splash_light.mp4';
import splashLightEnd from './assets/brand/splash_light_end.webp';
import splashDarkVideo from './assets/brand/splash_dark.mp4';
import splashDarkEnd from './assets/brand/splash_dark_end.webp';

type Entry = { source: ImageSourcePropType; tint: string };

/** 3D images rendered for this app. Originals: docs/design/3d-images. */
export const serviceImages = {
  doctors: { source: doctorsImg, tint: imageTint.blue },
  medicines: { source: medicinesImg, tint: imageTint.peach },
  lab: { source: labServiceImg, tint: imageTint.lavender },
  ambulance: { source: ambulanceImg, tint: imageTint.rose },
  video: { source: videoImg, tint: imageTint.mint },
  homevisit: { source: homevisitImg, tint: imageTint.aqua },
  locker: { source: lockerImg, tint: imageTint.butter },
  helpdesk: { source: helpdeskImg, tint: imageTint.grey },
  heart: { source: heartImg, tint: imageTint.rose },
  tooth: { source: toothImg, tint: imageTint.blue },
  cream: { source: creamImg, tint: imageTint.aqua },
  bone: { source: boneImg, tint: imageTint.sand },
  eye: { source: eyeImg, tint: imageTint.blue },
  babybottle: { source: babybottleImg, tint: imageTint.butter },
  inhaler: { source: inhalerImg, tint: imageTint.mint },
  brain: { source: brainImg, tint: imageTint.rose },
  thermometer: { source: thermometerImg, tint: imageTint.mint },
  syringe: { source: syringeImg, tint: imageTint.blue },
  bandage: { source: bandageImg, tint: imageTint.peach },
  clipboard: { source: clipboardImg, tint: imageTint.aqua },
  drop: { source: dropImg, tint: imageTint.rose },
  shield: { source: shieldImg, tint: imageTint.aqua },
  package: { source: packageImg, tint: imageTint.sand },
  xray: { source: xrayImg, tint: imageTint.grey },
  monitor: { source: monitorImg, tint: imageTint.lavender },
} satisfies Record<string, Entry>;
export type ServiceImageName = keyof typeof serviceImages;

/** Stock photos (Pexels) used as sample people until real providers join. */
export const photos = {
  priya: priyaPhoto,
  arjun: arjunPhoto,
  rohan: rohanPhoto,
  kavya: kavyaPhoto,
  man: manPhoto,
  woman: womanPhoto,
  imran: imranPhoto,
  lab: labPhoto,
  couple: couplePhoto,
  care: carePhoto,
  med1: med1Photo,
  med2: med2Photo,
  med3: med3Photo,
  ramesh: rameshPhoto,
  agent: agentPhoto,
  call2: call2Photo,
  amb: ambPhoto,
} as const;
export type PhotoName = keyof typeof photos;

export const splash = {
  light: {
    video: splashLightVideo,
    end: splashLightEnd,
  },
  dark: {
    video: splashDarkVideo,
    end: splashDarkEnd,
  },
} as const;
