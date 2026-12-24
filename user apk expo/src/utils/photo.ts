import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { notify } from '@shared/components/Toast';
import { tx } from '@shared/i18n';

// shortcut: photos keep their full size (only compressed). Resize with expo-image-manipulator before they are uploaded to a server.
const options = { mediaTypes: ['images'], quality: 0.8 } satisfies ImagePicker.ImagePickerOptions;

/** A photo from the camera or gallery. Undefined when the person changes their mind. */
export async function pickPhoto(from: 'camera' | 'gallery'): Promise<string | undefined> {
  try {
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      notify(tx('Allow the camera in phone settings, or choose from the gallery'));
      return undefined;
    }
    const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
    return result.assets?.[0]?.uri;
  } catch {
    notify(tx('This photo could not be opened. Try another one.'));
    return undefined;
  }
}

/** A PDF from the phone, copied into the app so it can still be opened later. */
export async function pickPdf(): Promise<{ uri: string; name: string; pdf: true } | undefined> {
  try {
    const picked = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
    const file = picked.assets?.[0];
    if (!file) {
      return undefined;
    }
    // The time keeps two files with the same name apart.
    const copy = new File(Paths.document, `${Date.now()}-${file.name}`);
    await new File(file.uri).copy(copy);
    return { uri: copy.uri, name: file.name, pdf: true };
  } catch {
    notify(tx('This file could not be opened. Try another one.'));
    return undefined;
  }
}
