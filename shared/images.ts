import type { ImageSourcePropType } from 'react-native';
import { imageTint } from './theme';

type Entry = { source: ImageSourcePropType; tint: string };

/** 3D images rendered for this app. Originals: docs/design/3d-images. */
export const serviceImages = {
  doctors: { source: require('./assets/services/doctors.webp'), tint: imageTint.blue },
  medicines: { source: require('./assets/services/medicines.webp'), tint: imageTint.peach },
  lab: { source: require('./assets/services/lab.webp'), tint: imageTint.lavender },
  ambulance: { source: require('./assets/services/ambulance.webp'), tint: imageTint.rose },
  video: { source: require('./assets/services/video.webp'), tint: imageTint.mint },
  homevisit: { source: require('./assets/services/homevisit.webp'), tint: imageTint.aqua },
  locker: { source: require('./assets/services/locker.webp'), tint: imageTint.butter },
  helpdesk: { source: require('./assets/services/helpdesk.webp'), tint: imageTint.grey },
  heart: { source: require('./assets/services/heart.webp'), tint: imageTint.rose },
  tooth: { source: require('./assets/services/tooth.webp'), tint: imageTint.blue },
  cream: { source: require('./assets/services/cream.webp'), tint: imageTint.aqua },
  bone: { source: require('./assets/services/bone.webp'), tint: imageTint.sand },
  eye: { source: require('./assets/services/eye.webp'), tint: imageTint.blue },
  babybottle: { source: require('./assets/services/babybottle.webp'), tint: imageTint.butter },
  inhaler: { source: require('./assets/services/inhaler.webp'), tint: imageTint.mint },
  brain: { source: require('./assets/services/brain.webp'), tint: imageTint.rose },
  thermometer: { source: require('./assets/services/thermometer.webp'), tint: imageTint.mint },
  syringe: { source: require('./assets/services/syringe.webp'), tint: imageTint.blue },
  bandage: { source: require('./assets/services/bandage.webp'), tint: imageTint.peach },
  clipboard: { source: require('./assets/services/clipboard.webp'), tint: imageTint.aqua },
  drop: { source: require('./assets/services/drop.webp'), tint: imageTint.rose },
  shield: { source: require('./assets/services/shield.webp'), tint: imageTint.aqua },
  package: { source: require('./assets/services/package.webp'), tint: imageTint.sand },
  xray: { source: require('./assets/services/xray.webp'), tint: imageTint.grey },
  monitor: { source: require('./assets/services/monitor.webp'), tint: imageTint.lavender },
} satisfies Record<string, Entry>;
export type ServiceImageName = keyof typeof serviceImages;

/** Stock photos (Pexels) used as sample people until real providers join. */
export const photos = {
  priya: require('./assets/photos/priya.webp'),
  arjun: require('./assets/photos/arjun.webp'),
  rohan: require('./assets/photos/rohan.webp'),
  kavya: require('./assets/photos/kavya.webp'),
  man: require('./assets/photos/man.webp'),
  woman: require('./assets/photos/woman.webp'),
  imran: require('./assets/photos/imran.webp'),
  lab: require('./assets/photos/lab.webp'),
  couple: require('./assets/photos/couple.webp'),
  care: require('./assets/photos/care.webp'),
  med1: require('./assets/photos/med1.webp'),
  med2: require('./assets/photos/med2.webp'),
  med3: require('./assets/photos/med3.webp'),
  ramesh: require('./assets/photos/ramesh.webp'),
  agent: require('./assets/photos/agent.webp'),
  call2: require('./assets/photos/call2.webp'),
  amb: require('./assets/photos/amb.webp'),
} as const;
export type PhotoName = keyof typeof photos;

export const splash = {
  light: {
    video: require('./assets/brand/splash_light.mp4'),
    end: require('./assets/brand/splash_light_end.webp'),
  },
  dark: {
    video: require('./assets/brand/splash_dark.mp4'),
    end: require('./assets/brand/splash_dark_end.webp'),
  },
} as const;
