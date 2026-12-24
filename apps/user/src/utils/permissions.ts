import { PermissionsAndroid, Platform, type Permission } from 'react-native';

export type Access = 'location' | 'notifications' | 'camera' | 'microphone';
export type AccessState = 'granted' | 'denied' | 'blocked';

const wanted: Record<Access, Permission[]> = {
  location: ['android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION'],
  notifications: ['android.permission.POST_NOTIFICATIONS'],
  camera: ['android.permission.CAMERA'],
  microphone: ['android.permission.RECORD_AUDIO'],
};

/** Before Android 13, notifications need no permission. */
const alwaysOn = (a: Access) => a === 'notifications' && Platform.OS === 'android' && Number(Platform.Version) < 33;

export async function checkAccess(a: Access): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  if (alwaysOn(a)) {
    return true;
  }
  // Approximate location is enough to count as allowed.
  const all = await Promise.all(wanted[a].map(p => PermissionsAndroid.check(p)));
  return all.some(Boolean);
}

/** iOS needs a native permission library. It is added when the iOS build starts. */
export async function askAccess(a: Access): Promise<AccessState> {
  if (Platform.OS !== 'android') {
    return 'denied';
  }
  if (alwaysOn(a)) {
    return 'granted';
  }
  const result: string[] = Object.values(await PermissionsAndroid.requestMultiple(wanted[a]));
  if (result.includes('granted')) {
    return 'granted';
  }
  return result.includes('never_ask_again') ? 'blocked' : 'denied';
}
