import { errorCodes, isErrorWithCode, keepLocalCopy, pick, types } from '@react-native-documents/picker';
import { launchCamera, launchImageLibrary, type ImagePickerResponse } from 'react-native-image-picker';
import { notify } from '@shared/components/Toast';
import { tx } from '@shared/i18n';
import { askAccess } from './permissions';

const options = { mediaType: 'photo', maxWidth: 1600, maxHeight: 1600, quality: 0.8 } as const;

function read(result: ImagePickerResponse): string | undefined {
  if (result.errorCode) {
    notify(tx('This photo could not be opened. Try another one.'));
  }
  return result.assets?.[0]?.uri;
}

/** A photo from the camera or gallery. Undefined when the person changes their mind. */
export async function pickPhoto(from: 'camera' | 'gallery'): Promise<string | undefined> {
  if (from === 'gallery') {
    return read(await launchImageLibrary(options));
  }
  if ((await askAccess('camera')) !== 'granted') {
    notify(tx('Allow the camera in phone settings, or choose from the gallery'));
    return undefined;
  }
  return read(await launchCamera(options));
}

/** A PDF from the phone, copied into the app so it can still be opened later. */
export async function pickPdf(): Promise<{ uri: string; name: string; pdf: true } | undefined> {
  try {
    const [file] = await pick({ type: [types.pdf] });
    const [copy] = await keepLocalCopy({
      files: [{ uri: file.uri, fileName: file.name ?? 'document.pdf' }],
      destination: 'documentDirectory',
    });
    if (copy.status === 'error') {
      throw new Error(copy.copyError);
    }
    return { uri: copy.localUri, name: file.name ?? 'document.pdf', pdf: true };
  } catch (e) {
    if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
      notify(tx('This file could not be opened. Try another one.'));
    }
    return undefined;
  }
}
